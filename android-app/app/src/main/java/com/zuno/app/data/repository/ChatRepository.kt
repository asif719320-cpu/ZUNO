package com.zuno.app.data.repository

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.core.model.DmMessage
import com.zuno.app.core.model.DmThread
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.ZunoDomainRules
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.UUID

class ChatRepository(
    private val context: Context,
    private val provider: ZunoFirebaseProvider,
    private val notificationRepository: NotificationRepository,
) {
    fun subscribeThreads(
        myUid: String,
        profilesByUid: Map<String, PublicProfile>,
    ): Flow<List<DmThread>> = callbackFlow {
        if (!provider.isConfigured || myUid.isBlank()) {
            trySend(emptyList())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("dmThreads")
            .whereArrayContains("participantUids", myUid)
            .addSnapshotListener { snapshot, _ ->
                val list = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    val participants = (doc.get("participantUids") as? List<*>)
                        ?.mapNotNull { it as? String }
                        .orEmpty()
                    if (participants.size != 2) return@mapNotNull null
                    val peerUid = participants.firstOrNull { it != myUid } ?: return@mapNotNull null
                    val peer = profilesByUid[peerUid]
                    DmThread(
                        id = doc.getString("id") ?: doc.id,
                        participantUids = participants,
                        peerUid = peerUid,
                        peerName = peer?.displayName ?: "ZUNO Member",
                        peerAvatar = peer?.photoUrl ?: "",
                        peerBlueTick = peer?.blueTickActive ?: false,
                        lastMessageText = doc.getString("lastMessageText") ?: "",
                        lastSenderUid = doc.getString("lastSenderUid") ?: "",
                        updatedAtMs = (doc.get("updatedAt") as? Timestamp)?.toDate()?.time ?: 0L,
                    )
                }.sortedByDescending { it.updatedAtMs }
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun subscribeMessages(threadId: String, myUid: String): Flow<List<DmMessage>> = callbackFlow {
        if (!provider.isConfigured || threadId.isBlank() || myUid.isBlank()) {
            trySend(emptyList())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("dmThreads")
            .document(threadId)
            .collection("messages")
            .whereArrayContains("participantUids", myUid)
            .addSnapshotListener { snapshot, _ ->
                val messages = snapshot?.documents.orEmpty().map { doc ->
                    val participants = (doc.get("participantUids") as? List<*>)
                        ?.mapNotNull { it as? String }
                        .orEmpty()
                    DmMessage(
                        id = doc.getString("id") ?: doc.id,
                        threadId = doc.getString("threadId") ?: threadId,
                        participantUids = participants,
                        senderUid = doc.getString("senderUid") ?: "",
                        senderName = doc.getString("senderName") ?: "ZUNO User",
                        text = doc.getString("text") ?: "",
                        imageData = doc.getString("imageData") ?: "",
                        createdAtMs = (doc.get("createdAt") as? Timestamp)?.toDate()?.time ?: System.currentTimeMillis(),
                    )
                }.sortedBy { it.createdAtMs }
                trySend(messages)
            }
        awaitClose { reg.remove() }
    }

    suspend fun sendMessage(
        peerUid: String,
        sender: PublicProfile,
        isOwner: Boolean,
        text: String,
        imageUri: Uri? = null,
    ) {
        val cleanText = text.trim().take(500)
        val safeImageData = if (imageUri != null) encodeChatImage(imageUri) else ""
        if (cleanText.isEmpty() && safeImageData.isEmpty()) return

        if (!ZunoDomainRules.canSendDirectMessage(sender.blueTickActive, isOwner)) {
            throw IllegalStateException("Blue Tick verification is required to send private messages.")
        }
        if (peerUid.isBlank() || peerUid == sender.uid) {
            throw IllegalArgumentException("Invalid chat recipient.")
        }

        val db = provider.firestore
        val threadId = ZunoDomainRules.buildDmThreadId(sender.uid, peerUid)
        val participants = listOf(sender.uid, peerUid).sorted()
        val threadRef = db.collection("dmThreads").document(threadId)
        val messageId = "msg_${UUID.randomUUID().toString().replace("-", "").take(16)}"
        val messageRef = threadRef.collection("messages").document(messageId)
        val previewText = cleanText.ifBlank { "[Safe Photo]" }.take(500)

        val existingThread = threadRef.get().await()
        val batch = db.batch()
        if (!existingThread.exists()) {
            batch.set(
                threadRef,
                mapOf(
                    "id" to threadId,
                    "participantUids" to participants,
                    "lastMessageText" to previewText,
                    "lastSenderUid" to sender.uid,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
        } else {
            batch.update(
                threadRef,
                mapOf(
                    "lastMessageText" to previewText,
                    "lastSenderUid" to sender.uid,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            )
        }

        val msgPayload = mutableMapOf<String, Any>(
            "id" to messageId,
            "threadId" to threadId,
            "participantUids" to participants,
            "senderUid" to sender.uid,
            "senderName" to sender.displayName.take(80).ifEmpty { "ZUNO User" },
            "text" to cleanText,
            "createdAt" to FieldValue.serverTimestamp(),
        )
        if (safeImageData.isNotEmpty()) {
            msgPayload["imageData"] = safeImageData
        }

        batch.set(messageRef, msgPayload)
        batch.commit().await()

        notificationRepository.sendNotification(
            recipientUid = peerUid,
            actorUid = sender.uid,
            actorName = sender.displayName,
            type = "message",
            targetId = threadId,
            title = "Message from ${sender.displayName}",
            body = previewText.take(200),
        )
    }

    private suspend fun encodeChatImage(uri: Uri): String = withContext(Dispatchers.IO) {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, bounds)
            }
        }
        var sampleSize = 1
        while ((bounds.outWidth / sampleSize) > 1440 || (bounds.outHeight / sampleSize) > 1440) {
            sampleSize *= 2
        }
        val bitmap = runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, BitmapFactory.Options().apply { inSampleSize = sampleSize })
            }
        }.getOrNull() ?: return@withContext ""

        val scale = minOf(720f / bitmap.width.coerceAtLeast(1), 720f / bitmap.height.coerceAtLeast(1), 1f)
        var current = if (scale < 1f) {
            Bitmap.createScaledBitmap(
                bitmap,
                (bitmap.width * scale).toInt().coerceAtLeast(1),
                (bitmap.height * scale).toInt().coerceAtLeast(1),
                true,
            )
        } else {
            bitmap
        }

        repeat(4) { pass ->
            for (q in listOf(76, 62, 48, 36)) {
                val bytes = ByteArrayOutputStream().use { baos ->
                    current.compress(Bitmap.CompressFormat.JPEG, q, baos)
                    baos.toByteArray()
                }
                val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
                if (dataUrl.length <= 215_000) return@withContext dataUrl
            }
            if (pass < 3) {
                val nextW = (current.width * 0.7f).toInt().coerceAtLeast(120)
                val nextH = (current.height * 0.7f).toInt().coerceAtLeast(120)
                if (nextW == current.width && nextH == current.height) return@repeat
                val smaller = Bitmap.createScaledBitmap(current, nextW, nextH, true)
                if (current != bitmap) current.recycle()
                current = smaller
            }
        }
        ""
    }
}

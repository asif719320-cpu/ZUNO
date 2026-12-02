package com.zuno.app.data.repository

import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.core.model.AppNotification
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import java.util.UUID

class NotificationRepository(
    private val provider: ZunoFirebaseProvider,
) {
    suspend fun syncCurrentFcmToken(uid: String) {
        if (!provider.isConfigured || uid.isBlank()) return
        runCatching {
            val token = provider.messaging.token.await()
            if (token.isNotBlank()) {
                saveFcmToken(uid, token)
            }
        }
    }

    suspend fun saveFcmToken(token: String) {
        if (!provider.isConfigured || token.isBlank()) return
        val uid = runCatching { provider.auth.currentUser?.uid }.getOrNull().orEmpty()
        if (uid.isNotBlank()) {
            saveFcmToken(uid, token)
        }
    }

    suspend fun saveFcmToken(uid: String, token: String) {
        if (!provider.isConfigured || uid.isBlank() || token.isBlank()) return
        runCatching {
            provider.firestore.collection("users")
                .document(uid)
                .update(
                    mapOf(
                        "fcmToken" to token.take(500),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    )
                )
                .await()
        }
    }

    fun subscribeNotifications(myUid: String): Flow<List<AppNotification>> = callbackFlow {
        if (!provider.isConfigured || myUid.isBlank()) {
            trySend(emptyList())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("users")
            .document(myUid)
            .collection("notifications")
            .whereEqualTo("recipientUid", myUid)
            .addSnapshotListener { snapshot, _ ->
                val list = snapshot?.documents.orEmpty().map { doc ->
                    AppNotification(
                        id = doc.getString("id") ?: doc.id,
                        recipientUid = doc.getString("recipientUid") ?: myUid,
                        actorUid = doc.getString("actorUid") ?: "",
                        actorName = doc.getString("actorName") ?: "ZUNO Member",
                        type = doc.getString("type") ?: "follow",
                        targetId = doc.getString("targetId") ?: "",
                        title = doc.getString("title") ?: "",
                        body = doc.getString("body") ?: "",
                        read = doc.getBoolean("read") ?: false,
                        createdAtMs = (doc.get("createdAt") as? Timestamp)?.toDate()?.time ?: System.currentTimeMillis(),
                    )
                }.sortedByDescending { it.createdAtMs }.take(60)
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    suspend fun markAsRead(myUid: String, notificationId: String) {
        if (!provider.isConfigured || myUid.isBlank() || notificationId.isBlank()) return
        runCatching {
            provider.firestore.collection("users")
                .document(myUid)
                .collection("notifications")
                .document(notificationId)
                .update("read", true)
                .await()
        }
    }

    suspend fun sendNotification(
        recipientUid: String,
        actorUid: String,
        actorName: String,
        type: String,
        targetId: String,
        title: String,
        body: String,
    ) {
        if (!provider.isConfigured || recipientUid.isBlank() || actorUid.isBlank() || recipientUid == actorUid) return
        val notifId = "ntf_${UUID.randomUUID().toString().replace("-", "").take(16)}"
        val payload = mapOf(
            "id" to notifId,
            "recipientUid" to recipientUid,
            "actorUid" to actorUid,
            "actorName" to actorName.take(80).ifEmpty { "ZUNO Member" },
            "type" to type,
            "targetId" to targetId.take(128),
            "title" to title.take(120).ifEmpty { "ZUNO Activity" },
            "body" to body.take(300).ifEmpty { "New activity on ZUNO" },
            "read" to false,
            "createdAt" to FieldValue.serverTimestamp(),
        )
        runCatching {
            provider.firestore.collection("users")
                .document(recipientUid)
                .collection("notifications")
                .document(notifId)
                .set(payload)
                .await()
        }
    }
}

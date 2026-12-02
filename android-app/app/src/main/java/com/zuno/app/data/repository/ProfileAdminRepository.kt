package com.zuno.app.data.repository

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.core.model.PrivateUser
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.UserRole
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.UUID

class ProfileAdminRepository(
    private val context: Context,
    private val provider: ZunoFirebaseProvider,
) {
    fun subscribePublicProfiles(): Flow<List<PublicProfile>> = callbackFlow {
        if (!provider.isConfigured) {
            trySend(emptyList())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("publicProfiles")
            .whereEqualTo("isVisible", true)
            .addSnapshotListener { snapshot, _ ->
                val list = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    val data = doc.data ?: return@mapNotNull null
                    val uid = doc.getString("uid") ?: doc.id
                    if (uid.isBlank()) return@mapNotNull null
                    PublicProfile(
                        uid = uid,
                        zunoId = doc.getString("zunoId") ?: "",
                        displayName = doc.getString("displayName") ?: "ZUNO Creator",
                        photoUrl = doc.getString("photoUrl") ?: "",
                        role = UserRole.fromRaw(doc.getString("role")),
                        blueTickActive = doc.getBoolean("blueTickActive") ?: false,
                        followersCount = (data["followersCount"] as? Number)?.toLong() ?: 0L,
                        bio = doc.getString("bio") ?: "",
                        isVisible = doc.getBoolean("isVisible") ?: true,
                        createdAtMs = (data["createdAt"] as? Timestamp)?.toDate()?.time ?: 0L,
                        updatedAtMs = (data["updatedAt"] as? Timestamp)?.toDate()?.time ?: 0L,
                    )
                }.sortedByDescending { it.createdAtMs }
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun subscribePrivateUser(uid: String): Flow<PrivateUser?> = callbackFlow {
        if (!provider.isConfigured || uid.isBlank()) {
            trySend(null)
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("users").document(uid)
            .addSnapshotListener { doc, _ ->
                if (doc == null || !doc.exists()) {
                    trySend(null)
                    return@addSnapshotListener
                }
                val data = doc.data.orEmpty()
                trySend(
                    PrivateUser(
                        uid = doc.getString("uid") ?: doc.id,
                        zunoId = doc.getString("zunoId") ?: "",
                        email = doc.getString("email") ?: "",
                        phoneNumber = doc.getString("phoneNumber") ?: "",
                        authProvider = doc.getString("authProvider") ?: "",
                        displayName = doc.getString("displayName") ?: "ZUNO Creator",
                        fcmToken = doc.getString("fcmToken") ?: "",
                        role = UserRole.fromRaw(doc.getString("role")),
                        walletPkr = (data["walletPkr"] as? Number)?.toDouble() ?: 0.0,
                        coins = (data["coins"] as? Number)?.toLong() ?: 0L,
                        blueTickActive = doc.getBoolean("blueTickActive") ?: false,
                    )
                )
            }
        awaitClose { reg.remove() }
    }

    fun subscribeAllPrivateUsersForOwner(isOwner: Boolean): Flow<List<PrivateUser>> = callbackFlow {
        if (!provider.isConfigured || !isOwner) {
            trySend(emptyList())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("users")
            .addSnapshotListener { snapshot, _ ->
                val list = snapshot?.documents.orEmpty().map { doc ->
                    val data = doc.data.orEmpty()
                    PrivateUser(
                        uid = doc.getString("uid") ?: doc.id,
                        zunoId = doc.getString("zunoId") ?: "",
                        email = doc.getString("email") ?: "",
                        phoneNumber = doc.getString("phoneNumber") ?: "",
                        authProvider = doc.getString("authProvider") ?: "",
                        displayName = doc.getString("displayName") ?: "ZUNO Creator",
                        fcmToken = doc.getString("fcmToken") ?: "",
                        role = UserRole.fromRaw(doc.getString("role")),
                        walletPkr = (data["walletPkr"] as? Number)?.toDouble() ?: 0.0,
                        coins = (data["coins"] as? Number)?.toLong() ?: 0L,
                        blueTickActive = doc.getBoolean("blueTickActive") ?: false,
                    )
                }
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    suspend fun updateMyProfile(
        uid: String,
        displayName: String,
        bio: String,
        avatarUri: Uri?,
    ) {
        val cleanName = displayName.trim().take(80)
        val cleanBio = bio.trim().take(160)
        val pubPatch = mutableMapOf<String, Any>(
            "updatedAt" to FieldValue.serverTimestamp(),
            "bio" to cleanBio,
        )
        if (cleanName.isNotEmpty()) {
            pubPatch["displayName"] = cleanName
        }

        if (avatarUri != null) {
            val avatarDataUrl = encodeAvatarDataUrl(avatarUri)
            if (avatarDataUrl.isNotEmpty()) {
                pubPatch["photoUrl"] = avatarDataUrl.take(75_000)
            }
        }

        val db = provider.firestore
        db.collection("publicProfiles").document(uid).update(pubPatch).await()
        if (cleanName.isNotEmpty()) {
            db.collection("users").document(uid).update(
                mapOf(
                    "displayName" to cleanName,
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
        }
    }

    suspend fun activateOwnBlueTick(
        uid: String,
        amountPkr: Long,
        method: String,
    ): String {
        val db = provider.firestore
        val paymentId = "btpay_${UUID.randomUUID().toString().replace("-", "").take(14)}"
        val safeAmount = amountPkr.coerceIn(1000L, 50_000L)
        val cleanMethod = method.trim().take(40).ifBlank { "ZUNO Wallet" }

        val batch = db.batch()
        batch.set(
            db.collection("blueTickPayments").document(paymentId),
            mapOf(
                "id" to paymentId,
                "uid" to uid,
                "amountPkr" to safeAmount,
                "method" to cleanMethod,
                "createdAt" to FieldValue.serverTimestamp(),
            )
        )
        batch.update(
            db.collection("publicProfiles").document(uid),
            mapOf(
                "blueTickActive" to true,
                "lastBlueTickPaymentId" to paymentId,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
        )
        batch.update(
            db.collection("users").document(uid),
            mapOf(
                "blueTickActive" to true,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
        )
        batch.commit().await()
        return paymentId
    }

    suspend fun ownerGrantCoins(targetUid: String, nextCoins: Long, isOwner: Boolean) {
        require(isOwner) { "Owner verification required." }
        provider.firestore.collection("users")
            .document(targetUid)
            .update(
                mapOf(
                    "coins" to nextCoins.coerceAtLeast(0L),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
            ).await()
    }

    suspend fun ownerSetBlueTick(targetUid: String, active: Boolean, isOwner: Boolean) {
        require(isOwner) { "Owner verification required." }
        val db = provider.firestore
        val batch = db.batch()
        batch.update(
            db.collection("publicProfiles").document(targetUid),
            mapOf(
                "blueTickActive" to active,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
        )
        batch.update(
            db.collection("users").document(targetUid),
            mapOf(
                "blueTickActive" to active,
                "updatedAt" to FieldValue.serverTimestamp(),
            )
        )
        batch.commit().await()
    }

    private suspend fun encodeAvatarDataUrl(uri: Uri): String = withContext(Dispatchers.IO) {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, bounds)
            }
        }
        var sampleSize = 1
        while ((bounds.outWidth / sampleSize) > 512 || (bounds.outHeight / sampleSize) > 512) {
            sampleSize *= 2
        }
        val bitmap = runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, BitmapFactory.Options().apply { inSampleSize = sampleSize })
            }
        }.getOrNull() ?: return@withContext ""

        val scale = minOf(256f / bitmap.width.coerceAtLeast(1), 256f / bitmap.height.coerceAtLeast(1), 1f)
        var current = if (scale < 1f) {
            Bitmap.createScaledBitmap(
                bitmap,
                (bitmap.width * scale).toInt().coerceAtLeast(1),
                (bitmap.height * scale).toInt().coerceAtLeast(1),
                true
            )
        } else {
            bitmap
        }

        repeat(3) { pass ->
            for (q in listOf(78, 62, 48, 34)) {
                val bytes = ByteArrayOutputStream().use { baos ->
                    current.compress(Bitmap.CompressFormat.JPEG, q, baos)
                    baos.toByteArray()
                }
                val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
                if (dataUrl.length <= 72_000) {
                    return@withContext dataUrl
                }
            }
            if (pass < 2) {
                val nextW = (current.width * 0.7f).toInt().coerceAtLeast(96)
                val nextH = (current.height * 0.7f).toInt().coerceAtLeast(96)
                if (nextW == current.width && nextH == current.height) return@repeat
                val smaller = Bitmap.createScaledBitmap(current, nextW, nextH, true)
                if (current != bitmap) current.recycle()
                current = smaller
            }
        }
        ""
    }
}

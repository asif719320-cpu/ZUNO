package com.zuno.app.data.repository

import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.VideoComment
import com.zuno.app.core.model.VideoPost
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import java.util.UUID

sealed interface FeedSnapshot {
    data object Loading : FeedSnapshot
    data class Data(val videos: List<VideoPost>) : FeedSnapshot
    data class Error(val message: String) : FeedSnapshot
}

class FeedRepository(
    private val provider: ZunoFirebaseProvider,
    private val notificationRepository: NotificationRepository,
) {
    fun subscribePublicVideos(limitCount: Long = 100L): Flow<FeedSnapshot> = callbackFlow {
        if (!provider.isConfigured) {
            trySend(FeedSnapshot.Error(provider.configurationStatusMessage ?: "Firebase is not configured."))
            awaitClose {}
            return@callbackFlow
        }
        trySend(FeedSnapshot.Loading)
        val reg = provider.firestore.collection("videos")
            .whereEqualTo("isPublic", true)
            .limit(limitCount)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(
                        FeedSnapshot.Error(
                            error.localizedMessage ?: "Unable to load ZUNO video feed. Tap Retry."
                        )
                    )
                    return@addSnapshotListener
                }
                val list = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    val data = doc.data ?: return@mapNotNull null
                    val createdAtMs = (data["createdAt"] as? Timestamp)?.toDate()?.time ?: 0L
                    VideoPost(
                        id = doc.getString("id") ?: doc.id,
                        creatorUid = doc.getString("creatorUid") ?: "",
                        creatorName = doc.getString("creatorName") ?: "ZUNO Creator",
                        creatorAvatar = doc.getString("creatorAvatar") ?: "",
                        title = doc.getString("title") ?: "",
                        caption = doc.getString("caption") ?: "",
                        thumbnail = doc.getString("thumbnail") ?: "",
                        mediaType = doc.getString("mediaType") ?: "video",
                        durationSec = ((data["durationSec"] as? Number)?.toInt() ?: 1).coerceAtLeast(1),
                        audioLabel = doc.getString("audioLabel") ?: "Original Audio",
                        audioTrackId = doc.getString("audioTrackId") ?: "",
                        filterStyle = doc.getString("filterStyle") ?: "",
                        filterTint = doc.getString("filterTint") ?: "",
                        mimeType = doc.getString("mimeType") ?: "video/mp4",
                        chunkCount = ((data["chunkCount"] as? Number)?.toInt() ?: 0).coerceAtLeast(0),
                        videoUrl = doc.getString("videoUrl") ?: "",
                        storagePath = doc.getString("storagePath") ?: "",
                        likesCount = (data["likesCount"] as? Number)?.toLong() ?: 0L,
                        viewsCount = (data["viewsCount"] as? Number)?.toLong() ?: 0L,
                        commentsCount = (data["commentsCount"] as? Number)?.toLong() ?: 0L,
                        repostCount = (data["repostCount"] as? Number)?.toLong() ?: 0L,
                        isPublic = doc.getBoolean("isPublic") ?: true,
                        isSensitive = doc.getBoolean("isSensitive") ?: doc.getBoolean("sensitiveContent") ?: false,
                        createdAtMs = createdAtMs,
                    )
                }.sortedByDescending { it.createdAtMs }
                trySend(FeedSnapshot.Data(list))
            }
        awaitClose { reg.remove() }
    }

    suspend fun fetchLikedVideoIds(uid: String, videoIds: List<String>): Set<String> {
        if (!provider.isConfigured || uid.isBlank() || videoIds.isEmpty()) return emptySet()
        val db = provider.firestore
        return coroutineScope {
            videoIds.distinct().take(100).map { vid ->
                async(Dispatchers.IO) {
                    val exists = runCatching {
                        db.collection("videos")
                            .document(vid)
                            .collection("likes")
                            .document(uid)
                            .get()
                            .await()
                            .exists()
                    }.getOrDefault(false)
                    if (exists) vid else null
                }
            }.mapNotNull { it.await() }.toSet()
        }
    }

    fun subscribeFollowingUids(myUid: String): Flow<Set<String>> = callbackFlow {
        if (!provider.isConfigured || myUid.isBlank()) {
            trySend(emptySet())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("follows")
            .whereEqualTo("followerUid", myUid)
            .addSnapshotListener { snapshot, _ ->
                val set = snapshot?.documents.orEmpty()
                    .mapNotNull { it.getString("targetUid") }
                    .toSet()
                trySend(set)
            }
        awaitClose { reg.remove() }
    }

    fun subscribeFollowerUids(myUid: String): Flow<Set<String>> = callbackFlow {
        if (!provider.isConfigured || myUid.isBlank()) {
            trySend(emptySet())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("follows")
            .whereEqualTo("targetUid", myUid)
            .addSnapshotListener { snapshot, _ ->
                val set = snapshot?.documents.orEmpty()
                    .mapNotNull { it.getString("followerUid") }
                    .toSet()
                trySend(set)
            }
        awaitClose { reg.remove() }
    }

    suspend fun toggleLike(video: VideoPost, myProfile: PublicProfile): Boolean {
        val db = provider.firestore
        val videoRef = db.collection("videos").document(video.id)
        val likeRef = videoRef.collection("likes").document(myProfile.uid)
        val nowLiked = db.runTransaction { tx ->
            val videoSnap = tx.get(videoRef)
            val likeSnap = tx.get(likeRef)
            val currentLikes = (videoSnap.data?.get("likesCount") as? Number)?.toLong() ?: 0L
            if (likeSnap.exists()) {
                tx.delete(likeRef)
                tx.update(videoRef, "likesCount", (currentLikes - 1L).coerceAtLeast(0L))
                false
            } else {
                tx.set(likeRef, mapOf(
                    "uid" to myProfile.uid,
                    "videoId" to video.id,
                    "createdAt" to FieldValue.serverTimestamp(),
                ))
                tx.update(videoRef, "likesCount", currentLikes + 1L)
                true
            }
        }.await()
        if (nowLiked && video.creatorUid != myProfile.uid) {
            notificationRepository.sendNotification(
                recipientUid = video.creatorUid,
                actorUid = myProfile.uid,
                actorName = myProfile.displayName,
                type = "like",
                targetId = video.id,
                title = "${myProfile.displayName} liked your video",
                body = video.caption.ifBlank { video.title }.ifBlank { "Liked on ZUNO" },
            )
        }
        return nowLiked
    }

    suspend fun repostVideo(video: VideoPost, myProfile: PublicProfile): Boolean {
        require(provider.isConfigured) { "Firebase is not configured." }
        require(video.id.isNotBlank()) { "Video is unavailable." }
        val db = provider.firestore
        val videoRef = db.collection("videos").document(video.id)
        val repostRef = videoRef.collection("reposts").document(myProfile.uid)
        val userRepostRef = db.collection("users").document(myProfile.uid)
            .collection("reposts").document(video.id)
        val created = db.runTransaction { tx ->
            val videoSnap = tx.get(videoRef)
            require(videoSnap.exists()) { "This video no longer exists." }
            val repostSnap = tx.get(repostRef)
            if (repostSnap.exists()) {
                false
            } else {
                val currentCount = (videoSnap.data?.get("repostCount") as? Number)?.toLong() ?: 0L
                val repostData = mapOf(
                    "videoId" to video.id,
                    "creatorUid" to video.creatorUid,
                    "repostedByUid" to myProfile.uid,
                    "repostedByName" to myProfile.displayName,
                    "createdAt" to FieldValue.serverTimestamp(),
                )
                tx.set(repostRef, repostData)
                tx.set(userRepostRef, repostData)
                tx.update(videoRef, "repostCount", currentCount + 1L)
                true
            }
        }.await()
        if (created && video.creatorUid != myProfile.uid) {
            notificationRepository.sendNotification(
                recipientUid = video.creatorUid,
                actorUid = myProfile.uid,
                actorName = myProfile.displayName,
                type = "repost",
                targetId = video.id,
                title = "${myProfile.displayName} reposted your video",
                body = video.caption.ifBlank { video.title }.ifBlank { "Your video was reposted on ZUNO" },
            )
        }
        return created
    }

    suspend fun recordUniqueView(video: VideoPost, viewerUid: String) {
        if (!provider.isConfigured || viewerUid.isBlank() || video.creatorUid == viewerUid) return
        val db = provider.firestore
        val videoRef = db.collection("videos").document(video.id)
        val viewRef = videoRef.collection("views").document(viewerUid)
        runCatching {
            db.runTransaction { tx ->
                val viewSnap = tx.get(viewRef)
                if (viewSnap.exists()) return@runTransaction null
                val videoSnap = tx.get(videoRef)
                val currentViews = (videoSnap.data?.get("viewsCount") as? Number)?.toLong() ?: 0L
                tx.set(viewRef, mapOf(
                    "uid" to viewerUid,
                    "videoId" to video.id,
                    "createdAt" to FieldValue.serverTimestamp(),
                ))
                tx.update(videoRef, "viewsCount", currentViews + 1L)
                null
            }.await()
        }
    }

    fun subscribeComments(videoId: String): Flow<List<VideoComment>> = callbackFlow {
        if (!provider.isConfigured || videoId.isBlank()) {
            trySend(emptyList())
            awaitClose {}
            return@callbackFlow
        }
        val reg = provider.firestore.collection("videos")
            .document(videoId)
            .collection("comments")
            .whereEqualTo("videoId", videoId)
            .addSnapshotListener { snapshot, _ ->
                val list = snapshot?.documents.orEmpty().map { doc ->
                    VideoComment(
                        id = doc.getString("id") ?: doc.id,
                        videoId = doc.getString("videoId") ?: videoId,
                        authorUid = doc.getString("authorUid") ?: "",
                        authorName = doc.getString("authorName") ?: "ZUNO User",
                        text = doc.getString("text") ?: "",
                        createdAtMs = (doc.get("createdAt") as? Timestamp)?.toDate()?.time ?: System.currentTimeMillis(),
                    )
                }.sortedBy { it.createdAtMs }
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    suspend fun addComment(video: VideoPost, author: PublicProfile, text: String) {
        val cleanText = text.trim().take(400)
        if (cleanText.isEmpty()) return
        val db = provider.firestore
        val commentId = "cmt_${UUID.randomUUID().toString().replace("-", "").take(16)}"
        val videoRef = db.collection("videos").document(video.id)
        val commentRef = videoRef.collection("comments").document(commentId)
        db.runTransaction { tx ->
            val videoSnap = tx.get(videoRef)
            val currentCount = (videoSnap.data?.get("commentsCount") as? Number)?.toLong() ?: 0L
            tx.set(commentRef, mapOf(
                "id" to commentId,
                "videoId" to video.id,
                "authorUid" to author.uid,
                "authorName" to author.displayName.take(80).ifEmpty { "ZUNO User" },
                "text" to cleanText,
                "createdAt" to FieldValue.serverTimestamp(),
            ))
            tx.update(videoRef, mapOf(
                "commentsCount" to currentCount + 1L,
                "lastCommentId" to commentId,
            ))
        }.await()
        if (video.creatorUid != author.uid) {
            notificationRepository.sendNotification(
                recipientUid = video.creatorUid,
                actorUid = author.uid,
                actorName = author.displayName,
                type = "comment",
                targetId = video.id,
                title = "${author.displayName} commented",
                body = cleanText.take(200),
            )
        }
    }

    suspend fun deleteVideo(video: VideoPost) {
        val db = provider.firestore
        if (video.chunkCount > 0) {
            val snap = db.collection("videos")
                .document(video.id)
                .collection("chunks")
                .whereEqualTo("videoId", video.id)
                .get()
                .await()
            if (!snap.isEmpty) {
                val batch = db.batch()
                snap.documents.forEach { document -> batch.delete(document.reference) }
                batch.commit().await()
            }
        }
        db.collection("videos").document(video.id).delete().await()
    }

    suspend fun toggleFollow(targetUid: String, myProfile: PublicProfile): Boolean {
        if (targetUid == myProfile.uid || targetUid.isBlank()) return false
        val db = provider.firestore
        val followId = "${myProfile.uid}_${targetUid}"
        val followRef = db.collection("follows").document(followId)
        val targetRef = db.collection("publicProfiles").document(targetUid)
        val nowFollowing = db.runTransaction { tx ->
            val followSnap = tx.get(followRef)
            val targetSnap = tx.get(targetRef)
            val currentFollowers = (targetSnap.data?.get("followersCount") as? Number)?.toLong() ?: 0L
            if (followSnap.exists()) {
                tx.delete(followRef)
                if (targetSnap.exists()) {
                    tx.update(targetRef, mapOf(
                        "followersCount" to (currentFollowers - 1L).coerceAtLeast(0L),
                        "updatedAt" to FieldValue.serverTimestamp(),
                    ))
                }
                false
            } else {
                tx.set(followRef, mapOf(
                    "id" to followId,
                    "followerUid" to myProfile.uid,
                    "targetUid" to targetUid,
                    "createdAt" to FieldValue.serverTimestamp(),
                ))
                if (targetSnap.exists()) {
                    tx.update(targetRef, mapOf(
                        "followersCount" to currentFollowers + 1L,
                        "updatedAt" to FieldValue.serverTimestamp(),
                    ))
                }
                true
            }
        }.await()
        if (nowFollowing) {
            notificationRepository.sendNotification(
                recipientUid = targetUid,
                actorUid = myProfile.uid,
                actorName = myProfile.displayName,
                type = "follow",
                targetId = myProfile.uid,
                title = "New Follower on ZUNO",
                body = "${myProfile.displayName} started following you.",
            )
        }
        return nowFollowing
    }
}

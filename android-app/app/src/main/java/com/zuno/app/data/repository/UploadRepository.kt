package com.zuno.app.data.repository

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import com.google.firebase.firestore.Blob
import com.google.firebase.firestore.FieldValue
import com.google.firebase.storage.StorageException
import com.google.firebase.storage.StorageMetadata
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.core.model.ZunoCatalog
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

sealed interface UploadProgressState {
    data object Idle : UploadProgressState
    data class Uploading(val fraction: Float, val statusText: String) : UploadProgressState
    data class Success(val videoId: String) : UploadProgressState
    data class Error(val message: String) : UploadProgressState
}

class UploadRepository(
    private val context: Context,
    private val provider: ZunoFirebaseProvider,
) {
    fun uploadMediaPost(
        mediaUri: Uri,
        isVideo: Boolean,
        caption: String,
        creator: PublicProfile,
        audioLabel: String = if (isVideo) "Original Audio" else "Photo Post",
        audioTrackId: String = "",
        filterStyle: String = "",
        filterTint: String = "",
    ): Flow<UploadProgressState> = callbackFlow {
        if (!provider.isConfigured) {
            trySend(UploadProgressState.Error(provider.configurationStatusMessage ?: "Firebase is not configured."))
            close()
            return@callbackFlow
        }

        val currentFirebaseUser = provider.auth.currentUser
        if (currentFirebaseUser == null || currentFirebaseUser.isAnonymous) {
            trySend(UploadProgressState.Error("Please sign in with a ZUNO account before publishing."))
            close()
            return@callbackFlow
        }

        val job = launch(Dispatchers.IO) {
            var tempCopyFile: File? = null
            var createdVideoDocId: String? = null
            try {
                trySend(UploadProgressState.Uploading(0.05f, "Validating media & permissions..."))
                val copied = copyUriToTempFile(mediaUri, isVideo)
                tempCopyFile = copied.file
                val meta = inspectLocalFile(copied.file, copied.mimeType, isVideo)

                val validation = ZunoDomainRules.validateMediaUpload(
                    sizeBytes = meta.sizeBytes,
                    mimeType = meta.mimeType,
                    durationSec = meta.durationSec,
                    isVideo = isVideo,
                )
                if (!validation.isValid) {
                    trySend(UploadProgressState.Error(validation.errorMessage ?: "Invalid media file."))
                    close()
                    return@launch
                }

                val videoId = "vid_${UUID.randomUUID().toString().replace("-", "").take(16)}"
                val cleanCaption = caption.trim().take(500)
                val title = cleanCaption.lineSequence().firstOrNull().orEmpty().take(120)
                    .ifBlank { if (isVideo) "ZUNO Video" else "ZUNO Photo" }
                val cleanAvatar = creator.photoUrl.take(75_000)

                trySend(UploadProgressState.Uploading(0.14f, "Preparing thumbnail preview..."))
                val thumbnailDataUrl = encodeImageDataUrl(
                    file = copied.file,
                    isVideo = isVideo,
                    maxBytesLength = 210_000,
                    maxDimension = if (isVideo) 540 else 1080,
                )

                val cleanAudioLabel = audioLabel.trim().take(80)
                    .ifBlank { if (isVideo) "Original Audio" else "Photo Post" }
                val cleanAudioTrackId = audioTrackId.trim().take(80)
                val cleanFilterStyle = filterStyle.trim().take(200)
                val cleanFilterTint = filterTint.trim().take(80)

                // PATH A: Photo posts or videos <= 14.5 MB publish directly to Firestore (matching Web app, zero Storage Permission Denied)
                if (!isVideo || meta.sizeBytes <= ZunoDomainRules.MAX_FIRESTORE_VIDEO_BYTES) {
                    val fileBytes = if (isVideo) copied.file.readBytes() else ByteArray(0)
                    val chunkSize = ZunoDomainRules.FIRESTORE_VIDEO_CHUNK_BYTES
                    val chunkCount = if (isVideo) {
                        ((fileBytes.size + chunkSize - 1) / chunkSize).coerceIn(1, ZunoDomainRules.MAX_FIRESTORE_CHUNKS)
                    } else {
                        0
                    }

                    val payload = mutableMapOf<String, Any>(
                        "id" to videoId,
                        "creatorUid" to creator.uid,
                        "creatorName" to creator.displayName.take(80).ifEmpty { "ZUNO Creator" },
                        "creatorAvatar" to cleanAvatar,
                        "title" to title,
                        "caption" to cleanCaption,
                        "thumbnail" to thumbnailDataUrl,
                        "mediaType" to if (isVideo) "video" else "photo",
                        "durationSec" to meta.durationSec.coerceIn(1, 600),
                        "audioLabel" to cleanAudioLabel,
                        "mimeType" to meta.mimeType.take(80).ifBlank { if (isVideo) "video/mp4" else "image/jpeg" },
                        "chunkCount" to chunkCount,
                        "likesCount" to 0L,
                        "viewsCount" to 0L,
                        "commentsCount" to 0L,
                        "isPublic" to true,
                        "createdAt" to FieldValue.serverTimestamp(),
                    )
                    if (cleanAudioTrackId.isNotEmpty()) payload["audioTrackId"] = cleanAudioTrackId
                    if (cleanFilterStyle.isNotEmpty()) payload["filterStyle"] = cleanFilterStyle
                    if (cleanFilterTint.isNotEmpty()) payload["filterTint"] = cleanFilterTint

                    trySend(UploadProgressState.Uploading(0.24f, "Creating ZUNO post record..."))
                    provider.firestore.collection("videos")
                        .document(videoId)
                        .set(payload)
                        .await()
                    createdVideoDocId = videoId

                    if (isVideo && chunkCount > 0) {
                        var uploadedChunks = 0
                        val chunkIndices = (0 until chunkCount).toList()
                        for (batchIndices in chunkIndices.chunked(4)) {
                            coroutineScope {
                                batchIndices.map { idx ->
                                    async(Dispatchers.IO) {
                                        val start = idx * chunkSize
                                        val end = minOf(start + chunkSize, fileBytes.size)
                                        val slice = fileBytes.copyOfRange(start, end)
                                        val chunkDoc = mapOf(
                                            "index" to idx,
                                            "videoId" to videoId,
                                            "creatorUid" to creator.uid,
                                            "data" to Blob.fromBytes(slice),
                                        )
                                        provider.firestore.collection("videos")
                                            .document(videoId)
                                            .collection("chunks")
                                            .document("chunk_$idx")
                                            .set(chunkDoc)
                                            .await()
                                    }
                                }.awaitAll()
                            }
                            uploadedChunks += batchIndices.size
                            val frac = 0.25f + (uploadedChunks.toFloat() / chunkCount.toFloat()) * 0.72f
                            val pct = ((uploadedChunks * 100) / chunkCount).coerceIn(1, 99)
                            trySend(
                                UploadProgressState.Uploading(
                                    fraction = frac.coerceIn(0.25f, 0.97f),
                                    statusText = "Uploading to ZUNO Cloud ($pct%)...",
                                )
                            )
                        }
                    }

                    recordSoundUsage(cleanAudioTrackId, creator)
                    createdVideoDocId = null
                    trySend(UploadProgressState.Uploading(1f, "Published to ZUNO!"))
                    trySend(UploadProgressState.Success(videoId))
                    close()
                    return@launch
                }

                // PATH B: Videos > 14.5 MB -> Firebase Storage
                val ext = when {
                    meta.mimeType.contains("webm", ignoreCase = true) -> "webm"
                    meta.mimeType.contains("quicktime", ignoreCase = true) -> "mov"
                    else -> "mp4"
                }
                val storagePath = "videos/${creator.uid}/$videoId.$ext"
                val mediaRef = provider.storage.reference.child(storagePath)
                val uploadTask = mediaRef.putFile(
                    Uri.fromFile(copied.file),
                    StorageMetadata.Builder().setContentType(meta.mimeType).build()
                )
                uploadTask.addOnProgressListener { snapshot ->
                    val total = snapshot.totalByteCount.coerceAtLeast(1L)
                    val progress = 0.2f + (snapshot.bytesTransferred.toFloat() / total.toFloat()) * 0.7f
                    trySend(
                        UploadProgressState.Uploading(
                            fraction = progress.coerceIn(0.2f, 0.9f),
                            statusText = "Uploading large video (${(progress * 100).toInt()}%)..."
                        )
                    )
                }
                uploadTask.await()
                val downloadUrl = mediaRef.downloadUrl.await().toString().take(2048)

                trySend(UploadProgressState.Uploading(0.95f, "Publishing to ZUNO feed..."))
                val payload = mutableMapOf<String, Any>(
                    "id" to videoId,
                    "creatorUid" to creator.uid,
                    "creatorName" to creator.displayName.take(80).ifEmpty { "ZUNO Creator" },
                    "creatorAvatar" to cleanAvatar,
                    "title" to title,
                    "caption" to cleanCaption,
                    "thumbnail" to thumbnailDataUrl,
                    "mediaType" to "video",
                    "durationSec" to meta.durationSec.coerceIn(1, 600),
                    "audioLabel" to cleanAudioLabel,
                    "mimeType" to meta.mimeType.take(80),
                    "chunkCount" to 0,
                    "videoUrl" to downloadUrl,
                    "storagePath" to storagePath.take(500),
                    "likesCount" to 0L,
                    "viewsCount" to 0L,
                    "commentsCount" to 0L,
                    "isPublic" to true,
                    "createdAt" to FieldValue.serverTimestamp(),
                )
                if (cleanAudioTrackId.isNotEmpty()) payload["audioTrackId"] = cleanAudioTrackId
                if (cleanFilterStyle.isNotEmpty()) payload["filterStyle"] = cleanFilterStyle
                if (cleanFilterTint.isNotEmpty()) payload["filterTint"] = cleanFilterTint

                provider.firestore.collection("videos")
                    .document(videoId)
                    .set(payload)
                    .await()

                recordSoundUsage(cleanAudioTrackId, creator)
                trySend(UploadProgressState.Success(videoId))
                close()
            } catch (e: Exception) {
                val rollbackVideoId = createdVideoDocId
                if (rollbackVideoId != null) {
                    runCatching {
                        provider.firestore.collection("videos").document(rollbackVideoId).delete().await()
                    }
                }
                val friendlyMessage = mapFriendlyUploadError(e)
                trySend(UploadProgressState.Error(friendlyMessage))
                close()
            } finally {
                runCatching { tempCopyFile?.delete() }
            }
        }
        awaitClose { job.cancel() }
    }

    /** Registers built-in ZUNO royalty-free sound usage in the shared catalog. */
    private suspend fun recordSoundUsage(trackId: String, creator: PublicProfile) {
        if (trackId.isBlank()) return
        val track = ZunoCatalog.ROYALTY_FREE_TRACKS.firstOrNull { it.id == trackId } ?: return
        provider.firestore.collection("soundLibrary").document(track.id).set(
            mapOf(
                "soundId" to track.id,
                "title" to track.title,
                "artist" to track.artist,
                "category" to track.category,
                "durationLabel" to track.durationLabel,
                "bpm" to track.bpm,
                "source" to "zuno_royalty_free",
                "lastUsedByUid" to creator.uid,
                "lastUsedByName" to creator.displayName.take(80),
                "usageCount" to FieldValue.increment(1L),
                "updatedAt" to FieldValue.serverTimestamp(),
            ),
            com.google.firebase.firestore.SetOptions.merge(),
        ).await()
    }

    private fun mapFriendlyUploadError(e: Exception): String {
        val raw = e.localizedMessage.orEmpty()
        val isStorageDenied = (e is StorageException && (
            e.errorCode == StorageException.ERROR_NOT_AUTHORIZED ||
                e.errorCode == StorageException.ERROR_NOT_AUTHENTICATED
            )) || raw.contains("does not have permission", ignoreCase = true) ||
            raw.contains("not authorized", ignoreCase = true)

        return when {
            e is SecurityException ->
                "Gallery permission denied. Please grant Photo & Video access in Android Settings and try again."
            isStorageDenied ->
                "Large videos (> 14 MB) require Firebase Storage rules to be published in Firebase Console. Record a shorter clip (15s-60s) or pick a video under 14 MB for instant ZUNO Cloud upload."
            raw.contains("PERMISSION_DENIED", ignoreCase = true) ->
                "Firestore rejected the post payload. Please sign out and sign back in, then retry."
            else -> raw.ifBlank { "Upload failed. Check your connection and tap Retry." }
        }
    }

    private data class CopiedMedia(
        val file: File,
        val mimeType: String,
    )

    private fun copyUriToTempFile(uri: Uri, isVideo: Boolean): CopiedMedia {
        val resolver = context.contentResolver
        val mime = resolver.getType(uri)
            ?: if (isVideo) "video/mp4" else "image/jpeg"
        val ext = when {
            !isVideo -> "jpg"
            mime.contains("webm", ignoreCase = true) -> "webm"
            mime.contains("quicktime", ignoreCase = true) -> "mov"
            else -> "mp4"
        }
        val outFile = File(context.cacheDir, "upload_tmp_${System.currentTimeMillis()}.$ext")
        if (uri.scheme == "file" && !uri.path.isNullOrBlank()) {
            val src = File(uri.path!!)
            if (src.exists() && src.canRead() && src.length() > 0L) {
                src.copyTo(outFile, overwrite = true)
                return CopiedMedia(outFile, mime)
            }
        }
        resolver.openInputStream(uri)?.use { input ->
            FileOutputStream(outFile).use { output ->
                input.copyTo(output, bufferSize = 64 * 1024)
            }
        } ?: throw IllegalStateException("Unable to read selected file from device storage.")

        if (outFile.length() <= 0L) {
            var sizeHint = 0L
            runCatching {
                resolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c ->
                    if (c.moveToFirst()) {
                        val idx = c.getColumnIndex(OpenableColumns.SIZE)
                        if (idx >= 0) sizeHint = c.getLong(idx)
                    }
                }
            }
            if (sizeHint <= 0L) {
                throw IllegalStateException("Selected media file is empty or unreadable.")
            }
        }
        return CopiedMedia(outFile, mime)
    }

    private data class InspectedMedia(
        val sizeBytes: Long,
        val mimeType: String,
        val durationSec: Int,
    )

    private fun inspectLocalFile(file: File, mimeType: String, isVideo: Boolean): InspectedMedia {
        val size = file.length()
        var durationSec = 1
        if (isVideo) {
            val retriever = MediaMetadataRetriever()
            runCatching {
                retriever.setDataSource(file.absolutePath)
                val durMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                    ?.toLongOrNull() ?: 1000L
                durationSec = (durMs / 1000L).toInt().coerceIn(1, 600)
            }
            runCatching { retriever.release() }
        }
        return InspectedMedia(sizeBytes = size, mimeType = mimeType, durationSec = durationSec)
    }

    private suspend fun encodeImageDataUrl(
        file: File,
        isVideo: Boolean,
        maxBytesLength: Int,
        maxDimension: Int,
    ): String = withContext(Dispatchers.IO) {
        val bitmap: Bitmap? = if (isVideo) {
            val retriever = MediaMetadataRetriever()
            val frame = runCatching {
                retriever.setDataSource(file.absolutePath)
                retriever.getFrameAtTime(350_000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
                    ?: retriever.getFrameAtTime(0L, MediaMetadataRetriever.OPTION_CLOSEST)
            }.getOrNull()
            runCatching { retriever.release() }
            frame
        } else {
            runCatching {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(file.absolutePath, bounds)
                var sampleSize = 1
                while (
                    (bounds.outWidth / sampleSize) > maxDimension * 2 ||
                    (bounds.outHeight / sampleSize) > maxDimension * 2
                ) {
                    sampleSize *= 2
                }
                BitmapFactory.Options().apply { inSampleSize = sampleSize }.let { opts ->
                    BitmapFactory.decodeFile(file.absolutePath, opts)
                }
            }.getOrNull()
        }
        if (bitmap == null) return@withContext ""

        val scale = minOf(
            maxDimension.toFloat() / bitmap.width.coerceAtLeast(1),
            maxDimension.toFloat() / bitmap.height.coerceAtLeast(1),
            1f,
        )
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

        val qualities = listOf(80, 66, 52, 40)
        repeat(4) { pass ->
            for (q in qualities) {
                val bytes = ByteArrayOutputStream().use { baos ->
                    current.compress(Bitmap.CompressFormat.JPEG, q, baos)
                    baos.toByteArray()
                }
                val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
                if (dataUrl.length <= maxBytesLength) {
                    return@withContext dataUrl
                }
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

        val lastBytes = ByteArrayOutputStream().use { baos ->
            current.compress(Bitmap.CompressFormat.JPEG, 32, baos)
            baos.toByteArray()
        }
        val finalUrl = "data:image/jpeg;base64," + Base64.encodeToString(lastBytes, Base64.NO_WRAP)
        if (finalUrl.length <= maxBytesLength) finalUrl else ""
    }
}

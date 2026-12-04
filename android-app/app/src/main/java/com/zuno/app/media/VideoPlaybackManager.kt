package com.zuno.app.media

import android.content.Context
import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionParameters
import androidx.media3.exoplayer.ExoPlayer
import com.google.firebase.firestore.FirebaseFirestore
import com.zuno.app.core.model.PlaybackSource
import com.zuno.app.core.model.VideoPost
import com.zuno.app.core.model.ZunoDomainRules
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

data class ActivePlaybackState(
    val activeVideoId: String? = null,
    val isBuffering: Boolean = false,
    val isPlaying: Boolean = false,
    val isPausedByUser: Boolean = false,
    val errorMessage: String? = null,
    val isPhotoPost: Boolean = false,
    val hasFirstFrame: Boolean = false,
)

class VideoPlaybackManager(
    private val context: Context,
    private val firestoreProvider: () -> FirebaseFirestore?,
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var loadJob: Job? = null
    private var currentVideo: VideoPost? = null
    private var player: ExoPlayer? = null
    private var dataSaverEnabled: Boolean = false

    private val _state = MutableStateFlow(ActivePlaybackState())
    val state: StateFlow<ActivePlaybackState> = _state.asStateFlow()

    private val playerListener = object : Player.Listener {
        override fun onPlaybackStateChanged(playbackState: Int) {
            val buffering = playbackState == Player.STATE_BUFFERING
            _state.value = _state.value.copy(
                isBuffering = buffering,
                errorMessage = if (playbackState == Player.STATE_READY) null else _state.value.errorMessage
            )
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            _state.value = _state.value.copy(
                isPlaying = isPlaying,
                hasFirstFrame = if (isPlaying) true else _state.value.hasFirstFrame,
            )
        }

        override fun onRenderedFirstFrame() {
            _state.value = _state.value.copy(hasFirstFrame = true, isBuffering = false)
        }

        override fun onPlayerError(error: PlaybackException) {
            val failedVideo = currentVideo
            if (failedVideo != null && failedVideo.chunkCount > 0 && failedVideo.videoUrl.isBlank()) {
                val cacheDir = File(context.cacheDir, "zuno_chunks")
                listOf("mp4", "mov", "webm").forEach { ext ->
                    runCatching { File(cacheDir, "${failedVideo.id}.$ext").delete() }
                }
            }
            _state.value = _state.value.copy(
                isBuffering = false,
                isPlaying = false,
                errorMessage = error.localizedMessage ?: "Network slow or video failed to load. Tap Retry."
            )
        }
    }

    fun getOrCreatePlayer(): ExoPlayer {
        val existing = player
        if (existing != null) return existing
        return ExoPlayer.Builder(context).build().apply {
            repeatMode = Player.REPEAT_MODE_ONE
            volume = 1f
            if (dataSaverEnabled) {
                trackSelectionParameters = trackSelectionParameters.buildUpon().setMaxVideoSizeSd().build()
            }
            addListener(playerListener)
            player = this
        }
    }

    fun bindActiveVideo(video: VideoPost?) {
        if (video == null) {
            pause()
            currentVideo = null
            _state.value = ActivePlaybackState()
            return
        }
        if (currentVideo?.id == video.id && _state.value.errorMessage == null) {
            resumeIfReady()
            return
        }

        currentVideo = video
        loadJob?.cancel()

        val source = ZunoDomainRules.resolveVideoPlaybackSource(video)
        if (source is PlaybackSource.PhotoOnly) {
            player?.stop()
            player?.clearMediaItems()
            _state.value = ActivePlaybackState(
                activeVideoId = video.id,
                isBuffering = false,
                isPlaying = false,
                isPhotoPost = true,
                hasFirstFrame = true,
            )
            return
        }

        val exo = getOrCreatePlayer()
        exo.stop()
        exo.clearMediaItems()
        _state.value = ActivePlaybackState(
            activeVideoId = video.id,
            isBuffering = true,
            isPlaying = false,
            isPausedByUser = false,
            errorMessage = null,
            isPhotoPost = false,
            hasFirstFrame = false,
        )

        loadJob = scope.launch {
            try {
                val uri = when (source) {
                    is PlaybackSource.RemoteUrl -> Uri.parse(source.url)
                    is PlaybackSource.LegacyFirestoreChunks -> resolveLegacyChunksToFileUri(
                        videoId = source.videoId,
                        expectedChunkCount = source.chunkCount,
                        mimeType = source.mimeType
                    )
                    is PlaybackSource.PhotoOnly -> null
                }
                if (currentVideo?.id != video.id || uri == null) return@launch

                exo.setMediaItem(MediaItem.fromUri(uri))
                exo.prepare()
                exo.playWhenReady = true
            } catch (e: Exception) {
                if (currentVideo?.id == video.id) {
                    _state.value = _state.value.copy(
                        isBuffering = false,
                        isPlaying = false,
                        errorMessage = e.localizedMessage ?: "Video stream failed. Check internet and tap Retry."
                    )
                }
            }
        }
    }

    fun setDataSaverEnabled(enabled: Boolean) {
        dataSaverEnabled = enabled
        val exo = player ?: return
        val builder = exo.trackSelectionParameters.buildUpon()
        exo.trackSelectionParameters = if (enabled) {
            builder.setMaxVideoSizeSd().build()
        } else {
            builder.setMaxVideoSize(Int.MAX_VALUE, Int.MAX_VALUE).build()
        }
    }

    fun retry() {
        val target = currentVideo ?: return
        currentVideo = null
        bindActiveVideo(target)
    }

    fun togglePlayPause() {
        val exo = player ?: return
        if (exo.isPlaying) {
            exo.pause()
            _state.value = _state.value.copy(isPausedByUser = true)
        } else {
            exo.play()
            _state.value = _state.value.copy(isPausedByUser = false)
        }
    }

    fun pause() {
        player?.pause()
    }

    fun resumeIfReady() {
        if (!_state.value.isPausedByUser && !_state.value.isPhotoPost) {
            player?.play()
        }
    }

    fun getCachedVideoStats(): Pair<Int, Long> {
        val cacheDir = File(context.cacheDir, "zuno_chunks")
        if (!cacheDir.exists()) return 0 to 0L
        val files = cacheDir.listFiles().orEmpty()
        return files.size to files.sumOf { it.length() }
    }

    fun clearVideoCache(): Int {
        val cacheDir = File(context.cacheDir, "zuno_chunks")
        if (!cacheDir.exists()) return 0
        val files = cacheDir.listFiles().orEmpty()
        var deleted = 0
        files.forEach { file ->
            if (file.delete()) deleted++
        }
        return deleted
    }

    fun release() {
        loadJob?.cancel()
        player?.removeListener(playerListener)
        player?.release()
        player = null
        currentVideo = null
        _state.value = ActivePlaybackState()
    }

    private suspend fun resolveLegacyChunksToFileUri(
        videoId: String,
        expectedChunkCount: Int,
        mimeType: String,
    ): Uri = withContext(Dispatchers.IO) {
        val cacheDir = File(context.cacheDir, "zuno_chunks").apply { mkdirs() }
        val ext = when {
            mimeType.contains("mp4", ignoreCase = true) -> "mp4"
            mimeType.contains("quicktime", ignoreCase = true) -> "mov"
            else -> "webm"
        }
        val cachedFile = File(cacheDir, "${videoId}.$ext")
        if (cachedFile.exists() && cachedFile.length() > 0L) {
            return@withContext Uri.fromFile(cachedFile)
        }

        val firestore = firestoreProvider()
            ?: throw IllegalStateException("Firebase Firestore is not configured.")

        var snapshot = firestore.collection("videos")
            .document(videoId)
            .collection("chunks")
            .whereEqualTo("videoId", videoId)
            .get()
            .await()

        var attempts = 0
        while (attempts < 4 && (snapshot.isEmpty || snapshot.size() < expectedChunkCount)) {
            delay(850L)
            snapshot = firestore.collection("videos")
                .document(videoId)
                .collection("chunks")
                .whereEqualTo("videoId", videoId)
                .get()
                .await()
            attempts++
        }

        if (snapshot.isEmpty || (expectedChunkCount > 0 && snapshot.size() < expectedChunkCount)) {
            throw IllegalStateException(
                "Video stream incomplete (${snapshot.size()}/$expectedChunkCount chunks). Tap Retry."
            )
        }

        val sortedChunks = snapshot.documents.sortedBy {
            (it.get("index") as? Number)?.toLong() ?: 0L
        }

        val tempFile = File(cacheDir, "${videoId}.$ext.tmp")
        FileOutputStream(tempFile).use { out ->
            for (doc in sortedChunks) {
                val blob = doc.getBlob("data") ?: continue
                out.write(blob.toBytes())
            }
            out.flush()
        }
        if (tempFile.length() == 0L) {
            tempFile.delete()
            throw IllegalStateException("Video binary stream is empty.")
        }
        tempFile.renameTo(cachedFile)
        Uri.fromFile(cachedFile)
    }
}

package com.zuno.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.OpenableColumns
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.camera.view.PreviewView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Face
import androidx.compose.material.icons.filled.FlashOff
import androidx.compose.material.icons.filled.FlashOn
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.TextFields
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import com.zuno.app.core.model.DuetSourceInfo
import com.zuno.app.core.model.RoyaltyFreeTrack
import com.zuno.app.core.model.ZunoCatalog
import com.zuno.app.core.theme.BorderSlate
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.ElevatedNavy
import com.zuno.app.core.theme.EmeraldOk
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.RoseAlert
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.core.theme.VioletAccent
import com.zuno.app.data.repository.UploadProgressState
import com.zuno.app.media.ZunoAudioEngine
import com.zuno.app.ui.components.ZunoMediaImage
import com.zuno.app.ui.components.buildFilterColorFilter
import kotlinx.coroutines.delay
import java.io.File
import java.util.Locale

@androidx.annotation.OptIn(UnstableApi::class)
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreateUploadScreen(
    uploadState: UploadProgressState,
    duetSource: DuetSourceInfo?,
    audioEngine: ZunoAudioEngine,
    defaultAutoCaptions: Boolean,
    onClearDuet: () -> Unit,
    onUpload: (
        mediaUri: Uri,
        isVideo: Boolean,
        caption: String,
        audioLabel: String,
        audioTrackId: String,
        filterStyle: String,
        filterTint: String,
    ) -> Unit,
    onResetUploadState: () -> Unit,
    onUploadCompleted: () -> Unit,
    onNotify: (String) -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    // Studio state (parity with Web CreateScreen.tsx)
    var step by remember { mutableStateOf("studio") } // "studio" | "edit" | "post"
    var captureMode by remember { mutableStateOf("15s") } // "10m" | "60s" | "15s" | "Photo" | "Text"
    var speedOption by remember { mutableStateOf("1x") } // "0.5x" | "1x" | "2x" | "3x"
    var timerSec by remember { mutableIntStateOf(0) } // 0, 3, 10
    var countdownRemaining by remember { mutableIntStateOf(0) }
    var flashOn by remember { mutableStateOf(false) }
    var beautyOn by remember { mutableStateOf(false) }
    var selectedFilter by remember { mutableStateOf(ZunoCatalog.CAMERA_FILTERS.first()) }
    var filterCategory by remember { mutableStateOf("All") }
    var filterIntensity by remember { mutableFloatStateOf(1f) }
    var selectedEffect by remember { mutableStateOf("None") }

    // Audio / Music state
    var selectedTrack by remember { mutableStateOf<RoyaltyFreeTrack?>(null) }
    var customAudioLabel by remember { mutableStateOf("") }
    var customAudioUri by remember { mutableStateOf<Uri?>(null) }
    var previewingMusicId by remember { mutableStateOf<String?>(null) }
    var musicVolume by remember { mutableFloatStateOf(0.45f) }
    var showMusicSheet by remember { mutableStateOf(false) }
    var showFilterPanel by remember { mutableStateOf(false) }
    var showEffectPanel by remember { mutableStateOf(false) }
    var showTextPanel by remember { mutableStateOf(false) }

    // Overlay text
    var overlayText by remember { mutableStateOf("") }
    var overlayColor by remember { mutableStateOf(NeonCyan) }

    // Recorded / Picked media
    var selectedUri by remember { mutableStateOf<Uri?>(null) }
    var isVideo by remember { mutableStateOf(true) }
    var caption by remember { mutableStateOf("") }
    var includeAutoCaptions by remember(defaultAutoCaptions) { mutableStateOf(defaultAutoCaptions) }

    // CameraX state
    var isCameraOpen by remember { mutableStateOf(false) }
    var useFrontCamera by remember { mutableStateOf(false) }
    var isRecording by remember { mutableStateOf(false) }
    var recElapsedSec by remember { mutableIntStateOf(0) }
    var activeRecording by remember { mutableStateOf<Recording?>(null) }
    var videoCapture by remember { mutableStateOf<VideoCapture<Recorder>?>(null) }
    var imageCapture by remember { mutableStateOf<ImageCapture?>(null) }
    var boundCamera by remember { mutableStateOf<Camera?>(null) }

    val maxModeSec = when (captureMode) {
        "10m" -> 600
        "60s" -> 60
        else -> 15
    }

    val effectiveAudioLabel = remember(selectedTrack, customAudioLabel, duetSource, isVideo) {
        when {
            customAudioLabel.isNotBlank() -> customAudioLabel
            selectedTrack != null -> "${selectedTrack!!.title} · Royalty-Free"
            duetSource != null -> "Duet · ${duetSource.creatorName}"
            isVideo -> "Original Audio"
            else -> "Photo Post"
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        val camOk = perms[Manifest.permission.CAMERA] == true
        if (camOk) {
            isCameraOpen = true
        } else {
            onNotify("Camera permission is needed to record video or take photos.")
        }
    }

    // Open the camera immediately when the Create tab is entered.
    LaunchedEffect(Unit) {
        val cameraGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED
        if (cameraGranted) {
            isCameraOpen = true
        } else {
            cameraPermissionLauncher.launch(
                arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
            )
        }
    }

    val mediaPickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            val mime = context.contentResolver.getType(uri) ?: ""
            isVideo = !mime.startsWith("image/")
            selectedUri = uri
            isCameraOpen = false
            step = "edit"
            onResetUploadState()
        }
    }

    val audioPickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            var name = "Device Audio"
            runCatching {
                context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                    if (c.moveToFirst()) {
                        val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        if (idx >= 0) name = c.getString(idx)?.substringBeforeLast(".") ?: name
                    }
                }
            }
            customAudioUri = uri
            customAudioLabel = name.take(60)
            selectedTrack = null
            audioEngine.startCustomUri(uri, musicVolume)
            previewingMusicId = "custom"
            onNotify("Selected audio: $customAudioLabel")
        }
    }

    // Recording timer & auto-stop at captureMode max
    LaunchedEffect(isRecording) {
        if (isRecording) {
            recElapsedSec = 0
            while (isRecording && recElapsedSec < maxModeSec) {
                delay(1000L)
                recElapsedSec++
            }
            if (isRecording && recElapsedSec >= maxModeSec) {
                activeRecording?.stop()
            }
        }
    }

    // Countdown launcher before record or photo snap
    fun startCameraRecordingNow() {
        if (captureMode == "Photo") {
            val imgCap = imageCapture ?: run {
                onNotify("Camera is initializing. Please wait a moment and try again.")
                return
            }
            val outPhoto = File(context.cacheDir, "zuno_photo_${System.currentTimeMillis()}.jpg")
            val photoOutputOptions = ImageCapture.OutputFileOptions.Builder(outPhoto).build()
            imgCap.flashMode = if (flashOn) ImageCapture.FLASH_MODE_ON else ImageCapture.FLASH_MODE_OFF
            imgCap.takePicture(
                photoOutputOptions,
                ContextCompat.getMainExecutor(context),
                object : ImageCapture.OnImageSavedCallback {
                    override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
                        selectedUri = Uri.fromFile(outPhoto)
                        isVideo = false
                        isCameraOpen = false
                        step = "edit"
                    }

                    override fun onError(exception: ImageCaptureException) {
                        onNotify(exception.localizedMessage ?: "Photo capture failed. Please retry.")
                    }
                }
            )
            return
        }

        val capture = videoCapture ?: return
        val outFile = File(context.cacheDir, "zuno_rec_${System.currentTimeMillis()}.mp4")
        val outputOptions = FileOutputOptions.Builder(outFile).build()
        val hasAudio = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        val pending = capture.output.prepareRecording(context, outputOptions)
            .let { if (hasAudio) it.withAudioEnabled() else it }

        isRecording = true
        activeRecording = pending.start(ContextCompat.getMainExecutor(context)) { event ->
            if (event is VideoRecordEvent.Finalize) {
                isRecording = false
                if (!event.hasError()) {
                    selectedUri = Uri.fromFile(outFile)
                    isVideo = true
                    isCameraOpen = false
                    step = "edit"
                } else {
                    onNotify("Recording failed cleanly. Tap Start Recording to retry.")
                }
            }
        }
    }

    LaunchedEffect(countdownRemaining) {
        if (countdownRemaining > 0) {
            delay(1000L)
            val next = countdownRemaining - 1
            countdownRemaining = next
            if (next == 0) {
                startCameraRecordingNow()
            }
        }
    }

    LaunchedEffect(uploadState) {
        if (uploadState is UploadProgressState.Success) {
            audioEngine.stop()
            previewingMusicId = null
            selectedUri = null
            caption = ""
            step = "studio"
            onResetUploadState()
            onUploadCompleted()
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            audioEngine.stop()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding()
            .then(if (isCameraOpen) Modifier else Modifier.verticalScroll(rememberScrollState()))
            .padding(if (isCameraOpen) 0.dp else 16.dp),
    ) {
        // Header + 3-Step Indicator
        if (!isCameraOpen) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text(
                    text = "Create",
                    style = MaterialTheme.typography.headlineSmall,
                    color = TextPrimary,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = "Record • Edit • Share",
                    style = MaterialTheme.typography.bodySmall,
                    color = NeonCyan,
                )
            }
            if (selectedUri != null) {
                Surface(
                    color = CardSurface,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.clickable {
                        step = when (step) {
                            "edit" -> "post"
                            "post" -> "edit"
                            else -> "edit"
                        }
                    },
                ) {
                    Text(
                        text = if (step == "post") "← Edit" else "Next →",
                        color = NeonCyan,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.labelLarge,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                    )
                }
            }
        }

        }
        if (step == "post") {
            var postTitle by remember { mutableStateOf("") }
            var postDescription by remember { mutableStateOf(caption) }
            var postHashtags by remember { mutableStateOf("") }
            var postLocation by remember { mutableStateOf("") }
            var postVisibility by remember { mutableStateOf("Everyone") }
            var showPostOptions by remember { mutableStateOf(false) }
            var allowComments by remember { mutableStateOf(true) }
            var allowDuet by remember { mutableStateOf(true) }
            var allowDownload by remember { mutableStateOf(false) }

            Text("Add description...", color = TextMuted, style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = postTitle, onValueChange = { postTitle = it.take(100) },
                label = { Text("Title") }, placeholder = { Text("Write a title for your video") },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
            )
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedTextField(
                value = postDescription, onValueChange = { postDescription = it.take(500) },
                label = { Text("Description") }, placeholder = { Text("Tell everyone about your video...") },
                modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 5,
                colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
            )
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = postHashtags, onValueChange = { postHashtags = it.take(250) },
                label = { Text("Hashtags") }, placeholder = { Text("#ZUNO #ForYou") },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("#ZUNO", "#ForYou", "#Video").forEach { tag ->
                    Surface(color = CardSurface, shape = RoundedCornerShape(9.dp), modifier = Modifier.clickable {
                        if (!postHashtags.contains(tag)) postHashtags = (postHashtags + " " + tag).trim()
                    }) {
                        Text(tag, color = NeonCyan, modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = postLocation, onValueChange = { postLocation = it.take(100) },
                label = { Text("Location") }, placeholder = { Text("Add location (optional)") },
                modifier = Modifier.fillMaxWidth(), singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
            )
            Spacer(modifier = Modifier.height(10.dp))
            Text("Who can view this post", color = TextPrimary, fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Everyone", "Friends", "Only me").forEach { choice ->
                    Surface(color = if (postVisibility == choice) NeonCyan else CardSurface, shape = RoundedCornerShape(10.dp), modifier = Modifier.clickable { postVisibility = choice }) {
                        Text(choice, color = if (postVisibility == choice) MidnightAbyss else TextPrimary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp), fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Surface(color = CardSurface, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().clickable { showPostOptions = !showPostOptions }) {
                Row(modifier = Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("More options", color = TextPrimary, fontWeight = FontWeight.SemiBold)
                    Text(if (showPostOptions) "⌃" else "›", color = NeonCyan)
                }
            }
            if (showPostOptions) {
                Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Allow comments", color = TextPrimary)
                        Switch(checked = allowComments, onCheckedChange = { allowComments = it })
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Allow Duet", color = TextPrimary)
                        Switch(checked = allowDuet, onCheckedChange = { allowDuet = it })
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Allow downloads", color = TextPrimary)
                        Switch(checked = allowDownload, onCheckedChange = { allowDownload = it })
                    }
                }
            }
            Spacer(modifier = Modifier.height(14.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(onClick = {
                    context.getSharedPreferences("zuno_post_drafts", android.content.Context.MODE_PRIVATE).edit()
                        .putString("title", postTitle).putString("description", postDescription)
                        .putString("hashtags", postHashtags).putString("location", postLocation).apply()
                    onNotify("Draft saved on this device.")
                }, modifier = Modifier.weight(1f)) { Text("Drafts") }
                Button(
                    onClick = {
                        caption = listOf(postTitle, postDescription, postHashtags).filter { it.isNotBlank() }.joinToString("\n")
                        selectedUri?.let { uri ->
                            val tintHex = if (selectedFilter.tintArgb != 0x00000000L) String.format(Locale.US, "#%08X", selectedFilter.tintArgb) else ""
                            onUpload(uri, isVideo, caption, effectiveAudioLabel, selectedTrack?.id.orEmpty(), selectedFilter.id, tintHex)
                        }
                    },
                    enabled = selectedUri != null && uploadState !is UploadProgressState.Uploading,
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = NeonPink, contentColor = Color.White),
                ) { Text("Post", fontWeight = FontWeight.Bold) }
            }
        } else {
        // Duet Source Banner if active
        if (!isCameraOpen && duetSource != null) {
            Spacer(modifier = Modifier.height(10.dp))
            Surface(
                color = VioletAccent.copy(alpha = 0.16f),
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, VioletAccent),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    ZunoMediaImage(
                        source = duetSource.thumbnail,
                        contentDescription = duetSource.creatorName,
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(8.dp)),
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Duet with ${duetSource.creatorName}", color = TextPrimary, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelLarge)
                        Text(duetSource.caption.ifBlank { duetSource.audioLabel }, color = TextMuted, style = MaterialTheme.typography.labelSmall, maxLines = 1)
                    }
                    IconButton(onClick = onClearDuet) {
                        Icon(Icons.Filled.Close, contentDescription = "Clear Duet", tint = TextMuted)
                    }
                }
            }
        }

        if (!isCameraOpen) {
        Spacer(modifier = Modifier.height(12.dp))

        // Capture mode row (TikTok-style duration and content modes)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            listOf("10m", "60s", "15s", "Photo", "Text").forEach { m ->
                val active = captureMode == m
                Surface(
                    color = if (active) NeonCyan else CardSurface,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .weight(1f)
                        .clickable {
                            captureMode = m
                            if (m == "Text") {
                                showTextPanel = true
                                isVideo = true
                            } else if (selectedUri == null) {
                                isVideo = m != "Photo"
                            }
                        },
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(vertical = 8.dp)) {
                        Text(
                            text = m,
                            color = if (active) MidnightAbyss else TextPrimary,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.labelMedium,
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // Music Pill Bar
        Surface(
            color = CardSurface,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, if (selectedTrack != null || customAudioUri != null) NeonCyan else BorderSlate),
            modifier = Modifier
                .fillMaxWidth()
                .clickable { showMusicSheet = true },
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(Icons.Filled.MusicNote, contentDescription = null, tint = NeonPink)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (selectedTrack != null || customAudioLabel.isNotBlank()) effectiveAudioLabel else "Add Sound (18 Tracks + Device Audio)",
                        color = TextPrimary,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                    )
                }
                if (selectedTrack != null || customAudioUri != null) {
                    IconButton(
                        onClick = {
                            selectedTrack = null
                            customAudioUri = null
                            customAudioLabel = ""
                            audioEngine.stop()
                            previewingMusicId = null
                        },
                        modifier = Modifier.size(28.dp),
                    ) {
                        Icon(Icons.Filled.Close, contentDescription = "Remove Sound", tint = TextMuted, modifier = Modifier.size(16.dp))
                    }
                }
            }
        }

        }
        Spacer(modifier = Modifier.height(12.dp))

        // Main Viewport: CameraX OR Media Preview OR Empty Studio
        val effectBorderColor = when (selectedEffect) {
            "Neon Edge" -> NeonCyan
            "Violet Aura" -> VioletAccent
            else -> BorderSlate
        }
        val tintColor = Color(selectedFilter.tintArgb)

        if (isCameraOpen) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .then(if (isCameraOpen) Modifier.weight(1f) else Modifier.aspectRatio(9f / 14f))
                    .clip(if (isCameraOpen) RoundedCornerShape(0.dp) else RoundedCornerShape(20.dp))
                    .border(if (selectedEffect == "Neon Edge") 3.dp else 1.5.dp, effectBorderColor, RoundedCornerShape(20.dp)),
            ) {
                val previewView = remember { PreviewView(context) }

                DisposableEffect(useFrontCamera) {
                    val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
                    val executor = ContextCompat.getMainExecutor(context)
                    cameraProviderFuture.addListener({
                        runCatching {
                            val cameraProvider = cameraProviderFuture.get()
                            val preview = Preview.Builder().build().apply {
                                surfaceProvider = previewView.surfaceProvider
                            }
                            // Use SD (480p) so 15s-60s recordings stay <= 14 MB for instant Firestore cloud upload!
                            val recorder = Recorder.Builder()
                                .setQualitySelector(QualitySelector.from(Quality.SD))
                                .build()
                            val capture = VideoCapture.withOutput(recorder)
                            val imgCap = ImageCapture.Builder()
                                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                                .setFlashMode(if (flashOn) ImageCapture.FLASH_MODE_ON else ImageCapture.FLASH_MODE_OFF)
                                .build()
                            videoCapture = capture
                            imageCapture = imgCap
                            val selector = if (useFrontCamera) {
                                CameraSelector.DEFAULT_FRONT_CAMERA
                            } else {
                                CameraSelector.DEFAULT_BACK_CAMERA
                            }
                            cameraProvider.unbindAll()
                            boundCamera = cameraProvider.bindToLifecycle(
                                lifecycleOwner,
                                selector,
                                preview,
                                capture,
                                imgCap,
                            )
                        }
                    }, executor)
                    onDispose {
                        runCatching { activeRecording?.stop() }
                        runCatching { boundCamera?.cameraControl?.enableTorch(false) }
                        boundCamera = null
                        imageCapture = null
                        videoCapture = null
                    }
                }

                LaunchedEffect(flashOn, boundCamera, imageCapture, captureMode) {
                    imageCapture?.flashMode = if (flashOn) ImageCapture.FLASH_MODE_ON else ImageCapture.FLASH_MODE_OFF
                    val cam = boundCamera
                    if (cam != null && cam.cameraInfo.hasFlashUnit()) {
                        cam.cameraControl.enableTorch(flashOn && captureMode != "Photo")
                    }
                }

                AndroidView(
                    factory = { previewView },
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer {
                            if (selectedEffect == "Mirror") scaleX = -1f
                        },
                )

                // Real-time filter/beauty/flash overlay
                if (selectedFilter.tintArgb != 0x00000000L) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(tintColor.copy(alpha = 0.25f * filterIntensity)),
                    )
                }
                if (beautyOn) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color(0x18FFE4E6)),
                    )
                }
                if (flashOn) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.White.copy(alpha = 0.14f)),
                    )
                }
                if (selectedEffect == "Vignette" || selectedEffect == "Cinematic") {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.radialGradient(
                                    listOf(Color.Transparent, MidnightAbyss.copy(alpha = 0.65f))
                                )
                            ),
                    )
                }

                // Overlay Text on Camera
                if (overlayText.isNotBlank()) {
                    Surface(
                        color = MidnightAbyss.copy(alpha = 0.68f),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .align(Alignment.Center)
                            .padding(16.dp),
                    ) {
                        Text(
                            text = overlayText,
                            color = overlayColor,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }

                // Recording countdown overlay
                if (countdownRemaining > 0) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(MidnightAbyss.copy(alpha = 0.45f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = countdownRemaining.toString(),
                            color = NeonCyan,
                            style = MaterialTheme.typography.displayLarge,
                            fontWeight = FontWeight.ExtraBold,
                        )
                    }
                }

                // Top Camera Controls
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(
                        onClick = {
                            activeRecording?.stop()
                            isRecording = false
                            isCameraOpen = false
                        },
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(MidnightAbyss.copy(alpha = 0.6f)),
                    ) {
                        Icon(Icons.Filled.Close, contentDescription = "Close Camera", tint = TextPrimary)
                    }
                    if (isRecording) {
                        Surface(color = RoseAlert, shape = RoundedCornerShape(10.dp)) {
                            Text(
                                text = "● ${recElapsedSec}s / ${maxModeSec}s",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.labelMedium,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            )
                        }
                    } else {
                        Surface(
                            color = MidnightAbyss.copy(alpha = 0.72f),
                            shape = RoundedCornerShape(24.dp),
                            modifier = Modifier.clickable { showMusicSheet = true },
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(Icons.Filled.MusicNote, contentDescription = null, tint = Color.White)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (selectedTrack != null || customAudioLabel.isNotBlank()) effectiveAudioLabel else "Add sound",
                                    color = Color.White,
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }
                    IconButton(
                        onClick = { if (!isRecording) useFrontCamera = !useFrontCamera },
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(MidnightAbyss.copy(alpha = 0.6f)),
                    ) {
                        Icon(Icons.Filled.Cameraswitch, contentDescription = "Switch Camera", tint = NeonCyan)
                    }
                }

                // Right-Side Studio Tool Rail (Flash, Timer, Speed, Beauty, Filters, Effects, Text)
                Column(
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .padding(end = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    StudioToolButton(
                        icon = if (flashOn) Icons.Filled.FlashOn else Icons.Filled.FlashOff,
                        label = "Flash",
                        active = flashOn,
                        onClick = { flashOn = !flashOn },
                    )
                    StudioToolButton(
                        icon = Icons.Filled.Timer,
                        label = "${timerSec}s",
                        active = timerSec > 0,
                        onClick = { timerSec = when (timerSec) { 0 -> 3; 3 -> 10; else -> 0 } },
                    )
                    StudioToolButton(
                        icon = Icons.Filled.Speed,
                        label = speedOption,
                        active = speedOption != "1x",
                        onClick = {
                            speedOption = when (speedOption) {
                                "1x" -> "2x"
                                "2x" -> "3x"
                                "3x" -> "0.5x"
                                else -> "1x"
                            }
                        },
                    )
                    StudioToolButton(
                        icon = Icons.Filled.Face,
                        label = "Retouch",
                        active = beautyOn,
                        onClick = { beautyOn = !beautyOn },
                    )
                    StudioToolButton(
                        icon = Icons.Filled.Tune,
                        label = "Filters",
                        active = showFilterPanel || selectedFilter.id != "normal",
                        onClick = {
                            showFilterPanel = !showFilterPanel
                            showEffectPanel = false
                            showTextPanel = false
                        },
                    )
                    StudioToolButton(
                        icon = Icons.Filled.AutoAwesome,
                        label = "Effects",
                        active = showEffectPanel || selectedEffect != "None",
                        onClick = {
                            showEffectPanel = !showEffectPanel
                            showFilterPanel = false
                            showTextPanel = false
                        },
                    )
                    StudioToolButton(
                        icon = Icons.Filled.TextFields,
                        label = "Text",
                        active = showTextPanel || overlayText.isNotBlank(),
                        onClick = {
                            showTextPanel = !showTextPanel
                            showFilterPanel = false
                            showEffectPanel = false
                        },
                    )
                }

                // TikTok-style bottom capture controls: gallery, duration/mode selector, shutter.
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .padding(horizontal = 18.dp, vertical = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(
                        onClick = { mediaPickerLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)) },
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(MidnightAbyss.copy(alpha = 0.62f)),
                    ) {
                        Icon(Icons.Filled.PhotoLibrary, contentDescription = "Gallery", tint = Color.White)
                    }
                    Box(
                        modifier = Modifier
                            .size(78.dp)
                            .clip(CircleShape)
                            .border(5.dp, Color.White, CircleShape)
                            .padding(5.dp)
                            .clip(CircleShape)
                            .background(if (isRecording) RoseAlert else NeonPink)
                            .clickable {
                                if (isRecording) {
                                    activeRecording?.stop()
                                    activeRecording = null
                                    isRecording = false
                                } else if (timerSec > 0) {
                                    countdownRemaining = timerSec
                                } else {
                                    startCameraRecordingNow()
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (isRecording) {
                            Box(
                                modifier = Modifier
                                    .size(25.dp)
                                    .clip(RoundedCornerShape(5.dp))
                                    .background(Color.White),
                            )
                        } else if (captureMode == "Photo") {
                            Icon(Icons.Filled.Videocam, contentDescription = "Take photo", tint = Color.White, modifier = Modifier.size(30.dp))
                        }
                    }
                    IconButton(
                        onClick = { mediaPickerLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(MidnightAbyss.copy(alpha = 0.62f)),
                    ) {
                        Icon(Icons.Filled.PhotoLibrary, contentDescription = "Photos", tint = Color.White)
                    }
                }
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 104.dp)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    listOf("10m", "60s", "15s", "Photo", "Text").forEach { mode ->
                        val active = captureMode == mode
                        Text(
                            text = mode.uppercase(),
                            color = if (active) Color.White else Color.White.copy(alpha = 0.72f),
                            fontWeight = if (active) FontWeight.ExtraBold else FontWeight.SemiBold,
                            style = MaterialTheme.typography.labelLarge,
                            modifier = Modifier
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (active) Color.White.copy(alpha = 0.18f) else Color.Transparent)
                                .clickable {
                                    captureMode = mode
                                    if (mode == "Text") {
                                        showTextPanel = true
                                        showFilterPanel = false
                                        showEffectPanel = false
                                        isVideo = true
                                    } else if (selectedUri == null) {
                                        isVideo = mode != "Photo"
                                    }
                                }
                                .padding(horizontal = 8.dp, vertical = 6.dp),
                        )
                    }
                }
            }
        } else if (selectedUri != null) {
            val uri = selectedUri!!
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(9f / 13f)
                    .clip(RoundedCornerShape(20.dp))
                    .border(if (selectedEffect == "Neon Edge") 3.dp else 1.dp, effectBorderColor, RoundedCornerShape(20.dp))
                    .background(CardSurface),
            ) {
                if (isVideo) {
                    val previewPlayer = remember(uri) {
                        ExoPlayer.Builder(context).build().apply {
                            setMediaItem(MediaItem.fromUri(uri))
                            repeatMode = Player.REPEAT_MODE_ONE
                            prepare()
                            playWhenReady = true
                        }
                    }
                    LaunchedEffect(previewPlayer, speedOption) {
                        val speed = when (speedOption) {
                            "0.5x" -> 0.5f
                            "2x" -> 2.0f
                            "3x" -> 3.0f
                            else -> 1.0f
                        }
                        previewPlayer.setPlaybackSpeed(speed)
                    }
                    DisposableEffect(previewPlayer) {
                        onDispose { previewPlayer.release() }
                    }
                    AndroidView(
                        factory = { ctx ->
                            PlayerView(ctx).apply {
                                useController = true
                                layoutParams = FrameLayout.LayoutParams(
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                )
                                player = previewPlayer
                            }
                        },
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer {
                                if (selectedEffect == "Mirror") scaleX = -1f
                            },
                    )
                } else {
                    AsyncImage(
                        model = uri,
                        contentDescription = "Selected Photo",
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer {
                                if (selectedEffect == "Mirror") scaleX = -1f
                            },
                        contentScale = ContentScale.Crop,
                        colorFilter = buildFilterColorFilter(selectedFilter.id),
                    )
                }

                if (selectedFilter.tintArgb != 0x00000000L) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(tintColor.copy(alpha = 0.25f * filterIntensity)),
                    )
                }
                if (overlayText.isNotBlank()) {
                    Surface(
                        color = MidnightAbyss.copy(alpha = 0.72f),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .align(Alignment.Center)
                            .padding(16.dp),
                    ) {
                        Text(
                            text = overlayText,
                            color = overlayColor,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }

                IconButton(
                    onClick = {
                        selectedUri = null
                        step = "studio"
                        onResetUploadState()
                    },
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(10.dp)
                        .clip(CircleShape)
                        .background(MidnightAbyss.copy(alpha = 0.7f)),
                ) {
                    Icon(Icons.Filled.Close, contentDescription = "Remove media", tint = TextPrimary)
                }

                // Edit Step Quick Toolbar
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(MidnightAbyss.copy(alpha = 0.72f))
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                ) {
                    StudioToolButton(Icons.Filled.Tune, "Filters", showFilterPanel || selectedFilter.id != "normal") {
                        showFilterPanel = !showFilterPanel; showEffectPanel = false; showTextPanel = false
                    }
                    StudioToolButton(Icons.Filled.AutoAwesome, "Effects", showEffectPanel || selectedEffect != "None") {
                        showEffectPanel = !showEffectPanel; showFilterPanel = false; showTextPanel = false
                    }
                    StudioToolButton(Icons.Filled.MusicNote, "Music", selectedTrack != null || customAudioUri != null) {
                        showMusicSheet = true
                    }
                    StudioToolButton(Icons.Filled.TextFields, "Text", showTextPanel || overlayText.isNotBlank()) {
                        showTextPanel = !showTextPanel; showFilterPanel = false; showEffectPanel = false
                    }
                }
            }
        } else {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(230.dp)
                    .border(1.dp, BorderSlate, RoundedCornerShape(20.dp)),
                shape = RoundedCornerShape(20.dp),
                color = ElevatedNavy,
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(20.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Button(
                        onClick = {
                            val camGranted = ContextCompat.checkSelfPermission(
                                context,
                                Manifest.permission.CAMERA
                            ) == PackageManager.PERMISSION_GRANTED
                            if (camGranted) {
                                isCameraOpen = true
                            } else {
                                cameraPermissionLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.CAMERA,
                                        Manifest.permission.RECORD_AUDIO,
                                    )
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = NeonCyan,
                            contentColor = MidnightAbyss,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Filled.Videocam, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Open Studio Camera (${captureMode})", fontWeight = FontWeight.Bold)
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    OutlinedButton(
                        onClick = {
                            mediaPickerLauncher.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
                            )
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, NeonPink.copy(alpha = 0.6f)),
                    ) {
                        Icon(Icons.Filled.PhotoLibrary, contentDescription = null, tint = NeonPink)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Pick Video or Photo from Gallery", color = TextPrimary, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        // 13 Camera Filters Strip + Intensity Slider
        if (showFilterPanel) {
            Spacer(modifier = Modifier.height(12.dp))
            Surface(
                color = CardSurface,
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, BorderSlate),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        ZunoCatalog.FILTER_CATEGORIES.forEach { cat ->
                            val active = filterCategory == cat
                            Surface(
                                color = if (active) NeonCyan else ElevatedNavy,
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.clickable { filterCategory = cat },
                            ) {
                                Text(
                                    text = cat,
                                    color = if (active) MidnightAbyss else TextMuted,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        val presets = ZunoCatalog.CAMERA_FILTERS.filter {
                            filterCategory == "All" || it.category == filterCategory
                        }
                        presets.forEach { preset ->
                            val active = selectedFilter.id == preset.id
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.clickable { selectedFilter = preset },
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(48.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(
                                            Brush.linearGradient(
                                                listOf(Color(preset.swatchStartArgb), Color(preset.swatchEndArgb))
                                            )
                                        )
                                        .border(if (active) 2.dp else 1.dp, if (active) NeonCyan else BorderSlate, RoundedCornerShape(12.dp)),
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = preset.name,
                                    color = if (active) NeonCyan else TextPrimary,
                                    style = MaterialTheme.typography.labelSmall,
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Filter Intensity: ${(filterIntensity * 100).toInt()}%", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                    Slider(
                        value = filterIntensity,
                        onValueChange = { filterIntensity = it },
                        colors = SliderDefaults.colors(thumbColor = NeonCyan, activeTrackColor = NeonCyan),
                    )
                }
            }
        }

        // Visual Effects Strip
        if (showEffectPanel) {
            Spacer(modifier = Modifier.height(12.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ZunoCatalog.VISUAL_EFFECTS.forEach { eff ->
                    val active = selectedEffect == eff
                    Surface(
                        color = if (active) NeonPink else CardSurface,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (active) NeonPink else BorderSlate),
                        modifier = Modifier.clickable { selectedEffect = eff },
                    ) {
                        Text(
                            text = eff,
                            color = if (active) Color.White else TextPrimary,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                        )
                    }
                }
            }
        }

        // Text Overlay Editor
        if (showTextPanel) {
            Spacer(modifier = Modifier.height(12.dp))
            Surface(color = CardSurface, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = overlayText,
                        onValueChange = { if (it.length <= 60) overlayText = it },
                        label = { Text("Video Text Overlay") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(NeonCyan, NeonPink, Color.White, Color(0xFFF59E0B)).forEach { col ->
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(col)
                                    .border(if (overlayColor == col) 2.dp else 1.dp, TextPrimary, CircleShape)
                                    .clickable { overlayColor = col },
                            )
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        if (step == "studio") {
        // Caption, Hashtags & Auto-Captions CC
        OutlinedTextField(
            value = caption,
            onValueChange = { if (it.length <= 500) caption = it },
            label = { Text("Caption & Hashtags") },
            placeholder = { Text("Describe your ZUNO video or photo... #ZunoNeon", color = TextMuted) },
            minLines = 2,
            maxLines = 4,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = NeonCyan,
                unfocusedBorderColor = BorderSlate,
                focusedTextColor = TextPrimary,
                unfocusedTextColor = TextPrimary,
                focusedLabelColor = NeonCyan,
                unfocusedLabelColor = TextMuted,
            ),
        )

        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            ZunoCatalog.TRENDING_HASHTAGS.forEach { tag ->
                Surface(
                    color = CardSurface,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.clickable {
                        if (!caption.contains(tag)) {
                            caption = (caption.trim() + " " + tag).trim().take(500)
                        }
                    },
                ) {
                    Text(
                        text = "+ $tag",
                        color = NeonCyan,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Enable Auto-Captions (CC)", color = TextPrimary, style = MaterialTheme.typography.bodySmall)
            Switch(
                checked = includeAutoCaptions,
                onCheckedChange = { includeAutoCaptions = it },
                colors = SwitchDefaults.colors(checkedTrackColor = NeonCyan),
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        when (uploadState) {
            is UploadProgressState.Uploading -> {
                LinearProgressIndicator(
                    progress = { uploadState.fraction },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(6.dp)),
                    color = NeonCyan,
                    trackColor = CardSurface,
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = uploadState.statusText,
                    color = NeonCyan,
                    style = MaterialTheme.typography.labelMedium,
                )
            }

            is UploadProgressState.Error -> {
                Surface(
                    color = RoseAlert.copy(alpha = 0.16f),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(uploadState.message, color = RoseAlert, style = MaterialTheme.typography.bodySmall)
                        if (selectedUri != null) {
                            Spacer(modifier = Modifier.height(8.dp))
                            Button(
                                onClick = {
                                    val tintHex = if (selectedFilter.tintArgb != 0x00000000L) {
                                        String.format(Locale.US, "#%08X", selectedFilter.tintArgb)
                                    } else {
                                        ""
                                    }
                                    onUpload(
                                        selectedUri!!,
                                        isVideo,
                                        caption,
                                        effectiveAudioLabel,
                                        selectedTrack?.id.orEmpty(),
                                        selectedFilter.id,
                                        tintHex,
                                    )
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                            ) {
                                Icon(Icons.Filled.Refresh, contentDescription = null)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Retry Upload", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            is UploadProgressState.Success -> {
                Text("Published!", color = EmeraldOk, fontWeight = FontWeight.Bold)
            }

            UploadProgressState.Idle -> Unit
        }

        Spacer(modifier = Modifier.height(12.dp))

        Button(
            enabled = selectedUri != null && uploadState !is UploadProgressState.Uploading,
            onClick = {
                selectedUri?.let { uri ->
                    val tintHex = if (selectedFilter.tintArgb != 0x00000000L) {
                        String.format(Locale.US, "#%08X", selectedFilter.tintArgb)
                    } else {
                        ""
                    }
                    onUpload(
                        uri,
                        isVideo,
                        caption,
                        effectiveAudioLabel,
                        selectedTrack?.id.orEmpty(),
                        selectedFilter.id,
                        tintHex,
                    )
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = NeonPink,
                contentColor = Color.White,
            ),
            shape = RoundedCornerShape(16.dp),
        ) {
            Text("Publish to ZUNO", fontWeight = FontWeight.Bold)
        }
        }
        }
    }

    // Music Library Modal Bottom Sheet (18 Royalty-Free Synth Tracks + Device Audio)
    if (showMusicSheet) {
        var musicQuery by remember { mutableStateOf("") }
        var musicCat by remember { mutableStateOf("All") }

        ModalBottomSheet(
            onDismissRequest = { showMusicSheet = false },
            containerColor = ElevatedNavy,
            contentColor = TextPrimary,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("ZUNO Sound Studio (18 Tracks)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    IconButton(onClick = { showMusicSheet = false }) {
                        Icon(Icons.Filled.Close, contentDescription = "Close", tint = TextMuted)
                    }
                }

                OutlinedButton(
                    onClick = {
                        audioPickerLauncher.launch("audio/*")
                    },
                    modifier = Modifier.fillMaxWidth(),
                    border = BorderStroke(1.dp, NeonCyan),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(Icons.Filled.MusicNote, contentDescription = null, tint = NeonCyan)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Pick Custom Song from Device", color = NeonCyan, fontWeight = FontWeight.Bold)
                }

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = musicQuery,
                    onValueChange = { musicQuery = it },
                    placeholder = { Text("Search tracks...", color = TextMuted) },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = NeonCyan) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                )

                Spacer(modifier = Modifier.height(8.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    ZunoCatalog.MUSIC_CATEGORIES.forEach { cat ->
                        val active = musicCat == cat
                        Surface(
                            color = if (active) NeonCyan else CardSurface,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable { musicCat = cat },
                        ) {
                            Text(
                                text = cat,
                                color = if (active) MidnightAbyss else TextPrimary,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.VolumeUp, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Slider(
                        value = musicVolume,
                        onValueChange = {
                            musicVolume = it
                            audioEngine.setVolume(it)
                        },
                        modifier = Modifier.weight(1f),
                        colors = SliderDefaults.colors(thumbColor = NeonCyan, activeTrackColor = NeonCyan),
                    )
                }

                val filteredTracks = ZunoCatalog.ROYALTY_FREE_TRACKS.filter { track ->
                    val catOk = musicCat == "All" || track.category == musicCat
                    val qOk = musicQuery.isBlank() || track.title.contains(musicQuery, ignoreCase = true) || track.category.contains(musicQuery, ignoreCase = true)
                    catOk && qOk
                }

                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 180.dp, max = 340.dp)
                        .padding(bottom = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    items(filteredTracks, key = { it.id }) { track ->
                        val isSelected = selectedTrack?.id == track.id
                        val isPlaying = previewingMusicId == track.id
                        Surface(
                            color = if (isSelected) CardSurface else MidnightAbyss,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, if (isSelected) NeonCyan else BorderSlate),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                IconButton(
                                    onClick = {
                                        if (isPlaying) {
                                            audioEngine.stop()
                                            previewingMusicId = null
                                        } else {
                                            audioEngine.startTrack(track.id, musicVolume)
                                            previewingMusicId = track.id
                                        }
                                    },
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(Color(track.accentArgb).copy(alpha = 0.22f)),
                                ) {
                                    Icon(
                                        imageVector = if (isPlaying) Icons.Filled.Stop else Icons.Filled.PlayArrow,
                                        contentDescription = "Preview",
                                        tint = Color(track.accentArgb),
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(track.title, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                                    Text("${track.category} • ${track.bpm} BPM • ${track.durationLabel}", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                }
                                Button(
                                    onClick = {
                                        selectedTrack = track
                                        customAudioUri = null
                                        customAudioLabel = ""
                                        showMusicSheet = false
                                    },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = if (isSelected) EmeraldOk else NeonCyan,
                                        contentColor = MidnightAbyss,
                                    ),
                                    shape = RoundedCornerShape(10.dp),
                                ) {
                                    Text(if (isSelected) "Selected" else "Use", fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudioToolButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    active: Boolean,
    onClick: () -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.clickable(onClick = onClick),
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(if (active) NeonCyan.copy(alpha = 0.25f) else MidnightAbyss.copy(alpha = 0.58f))
                .border(1.dp, if (active) NeonCyan else Color.White.copy(alpha = 0.2f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(icon, contentDescription = label, tint = if (active) NeonCyan else TextPrimary, modifier = Modifier.size(18.dp))
        }
        Text(
            text = label,
            color = if (active) NeonCyan else TextPrimary,
            style = MaterialTheme.typography.labelSmall,
        )
    }
}

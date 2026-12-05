package com.zuno.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Report
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.VideocamOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.zuno.app.core.firebase.ZunoFirebaseConfig
import com.zuno.app.core.live.LiveKitTokenClient
import com.zuno.app.core.model.LiveChatMessage
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.safety.ModerationPolicyMode
import com.zuno.app.core.safety.ZunoSafetyModeration
import com.zuno.app.core.theme.BorderSlate
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.ElevatedNavy
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.ui.components.GiftPickerBottomSheet
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState
import io.livekit.android.LiveKit
import io.livekit.android.compose.ui.VideoTrackView
import io.livekit.android.room.Room
import io.livekit.android.room.participant.Participant
import io.livekit.android.room.track.CameraPosition
import io.livekit.android.room.track.LocalVideoTrack
import io.livekit.android.room.track.Track
import io.livekit.android.room.track.VideoTrack
import io.livekit.android.util.flow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.util.UUID

private data class ZunoLiveSession(
    val roomName: String,
    val hostUid: String,
    val hostName: String,
    val hostZunoId: String,
    val title: String,
    val startedAtMs: Long,
)

@Composable
fun LiveScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    val currentUser = uiState.currentUser ?: return
    var firestore by remember { mutableStateOf<FirebaseFirestore?>(null) }
    var sessions by remember { mutableStateOf<List<ZunoLiveSession>>(emptyList()) }
    var activeRoom by remember { mutableStateOf<Room?>(null) }
    var activeSession by remember { mutableStateOf<ZunoLiveSession?>(null) }
    var activeIsHost by remember { mutableStateOf(false) }
    var connectionStatus by remember { mutableStateOf("Ready") }
    var errorText by remember { mutableStateOf<String?>(null) }
    var chatDraft by remember { mutableStateOf("") }
    var showGiftSheet by remember { mutableStateOf(false) }
    var cameraEnabled by remember { mutableStateOf(true) }
    var microphoneEnabled by remember { mutableStateOf(true) }
    var pendingHostStart by remember { mutableStateOf(false) }
    val chat = remember(activeSession?.roomName) { mutableStateListOf<LiveChatMessage>() }

    LaunchedEffect(Unit) {
        firestore = runCatching {
            FirebaseFirestore.getInstance(
                FirebaseApp.getInstance(),
                ZunoFirebaseConfig.FIRESTORE_DATABASE_ID
            )
        }.getOrNull()
        if (firestore == null) {
            errorText = "ZUNO Firebase connection is not available."
        }
    }

    DisposableEffect(firestore) {
        val db = firestore ?: return@DisposableEffect onDispose { }
        val registration = db.collection("liveSessions")
            .whereEqualTo("status", "live")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    errorText = "Could not load LIVE sessions. Check Firestore rules."
                    return@addSnapshotListener
                }
                sessions = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    val hostUid = doc.getString("hostUid") ?: return@mapNotNull null
                    val roomName = doc.getString("roomName") ?: doc.id
                    ZunoLiveSession(
                        roomName = roomName,
                        hostUid = hostUid,
                        hostName = doc.getString("hostName") ?: "ZUNO Creator",
                        hostZunoId = doc.getString("hostZunoId") ?: "",
                        title = doc.getString("title") ?: "Live now",
                        startedAtMs = doc.getLong("startedAtMs") ?: 0L,
                    )
                }.sortedByDescending { it.startedAtMs }
            }
        onDispose { registration.remove() }
    }

    DisposableEffect(activeSession?.roomName, firestore) {
        val db = firestore
        val roomName = activeSession?.roomName
        if (db == null || roomName == null) return@DisposableEffect onDispose { }
        val registration = db.collection("liveSessions")
            .document(roomName)
            .collection("messages")
            .orderBy("timestampMs", Query.Direction.ASCENDING)
            .limit(100)
            .addSnapshotListener { snapshot, error ->
                if (error != null) return@addSnapshotListener
                val next = snapshot?.documents.orEmpty().mapNotNull { doc ->
                    val text = doc.getString("text") ?: return@mapNotNull null
                    LiveChatMessage(
                        id = doc.id,
                        senderName = doc.getString("senderName") ?: "ZUNO User",
                        text = text,
                        isGift = doc.getBoolean("isGift") ?: false,
                        timestampMs = doc.getLong("timestampMs") ?: 0L,
                    )
                }
                chat.clear()
                chat.addAll(next)
            }
        onDispose { registration.remove() }
    }

    fun disconnectRoom() {
        val oldRoom = activeRoom
        activeRoom = null
        if (oldRoom != null) scope.launch { runCatching { oldRoom.disconnect() } }
    }

    suspend fun startHostSession() {
        val db = firestore ?: throw IllegalStateException("Firebase is still connecting.")
        if (!uiState.isLiveApproved) {
            viewModel.submitLiveAccessRequest()
            throw IllegalStateException("First request LIVE access from the ZUNO owner.")
        }
        connectionStatus = "Verifying host access…"
        val roomName = "zuno_${UUID.randomUUID().toString().replace("-", "")}"
        // The server independently requires the trusted adult-verification claim.
        val credentials = LiveKitTokenClient.request("host", roomName)
        connectionStatus = "Connecting camera and microphone…"
        val room = LiveKit.create(appContext = context.applicationContext)
        try {
            room.connect(credentials.serverUrl, credentials.participantToken)
            room.localParticipant.setMicrophoneEnabled(true)
            room.localParticipant.setCameraEnabled(true)
            db.collection("liveSessions").document(roomName).set(
                mapOf(
                    "roomName" to roomName,
                    "hostUid" to currentUser.uid,
                    "hostName" to currentUser.displayName,
                    "hostZunoId" to currentUser.zunoId,
                    "title" to "ZUNO LIVE",
                    "status" to "live",
                    "startedAtMs" to System.currentTimeMillis(),
                )
            ).await()
            activeRoom = room
            activeSession = ZunoLiveSession(
                roomName = roomName,
                hostUid = currentUser.uid,
                hostName = currentUser.displayName,
                hostZunoId = currentUser.zunoId,
                title = "ZUNO LIVE",
                startedAtMs = System.currentTimeMillis(),
            )
            activeIsHost = true
            cameraEnabled = true
            microphoneEnabled = true
            connectionStatus = "LIVE"
            errorText = null
        } catch (error: Throwable) {
            runCatching { room.disconnect() }
            throw error
        }
    }

    suspend fun joinLiveSession(session: ZunoLiveSession) {
        connectionStatus = "Joining LIVE…"
        val credentials = LiveKitTokenClient.request("viewer", session.roomName)
        val room = LiveKit.create(appContext = context.applicationContext)
        try {
            room.connect(credentials.serverUrl, credentials.participantToken)
            room.localParticipant.setMicrophoneEnabled(false)
            room.localParticipant.setCameraEnabled(false)
            activeRoom = room
            activeSession = session
            activeIsHost = false
            connectionStatus = "Connected"
            errorText = null
        } catch (error: Throwable) {
            runCatching { room.disconnect() }
            throw error
        }
    }

    fun endLiveSession() {
        val session = activeSession
        val db = firestore
        if (activeIsHost && session != null && db != null) {
            scope.launch {
                runCatching {
                    db.collection("liveSessions").document(session.roomName)
                        .update(
                            mapOf(
                                "status" to "ended",
                                "endedAtMs" to System.currentTimeMillis(),
                            )
                        ).await()
                }
            }
        }
        disconnectRoom()
        activeSession = null
        activeIsHost = false
        connectionStatus = "Ready"
        chat.clear()
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants[Manifest.permission.CAMERA] == true &&
            grants[Manifest.permission.RECORD_AUDIO] == true
        if (granted && pendingHostStart) {
            pendingHostStart = false
            scope.launch {
                runCatching { startHostSession() }
                    .onFailure { errorText = it.message ?: "Could not start LIVE." }
            }
        } else if (pendingHostStart) {
            pendingHostStart = false
            errorText = "Camera and microphone permission are required for LIVE hosting."
        }
    }

    DisposableEffect(activeRoom) {
        onDispose {
            val oldRoom = activeRoom
            if (oldRoom != null) scope.launch { runCatching { oldRoom.disconnect() } }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding()
            .imePadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(ElevatedNavy)
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = {
                    if (activeRoom != null) endLiveSession() else onBack()
                }) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonPink)
                Spacer(Modifier.width(8.dp))
                Column {
                    Text("ZUNO LIVE", color = TextPrimary, fontWeight = FontWeight.Bold)
                    Text(connectionStatus, color = NeonCyan, style = MaterialTheme.typography.labelSmall)
                }
            }
            if (activeRoom != null) {
                Surface(color = NeonPink, shape = RoundedCornerShape(8.dp)) {
                    Text("LIVE", color = Color.White, modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp))
                }
            }
        }

        if (activeRoom == null || activeSession == null) {
            Column(Modifier.weight(1f).fillMaxWidth().padding(14.dp)) {
                Text("Go LIVE", color = TextPrimary, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(
                    "Real-time video rooms with live comments, gifts and creator controls.",
                    color = TextMuted,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(top = 4.dp, bottom = 12.dp)
                )
                Button(
                    onClick = {
                        if (!uiState.isLiveApproved) {
                            viewModel.submitLiveAccessRequest()
                            errorText = "LIVE hosting needs owner approval and separate adult verification."
                        } else {
                            val cameraOk = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                            val micOk = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                            if (cameraOk && micOk) {
                                scope.launch {
                                    runCatching { startHostSession() }
                                        .onFailure { errorText = it.message ?: "Could not start LIVE." }
                                }
                            } else {
                                pendingHostStart = true
                                permissionLauncher.launch(arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO))
                            }
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = NeonPink)
                ) {
                    Icon(Icons.Filled.Videocam, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Start a LIVE session")
                }
                Text(
                    "Hosting is locked to adult-verified creators. Viewers can join approved public sessions.",
                    color = TextMuted,
                    style = MaterialTheme.typography.labelSmall,
                    modifier = Modifier.padding(top = 8.dp, bottom = 18.dp)
                )
                Text("LIVE NOW", color = NeonCyan, fontWeight = FontWeight.Bold)
                if (sessions.isEmpty()) {
                    Text("No public LIVE sessions are active right now.", color = TextMuted, modifier = Modifier.padding(top = 12.dp))
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxWidth().weight(1f),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        items(sessions.filterNot { uiState.local.blockedUids.contains(it.hostUid) }, key = { it.roomName }) { session ->
                            Surface(
                                color = CardSurface,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(Modifier.weight(1f)) {
                                        Text(session.title, color = TextPrimary, fontWeight = FontWeight.Bold)
                                        Text(session.hostName, color = TextMuted, style = MaterialTheme.typography.bodySmall)
                                        if (session.hostZunoId.isNotBlank()) {
                                            Text("ZUNO ID: ${session.hostZunoId}", color = NeonCyan, style = MaterialTheme.typography.labelSmall)
                                        }
                                    }
                                    Button(
                                        onClick = {
                                            if (uiState.local.blockedUids.contains(session.hostUid)) {
                                                errorText = "This creator is blocked in your ZUNO account."
                                            } else {
                                                scope.launch {
                                                    runCatching { joinLiveSession(session) }
                                                        .onFailure { errorText = it.message ?: "Could not join LIVE." }
                                                }
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = NeonCyan)
                                    ) {
                                        Text("Watch", color = MidnightAbyss)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            val room = activeRoom!!
            val session = activeSession!!
            val remoteParticipants by room::remoteParticipants.flow.collectAsState(initial = emptyMap())
            val hostParticipant = if (activeIsHost) {
                room.localParticipant
            } else {
                remoteParticipants.values.firstOrNull { it.identity?.value == session.hostUid }
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(10.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Color.Black),
                contentAlignment = Alignment.Center
            ) {
                if (hostParticipant != null) {
                    LiveParticipantVideo(room, hostParticipant, Modifier.fillMaxSize())
                } else {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(44.dp))
                        Text("Waiting for the host video…", color = TextPrimary, modifier = Modifier.padding(top = 8.dp))
                    }
                }
                Surface(
                    color = Color(0xAA080D20),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.align(Alignment.TopStart).padding(10.dp)
                ) {
                    Text(
                        if (activeIsHost) "YOU ARE LIVE" else "WATCHING LIVE",
                        color = NeonPink,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                    )
                }
                Surface(
                    color = Color(0xAA080D20),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.align(Alignment.TopEnd).padding(10.dp)
                ) {
                    Text(
                        "${remoteParticipants.size + 1} connected",
                        color = TextPrimary,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                    )
                }
            }

            if (activeIsHost) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = {
                        microphoneEnabled = !microphoneEnabled
                        scope.launch { runCatching { room.localParticipant.setMicrophoneEnabled(microphoneEnabled) } }
                    }) {
                        Icon(if (microphoneEnabled) Icons.Filled.Mic else Icons.Filled.MicOff, contentDescription = "Toggle microphone", tint = NeonCyan)
                    }
                    IconButton(onClick = {
                        cameraEnabled = !cameraEnabled
                        scope.launch { runCatching { room.localParticipant.setCameraEnabled(cameraEnabled) } }
                    }) {
                        Icon(if (cameraEnabled) Icons.Filled.Videocam else Icons.Filled.VideocamOff, contentDescription = "Toggle camera", tint = NeonCyan)
                    }
                    IconButton(onClick = {
                        val localTrack = room.localParticipant.getTrackPublication(Track.Source.CAMERA)?.track as? LocalVideoTrack
                        val next = when (localTrack?.options?.position) {
                            CameraPosition.FRONT -> CameraPosition.BACK
                            CameraPosition.BACK -> CameraPosition.FRONT
                            else -> null
                        }
                        if (localTrack != null && next != null) localTrack.switchCamera(position = next)
                    }) {
                        Icon(Icons.Filled.Cameraswitch, contentDescription = "Switch camera", tint = NeonCyan)
                    }
                    Button(onClick = { endLiveSession() }, colors = ButtonDefaults.buttonColors(containerColor = NeonPink)) {
                        Text("End LIVE")
                    }
                }
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.End
                ) {
                    IconButton(onClick = {
                        viewModel.submitSafetyReport(session.hostUid, session.hostName, "live", "LIVE stream report")
                        scope.launch {
                            runCatching {
                                firestore?.collection("liveReports")?.add(
                                    mapOf(
                                        "reporterUid" to currentUser.uid,
                                        "targetUid" to session.hostUid,
                                        "targetName" to session.hostName,
                                        "reason" to "LIVE stream report",
                                        "roomName" to session.roomName,
                                        "createdAtMs" to System.currentTimeMillis(),
                                    )
                                )?.await()
                            }
                        }
                        errorText = "Your report was submitted."
                    }) {
                        Icon(Icons.Filled.Report, contentDescription = "Report LIVE", tint = NeonPink)
                    }
                    IconButton(onClick = {
                        viewModel.toggleBlockUser(session.hostUid, session.hostName)
                        endLiveSession()
                        errorText = "Creator blocked and LIVE closed."
                    }) {
                        Icon(Icons.Filled.Block, contentDescription = "Block creator", tint = NeonPink)
                    }
                    IconButton(onClick = { showGiftSheet = true }) {
                        Icon(Icons.Filled.CardGiftcard, contentDescription = "Send gift", tint = NeonPink)
                    }
                }
            }

            LazyColumn(
                modifier = Modifier.weight(0.8f).fillMaxWidth().padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                items(chat, key = { it.id }) { message ->
                    Surface(color = CardSurface, shape = RoundedCornerShape(9.dp)) {
                        Row(Modifier.fillMaxWidth().padding(9.dp)) {
                            Text("${message.senderName}: ", color = if (message.isGift) NeonPink else NeonCyan, fontWeight = FontWeight.Bold)
                            Text(message.text, color = TextPrimary)
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth().background(ElevatedNavy).padding(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = chatDraft,
                    onValueChange = { if (it.length <= 200) chatDraft = it },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    placeholder = { Text("Write a respectful comment", color = TextMuted) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NeonCyan,
                        unfocusedBorderColor = BorderSlate,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    )
                )
                IconButton(onClick = {
                    val moderated = ZunoSafetyModeration.moderateChatMessage(chatDraft, ModerationPolicyMode.STRICT_BLOCK)
                    if (!moderated.allowed) {
                        errorText = moderated.reason ?: "Comment blocked by ZUNO Safety."
                    } else {
                        val clean = moderated.sanitizedText.trim()
                        val db = firestore
                        if (clean.isNotEmpty() && db != null) {
                            scope.launch {
                                runCatching {
                                    db.collection("liveSessions").document(session.roomName)
                                        .collection("messages")
                                        .add(
                                            mapOf(
                                                "senderUid" to currentUser.uid,
                                                "senderName" to currentUser.displayName,
                                                "text" to clean,
                                                "isGift" to false,
                                                "timestampMs" to System.currentTimeMillis(),
                                            )
                                        ).await()
                                }.onSuccess { chatDraft = "" }
                                    .onFailure { errorText = "Comment could not be sent. Check connection." }
                            }
                        }
                    }
                }) {
                    Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send comment", tint = NeonCyan)
                }
            }
        }

        if (errorText != null) {
            Text(
                errorText ?: "",
                color = NeonPink,
                style = MaterialTheme.typography.bodySmall,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 6.dp)
            )
        }
    }

    if (showGiftSheet && activeSession != null) {
        val session = activeSession!!
        GiftPickerBottomSheet(
            recipientName = session.hostName,
            userCoins = uiState.effectiveCoins,
            isOwner = uiState.isOwner,
            onDismiss = { showGiftSheet = false },
            onOpenBuyCoins = {
                showGiftSheet = false
                viewModel.postMessage("Coin purchases need adult/guardian review. No payment is taken from the LIVE screen.")
            },
            onSendGift = { gift: VirtualGiftItem, combo: Int ->
                if (viewModel.sendGift(gift, combo, session.hostUid, session.hostName)) {
                    val db = firestore
                    if (db != null) {
                        scope.launch {
                            runCatching {
                                db.collection("liveSessions").document(session.roomName)
                                    .collection("messages")
                                    .add(
                                        mapOf(
                                            "senderUid" to currentUser.uid,
                                            "senderName" to currentUser.displayName,
                                            "text" to "sent ${gift.badgeEmoji} ${gift.name} x$combo",
                                            "isGift" to true,
                                            "timestampMs" to System.currentTimeMillis(),
                                        )
                                    ).await()
                            }
                        }
                    }
                    showGiftSheet = false
                }
            }
        )
    }
}

@Composable
private fun LiveParticipantVideo(
    room: Room,
    participant: Participant,
    modifier: Modifier = Modifier,
) {
    val videoTrackMap by participant::videoTrackPublications.flow.collectAsState(initial = emptyList())
    val videoPublication = videoTrackMap
        .filter { (publication) -> publication.subscribed }
        .map { (publication) -> publication }
        .firstOrNull { it.source == Track.Source.CAMERA }
    val videoTrack = videoPublication?.track as? VideoTrack

    if (videoTrack != null) {
        VideoTrackView(
            videoTrack = videoTrack,
            passedRoom = room,
            modifier = modifier,
            mirror = room.localParticipant == participant
        )
    } else {
        Box(modifier.background(Color.Black), contentAlignment = Alignment.Center) {
            Text("Camera is off", color = TextMuted)
        }
    }
}

package com.zuno.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.VideocamOff
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.zuno.app.core.model.LiveChatMessage
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.core.safety.ModerationPolicyMode
import com.zuno.app.core.safety.ZunoSafetyModeration
import com.zuno.app.core.theme.AmberWarn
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
import com.zuno.app.ui.components.BuyCoinsDialog
import com.zuno.app.ui.components.GiftPickerBottomSheet
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState
import kotlinx.coroutines.delay
import java.util.Locale

@Composable
fun LiveScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val me = uiState.currentUser ?: return

    var mode by remember { mutableStateOf("watch") } // "watch" | "host"
    var isLiveBroadcasting by remember { mutableStateOf(false) }
    var useFrontCamera by remember { mutableStateOf(true) }
    var micEnabled by remember { mutableStateOf(true) }
    var camEnabled by remember { mutableStateOf(true) }
    var streamTitle by remember { mutableStateOf("${me.displayName}'s ZUNO Live") }
    var selectedTopic by remember { mutableStateOf("Music") }
    var viewersCount by remember { mutableIntStateOf(1) }
    var heartCount by remember { mutableIntStateOf(0) }
    var elapsedSec by remember { mutableIntStateOf(0) }
    var chatDraft by remember { mutableStateOf("") }
    var showGiftSheet by remember { mutableStateOf(false) }
    var showBuyCoins by remember { mutableStateOf(false) }
    var hasCameraPerm by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        )
    }

    val liveChat = remember { mutableStateListOf<LiveChatMessage>() }

    val permLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { res ->
        hasCameraPerm = res[Manifest.permission.CAMERA] == true
        if (hasCameraPerm) {
            mode = "host"
        } else {
            viewModel.postMessage("Camera & mic permissions are needed to go live.")
        }
    }

    LaunchedEffect(isLiveBroadcasting) {
        if (isLiveBroadcasting) {
            elapsedSec = 0
            while (isLiveBroadcasting) {
                delay(1000L)
                elapsedSec++
            }
        }
    }

    val elig = remember(me, uiState.followerUids.size, uiState.isOwner) {
        ZunoDomainRules.checkLiveEligibility(
            followersCount = maxOf(me.followersCount, uiState.followerUids.size.toLong()),
            createdAtMs = me.createdAtMs,
            isOwner = uiState.isOwner,
        )
    }
    val canHostLive = uiState.isLiveApproved
    val myLiveRequest = uiState.local.liveRequests.firstOrNull { it.userUid == me.uid }

    val topSupporters = remember(uiState.local.giftSupporters, me.uid) {
        uiState.local.giftSupporters
            .filter { it.recipientUid == me.uid }
            .take(5)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding()
            .imePadding(),
    ) {
        // Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(ElevatedNavy)
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = {
                    isLiveBroadcasting = false
                    onBack()
                }) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonPink)
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Text("ZUNO Live", color = TextPrimary, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = if (isLiveBroadcasting) {
                            "LIVE ${String.format(Locale.US, "%02d:%02d", elapsedSec / 60, elapsedSec % 60)} • $viewersCount watching"
                        } else {
                            "Interactive Live Studio & Gifting"
                        },
                        color = if (isLiveBroadcasting) EmeraldOk else NeonCyan,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Surface(
                    color = if (mode == "watch") NeonCyan else CardSurface,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.clickable { mode = "watch" },
                ) {
                    Text(
                        text = "Watch",
                        color = if (mode == "watch") MidnightAbyss else TextPrimary,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    )
                }
                Surface(
                    color = if (mode == "host") NeonPink else CardSurface,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.clickable {
                        if (!canHostLive) {
                            viewModel.postMessage("Live hosting requires 1,000+ followers, 30+ days, and Owner approval.")
                            return@clickable
                        }
                        if (hasCameraPerm) {
                            mode = "host"
                        } else {
                            permLauncher.launch(arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO))
                        }
                    },
                ) {
                    Text(
                        text = "Go Live",
                        color = Color.White,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    )
                }
            }
        }

        // Video Stage / CameraX Preview
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(260.dp)
                .padding(12.dp)
                .clip(RoundedCornerShape(18.dp))
                .border(1.5.dp, if (isLiveBroadcasting) NeonPink else BorderSlate, RoundedCornerShape(18.dp))
                .background(CardSurface),
        ) {
            if (mode == "host" && camEnabled && hasCameraPerm) {
                val previewView = remember { PreviewView(context) }
                var activeCameraProvider by remember { mutableStateOf<ProcessCameraProvider?>(null) }
                DisposableEffect(useFrontCamera, camEnabled) {
                    val providerFuture = ProcessCameraProvider.getInstance(context)
                    val executor = ContextCompat.getMainExecutor(context)
                    providerFuture.addListener({
                        runCatching {
                            val cameraProvider = providerFuture.get()
                            activeCameraProvider = cameraProvider
                            val preview = Preview.Builder().build().apply {
                                surfaceProvider = previewView.surfaceProvider
                            }
                            val selector = if (useFrontCamera) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
                            cameraProvider.unbindAll()
                            cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview)
                        }
                    }, executor)
                    onDispose {
                        runCatching { activeCameraProvider?.unbindAll() }
                    }
                }
                AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Brush.linearGradient(listOf(MidnightAbyss, ElevatedNavy, CardSurface)))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(42.dp))
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = if (mode == "host") "Camera Preview Ready ($selectedTopic)" else "ZUNO Live Stage ($selectedTopic)",
                        color = TextPrimary,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = if (!canHostLive) {
                            "Host eligibility: ${elig.followersCount}/1000 followers • ${elig.accountAgeDays}/30 days"
                        } else {
                            streamTitle
                        },
                        color = TextMuted,
                        style = MaterialTheme.typography.bodySmall,
                    )
                    if (!canHostLive && mode == "watch") {
                        Spacer(modifier = Modifier.height(10.dp))
                        when (myLiveRequest?.status) {
                            "pending" -> Text("Request sent • Waiting for Owner approval", color = AmberWarn, fontWeight = FontWeight.SemiBold)
                            "rejected" -> {
                                Text("Previous request was not approved. You may submit a new request.", color = RoseAlert, style = MaterialTheme.typography.labelSmall)
                                OutlinedButton(onClick = viewModel::submitLiveAccessRequest, enabled = elig.eligible, border = BorderStroke(1.dp, NeonCyan)) {
                                    Text("Request Again", color = NeonCyan, fontWeight = FontWeight.Bold)
                                }
                            }
                            else -> OutlinedButton(
                                onClick = viewModel::submitLiveAccessRequest,
                                enabled = elig.eligible,
                                border = BorderStroke(1.dp, NeonCyan),
                            ) {
                                Icon(Icons.Filled.Lock, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Request Live Access", color = NeonCyan, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            // Top stage badges
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    color = if (isLiveBroadcasting) RoseAlert else MidnightAbyss.copy(alpha = 0.72f),
                    shape = RoundedCornerShape(8.dp),
                ) {
                    Text(
                        text = if (isLiveBroadcasting) "● LIVE" else selectedTopic,
                        color = Color.White,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(color = MidnightAbyss.copy(alpha = 0.72f), shape = RoundedCornerShape(8.dp)) {
                        Row(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Visibility, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(13.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("$viewersCount", color = TextPrimary, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                    Surface(
                        color = MidnightAbyss.copy(alpha = 0.72f),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.clickable { heartCount++ },
                    ) {
                        Row(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Favorite, contentDescription = null, tint = NeonPink, modifier = Modifier.size(13.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("$heartCount", color = TextPrimary, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }

            if (mode == "host") {
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .padding(10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        IconButton(
                            onClick = { useFrontCamera = !useFrontCamera },
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(MidnightAbyss.copy(alpha = 0.7f)),
                        ) {
                            Icon(Icons.Filled.Cameraswitch, contentDescription = "Flip", tint = NeonCyan)
                        }
                        IconButton(
                            onClick = { camEnabled = !camEnabled },
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(MidnightAbyss.copy(alpha = 0.7f)),
                        ) {
                            Icon(if (camEnabled) Icons.Filled.Videocam else Icons.Filled.VideocamOff, contentDescription = "Cam", tint = TextPrimary)
                        }
                        IconButton(
                            onClick = { micEnabled = !micEnabled },
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(MidnightAbyss.copy(alpha = 0.7f)),
                        ) {
                            Icon(if (micEnabled) Icons.Filled.Mic else Icons.Filled.MicOff, contentDescription = "Mic", tint = TextPrimary)
                        }
                    }

                    Button(
                        onClick = {
                            isLiveBroadcasting = !isLiveBroadcasting
                            if (isLiveBroadcasting) {
                                liveChat.add(
                                    LiveChatMessage(
                                        id = "sys_${System.currentTimeMillis()}",
                                        senderName = "ZUNO Live",
                                        text = "${me.displayName} started live in $selectedTopic!",
                                    )
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isLiveBroadcasting) RoseAlert else NeonPink,
                            contentColor = Color.White,
                        ),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text(if (isLiveBroadcasting) "End Live" else "Start Live", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Topic & Title controls when hosting
        if (mode == "host" && !isLiveBroadcasting) {
            Column(modifier = Modifier.padding(horizontal = 12.dp)) {
                OutlinedTextField(
                    value = streamTitle,
                    onValueChange = { if (it.length <= 80) streamTitle = it },
                    label = { Text("Live Stream Title") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                )
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf("Music", "Nightlife", "Design", "Street").forEach { topic ->
                        val active = selectedTopic == topic
                        Surface(
                            color = if (active) NeonCyan else CardSurface,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable { selectedTopic = topic },
                        ) {
                            Text(
                                text = topic,
                                color = if (active) MidnightAbyss else TextPrimary,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            )
                        }
                    }
                }
            }
        }

        if (topSupporters.isNotEmpty()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                topSupporters.forEach { sup ->
                    Surface(
                        color = AmberWarn.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, AmberWarn.copy(alpha = 0.4f)),
                    ) {
                        Text(
                            text = "👑 ${sup.supporterName} • ${sup.totalCoins}c",
                            color = AmberWarn,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }
                }
            }
        }

        // Live Chat List
        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (liveChat.isEmpty()) {
                item {
                    Text(
                        text = "Live comments and virtual gifts appear here in real time.",
                        color = TextMuted,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(vertical = 12.dp),
                    )
                }
            } else {
                items(liveChat, key = { it.id }) { msg ->
                    Surface(
                        color = if (msg.isGift) NeonPink.copy(alpha = 0.18f) else CardSurface,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
                            Text("${msg.senderName}: ", color = NeonCyan, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium)
                            Text(msg.text, color = TextPrimary, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }

        // Live Gift Burst Banner
        val burst = uiState.lastGiftBurst
        if (burst != null) {
            Surface(
                color = VioletAccent.copy(alpha = 0.9f),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .clickable { viewModel.clearGiftBurst() },
            ) {
                Text(
                    text = "${burst.emoji} ${burst.senderName} sent ${burst.giftName} x${burst.combo} (${burst.totalCoins} Coins)!",
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    style = MaterialTheme.typography.labelMedium,
                    modifier = Modifier.padding(10.dp),
                )
            }
        }

        // Chat & Gift Input Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(ElevatedNavy)
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedTextField(
                value = chatDraft,
                onValueChange = { if (it.length <= 200) chatDraft = it },
                placeholder = { Text("Say something nice...", color = TextMuted) },
                singleLine = true,
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
            )
            Spacer(modifier = Modifier.width(8.dp))
            IconButton(
                onClick = { showGiftSheet = true },
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(NeonPink),
            ) {
                Icon(Icons.Filled.CardGiftcard, contentDescription = "Send Gift", tint = Color.White)
            }
            Spacer(modifier = Modifier.width(6.dp))
            IconButton(
                onClick = {
                    val check = ZunoSafetyModeration.moderateChatMessage(chatDraft, ModerationPolicyMode.AUTO_MASK)
                    if (!check.allowed) {
                        viewModel.postMessage(check.reason ?: "Message blocked by ZUNO Safety.")
                        return@IconButton
                    }
                    liveChat.add(
                        LiveChatMessage(
                            id = "lc_${System.currentTimeMillis()}",
                            senderName = me.displayName,
                            text = check.sanitizedText,
                        )
                    )
                    chatDraft = ""
                },
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(NeonCyan),
            ) {
                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send", tint = MidnightAbyss)
            }
        }
    }

    if (showGiftSheet) {
        GiftPickerBottomSheet(
            recipientName = me.displayName,
            userCoins = uiState.effectiveCoins,
            isOwner = uiState.isOwner,
            onDismiss = { showGiftSheet = false },
            onOpenBuyCoins = {
                showGiftSheet = false
                showBuyCoins = true
            },
            onSendGift = { gift: VirtualGiftItem, combo: Int ->
                if (viewModel.sendGift(gift, combo, me.uid, me.displayName)) {
                    liveChat.add(
                        LiveChatMessage(
                            id = "lg_${System.currentTimeMillis()}",
                            senderName = me.displayName,
                            text = "sent ${gift.badgeEmoji} ${gift.name} x$combo (${gift.coins * combo} Coins)!",
                            isGift = true,
                        )
                    )
                    showGiftSheet = false
                }
            },
        )
    }

    if (showBuyCoins) {
        BuyCoinsDialog(
            uiState = uiState,
            onDismiss = { showBuyCoins = false },
            onPurchaseCoins = viewModel::purchaseCoins,
        )
    }
}

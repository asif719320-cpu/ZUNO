package com.zuno.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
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
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.LiveTv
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
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.zuno.app.core.model.LiveChatMessage
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.safety.ModerationPolicyMode
import com.zuno.app.core.safety.ZunoSafetyModeration
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.ElevatedNavy
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.core.theme.BorderSlate
import com.zuno.app.core.theme.VioletAccent
import com.zuno.app.ui.components.BuyCoinsDialog
import com.zuno.app.ui.components.GiftPickerBottomSheet
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState

/**
 * Simplified, lifecycle-safe Live screen.
 * CameraX preview is bound only to this screen's lifecycle and only its Preview use case is unbound.
 * This screen does not itself publish a network livestream; a streaming service/backend is required for that.
 */
@Composable
fun LiveScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val me = uiState.currentUser ?: return

    var hostMode by remember { mutableStateOf(false) }
    var cameraEnabled by remember { mutableStateOf(true) }
    var frontCamera by remember { mutableStateOf(true) }
    var previewError by remember { mutableStateOf<String?>(null) }
    var liveLabel by remember { mutableStateOf(false) }
    var chatDraft by remember { mutableStateOf("") }
    var showGiftSheet by remember { mutableStateOf(false) }
    var showBuyCoins by remember { mutableStateOf(false) }
    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    val chat = remember { mutableStateListOf<LiveChatMessage>() }
    val canHostLive = uiState.isLiveApproved

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { result ->
        hasCameraPermission = result[Manifest.permission.CAMERA] == true
        if (hasCameraPermission) {
            hostMode = true
            previewError = null
        } else {
            viewModel.postMessage("Camera permission is required to open the LIVE camera.")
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
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonPink)
                Spacer(Modifier.width(8.dp))
                Column {
                    Text("ZUNO LIVE", color = TextPrimary, fontWeight = FontWeight.Bold)
                    Text(
                        if (liveLabel) "LIVE session screen" else "Watch and create live sessions",
                        color = NeonCyan,
                        style = MaterialTheme.typography.labelSmall
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Surface(
                    color = if (!hostMode) NeonCyan else CardSurface,
                    shape = RoundedCornerShape(9.dp),
                    modifier = Modifier.clickable { hostMode = false; liveLabel = false }
                ) {
                    Text("Watch", color = if (!hostMode) MidnightAbyss else TextPrimary,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                }
                Surface(
                    color = if (hostMode) NeonPink else CardSurface,
                    shape = RoundedCornerShape(9.dp),
                    modifier = Modifier.clickable {
                        if (!canHostLive) {
                            viewModel.postMessage("LIVE hosting requires account approval.")
                        } else if (hasCameraPermission) {
                            hostMode = true
                        } else {
                            permissionLauncher.launch(
                                arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
                            )
                        }
                    }
                ) {
                    Text("Go Live", color = Color.White,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(270.dp)
                .padding(12.dp)
                .clip(RoundedCornerShape(18.dp))
                .background(CardSurface),
            contentAlignment = Alignment.Center
        ) {
            if (hostMode && cameraEnabled && hasCameraPermission) {
                val previewView = remember(context) { PreviewView(context) }
                DisposableEffect(lifecycleOwner, previewView, frontCamera) {
                    val providerFuture = ProcessCameraProvider.getInstance(context)
                    val executor = ContextCompat.getMainExecutor(context)
                    var disposed = false
                    var boundProvider: ProcessCameraProvider? = null
                    val preview = Preview.Builder().build().also {
                        it.setSurfaceProvider(previewView.surfaceProvider)
                    }
                    providerFuture.addListener({
                        runCatching {
                            val provider = providerFuture.get()
                            if (!disposed) {
                                boundProvider = provider
                                val selector = if (frontCamera) {
                                    CameraSelector.DEFAULT_FRONT_CAMERA
                                } else {
                                    CameraSelector.DEFAULT_BACK_CAMERA
                                }
                                provider.bindToLifecycle(lifecycleOwner, selector, preview)
                                previewError = null
                            }
                        }.onFailure {
                            previewError = it.message ?: "Camera preview could not start."
                        }
                    }, executor)
                    onDispose {
                        disposed = true
                        runCatching { boundProvider?.unbind(preview) }
                    }
                }
                AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(44.dp))
                    Spacer(Modifier.height(8.dp))
                    Text(
                        if (hostMode) "Camera preview is paused" else "ZUNO LIVE STAGE",
                        color = TextPrimary,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        if (!canHostLive) "LIVE hosting is awaiting account approval" else "Choose Go Live to open the camera preview",
                        color = TextMuted,
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }

            if (hostMode) {
                Row(
                    modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row {
                        IconButton(onClick = { frontCamera = !frontCamera }) {
                            Icon(Icons.Filled.Cameraswitch, contentDescription = "Switch camera", tint = NeonCyan)
                        }
                        IconButton(onClick = { cameraEnabled = !cameraEnabled }) {
                            Icon(
                                if (cameraEnabled) Icons.Filled.Videocam else Icons.Filled.VideocamOff,
                                contentDescription = "Toggle camera",
                                tint = TextPrimary
                            )
                        }
                    }
                    Button(
                        onClick = {
                            liveLabel = !liveLabel
                            if (liveLabel) {
                                chat.add(
                                    LiveChatMessage(
                                        id = "sys_${System.currentTimeMillis()}",
                                        senderName = "ZUNO",
                                        text = "${me.displayName} opened a LIVE session."
                                    )
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = if (liveLabel) BorderSlate else NeonPink)
                    ) {
                        Text(if (liveLabel) "End Session" else "Start Session")
                    }
                }
            }
        }

        if (previewError != null) {
            Text(previewError ?: "", color = NeonPink, modifier = Modifier.padding(horizontal = 14.dp))
        }

        LazyColumn(
            modifier = Modifier.weight(1f).fillMaxWidth().padding(horizontal = 12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            if (chat.isEmpty()) {
                item {
                    Text("LIVE comments will appear here.", color = TextMuted,
                        modifier = Modifier.padding(vertical = 14.dp))
                }
            } else {
                items(chat, key = { it.id }) { message ->
                    Surface(color = CardSurface, shape = RoundedCornerShape(10.dp)) {
                        Row(Modifier.fillMaxWidth().padding(10.dp)) {
                            Text("${message.senderName}: ", color = NeonCyan, fontWeight = FontWeight.Bold)
                            Text(message.text, color = TextPrimary)
                        }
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
                placeholder = { Text("Write a comment", color = TextMuted) },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NeonCyan,
                    unfocusedBorderColor = BorderSlate,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary
                )
            )
            IconButton(onClick = { showGiftSheet = true }) {
                Icon(Icons.Filled.CardGiftcard, contentDescription = "Send gift", tint = NeonPink)
            }
            IconButton(onClick = {
                val result = ZunoSafetyModeration.moderateChatMessage(
                    chatDraft, ModerationPolicyMode.AUTO_MASK
                )
                if (!result.allowed) {
                    viewModel.postMessage(result.reason ?: "Message blocked by ZUNO Safety.")
                } else if (result.sanitizedText.isNotBlank()) {
                    chat.add(
                        LiveChatMessage(
                            id = "chat_${System.currentTimeMillis()}",
                            senderName = me.displayName,
                            text = result.sanitizedText
                        )
                    )
                    chatDraft = ""
                }
            }) {
                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send comment", tint = NeonCyan)
            }
        }
    }

    if (showGiftSheet) {
        GiftPickerBottomSheet(
            recipientName = me.displayName,
            userCoins = uiState.effectiveCoins,
            isOwner = uiState.isOwner,
            onDismiss = { showGiftSheet = false },
            onOpenBuyCoins = { showGiftSheet = false; showBuyCoins = true },
            onSendGift = { gift: VirtualGiftItem, combo: Int ->
                if (viewModel.sendGift(gift, combo, me.uid, me.displayName)) {
                    chat.add(
                        LiveChatMessage(
                            id = "gift_${System.currentTimeMillis()}",
                            senderName = me.displayName,
                            text = "sent ${gift.badgeEmoji} ${gift.name} x$combo (${gift.coins * combo} Coins)!",
                            isGift = true
                        )
                    )
                    showGiftSheet = false
                }
            }
        )
    }

    if (showBuyCoins) {
        BuyCoinsDialog(
            uiState = uiState,
            onDismiss = { showBuyCoins = false },
            onPurchaseCoins = viewModel::purchaseCoins
        )
    }
}

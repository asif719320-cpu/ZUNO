package com.zuno.app.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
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
import com.zuno.app.ui.components.BlueTickDialog
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.components.ZunoBlueTickBadge
import com.zuno.app.ui.components.ZunoMediaImage
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState

@Composable
fun InboxScreen(
    uiState: ZunoUiState,
    listState: LazyListState,
    onOpenChat: (String) -> Unit,
    onOpenProfile: (String) -> Unit,
    onOpenLive: () -> Unit,
    onMarkNotificationRead: (String) -> Unit,
    onActivateBlueTick: (String, String) -> Unit,
) {
    var selectedTab by rememberSaveable { mutableIntStateOf(0) } // 0 = Messages, 1 = Notifications
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var showBlueTickDialog by remember { mutableStateOf(false) }

    val canSendDm = ZunoDomainRules.canSendDirectMessage(
        hasBlueTick = uiState.effectiveBlueTick,
        isOwner = uiState.isOwner,
    )

    val daysLeft = remember(uiState.local.blueTickSub.expiresAtMs) {
        val exp = uiState.local.blueTickSub.expiresAtMs
        if (exp <= 0L) null else ((exp - System.currentTimeMillis()) / (1000L * 60L * 60L * 24L)).toInt()
    }

    val cleanQuery = searchQuery.trim().lowercase()
    val filteredThreads = remember(uiState.threads, cleanQuery) {
        if (cleanQuery.isBlank()) uiState.threads else uiState.threads.filter {
            it.peerName.lowercase().contains(cleanQuery) || it.lastMessageText.lowercase().contains(cleanQuery)
        }
    }
    val directoryPeers = remember(uiState.profiles, uiState.currentUser?.uid, cleanQuery) {
        uiState.profiles.filter { p ->
            p.uid != uiState.currentUser?.uid && (
                cleanQuery.isBlank() ||
                    p.displayName.lowercase().contains(cleanQuery) ||
                    p.zunoId.lowercase().contains(cleanQuery)
                )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Inbox & Activity",
                style = MaterialTheme.typography.headlineSmall,
                color = TextPrimary,
                fontWeight = FontWeight.Bold,
            )
            Surface(
                color = NeonPink.copy(alpha = 0.2f),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, NeonPink.copy(alpha = 0.6f)),
                modifier = Modifier.clickable(onClick = onOpenLive),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.LiveTv, contentDescription = null, tint = NeonPink, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Live Studio", color = NeonPink, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                }
            }
        }
        Spacer(modifier = Modifier.height(10.dp))

        TabRow(
            selectedTabIndex = selectedTab,
            containerColor = ElevatedNavy,
            contentColor = NeonCyan,
            modifier = Modifier.clip(RoundedCornerShape(14.dp)),
        ) {
            Tab(
                selected = selectedTab == 0,
                onClick = { selectedTab = 0 },
                text = { Text("Messages (${uiState.threads.size})") },
            )
            Tab(
                selected = selectedTab == 1,
                onClick = { selectedTab = 1 },
                text = {
                    val unread = uiState.unreadNotificationsCount
                    Text(if (unread > 0) "Notifications ($unread)" else "Notifications")
                },
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        if (selectedTab == 0) {
            if (!canSendDm) {
                Surface(
                    color = AmberWarn.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, AmberWarn.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showBlueTickDialog = true },
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(modifier = Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Lock, contentDescription = null, tint = AmberWarn)
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(
                                text = "Private Messaging requires Blue Tick (Rs. 1,000/mo). Tap to Activate.",
                                color = TextPrimary,
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                        Icon(Icons.Filled.Verified, contentDescription = null, tint = NeonCyan)
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
            } else if (daysLeft != null && daysLeft in 0..3 && !uiState.isOwner) {
                Surface(
                    color = AmberWarn.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = "Blue Tick expires in $daysLeft day(s). Renew to keep private DM access.",
                        color = AmberWarn,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.padding(10.dp),
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
            }

            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search ZUNO name or ID...", color = TextMuted) },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = NeonCyan) },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { searchQuery = "" }) {
                            Icon(Icons.Filled.Close, contentDescription = "Clear", tint = TextMuted)
                        }
                    }
                },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NeonCyan,
                    unfocusedBorderColor = BorderSlate,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    focusedContainerColor = CardSurface,
                    unfocusedContainerColor = ElevatedNavy,
                ),
            )

            Spacer(modifier = Modifier.height(10.dp))

            LazyColumn(
                state = listState,
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (filteredThreads.isNotEmpty()) {
                    item {
                        Text("Recent Conversations", color = NeonCyan, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                    }
                    items(filteredThreads, key = { it.id }) { thread ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(CardSurface)
                                .border(1.dp, BorderSlate, RoundedCornerShape(16.dp))
                                .clickable { onOpenChat(thread.peerUid) }
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            ZunoAvatar(
                                photoUrl = thread.peerAvatar,
                                displayName = thread.peerName,
                                size = 48.dp,
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = thread.peerName,
                                        color = TextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (thread.peerBlueTick) {
                                        Spacer(modifier = Modifier.width(4.dp))
                                        ZunoBlueTickBadge()
                                    }
                                }
                                Text(
                                    text = ZunoSafetyModeration.maskProhibitedText(thread.lastMessageText).maskedText,
                                    color = TextMuted,
                                    style = MaterialTheme.typography.bodySmall,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Text(
                                text = ZunoDomainRules.formatDateTime(thread.updatedAtMs),
                                color = TextMuted,
                                style = MaterialTheme.typography.labelSmall,
                            )
                        }
                    }
                }

                item {
                    Text(
                        text = "ZUNO Member Directory (${directoryPeers.size})",
                        color = TextMuted,
                        style = MaterialTheme.typography.labelLarge,
                    )
                }
                items(directoryPeers, key = { it.uid }) { peer ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(CardSurface)
                            .border(1.dp, BorderSlate, RoundedCornerShape(16.dp))
                            .clickable { onOpenChat(peer.uid) }
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        ZunoAvatar(photoUrl = peer.photoUrl, displayName = peer.displayName, size = 44.dp)
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = peer.displayName,
                                    color = TextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                if (peer.blueTickActive) {
                                    Spacer(modifier = Modifier.width(5.dp))
                                    ZunoBlueTickBadge()
                                }
                            }
                            if (peer.zunoId.isNotBlank()) {
                                Text("ZUNO ID: ${peer.zunoId}", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                        Text("Message", color = NeonCyan, fontWeight = FontWeight.Bold)
                    }
                }
            }
        } else {
            if (uiState.notifications.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No activity notifications yet.", color = TextMuted)
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(uiState.notifications, key = { it.id }) { notif ->
                        Surface(
                            color = if (notif.read) CardSurface else ElevatedNavy,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(
                                1.dp,
                                if (notif.read) BorderSlate else NeonCyan.copy(alpha = 0.6f)
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onMarkNotificationRead(notif.id)
                                    if (notif.type == "message") {
                                        onOpenChat(notif.actorUid)
                                    } else if (notif.actorUid.isNotBlank()) {
                                        onOpenProfile(notif.actorUid)
                                    }
                                },
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Notifications,
                                    contentDescription = null,
                                    tint = if (notif.read) TextMuted else NeonPink,
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = notif.title,
                                        color = TextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        style = MaterialTheme.typography.bodyMedium,
                                    )
                                    Text(
                                        text = notif.body,
                                        color = TextMuted,
                                        style = MaterialTheme.typography.bodySmall,
                                    )
                                }
                                Text(
                                    text = ZunoDomainRules.formatDateTime(notif.createdAtMs),
                                    color = TextMuted,
                                    style = MaterialTheme.typography.labelSmall,
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showBlueTickDialog) {
        BlueTickDialog(
            uiState = uiState,
            onDismiss = { showBlueTickDialog = false },
            onActivate = onActivateBlueTick,
        )
    }
}

@Composable
fun ChatScreen(
    peerUid: String,
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
    onOpenCreatorProfile: (String) -> Unit,
) {
    val context = LocalContext.current
    val myUid = uiState.currentUser?.uid.orEmpty()
    val threadId = remember(myUid, peerUid) {
        if (myUid.isNotBlank() && peerUid.isNotBlank()) {
            ZunoDomainRules.buildDmThreadId(myUid, peerUid)
        } else {
            ""
        }
    }
    val peerProfile = uiState.profilesByUid[peerUid]
    val peerName = peerProfile?.displayName ?: "ZUNO Member"
    val messages by remember(threadId) {
        viewModel.subscribeMessages(threadId)
    }.collectAsStateWithLifecycle(initialValue = emptyList())

    val listState = remember { LazyListState() }
    var draft by remember { mutableStateOf("") }
    var safetyWarning by remember { mutableStateOf<String?>(null) }
    var showReportDialog by remember { mutableStateOf(false) }
    var reportReason by remember { mutableStateOf("Harassment or inappropriate content") }
    var showBlueTickDialog by remember { mutableStateOf(false) }

    val canSendDm = ZunoDomainRules.canSendDirectMessage(
        hasBlueTick = uiState.effectiveBlueTick,
        isOwner = uiState.isOwner,
    )
    val isPeerBlocked = uiState.local.blockedUids.contains(peerUid)

    val chatImagePicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            val check = ZunoSafetyModeration.moderateImageUri(context, uri)
            if (!check.allowed) {
                safetyWarning = check.reason ?: "Blocked by ZUNO Image Safety Shield."
                return@rememberLauncherForActivityResult
            }
            safetyWarning = null
            viewModel.sendMessage(peerUid, draft, uri)
            draft = ""
        }
    }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding()
            .imePadding(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(ElevatedNavy)
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Row(
                modifier = Modifier
                    .weight(1f)
                    .clickable { onOpenCreatorProfile(peerUid) },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ZunoAvatar(
                    photoUrl = peerProfile?.photoUrl.orEmpty(),
                    displayName = peerName,
                    size = 40.dp,
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = peerName,
                            color = TextPrimary,
                            fontWeight = FontWeight.Bold,
                        )
                        if (peerProfile?.blueTickActive == true) {
                            Spacer(modifier = Modifier.width(4.dp))
                            ZunoBlueTickBadge()
                        }
                    }
                    if (!peerProfile?.zunoId.isNullOrBlank()) {
                        Text(
                            text = "ZUNO ID: ${peerProfile?.zunoId}",
                            color = NeonCyan,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
            }
            IconButton(onClick = { viewModel.toggleBlockUser(peerUid, peerName) }) {
                Icon(Icons.Filled.Block, contentDescription = "Block User", tint = if (isPeerBlocked) RoseAlert else TextMuted)
            }
            IconButton(onClick = { showReportDialog = true }) {
                Icon(Icons.Filled.Flag, contentDescription = "Report User", tint = AmberWarn)
            }
        }

        // Safety Shield notice
        Surface(
            color = EmeraldOk.copy(alpha = 0.1f),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Filled.Shield, contentDescription = null, tint = EmeraldOk, modifier = Modifier.size(14.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "ZUNO Safe Chat & Image Safety Shield active",
                    color = EmeraldOk,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
        }

        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(messages, key = { it.id }) { msg ->
                val isMine = msg.senderUid == myUid
                val safeText = remember(msg.text) {
                    ZunoSafetyModeration.maskProhibitedText(msg.text).maskedText
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = if (isMine) Arrangement.End else Arrangement.Start,
                ) {
                    Surface(
                        color = if (isMine) VioletAccent.copy(alpha = 0.85f) else CardSurface,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.widthIn(max = 280.dp),
                    ) {
                        Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
                            if (msg.imageData.isNotBlank()) {
                                ZunoMediaImage(
                                    source = msg.imageData,
                                    contentDescription = "Chat Photo",
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(160.dp)
                                        .clip(RoundedCornerShape(10.dp)),
                                    contentScale = ContentScale.Crop,
                                )
                                if (safeText.isNotBlank()) Spacer(modifier = Modifier.height(6.dp))
                            }
                            if (safeText.isNotBlank()) {
                                Text(text = safeText, color = TextPrimary)
                            }
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(
                                text = ZunoDomainRules.formatDateTime(msg.createdAtMs),
                                color = TextMuted,
                                style = MaterialTheme.typography.labelSmall,
                            )
                        }
                    }
                }
            }
        }

        if (safetyWarning != null) {
            Surface(
                color = RoseAlert.copy(alpha = 0.16f),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp),
                shape = RoundedCornerShape(10.dp),
            ) {
                Text(
                    text = safetyWarning!!,
                    color = RoseAlert,
                    style = MaterialTheme.typography.labelSmall,
                    modifier = Modifier.padding(10.dp),
                )
            }
        }

        if (isPeerBlocked) {
            Surface(
                color = RoseAlert.copy(alpha = 0.16f),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                shape = RoundedCornerShape(12.dp),
            ) {
                Text(
                    text = "You have blocked $peerName. Tap the Block icon above to unblock.",
                    color = RoseAlert,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(12.dp),
                )
            }
        } else if (!canSendDm) {
            Surface(
                color = AmberWarn.copy(alpha = 0.16f),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp)
                    .clickable { showBlueTickDialog = true },
                shape = RoundedCornerShape(12.dp),
            ) {
                Text(
                    text = "Blue Tick verification (Rs. 1,000/mo) is required to send private messages. Tap here to activate.",
                    color = AmberWarn,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(12.dp),
                )
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(ElevatedNavy)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    ZunoSafetyModeration.POLITE_QUICK_MESSAGES.forEach { quick ->
                        Surface(
                            color = CardSurface,
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.clickable {
                                draft = quick
                                safetyWarning = null
                            },
                        ) {
                            Text(
                                text = quick,
                                color = NeonCyan,
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(
                        onClick = {
                            chatImagePicker.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                            )
                        },
                    ) {
                        Icon(Icons.Filled.PhotoLibrary, contentDescription = "Send Safe Photo", tint = NeonCyan)
                    }

                    OutlinedTextField(
                        value = draft,
                        onValueChange = {
                            if (it.length <= 200) {
                                draft = it
                                safetyWarning = null
                            }
                        },
                        placeholder = { Text("Write a polite message...", color = TextMuted) },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = NeonCyan,
                            unfocusedBorderColor = BorderSlate,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary,
                        ),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    IconButton(
                        onClick = {
                            val check = ZunoSafetyModeration.moderateChatMessage(draft, ModerationPolicyMode.STRICT_BLOCK)
                            if (!check.allowed) {
                                safetyWarning = check.reason ?: "Message blocked by ZUNO Safety."
                                return@IconButton
                            }
                            safetyWarning = null
                            viewModel.sendMessage(peerUid, check.sanitizedText, null)
                            draft = ""
                        },
                        modifier = Modifier
                            .size(46.dp)
                            .clip(CircleShape)
                            .background(Brush.horizontalGradient(listOf(NeonCyan, VioletAccent))),
                    ) {
                        Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send", tint = MidnightAbyss)
                    }
                }
            }
        }
    }

    if (showReportDialog) {
        AlertDialog(
            onDismissRequest = { showReportDialog = false },
            containerColor = ElevatedNavy,
            titleContentColor = TextPrimary,
            textContentColor = TextPrimary,
            title = { Text("Report $peerName", fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = reportReason,
                    onValueChange = { reportReason = it },
                    label = { Text("Reason") },
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.submitSafetyReport(peerUid, peerName, "chat", reportReason)
                        showReportDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = RoseAlert, contentColor = Color.White),
                ) {
                    Text("Submit Report")
                }
            },
            dismissButton = {
                TextButton(onClick = { showReportDialog = false }) { Text("Cancel", color = TextMuted) }
            },
        )
    }

    if (showBlueTickDialog) {
        BlueTickDialog(
            uiState = uiState,
            onDismiss = { showBlueTickDialog = false },
            onActivate = viewModel::activateBlueTick,
        )
    }
}

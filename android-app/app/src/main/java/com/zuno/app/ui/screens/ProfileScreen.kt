package com.zuno.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.VideoPost
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.model.ZunoDomainRules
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
import com.zuno.app.ui.components.ActivityDashboardDialog
import com.zuno.app.ui.components.BlueTickDialog
import com.zuno.app.ui.components.BuyCoinsDialog
import com.zuno.app.ui.components.ConnectionsBottomSheet
import com.zuno.app.ui.components.CreatorWalletDialog
import com.zuno.app.ui.components.GiftPickerBottomSheet
import com.zuno.app.ui.components.PrivacySettingsDialog
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.components.ZunoBlueTickBadge
import com.zuno.app.ui.components.ZunoMediaImage
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onOpenCreatorProfile: (String) -> Unit,
    onOpenOwnerControl: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenLive: () -> Unit,
    onSignOut: () -> Unit,
    onSelectVideoInFeed: (String) -> Unit,
) {
    val me = uiState.currentUser ?: return
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    val myVideos = remember(uiState.videos, me.uid) {
        uiState.videos.filter { it.creatorUid == me.uid }
    }
    val savedVideos = remember(uiState.videos, uiState.local.savedVideoIds) {
        uiState.videos.filter { uiState.local.savedVideoIds.contains(it.id) }
    }
    val likedVideos = remember(uiState.videos, uiState.likedVideoIds) {
        uiState.videos.filter { uiState.likedVideoIds.contains(it.id) }
    }
    val totalLikes = remember(myVideos) { myVideos.sumOf { it.likesCount } }

    var activeTab by remember { mutableIntStateOf(0) } // 0 = Posts, 1 = Saved, 2 = Liked
    var showEditDialog by remember { mutableStateOf(false) }
    var connectionsSheetTitle by remember { mutableStateOf<String?>(null) }
    var showMenuDrawer by remember { mutableStateOf(false) }
    var showBuyCoinsDialog by remember { mutableStateOf(false) }
    var showWalletDialog by remember { mutableStateOf(false) }
    var showBlueTickDialog by remember { mutableStateOf(false) }
    var showActivityDialog by remember { mutableStateOf(false) }
    var showPrivacyDialog by remember { mutableStateOf(false) }
    var showLiveGateDialog by remember { mutableStateOf(false) }
    var pendingDeleteVideo by remember { mutableStateOf<VideoPost?>(null) }

    val displayedVideos = when (activeTab) {
        1 -> savedVideos
        2 -> likedVideos
        else -> myVideos
    }

    ProfileContentGrid(
        profile = me.copy(blueTickActive = uiState.effectiveBlueTick),
        videos = displayedVideos,
        totalPostsCount = myVideos.size.toLong(),
        followingCount = uiState.followingUids.size.toLong(),
        followersCount = maxOf(me.followersCount, uiState.followerUids.size.toLong()),
        totalLikes = totalLikes,
        coinsBalance = uiState.effectiveCoins,
        walletPkr = uiState.local.walletPkr,
        isOwnProfile = true,
        isOwner = uiState.isOwner,
        isFollowing = false,
        isBlocked = false,
        activeTab = activeTab,
        onSelectTab = { activeTab = it },
        onBack = null,
        onCopyZunoId = {
            if (me.zunoId.isNotBlank()) {
                clipboard.setText(AnnotatedString(me.zunoId))
                viewModel.postMessage("ZUNO ID ${me.zunoId} copied!")
            }
        },
        onShareProfile = {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, "Check out ${me.displayName} (ZUNO ID: ${me.zunoId}) on ZUNO!")
            }
            context.startActivity(Intent.createChooser(sendIntent, "Share ZUNO Profile"))
        },
        onOpenFollowing = { connectionsSheetTitle = "Following" },
        onOpenFollowers = { connectionsSheetTitle = "Followers" },
        onEditProfile = { showEditDialog = true },
        onOpenMenuDrawer = { showMenuDrawer = true },
        onOpenOwnerControl = onOpenOwnerControl,
        onOpenWallet = { showWalletDialog = true },
        onOpenBuyCoins = { showBuyCoinsDialog = true },
        onOpenBlueTick = { showBlueTickDialog = true },
        onSignOut = onSignOut,
        onToggleFollow = {},
        onOpenChat = {},
        onSendGift = {},
        onToggleBlock = {},
        onReportUser = {},
        onRequestDeleteVideo = { pendingDeleteVideo = it },
        onSelectVideoInFeed = onSelectVideoInFeed,
    )

    // Three-Line Menu Drawer (exact web parity)
    if (showMenuDrawer) {
        ModalBottomSheet(
            onDismissRequest = { showMenuDrawer = false },
            containerColor = ElevatedNavy,
            contentColor = TextPrimary,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text("ZUNO Menu", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text("ASSETS & MONETIZATION", color = NeonCyan, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                DrawerMenuRow(Icons.Filled.MonetizationOn, "ZUNO Coins (${uiState.effectiveCoins}c)", "Rs. 1,000 = 800 Coins") {
                    showMenuDrawer = false
                    showBuyCoinsDialog = true
                }
                DrawerMenuRow(Icons.Filled.AccountBalanceWallet, "My Wallet (${ZunoDomainRules.formatPkr(uiState.local.walletPkr)})", "Easypaisa / JazzCash Withdrawals") {
                    showMenuDrawer = false
                    showWalletDialog = true
                }
                DrawerMenuRow(Icons.Filled.Verified, "Blue Tick Verification", if (uiState.effectiveBlueTick) "Active" else "Rs. 1,000/mo") {
                    showMenuDrawer = false
                    showBlueTickDialog = true
                }
                DrawerMenuRow(Icons.Filled.Share, "Share Profile", "Share your ZUNO profile link") {
                    showMenuDrawer = false
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, "Check out ${me.displayName} (ZUNO ID: ${me.zunoId}) on ZUNO! https://zuno-lac.vercel.app/")
                    }
                    runCatching {
                        context.startActivity(Intent.createChooser(shareIntent, "Share ZUNO Profile"))
                    }.onFailure {
                        viewModel.postMessage("Unable to open sharing app.")
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))
                Text("PERSONAL & STUDIO TOOLS", color = NeonCyan, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                DrawerMenuRow(Icons.Filled.BarChart, "Activity Center", "Views, watch stats & creator summary") {
                    showMenuDrawer = false
                    showActivityDialog = true
                }
                DrawerMenuRow(Icons.Filled.LiveTv, "ZUNO Live Studio", if (uiState.isLiveApproved) "Approved — Tap to Go Live" else "1,000+ followers & 30+ days") {
                    showMenuDrawer = false
                    if (uiState.isLiveApproved) {
                        onOpenLive()
                    } else {
                        showLiveGateDialog = true
                    }
                }
                DrawerMenuRow(Icons.Filled.Shield, "Privacy & Safety", "Account visibility, DM & captions") {
                    showMenuDrawer = false
                    showPrivacyDialog = true
                }
                DrawerMenuRow(Icons.Filled.Settings, "Settings and privacy", "Registered IDs, Language, Cache, Support") {
                    showMenuDrawer = false
                    onOpenSettings()
                }
                if (uiState.isOwner) {
                    DrawerMenuRow(Icons.Filled.Shield, "Owner Control Panel", "Users, Treasury, Live & Blue Tick approvals") {
                        showMenuDrawer = false
                        onOpenOwnerControl()
                    }
                }
                DrawerMenuRow(Icons.AutoMirrored.Filled.ExitToApp, "Sign Out", "Log out of this device") {
                    showMenuDrawer = false
                    onSignOut()
                }
                Spacer(modifier = Modifier.height(16.dp))
            }
        }
    }

    if (showEditDialog) {
        EditProfileDialog(
            initialName = me.displayName,
            initialBio = me.bio,
            onDismiss = { showEditDialog = false },
            onSave = { name, bio, avatarUri ->
                viewModel.updateMyProfile(name, bio, avatarUri)
                showEditDialog = false
            },
        )
    }

    if (connectionsSheetTitle != null) {
        val list = if (connectionsSheetTitle == "Following") {
            uiState.followingUids.mapNotNull { uiState.profilesByUid[it] }
        } else {
            uiState.followerUids.mapNotNull { uiState.profilesByUid[it] }
        }
        ConnectionsBottomSheet(
            title = connectionsSheetTitle!!,
            users = list,
            followingUids = uiState.followingUids,
            myUid = me.uid,
            onDismiss = { connectionsSheetTitle = null },
            onOpenProfile = onOpenCreatorProfile,
            onToggleFollow = viewModel::toggleFollow,
        )
    }

    if (showBuyCoinsDialog) {
        BuyCoinsDialog(
            uiState = uiState,
            onDismiss = { showBuyCoinsDialog = false },
            onPurchaseCoins = viewModel::purchaseCoins,
        )
    }

    if (showWalletDialog) {
        CreatorWalletDialog(
            uiState = uiState,
            onDismiss = { showWalletDialog = false },
            onOpenBuyCoins = {
                showWalletDialog = false
                showBuyCoinsDialog = true
            },
            onTopUp = viewModel::topUpWalletPkr,
            onBindAccount = viewModel::bindPayoutAccount,
            onUnbindAccount = viewModel::unbindPayoutAccount,
            onSavePin = viewModel::saveUserPin,
            onWithdraw = viewModel::requestWithdrawal,
            onCopyNotice = viewModel::postMessage,
        )
    }

    if (showBlueTickDialog) {
        BlueTickDialog(
            uiState = uiState,
            onDismiss = { showBlueTickDialog = false },
            onActivate = viewModel::activateBlueTick,
        )
    }

    if (showActivityDialog) {
        ActivityDashboardDialog(
            uiState = uiState,
            onDismiss = { showActivityDialog = false },
        )
    }

    if (showPrivacyDialog) {
        PrivacySettingsDialog(
            settings = uiState.local.privacySettings,
            onDismiss = { showPrivacyDialog = false },
            onSave = viewModel::updatePrivacySettings,
        )
    }

    if (showLiveGateDialog) {
        val elig = ZunoDomainRules.checkLiveEligibility(
            followersCount = maxOf(me.followersCount, uiState.followerUids.size.toLong()),
            createdAtMs = me.createdAtMs,
            isOwner = uiState.isOwner,
        )
        AlertDialog(
            onDismissRequest = { showLiveGateDialog = false },
            containerColor = ElevatedNavy,
            titleContentColor = TextPrimary,
            textContentColor = TextPrimary,
            title = { Text("ZUNO Live Eligibility", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "• Followers: ${elig.followersCount} / 1,000 ${if (elig.followersOk) "✓" else "✗"}",
                        color = if (elig.followersOk) EmeraldOk else AmberWarn,
                    )
                    Text(
                        text = "• Account Age: ${elig.accountAgeDays} / 30 days ${if (elig.ageOk) "✓" else "✗"}",
                        color = if (elig.ageOk) EmeraldOk else AmberWarn,
                    )
                    Text(
                        text = "• Owner Verification: ${if (uiState.isLiveApproved) "Approved" else "Required"}",
                        color = if (uiState.isLiveApproved) EmeraldOk else TextMuted,
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.submitLiveAccessRequest()
                        showLiveGateDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = NeonPink, contentColor = Color.White),
                ) {
                    Text("Request Live Access", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                Row {
                    TextButton(onClick = {
                        showLiveGateDialog = false
                        onOpenLive()
                    }) {
                        Text("Watch Live", color = NeonCyan)
                    }
                    TextButton(onClick = { showLiveGateDialog = false }) {
                        Text("Close", color = TextMuted)
                    }
                }
            },
        )
    }

    val delTarget = pendingDeleteVideo
    if (delTarget != null) {
        AlertDialog(
            onDismissRequest = { pendingDeleteVideo = null },
            containerColor = ElevatedNavy,
            titleContentColor = TextPrimary,
            textContentColor = TextPrimary,
            title = { Text("Delete Post?", fontWeight = FontWeight.Bold) },
            text = { Text("This permanently deletes \"${delTarget.caption.ifBlank { delTarget.title }}\" from ZUNO.") },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteOwnVideo(delTarget)
                        pendingDeleteVideo = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = RoseAlert, contentColor = Color.White),
                ) {
                    Text("Delete", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteVideo = null }) { Text("Cancel", color = TextMuted) }
            },
        )
    }
}

@Composable
fun CreatorProfileScreen(
    targetUid: String,
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
    onOpenChat: (String) -> Unit,
    onSelectVideoInFeed: (String) -> Unit,
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val profile = uiState.profilesByUid[targetUid]
    val myUid = uiState.currentUser?.uid
    val creatorVideos = remember(uiState.videos, targetUid) {
        uiState.videos.filter { it.creatorUid == targetUid }
    }
    val totalLikes = remember(creatorVideos) { creatorVideos.sumOf { it.likesCount } }
    var showGiftSheet by remember { mutableStateOf(false) }
    var showBuyCoins by remember { mutableStateOf(false) }

    if (profile == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(MidnightAbyss)
                .statusBarsPadding()
                .padding(16.dp),
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("Creator profile not found.", color = TextMuted)
            }
        }
        return
    }

    val isBlocked = uiState.local.blockedUids.contains(targetUid)

    ProfileContentGrid(
        profile = profile,
        videos = creatorVideos,
        totalPostsCount = creatorVideos.size.toLong(),
        followingCount = 0L,
        followersCount = profile.followersCount,
        totalLikes = totalLikes,
        coinsBalance = 0L,
        walletPkr = 0.0,
        isOwnProfile = targetUid == myUid,
        isOwner = false,
        isFollowing = uiState.followingUids.contains(targetUid),
        isBlocked = isBlocked,
        activeTab = 0,
        onSelectTab = {},
        onBack = onBack,
        onCopyZunoId = {
            if (profile.zunoId.isNotBlank()) {
                clipboard.setText(AnnotatedString(profile.zunoId))
                viewModel.postMessage("ZUNO ID ${profile.zunoId} copied!")
            }
        },
        onShareProfile = {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, "Follow ${profile.displayName} (ID: ${profile.zunoId}) on ZUNO!")
            }
            context.startActivity(Intent.createChooser(sendIntent, "Share ZUNO Profile"))
        },
        onOpenFollowing = {},
        onOpenFollowers = {},
        onEditProfile = {},
        onOpenMenuDrawer = {},
        onOpenOwnerControl = {},
        onOpenWallet = {},
        onOpenBuyCoins = {},
        onOpenBlueTick = {},
        onSignOut = {},
        onToggleFollow = { viewModel.toggleFollow(targetUid) },
        onOpenChat = { onOpenChat(targetUid) },
        onSendGift = { showGiftSheet = true },
        onToggleBlock = { viewModel.toggleBlockUser(targetUid, profile.displayName) },
        onReportUser = {
            viewModel.submitSafetyReport(targetUid, profile.displayName, "user", "Reported from creator profile")
        },
        onRequestDeleteVideo = {},
        onSelectVideoInFeed = onSelectVideoInFeed,
    )

    if (showGiftSheet) {
        GiftPickerBottomSheet(
            recipientName = profile.displayName,
            userCoins = uiState.effectiveCoins,
            isOwner = uiState.isOwner,
            onDismiss = { showGiftSheet = false },
            onOpenBuyCoins = {
                showGiftSheet = false
                showBuyCoins = true
            },
            onSendGift = { gift: VirtualGiftItem, combo: Int ->
                if (viewModel.sendGift(gift, combo, targetUid, profile.displayName)) {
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

@Composable
private fun ProfileContentGrid(
    profile: PublicProfile,
    videos: List<VideoPost>,
    totalPostsCount: Long,
    followingCount: Long,
    followersCount: Long,
    totalLikes: Long,
    coinsBalance: Long,
    walletPkr: Double,
    isOwnProfile: Boolean,
    isOwner: Boolean,
    isFollowing: Boolean,
    isBlocked: Boolean,
    activeTab: Int,
    onSelectTab: (Int) -> Unit,
    onBack: (() -> Unit)?,
    onCopyZunoId: () -> Unit,
    onShareProfile: () -> Unit,
    onOpenFollowing: () -> Unit,
    onOpenFollowers: () -> Unit,
    onEditProfile: () -> Unit,
    onOpenMenuDrawer: () -> Unit,
    onOpenOwnerControl: () -> Unit,
    onOpenWallet: () -> Unit,
    onOpenBuyCoins: () -> Unit,
    onOpenBlueTick: () -> Unit,
    onSignOut: () -> Unit,
    onToggleFollow: () -> Unit,
    onOpenChat: () -> Unit,
    onSendGift: () -> Unit,
    onToggleBlock: () -> Unit,
    onReportUser: () -> Unit,
    onRequestDeleteVideo: (VideoPost) -> Unit,
    onSelectVideoInFeed: (String) -> Unit,
) {
    LazyVerticalGrid(
        columns = GridCells.Fixed(3),
        contentPadding = PaddingValues(16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding(),
    ) {
        item(span = { GridItemSpan(3) }) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (onBack != null) {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                        }
                    } else {
                        Text(
                            text = "Profile",
                            style = MaterialTheme.typography.titleLarge,
                            color = TextPrimary,
                            fontWeight = FontWeight.Bold,
                        )
                    }

                    if (isOwnProfile) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Surface(
                                color = CardSurface,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, AmberWarn.copy(alpha = 0.5f)),
                                modifier = Modifier.clickable(onClick = onOpenBuyCoins),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Icon(Icons.Filled.MonetizationOn, contentDescription = null, tint = AmberWarn, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("${coinsBalance}c", color = AmberWarn, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                }
                            }
                            if (isOwner) {
                                Spacer(modifier = Modifier.width(6.dp))
                                IconButton(onClick = onOpenOwnerControl) {
                                    Icon(Icons.Filled.Shield, contentDescription = "Owner Control", tint = NeonCyan)
                                }
                            }
                            IconButton(onClick = onOpenMenuDrawer) {
                                Icon(Icons.Filled.Menu, contentDescription = "Menu", tint = TextPrimary)
                            }
                        }
                    } else {
                        Row {
                            IconButton(onClick = onShareProfile) {
                                Icon(Icons.Filled.Share, contentDescription = "Share", tint = TextPrimary)
                            }
                            IconButton(onClick = onToggleBlock) {
                                Icon(Icons.Filled.Block, contentDescription = "Block", tint = if (isBlocked) RoseAlert else TextMuted)
                            }
                            IconButton(onClick = onReportUser) {
                                Icon(Icons.Filled.Flag, contentDescription = "Report", tint = AmberWarn)
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))
                ZunoAvatar(
                    photoUrl = profile.photoUrl,
                    displayName = profile.displayName,
                    size = 86.dp,
                    borderColor = if (profile.blueTickActive) NeonCyan else VioletAccent,
                )
                Spacer(modifier = Modifier.height(10.dp))

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = profile.displayName,
                        style = MaterialTheme.typography.titleLarge,
                        color = TextPrimary,
                        fontWeight = FontWeight.Bold,
                    )
                    if (profile.blueTickActive) {
                        Spacer(modifier = Modifier.width(6.dp))
                        ZunoBlueTickBadge(size = 20.dp)
                    }
                }

                if (profile.zunoId.isNotBlank()) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Surface(
                        color = CardSurface,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, NeonCyan.copy(alpha = 0.45f)),
                        modifier = Modifier.clickable(onClick = onCopyZunoId),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "ZUNO ID: ${profile.zunoId}",
                                color = NeonCyan,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(
                                imageVector = Icons.Filled.ContentCopy,
                                contentDescription = "Copy ID",
                                tint = NeonCyan,
                                modifier = Modifier.size(14.dp),
                            )
                        }
                    }
                }

                if (profile.bio.isNotBlank()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = profile.bio,
                        color = TextMuted,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                ) {
                    if (isOwnProfile) {
                        ProfileStatBox("Following", followingCount, onClick = onOpenFollowing)
                    }
                    ProfileStatBox("Followers", followersCount, onClick = if (isOwnProfile) onOpenFollowers else null)
                    ProfileStatBox("Likes", totalLikes, onClick = null)
                    ProfileStatBox("Posts", totalPostsCount, onClick = null)
                }

                Spacer(modifier = Modifier.height(14.dp))

                if (isOwnProfile) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        OutlinedButton(
                            onClick = onEditProfile,
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, BorderSlate),
                        ) {
                            Icon(Icons.Filled.Edit, contentDescription = null, tint = TextPrimary, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Edit Profile", color = TextPrimary, fontWeight = FontWeight.SemiBold)
                        }
                        if (isOwner) {
                            OutlinedButton(
                                onClick = onOpenOwnerControl,
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(14.dp),
                                border = BorderStroke(1.dp, BorderSlate),
                            ) {
                                Icon(Icons.Filled.Shield, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Owner Control", color = NeonCyan, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    // Wallet & Blue Tick quick cards
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Surface(
                            color = CardSurface,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, EmeraldOk.copy(alpha = 0.45f)),
                            modifier = Modifier
                                .weight(1f)
                                .clickable(onClick = onOpenWallet),
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(Icons.Filled.AccountBalanceWallet, contentDescription = null, tint = EmeraldOk, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Column {
                                    Text("Wallet", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                    Text(ZunoDomainRules.formatPkr(walletPkr), color = EmeraldOk, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                                }
                            }
                        }

                        Surface(
                            color = CardSurface,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, if (profile.blueTickActive) NeonCyan else AmberWarn.copy(alpha = 0.5f)),
                            modifier = Modifier
                                .weight(1f)
                                .clickable(onClick = onOpenBlueTick),
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(Icons.Filled.Verified, contentDescription = null, tint = if (profile.blueTickActive) NeonCyan else AmberWarn, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Column {
                                    Text("Blue Tick", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                    Text(
                                        text = if (profile.blueTickActive) "Verified ✓" else "Get Tick",
                                        color = if (profile.blueTickActive) NeonCyan else AmberWarn,
                                        style = MaterialTheme.typography.labelLarge,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Posts | Saved | Liked tabs
                    TabRow(
                        selectedTabIndex = activeTab,
                        containerColor = ElevatedNavy,
                        contentColor = NeonCyan,
                        modifier = Modifier.clip(RoundedCornerShape(12.dp)),
                    ) {
                        Tab(selected = activeTab == 0, onClick = { onSelectTab(0) }, text = { Text("Posts") })
                        Tab(selected = activeTab == 1, onClick = { onSelectTab(1) }, text = { Text("Saved") })
                        Tab(selected = activeTab == 2, onClick = { onSelectTab(2) }, text = { Text("Liked") })
                    }
                } else {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Button(
                            onClick = onToggleFollow,
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (isFollowing) CardSurface else NeonPink,
                                contentColor = Color.White,
                            ),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text(if (isFollowing) "Following" else "Follow", fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(
                            onClick = onOpenChat,
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, NeonCyan),
                        ) {
                            Text("Message", color = NeonCyan, fontWeight = FontWeight.Bold)
                        }
                        IconButton(
                            onClick = onSendGift,
                            modifier = Modifier
                                .clip(RoundedCornerShape(14.dp))
                                .background(AmberWarn.copy(alpha = 0.2f)),
                        ) {
                            Icon(Icons.Filled.CardGiftcard, contentDescription = "Send Gift", tint = AmberWarn)
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))
            }
        }

        if (videos.isEmpty()) {
            item(span = { GridItemSpan(3) }) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(140.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    val emptyMsg = when {
                        isOwnProfile && activeTab == 1 -> "No saved videos yet. Tap Bookmark on any video!"
                        isOwnProfile && activeTab == 2 -> "No liked videos yet."
                        else -> "No posts published yet."
                    }
                    Text(emptyMsg, color = TextMuted)
                }
            }
        } else {
            items(videos, key = { it.id }) { post ->
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(0.75f)
                        .clip(RoundedCornerShape(12.dp))
                        .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                        .background(CardSurface)
                        .clickable { onSelectVideoInFeed(post.id) },
                ) {
                    ZunoMediaImage(
                        source = post.thumbnail,
                        contentDescription = post.caption,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                    if (isOwnProfile && activeTab == 0) {
                        IconButton(
                            onClick = { onRequestDeleteVideo(post) },
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(4.dp)
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(MidnightAbyss.copy(alpha = 0.72f)),
                        ) {
                            Icon(Icons.Filled.Delete, contentDescription = "Delete", tint = RoseAlert, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DrawerMenuRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Surface(
        color = CardSurface,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BorderSlate),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(icon, contentDescription = null, tint = NeonCyan, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(12.dp))
            Column {
                Text(title, color = TextPrimary, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                Text(subtitle, color = TextMuted, style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

@Composable
private fun ProfileStatBox(
    label: String,
    count: Long,
    onClick: (() -> Unit)?,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier,
    ) {
        Text(
            text = ZunoDomainRules.formatCompactCount(count),
            color = TextPrimary,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = label,
            color = TextMuted,
            style = MaterialTheme.typography.labelSmall,
        )
    }
}

@Composable
private fun EditProfileDialog(
    initialName: String,
    initialBio: String,
    onDismiss: () -> Unit,
    onSave: (String, String, Uri?) -> Unit,
) {
    var name by remember { mutableStateOf(initialName) }
    var bio by remember { mutableStateOf(initialBio) }
    var avatarUri by remember { mutableStateOf<Uri?>(null) }

    val picker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) avatarUri = uri
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = ElevatedNavy,
        titleContentColor = TextPrimary,
        textContentColor = TextPrimary,
        title = { Text("Edit Profile", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = {
                        picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = if (avatarUri == null) "Change Profile Photo" else "New Photo Selected ✓",
                        color = NeonCyan,
                    )
                }
                OutlinedTextField(
                    value = name,
                    onValueChange = { if (it.length <= 80) name = it },
                    label = { Text("Display Name") },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NeonCyan,
                        unfocusedBorderColor = BorderSlate,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                    ),
                )
                OutlinedTextField(
                    value = bio,
                    onValueChange = { if (it.length <= 160) bio = it },
                    label = { Text("Bio") },
                    maxLines = 3,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NeonCyan,
                        unfocusedBorderColor = BorderSlate,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                    ),
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(name, bio, avatarUri) },
                colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
            ) {
                Text("Save", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = TextMuted)
            }
        },
    )
}

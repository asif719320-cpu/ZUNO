package com.zuno.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Cached
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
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
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.zuno.app.core.model.PayoutProvider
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
import com.zuno.app.ui.components.BlueTickDialog
import com.zuno.app.ui.components.BuyCoinsDialog
import com.zuno.app.ui.components.CreatorWalletDialog
import com.zuno.app.ui.components.PrivacySettingsDialog
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.components.ZunoBlueTickBadge
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState

@Composable
fun SettingsPrivacyScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
    onOpenOwnerControl: () -> Unit,
    onSignOut: () -> Unit,
) {
    val me = uiState.currentUser ?: return
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current

    var showDirectory by remember { mutableStateOf(false) }
    var showPrivacyModal by remember { mutableStateOf(false) }
    var showBlockedModal by remember { mutableStateOf(false) }
    var showWalletModal by remember { mutableStateOf(false) }
    var showBuyCoinsModal by remember { mutableStateOf(false) }
    var showBlueTickModal by remember { mutableStateOf(false) }
    var showReportDialog by remember { mutableStateOf(false) }
    var showTermsDialog by remember { mutableStateOf(false) }
    var cacheSummary by remember { mutableStateOf(viewModel.getVideoCacheSummary()) }
    var problemText by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF7F8FA))
            .statusBarsPadding(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color.White)
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Text(
                text = if (uiState.local.privacySettings.appLanguage == "ur") "سیٹنگز اور پرائیویسی" else "Settings and privacy",
                style = MaterialTheme.typography.titleLarge,
                color = Color(0xFF111827),
                fontWeight = FontWeight.Bold,
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Total Registered ZUNO IDs Card + Expandable Member Directory
            Surface(
                color = Color.White,
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, Color(0xFFE5E7EB)),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { showDirectory = !showDirectory },
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Total Registered ZUNO IDs", color = Color(0xFF6B7280), style = MaterialTheme.typography.labelSmall)
                            Text(
                                text = "${uiState.profiles.size} Members Worldwide",
                                color = Color(0xFF2563EB),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Icon(
                            imageVector = if (showDirectory) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                            contentDescription = "Expand",
                            tint = Color(0xFF2563EB),
                        )
                    }
                    if (showDirectory) {
                        Spacer(modifier = Modifier.height(10.dp))
                        uiState.profiles.take(30).forEach { member ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    ZunoAvatar(photoUrl = member.photoUrl, displayName = member.displayName, size = 30.dp)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(member.displayName, color = Color(0xFF111827), style = MaterialTheme.typography.bodySmall)
                                    if (member.blueTickActive) {
                                        Spacer(modifier = Modifier.width(4.dp))
                                        ZunoBlueTickBadge(size = 13.dp)
                                    }
                                }
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.clickable {
                                        clipboard.setText(AnnotatedString(member.zunoId))
                                        viewModel.postMessage("Copied ZUNO ID ${member.zunoId}")
                                    },
                                ) {
                                    Text("ID ${member.zunoId}", color = Color(0xFF2563EB), style = MaterialTheme.typography.labelSmall)
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Icon(Icons.Filled.ContentCopy, contentDescription = null, tint = TextMuted, modifier = Modifier.size(12.dp))
                                }
                            }
                        }
                    }
                }
            }

            val accountIdentifier = uiState.currentPrivateUser?.let { priv ->
                priv.email.ifBlank { priv.phoneNumber }
            }.orEmpty().ifBlank { me.displayName }

            SettingsSectionLabel("Account")
            SettingsRow(
                icon = Icons.Filled.Person,
                title = "Account Information",
                subtitle = "ZUNO ID ${me.zunoId.ifBlank { "Pending" }} • $accountIdentifier",
                onClick = {
                    if (me.zunoId.isNotBlank()) {
                        clipboard.setText(AnnotatedString(me.zunoId))
                        viewModel.postMessage("ZUNO ID ${me.zunoId} copied!")
                    }
                },
            )
            SettingsRow(
                icon = Icons.Filled.Verified,
                title = "Blue Tick Verification (Rs. 1,000/mo)",
                subtitle = if (uiState.effectiveBlueTick) "Active • Direct Messages unlocked" else "Tap to activate verified badge",
                onClick = { showBlueTickModal = true },
            )
            val linkedEmail = uiState.currentPrivateUser?.email?.trim().orEmpty()
            SettingsRow(
                icon = Icons.Filled.Lock,
                title = "Password & Account Security",
                subtitle = if (linkedEmail.isNotBlank()) {
                    "Send password reset email to $linkedEmail"
                } else {
                    "Signed in with ${uiState.currentPrivateUser?.authProvider?.ifBlank { "phone/social" } ?: "ZUNO"}"
                },
                onClick = {
                    if (linkedEmail.isNotBlank()) {
                        viewModel.sendPasswordReset(linkedEmail)
                    } else {
                        viewModel.postMessage("Your account uses phone/social sign-in and does not need a password.")
                    }
                },
            )

            SettingsSectionLabel("Privacy & Security")
            SettingsRow(
                icon = Icons.Filled.Shield,
                title = "Privacy & Direct Messaging Rules",
                subtitle = "Private: ${if (uiState.local.privacySettings.isPrivateAccount) "Yes" else "No"} • DM: ${uiState.local.privacySettings.whoCanMessage} • CC: ${if (uiState.local.privacySettings.autoCaptionsDefault) "On" else "Off"}",
                onClick = { showPrivacyModal = true },
            )
            SettingsRow(
                icon = Icons.Filled.Block,
                title = "Blocked Accounts",
                subtitle = if (uiState.local.blockedUids.isEmpty()) "No blocked creators" else "${uiState.local.blockedUids.size} blocked — tap to manage",
                onClick = { showBlockedModal = true },
            )
            SettingsRow(
                icon = Icons.Filled.Lock,
                title = "Security & 4-Digit Withdrawal PIN",
                subtitle = if (uiState.local.userPin.isBlank()) "No withdrawal PIN set — tap to configure" else "4-digit PIN enabled",
                onClick = { showWalletModal = true },
            )

            SettingsSectionLabel("Balance, Coins & Payouts")
            SettingsRow(
                icon = Icons.Filled.AccountBalanceWallet,
                title = "Creator Wallet & Payouts",
                subtitle = "Balance: ${ZunoDomainRules.formatPkr(uiState.local.walletPkr)} • Min withdraw Rs. 500",
                onClick = { showWalletModal = true },
            )
            SettingsRow(
                icon = Icons.Filled.MonetizationOn,
                title = "ZUNO Coins",
                subtitle = "${uiState.effectiveCoins} Coins • Rate: Rs. 1,000 = 800 Coins",
                onClick = { showBuyCoinsModal = true },
            )

            SettingsSectionLabel("Playback & Downloads")
            SettingsRow(
                icon = Icons.Filled.Language,
                title = "Video Autoplay",
                subtitle = if (uiState.local.privacySettings.autoplayVideos) "Videos play automatically" else "Tap to enable autoplay",
                onClick = {
                    val cur = uiState.local.privacySettings
                    viewModel.updatePrivacySettings(cur.copy(autoplayVideos = !cur.autoplayVideos))
                },
            )
            SettingsRow(
                icon = Icons.Filled.Cached,
                title = "Data Saver",
                subtitle = if (uiState.local.privacySettings.dataSaver) "On • Reduce video data usage" else "Off • Standard playback",
                onClick = {
                    val cur = uiState.local.privacySettings
                    viewModel.updatePrivacySettings(cur.copy(dataSaver = !cur.dataSaver))
                },
            )
            SettingsRow(
                icon = Icons.Filled.Lock,
                title = "Download on Wi-Fi only",
                subtitle = if (uiState.local.privacySettings.downloadsWifiOnly) "Enabled" else "Disabled",
                onClick = {
                    val cur = uiState.local.privacySettings
                    viewModel.updatePrivacySettings(cur.copy(downloadsWifiOnly = !cur.downloadsWifiOnly))
                },
            )

            SettingsSectionLabel("Notifications")
            SettingsRow(
                icon = Icons.Filled.Shield,
                title = "All Notifications",
                subtitle = if (uiState.local.privacySettings.notificationsEnabled) "Enabled" else "Paused",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(notificationsEnabled = !p.notificationsEnabled)) },
            )
            SettingsRow(
                icon = Icons.Filled.Person,
                title = "Likes Notifications",
                subtitle = if (uiState.local.privacySettings.likeNotifications) "On" else "Off",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(likeNotifications = !p.likeNotifications)) },
            )
            SettingsRow(
                icon = Icons.Filled.Person,
                title = "Comments Notifications",
                subtitle = if (uiState.local.privacySettings.commentNotifications) "On" else "Off",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(commentNotifications = !p.commentNotifications)) },
            )
            SettingsRow(
                icon = Icons.Filled.Person,
                title = "New Followers Notifications",
                subtitle = if (uiState.local.privacySettings.followNotifications) "On" else "Off",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(followNotifications = !p.followNotifications)) },
            )
            SettingsRow(
                icon = Icons.Filled.Person,
                title = "Direct Message Notifications",
                subtitle = if (uiState.local.privacySettings.messageNotifications) "On" else "Off",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(messageNotifications = !p.messageNotifications)) },
            )

            SettingsSectionLabel("Accessibility")
            SettingsRow(
                icon = Icons.Filled.Language,
                title = "Larger Text",
                subtitle = if (uiState.local.privacySettings.largerText) "Enabled" else "Disabled",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(largerText = !p.largerText)) },
            )
            SettingsRow(
                icon = Icons.Filled.Shield,
                title = "High Contrast",
                subtitle = if (uiState.local.privacySettings.highContrast) "Enabled" else "Disabled",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(highContrast = !p.highContrast)) },
            )
            SettingsRow(
                icon = Icons.Filled.Cached,
                title = "Reduce Motion",
                subtitle = if (uiState.local.privacySettings.reduceMotion) "Enabled" else "Disabled",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(reduceMotion = !p.reduceMotion)) },
            )

            SettingsSectionLabel("Content Preferences")
            SettingsRow(
                icon = Icons.Filled.Flag,
                title = "Sensitive Content Filter",
                subtitle = if (uiState.local.privacySettings.sensitiveContent) "Filter enabled" else "Standard content recommendations",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(sensitiveContent = !p.sensitiveContent)) },
            )
            SettingsRow(
                icon = Icons.Filled.Language,
                title = "Personalized Recommendations",
                subtitle = if (uiState.local.privacySettings.personalizedRecommendations) "Enabled" else "Disabled",
                onClick = { val p = uiState.local.privacySettings; viewModel.updatePrivacySettings(p.copy(personalizedRecommendations = !p.personalizedRecommendations)) },
            )

            SettingsSectionLabel("Content & Storage")
            SettingsRow(
                icon = Icons.Filled.Language,
                title = "Language (English / اردو)",
                subtitle = if (uiState.local.privacySettings.appLanguage == "ur") "Current: اردو (Urdu)" else "Current: English",
                onClick = {
                    val cur = uiState.local.privacySettings
                    val nextLang = if (cur.appLanguage == "en") "ur" else "en"
                    viewModel.updatePrivacySettings(cur.copy(appLanguage = nextLang))
                },
            )
            SettingsRow(
                icon = Icons.Filled.Cached,
                title = "Clear Video Cache",
                subtitle = cacheSummary,
                onClick = {
                    viewModel.clearVideoCache()
                    cacheSummary = viewModel.getVideoCacheSummary()
                },
            )

            if (uiState.isOwner) {
                SettingsSectionLabel("Owner Administration")
                SettingsRow(
                    icon = Icons.Filled.Shield,
                    title = "Open ZUNO Owner Control Panel",
                    subtitle = "Users, Blue Tick, Live Approvals, Treasury & Safety Reports",
                    onClick = onOpenOwnerControl,
                )
            }

            SettingsSectionLabel("Support & Policies")
            SettingsRow(
                icon = Icons.Filled.Share,
                title = "Share ZUNO App",
                subtitle = "Invite friends to watch & create on ZUNO",
                onClick = {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(
                            Intent.EXTRA_TEXT,
                            "Join me on ZUNO! Watch short videos, go live & earn rewards: https://zuno-lac.vercel.app/"
                        )
                    }
                    runCatching {
                        context.startActivity(Intent.createChooser(shareIntent, "Share ZUNO"))
                    }.onFailure {
                        clipboard.setText(AnnotatedString("https://zuno-lac.vercel.app/"))
                        viewModel.postMessage("ZUNO link copied to clipboard!")
                    }
                },
            )
            SettingsRow(
                icon = Icons.Filled.Flag,
                title = "Report a Problem",
                subtitle = "Send feedback or report bugs/safety issues",
                onClick = { showReportDialog = true },
            )
            SettingsRow(
                icon = Icons.Filled.Description,
                title = "Terms & Creator Payout Policies",
                subtitle = "Coin conversion, creator revenue share & safety standards",
                onClick = { showTermsDialog = true },
            )

            Spacer(modifier = Modifier.height(6.dp))
            OutlinedButton(
                onClick = onSignOut,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, RoseAlert),
            ) {
                Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = null, tint = RoseAlert)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Log out", color = Color(0xFFDC2626), fontWeight = FontWeight.Bold)
            }
            Spacer(modifier = Modifier.height(20.dp))
        }
    }

    if (showPrivacyModal) {
        PrivacySettingsDialog(
            settings = uiState.local.privacySettings,
            onDismiss = { showPrivacyModal = false },
            onSave = viewModel::updatePrivacySettings,
        )
    }

    if (showBlockedModal) {
        AlertDialog(
            onDismissRequest = { showBlockedModal = false },
            containerColor = Color.White,
            titleContentColor = Color(0xFF111827),
            textContentColor = Color(0xFF111827),
            title = { Text("Blocked Accounts", fontWeight = FontWeight.Bold) },
            text = {
                val blockedList = uiState.local.blockedUids.toList()
                if (blockedList.isEmpty()) {
                    Text(
                        text = "You haven't blocked any creators yet.",
                        color = Color(0xFF6B7280),
                        style = MaterialTheme.typography.bodySmall,
                    )
                } else {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        blockedList.forEach { blockedUid ->
                            val profile = uiState.profilesByUid[blockedUid]
                            val label = profile?.displayName?.ifBlank { "Creator $blockedUid" } ?: "Creator $blockedUid"
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(label, color = Color(0xFF111827), style = MaterialTheme.typography.bodyMedium)
                                    if (!profile?.zunoId.isNullOrBlank()) {
                                        Text("ZUNO ID ${profile?.zunoId}", color = Color(0xFF6B7280), style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                                TextButton(onClick = { viewModel.toggleBlockUser(blockedUid, label) }) {
                                    Text("Unblock", color = Color(0xFF2563EB), fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showBlockedModal = false }) {
                    Text("Close", color = Color(0xFF2563EB), fontWeight = FontWeight.Bold)
                }
            },
        )
    }

    if (showWalletModal) {
        CreatorWalletDialog(
            uiState = uiState,
            onDismiss = { showWalletModal = false },
            isOwner = uiState.isOwner,
            onOpenBuyCoins = {
                showWalletModal = false
                showBuyCoinsModal = true
            },
            onTopUp = { amt, prov: PayoutProvider, tid -> viewModel.topUpWalletPkr(amt, prov, tid) },
            onBindAccount = viewModel::bindPayoutAccount,
            onUnbindAccount = viewModel::unbindPayoutAccount,
            onSavePin = viewModel::saveUserPin,
            onWithdraw = viewModel::requestWithdrawal,
            onCopyNotice = viewModel::postMessage,
        )
    }

    if (showBuyCoinsModal) {
        BuyCoinsDialog(
            uiState = uiState,
            onDismiss = { showBuyCoinsModal = false },
            onPurchaseCoins = viewModel::purchaseCoins,
        )
    }

    if (showBlueTickModal) {
        BlueTickDialog(
            uiState = uiState,
            onDismiss = { showBlueTickModal = false },
            onActivate = viewModel::activateBlueTick,
        )
    }

    if (showReportDialog) {
        AlertDialog(
            onDismissRequest = { showReportDialog = false },
            containerColor = Color.White,
            titleContentColor = Color(0xFF111827),
            textContentColor = Color(0xFF111827),
            title = { Text("Report a Problem", fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = problemText,
                    onValueChange = { problemText = it },
                    label = { Text("Describe the issue") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = Color(0xFF2563EB), unfocusedBorderColor = Color(0xFFE5E7EB), focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.submitSafetyReport(me.uid, me.displayName, "app_feedback", problemText)
                        problemText = ""
                        showReportDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                ) {
                    Text("Submit", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showReportDialog = false }) { Text("Cancel", color = Color(0xFF6B7280)) }
            },
        )
    }

    if (showTermsDialog) {
        AlertDialog(
            onDismissRequest = { showTermsDialog = false },
            containerColor = Color.White,
            titleContentColor = Color(0xFF111827),
            textContentColor = Color(0xFF111827),
            title = { Text("ZUNO Terms & Payout Policies", fontWeight = FontWeight.Bold) },
            text = {
                Text(
                    text = "• Official Coin Rate: Rs. 1,000 = 800 ZUNO Coins (Rs. 1.25/coin).\n" +
                        "• Creator Gift Share: Rs. 0.70 per coin sent by supporters.\n" +
                        "• Withdrawals: Minimum Rs. 500 via bound Easypaisa or JazzCash + 4-digit PIN. Requests >= Rs. 5,000 go through Owner verification.\n" +
                        "• Blue Tick: Rs. 1,000 for 30 days, unlocks Private Messaging.\n" +
                        "• Live Hosting: Requires 1,000+ followers, 30+ days account age & Owner approval.",
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFF111827),
                )
            },
            confirmButton = {
                TextButton(onClick = { showTermsDialog = false }) { Text("Close", color = Color(0xFF2563EB), fontWeight = FontWeight.Bold) }
            },
        )
    }
}

@Composable
private fun SettingsSectionLabel(text: String) {
    Text(
        text = text.uppercase(),
        color = Color(0xFF2563EB),
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(top = 6.dp),
    )
}

@Composable
private fun SettingsRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Surface(
        color = Color.White,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, Color(0xFFE5E7EB)),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(icon, contentDescription = null, tint = Color(0xFF2563EB), modifier = Modifier.size(22.dp))
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(title, color = Color(0xFF111827), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                Text(subtitle, color = Color(0xFF6B7280), style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

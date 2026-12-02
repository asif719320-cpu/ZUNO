package com.zuno.app.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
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
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.components.ZunoBlueTickBadge
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState

@Composable
fun OwnerControlScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    onBack: () -> Unit,
    onVisitProfile: (String) -> Unit,
) {
    if (!uiState.isOwner) {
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
                Text("Owner verification required.", color = RoseAlert, fontWeight = FontWeight.Bold)
            }
        }
        return
    }

    // Owner PIN Gate
    if (!uiState.local.ownerPanelUnlocked) {
        var pinDraft by remember { mutableStateOf("") }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(MidnightAbyss)
                .statusBarsPadding()
                .padding(24.dp),
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Spacer(modifier = Modifier.height(40.dp))
            Surface(
                color = CardSurface,
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.dp, NeonCyan.copy(alpha = 0.5f)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Icon(Icons.Filled.Lock, contentDescription = null, tint = NeonCyan)
                    Text("Owner Control PIN Gate", color = TextPrimary, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text("Enter 4-digit Owner Security PIN (Default: 1005)", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(
                        value = pinDraft,
                        onValueChange = { if (it.length <= 4) pinDraft = it.filter { c -> c.isDigit() } },
                        label = { Text("4-Digit PIN") },
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                    )
                    Button(
                        onClick = { viewModel.verifyAndUnlockOwnerPanel(pinDraft) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                    ) {
                        Text("Unlock Owner Control", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        return
    }

    var selectedTab by rememberSaveable { mutableIntStateOf(0) } // 0 Users, 1 Blue Tick, 2 Live, 3 Treasury, 4 Reports
    var searchQuery by rememberSaveable { mutableStateOf("") }
    val privateByUid = remember(uiState.ownerPrivateUsers) {
        uiState.ownerPrivateUsers.associateBy { it.uid }
    }

    val filteredMembers = remember(uiState.profiles, privateByUid, searchQuery) {
        val clean = searchQuery.trim().lowercase()
        uiState.profiles.filter { pub ->
            if (clean.isEmpty()) return@filter true
            val priv = privateByUid[pub.uid]
            pub.displayName.lowercase().contains(clean) ||
                pub.zunoId.lowercase().contains(clean) ||
                (priv?.email?.lowercase()?.contains(clean) == true) ||
                (priv?.phoneNumber?.lowercase()?.contains(clean) == true)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss)
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Icon(Icons.Filled.Shield, contentDescription = null, tint = NeonCyan)
            Spacer(modifier = Modifier.width(8.dp))
            Column {
                Text(
                    text = "ZUNO Owner Control",
                    style = MaterialTheme.typography.titleLarge,
                    color = TextPrimary,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = "Verified Owner Panel • Profile Visit Only (No Login-As)",
                    style = MaterialTheme.typography.labelSmall,
                    color = NeonCyan,
                )
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OwnerSummaryCard("Members", uiState.profiles.size.toString(), Modifier.weight(1f))
            OwnerSummaryCard("Posts", uiState.videos.size.toString(), Modifier.weight(1f))
            OwnerSummaryCard("Blue Tick", uiState.profiles.count { it.blueTickActive }.toString(), Modifier.weight(1f))
            OwnerSummaryCard("Treasury", ZunoDomainRules.formatPkr(uiState.local.adminRevenuePkr), Modifier.weight(1f))
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            listOf("Users", "Blue Tick", "Live", "Treasury", "Reports").forEachIndexed { idx, label ->
                val active = selectedTab == idx
                Surface(
                    color = if (active) NeonCyan else CardSurface,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.clickable { selectedTab = idx },
                ) {
                    Text(
                        text = label,
                        color = if (active) MidnightAbyss else TextPrimary,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        when (selectedTab) {
            0 -> {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search ZUNO ID, name, email, or phone...", color = TextMuted) },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = NeonCyan) },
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
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize()) {
                    items(filteredMembers, key = { it.uid }) { member ->
                        val priv = privateByUid[member.uid]
                        val currentCoins = priv?.coins ?: 0L
                        Surface(
                            color = CardSurface,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, BorderSlate),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    ZunoAvatar(photoUrl = member.photoUrl, displayName = member.displayName, size = 44.dp)
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(member.displayName, color = TextPrimary, fontWeight = FontWeight.Bold)
                                            if (member.blueTickActive) {
                                                Spacer(modifier = Modifier.width(4.dp))
                                                ZunoBlueTickBadge()
                                            }
                                        }
                                        Text(
                                            text = "ID: ${member.zunoId.ifBlank { "Pending" }} • ${member.role.raw.uppercase()}",
                                            color = NeonCyan,
                                            style = MaterialTheme.typography.labelSmall,
                                        )
                                        if (!priv?.email.isNullOrBlank()) {
                                            Text(priv!!.email, color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = { onVisitProfile(member.uid) },
                                        border = BorderStroke(1.dp, NeonCyan),
                                        shape = RoundedCornerShape(10.dp),
                                    ) {
                                        Text("Visit", color = NeonCyan, style = MaterialTheme.typography.labelMedium)
                                    }
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text("Coins: $currentCoins", color = TextPrimary, style = MaterialTheme.typography.labelLarge)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Button(
                                            onClick = { viewModel.ownerGrantCoins(member.uid, currentCoins + 500L) },
                                            colors = ButtonDefaults.buttonColors(containerColor = VioletAccent, contentColor = Color.White),
                                            shape = RoundedCornerShape(10.dp),
                                        ) {
                                            Text("+500 Coins", style = MaterialTheme.typography.labelSmall)
                                        }
                                        Button(
                                            onClick = { viewModel.ownerSetBlueTick(member.uid, !member.blueTickActive) },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = if (member.blueTickActive) RoseAlert else EmeraldOk,
                                                contentColor = MidnightAbyss,
                                            ),
                                            shape = RoundedCornerShape(10.dp),
                                        ) {
                                            Text(
                                                text = if (member.blueTickActive) "Remove Tick" else "Activate Tick",
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Bold,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize()) {
                    if (uiState.local.blueTickRequests.isEmpty()) {
                        item { Text("No Blue Tick requests recorded yet.", color = TextMuted) }
                    } else {
                        items(uiState.local.blueTickRequests, key = { it.id }) { req ->
                            Surface(color = CardSurface, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, BorderSlate), modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${req.userName} (ID ${req.zunoId})", color = TextPrimary, fontWeight = FontWeight.Bold)
                                        Text("${req.paymentMethod} • TID: ${req.transactionId} • ${req.status.uppercase()}", color = NeonCyan, style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (req.status == "pending") {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Button(onClick = { viewModel.reviewBlueTickRequest(req.id, true) }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldOk, contentColor = MidnightAbyss)) {
                                                Text("Approve", style = MaterialTheme.typography.labelSmall)
                                            }
                                            OutlinedButton(onClick = { viewModel.reviewBlueTickRequest(req.id, false) }) {
                                                Text("Reject", color = RoseAlert, style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            2 -> {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize()) {
                    if (uiState.local.liveRequests.isEmpty()) {
                        item { Text("No Live eligibility requests yet.", color = TextMuted) }
                    } else {
                        items(uiState.local.liveRequests, key = { it.id }) { req ->
                            Surface(color = CardSurface, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, BorderSlate), modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${req.userName} (ID ${req.zunoId})", color = TextPrimary, fontWeight = FontWeight.Bold)
                                        Text("${req.followersCount} followers • ${req.accountAgeDays} days • ${req.status.uppercase()}", color = NeonCyan, style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (req.status == "pending") {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Button(onClick = { viewModel.reviewLiveRequest(req.id, true) }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldOk, contentColor = MidnightAbyss)) {
                                                Text("Approve", style = MaterialTheme.typography.labelSmall)
                                            }
                                            OutlinedButton(onClick = { viewModel.reviewLiveRequest(req.id, false) }) {
                                                Text("Reject", color = RoseAlert, style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            3 -> {
                var recvDraft by remember { mutableStateOf(uiState.local.ownerReceivingAccount) }
                var newPinDraft by remember { mutableStateOf("") }
                var withdrawDraft by remember { mutableStateOf("500") }

                LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxSize()) {
                    item {
                        Surface(color = CardSurface, shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, NeonCyan.copy(alpha = 0.45f)), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("Owner Revenue Treasury", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                Text(ZunoDomainRules.formatPkr(uiState.local.adminRevenuePkr), color = EmeraldOk, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    OutlinedTextField(
                                        value = withdrawDraft,
                                        onValueChange = { withdrawDraft = it.filter { c -> c.isDigit() } },
                                        label = { Text("Withdraw PKR") },
                                        singleLine = true,
                                        modifier = Modifier.weight(1f),
                                        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                                    )
                                    Button(
                                        onClick = { viewModel.withdrawOwnerTreasury(withdrawDraft.toDoubleOrNull() ?: 0.0) },
                                        colors = ButtonDefaults.buttonColors(containerColor = NeonPink, contentColor = Color.White),
                                    ) {
                                        Text("Withdraw")
                                    }
                                }
                            }
                        }
                    }

                    item {
                        Surface(color = CardSurface, shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, BorderSlate), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("Official ZUNO Receiving Number & Owner PIN", color = NeonCyan, fontWeight = FontWeight.Bold)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    OutlinedTextField(
                                        value = recvDraft,
                                        onValueChange = { recvDraft = it.filter { c -> c.isDigit() } },
                                        label = { Text("Easypaisa/JazzCash") },
                                        singleLine = true,
                                        modifier = Modifier.weight(1f),
                                        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                                    )
                                    Button(onClick = { viewModel.updateOwnerReceivingAccount(recvDraft) }) { Text("Save") }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    OutlinedTextField(
                                        value = newPinDraft,
                                        onValueChange = { if (it.length <= 4) newPinDraft = it.filter { c -> c.isDigit() } },
                                        label = { Text("New 4-Digit Owner PIN") },
                                        singleLine = true,
                                        modifier = Modifier.weight(1f),
                                        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                                    )
                                    Button(onClick = {
                                        viewModel.updateOwnerControlPin(newPinDraft)
                                        newPinDraft = ""
                                    }) { Text("Update") }
                                }
                            }
                        }
                    }

                    item {
                        Text("User Withdrawal Reviews (>= Rs. 5,000)", color = AmberWarn, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    }
                    if (uiState.local.withdrawalReviews.isEmpty()) {
                        item { Text("No high-value withdrawals pending review.", color = TextMuted) }
                    } else {
                        items(uiState.local.withdrawalReviews, key = { it.id }) { wd ->
                            Surface(color = CardSurface, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, BorderSlate), modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${wd.userName} • ${ZunoDomainRules.formatPkr(wd.amountPkr)}", color = TextPrimary, fontWeight = FontWeight.Bold)
                                        Text("${wd.provider} (${wd.mobileNumber}) • ${wd.status.uppercase()}", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (wd.status == "pending") {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Button(onClick = { viewModel.reviewWithdrawalRequest(wd.id, true) }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldOk, contentColor = MidnightAbyss)) {
                                                Text("Pay", style = MaterialTheme.typography.labelSmall)
                                            }
                                            OutlinedButton(onClick = { viewModel.reviewWithdrawalRequest(wd.id, false) }) {
                                                Text("Refund", color = RoseAlert, style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            4 -> {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize()) {
                    if (uiState.local.safetyReports.isEmpty()) {
                        item { Text("No safety reports filed yet.", color = TextMuted) }
                    } else {
                        items(uiState.local.safetyReports, key = { it.id }) { rep ->
                            Surface(color = CardSurface, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, BorderSlate), modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text("${rep.targetName} (${rep.targetType}) • ${rep.status.uppercase()}", color = TextPrimary, fontWeight = FontWeight.Bold)
                                    Text("Reported by ${rep.reporterName}: ${rep.reason}", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                                    if (rep.status == "open") {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(onClick = { viewModel.resolveSafetyReport(rep.id, "warned") }, colors = ButtonDefaults.buttonColors(containerColor = AmberWarn, contentColor = MidnightAbyss)) {
                                                Text("Warn", style = MaterialTheme.typography.labelSmall)
                                            }
                                            Button(onClick = { viewModel.resolveSafetyReport(rep.id, "suspended") }, colors = ButtonDefaults.buttonColors(containerColor = RoseAlert, contentColor = Color.White)) {
                                                Text("Suspend", style = MaterialTheme.typography.labelSmall)
                                            }
                                            OutlinedButton(onClick = { viewModel.resolveSafetyReport(rep.id, "dismissed") }) {
                                                Text("Dismiss", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                            }
                                        }
                                    }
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
private fun OwnerSummaryCard(
    title: String,
    value: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.border(1.dp, BorderSlate, RoundedCornerShape(14.dp)),
        color = ElevatedNavy,
        shape = RoundedCornerShape(14.dp),
    ) {
        Column(
            modifier = Modifier.padding(10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(value, color = NeonCyan, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            Text(title, color = TextMuted, style = MaterialTheme.typography.labelSmall, maxLines = 1)
        }
    }
}

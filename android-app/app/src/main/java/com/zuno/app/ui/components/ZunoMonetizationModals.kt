package com.zuno.app.ui.components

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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MonetizationOn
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
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.zuno.app.core.model.PayoutProvider
import com.zuno.app.core.model.PrivacySettings
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.model.ZunoCatalog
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
import com.zuno.app.ui.state.ZunoUiState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GiftPickerBottomSheet(
    recipientName: String,
    userCoins: Long,
    isOwner: Boolean,
    onDismiss: () -> Unit,
    onOpenBuyCoins: () -> Unit,
    onSendGift: (VirtualGiftItem, Int) -> Unit,
) {
    var selectedGift by remember { mutableStateOf(ZunoCatalog.GIFT_CATALOG.first()) }
    var selectedCombo by remember { mutableIntStateOf(1) }
    val totalCost = selectedGift.coins * selectedCombo
    val creatorShare = ZunoDomainRules.creatorEarningsPkr(totalCost)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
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
                Column {
                    Text(
                        text = "Send Gift to $recipientName",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "Balance: ${if (isOwner) "Unlimited (Owner)" else "$userCoins Coins"} • Rs. 1,000 = 800 Coins",
                        color = NeonCyan,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
                OutlinedButton(
                    onClick = onOpenBuyCoins,
                    border = BorderStroke(1.dp, AmberWarn),
                    shape = RoundedCornerShape(10.dp),
                ) {
                    Icon(Icons.Filled.MonetizationOn, contentDescription = null, tint = AmberWarn, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Buy Coins", color = AmberWarn, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 8 Gifts in 2 rows of 4
            ZunoCatalog.GIFT_CATALOG.chunked(4).forEach { rowGifts ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    rowGifts.forEach { gift ->
                        val isSelected = selectedGift.id == gift.id
                        Surface(
                            color = if (isSelected) CardSurface else MidnightAbyss,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(
                                if (isSelected) 1.5.dp else 1.dp,
                                if (isSelected) NeonPink else BorderSlate,
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedGift = gift },
                        ) {
                            Column(
                                modifier = Modifier.padding(vertical = 10.dp, horizontal = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Text(gift.badgeEmoji, style = MaterialTheme.typography.headlineSmall)
                                Spacer(modifier = Modifier.height(3.dp))
                                Text(
                                    text = gift.name,
                                    color = TextPrimary,
                                    style = MaterialTheme.typography.labelSmall,
                                    maxLines = 1,
                                )
                                Text(
                                    text = "${gift.coins}c",
                                    color = AmberWarn,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text("Combo Multiplier", color = TextMuted, style = MaterialTheme.typography.labelSmall)
            Spacer(modifier = Modifier.height(6.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ZunoCatalog.GIFT_COMBO_OPTIONS.forEach { combo ->
                    val active = selectedCombo == combo
                    Surface(
                        color = if (active) NeonCyan else CardSurface,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.clickable { selectedCombo = combo },
                    ) {
                        Text(
                            text = "x$combo",
                            color = if (active) MidnightAbyss else TextPrimary,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.labelMedium,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Button(
                onClick = { onSendGift(selectedGift, selectedCombo) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NeonPink, contentColor = Color.White),
                shape = RoundedCornerShape(14.dp),
            ) {
                Icon(Icons.Filled.CardGiftcard, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "Send ${selectedGift.name} x$selectedCombo ($totalCost Coins • Creator +${ZunoDomainRules.formatPkr(creatorShare)})",
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                )
            }
            Spacer(modifier = Modifier.height(14.dp))
        }
    }
}

@Composable
fun BuyCoinsDialog(
    uiState: ZunoUiState,
    onDismiss: () -> Unit,
    onPurchaseCoins: (Long, Double, String, String, Boolean) -> Boolean,
) {
    var selectedCoins by remember { mutableStateOf(80L) }
    var customPkrText by remember { mutableStateOf("") }
    var selectedMethod by remember { mutableStateOf("ZUNO Wallet") }
    var mobileOrTid by remember { mutableStateOf("") }

    val customPkr = customPkrText.toDoubleOrNull() ?: 0.0
    val usingCustom = customPkr >= 5.0
    val finalCoins = if (usingCustom) ZunoDomainRules.coinsFromPkr(customPkr) else selectedCoins
    val finalPricePkr = if (usingCustom) customPkr else ZunoDomainRules.pkrCostForCoins(selectedCoins)

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = ElevatedNavy,
        titleContentColor = TextPrimary,
        textContentColor = TextPrimary,
        title = { Text("Buy ZUNO Coins", fontWeight = FontWeight.Bold) },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    text = "Rate: Rs. 1,000 = 800 Coins (Rs. 1.25/coin) • Current: ${uiState.effectiveCoins} Coins",
                    color = NeonCyan,
                    style = MaterialTheme.typography.labelMedium,
                )

                ZunoCatalog.COIN_BUNDLES.chunked(2).forEach { pair ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        pair.forEach { bundle ->
                            val active = !usingCustom && selectedCoins == bundle.coins
                            Surface(
                                color = if (active) CardSurface else MidnightAbyss,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(if (active) 1.5.dp else 1.dp, if (active) NeonCyan else BorderSlate),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable {
                                        selectedCoins = bundle.coins
                                        customPkrText = ""
                                    },
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text("${bundle.coins} Coins", color = TextPrimary, fontWeight = FontWeight.Bold)
                                    Text("Rs. ${bundle.pricePkr}", color = AmberWarn, style = MaterialTheme.typography.labelMedium)
                                    if (bundle.badge != null) {
                                        Text(bundle.badge, color = NeonPink, style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = customPkrText,
                    onValueChange = { customPkrText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Or Custom PKR (>= Rs. 5)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NeonCyan,
                        unfocusedBorderColor = BorderSlate,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                    ),
                )

                Text("Payment Method", color = TextMuted, style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf("ZUNO Wallet", "Easypaisa", "JazzCash").forEach { method ->
                        val active = selectedMethod == method
                        Surface(
                            color = if (active) NeonCyan else CardSurface,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedMethod = method },
                        ) {
                            Text(
                                text = method,
                                color = if (active) MidnightAbyss else TextPrimary,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(vertical = 8.dp, horizontal = 6.dp),
                            )
                        }
                    }
                }

                if (selectedMethod != "ZUNO Wallet") {
                    Text(
                        text = "Official ZUNO Deposit Account: ${uiState.local.ownerReceivingAccount}",
                        color = EmeraldOk,
                        style = MaterialTheme.typography.labelSmall,
                    )
                    OutlinedTextField(
                        value = mobileOrTid,
                        onValueChange = { mobileOrTid = it },
                        label = { Text("Mobile Number or Transaction ID") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = NeonCyan,
                            unfocusedBorderColor = BorderSlate,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary,
                        ),
                    )
                } else {
                    Text(
                        text = "Wallet Balance: ${ZunoDomainRules.formatPkr(uiState.local.walletPkr)}",
                        color = TextMuted,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
        },
        confirmButton = {
            Button(
                enabled = finalCoins > 0L,
                onClick = {
                    val ok = onPurchaseCoins(
                        finalCoins,
                        finalPricePkr,
                        selectedMethod,
                        mobileOrTid.ifBlank { "Instant" },
                        selectedMethod == "ZUNO Wallet",
                    )
                    if (ok) onDismiss()
                },
                colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
            ) {
                Text("Pay ${ZunoDomainRules.formatPkr(finalPricePkr)}", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Close", color = TextMuted) }
        },
    )
}

@Composable
fun CreatorWalletDialog(
    uiState: ZunoUiState,
    onDismiss: () -> Unit,
    isOwner: Boolean = false,
    onOpenBuyCoins: () -> Unit,
    onTopUp: (Double, PayoutProvider, String) -> Unit,
    onBindAccount: (PayoutProvider, String, String) -> Unit,
    onUnbindAccount: () -> Unit,
    onSavePin: (String) -> Unit,
    onWithdraw: (Double, String) -> Boolean,
    onCopyNotice: (String) -> Unit,
) {
    val clipboard = LocalClipboardManager.current
    var tab by remember { mutableIntStateOf(0) } // 0: Overview & Withdraw, 1: Top-Up, 2: Account & PIN, 3: History
    var topUpAmount by remember { mutableStateOf("1000") }
    var topUpProvider by remember { mutableStateOf(PayoutProvider.EASYPAISA) }
    var topUpTid by remember { mutableStateOf("") }

    var bindProvider by remember { mutableStateOf(uiState.local.boundAccount?.provider ?: PayoutProvider.EASYPAISA) }
    var bindTitle by remember { mutableStateOf(uiState.local.boundAccount?.accountTitle ?: uiState.currentUser?.displayName.orEmpty()) }
    var bindMobile by remember { mutableStateOf(uiState.local.boundAccount?.mobileNumber.orEmpty()) }
    var pinDraft by remember { mutableStateOf("") }

    var withdrawAmount by remember { mutableStateOf("500") }
    var withdrawPin by remember { mutableStateOf("") }
    var txFilter by remember { mutableStateOf("All") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = ElevatedNavy,
        titleContentColor = TextPrimary,
        textContentColor = TextPrimary,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.AccountBalanceWallet, contentDescription = null, tint = NeonCyan)
                Spacer(modifier = Modifier.width(8.dp))
                Text("ZUNO Wallet & Payouts", fontWeight = FontWeight.Bold)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Surface(
                    color = CardSurface,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, NeonCyan.copy(alpha = 0.45f)),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text("Available Creator PKR Balance", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                        Text(
                            text = ZunoDomainRules.formatPkr(uiState.local.walletPkr),
                            color = EmeraldOk,
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.ExtraBold,
                        )
                        if (!isOwner) {
                        Text(
                            text = "Coins: ${uiState.effectiveCoins} • Share: Rs. 0.70/coin",
                            color = NeonCyan,
                            style = MaterialTheme.typography.labelSmall,
                        )
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    val walletTabs = if (isOwner) {
                        listOf(0 to "Withdraw", 2 to "Bind/PIN", 3 to "History")
                    } else {
                        listOf(0 to "Withdraw", 1 to "Top-Up", 2 to "Bind/PIN", 3 to "History")
                    }
                    walletTabs.forEach { (tabIndex, label) ->
                        val active = tab == tabIndex
                        Surface(
                            color = if (active) NeonCyan else CardSurface,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { tab = tabIndex },
                        ) {
                            Text(
                                text = label,
                                color = if (active) MidnightAbyss else TextPrimary,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
                            )
                        }
                    }
                }

                when (tab) {
                    0 -> {
                        if (!isOwner) {
                        OutlinedButton(
                            onClick = onOpenBuyCoins,
                            modifier = Modifier.fillMaxWidth(),
                            border = BorderStroke(1.dp, AmberWarn),
                        ) {
                            Icon(Icons.Filled.MonetizationOn, contentDescription = null, tint = AmberWarn, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Buy Coins (Rs. 1,000 = 800 Coins)", color = AmberWarn, fontWeight = FontWeight.Bold)
                        }

                        }

                        val bound = uiState.local.boundAccount
                        Text(
                            text = if (bound == null) {
                                "No payout account bound yet. Open Bind/PIN tab first."
                            } else {
                                "Bound Payout: ${bound.provider.label} • ${bound.mobileNumber}"
                            },
                            color = if (bound == null) AmberWarn else EmeraldOk,
                            style = MaterialTheme.typography.labelSmall,
                        )

                        OutlinedTextField(
                            value = withdrawAmount,
                            onValueChange = { withdrawAmount = it.filter { c -> c.isDigit() } },
                            label = { Text("Withdraw PKR (Min Rs. 500)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        OutlinedTextField(
                            value = withdrawPin,
                            onValueChange = { if (it.length <= 4) withdrawPin = it.filter { c -> c.isDigit() } },
                            label = { Text("4-Digit Security PIN") },
                            visualTransformation = PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        Button(
                            onClick = {
                                val amt = withdrawAmount.toDoubleOrNull() ?: 0.0
                                if (onWithdraw(amt, withdrawPin)) {
                                    withdrawPin = ""
                                }
                            },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = NeonPink, contentColor = Color.White),
                        ) {
                            Text("Withdraw Now (>= Rs. 5,000 Owner Review)", fontWeight = FontWeight.Bold)
                        }
                    }

                    1 -> {
                        Text(
                            text = "Send deposit to Official ZUNO Account: ${uiState.local.ownerReceivingAccount}",
                            color = NeonCyan,
                            style = MaterialTheme.typography.labelSmall,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            PayoutProvider.entries.forEach { p ->
                                val active = topUpProvider == p
                                Surface(
                                    color = if (active) NeonCyan else CardSurface,
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { topUpProvider = p },
                                ) {
                                    Text(
                                        text = p.label,
                                        color = if (active) MidnightAbyss else TextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(10.dp),
                                    )
                                }
                            }
                        }
                        OutlinedTextField(
                            value = topUpAmount,
                            onValueChange = { topUpAmount = it.filter { c -> c.isDigit() } },
                            label = { Text("Deposit Amount (PKR)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        OutlinedTextField(
                            value = topUpTid,
                            onValueChange = { topUpTid = it },
                            label = { Text("Transaction ID (TID)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        Button(
                            onClick = {
                                val amt = topUpAmount.toDoubleOrNull() ?: 0.0
                                onTopUp(amt, topUpProvider, topUpTid)
                                topUpTid = ""
                            },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldOk, contentColor = MidnightAbyss),
                        ) {
                            Text("Confirm Wallet Top-Up", fontWeight = FontWeight.Bold)
                        }
                    }

                    2 -> {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            (if (isOwner) listOf(PayoutProvider.EASYPAISA) else PayoutProvider.entries).forEach { p ->
                                val active = bindProvider == p
                                Surface(
                                    color = if (active) NeonCyan else CardSurface,
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { bindProvider = p },
                                ) {
                                    Text(
                                        text = p.label,
                                        color = if (active) MidnightAbyss else TextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(10.dp),
                                    )
                                }
                            }
                        }
                        OutlinedTextField(
                            value = bindTitle,
                            onValueChange = { bindTitle = it },
                            label = { Text("Account Holder Name") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        OutlinedTextField(
                            value = bindMobile,
                            onValueChange = { bindMobile = it.filter { c -> c.isDigit() } },
                            label = { Text("Mobile Account (03XXXXXXXXX)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            Button(
                                onClick = { onBindAccount(bindProvider, bindTitle, bindMobile) },
                                modifier = Modifier.weight(1f),
                                colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                            ) {
                                Text("Save Account", fontWeight = FontWeight.Bold)
                            }
                            if (uiState.local.boundAccount != null) {
                                OutlinedButton(onClick = onUnbindAccount) {
                                    Text("Unbind", color = RoseAlert)
                                }
                            }
                        }

                        OutlinedTextField(
                            value = pinDraft,
                            onValueChange = { if (it.length <= 4) pinDraft = it.filter { c -> c.isDigit() } },
                            label = { Text(if (uiState.local.userPin.isBlank()) "Create 4-Digit Security PIN" else "Change 4-Digit PIN") },
                            visualTransformation = PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                        Button(
                            onClick = {
                                onSavePin(pinDraft)
                                pinDraft = ""
                            },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = VioletAccent, contentColor = Color.White),
                        ) {
                            Icon(Icons.Filled.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Save Security PIN", fontWeight = FontWeight.Bold)
                        }
                    }

                    3 -> {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                listOf("All", "deposit", "withdrawal", "gift").forEach { f ->
                                    val active = txFilter == f
                                    Surface(
                                        color = if (active) NeonCyan else CardSurface,
                                        shape = RoundedCornerShape(8.dp),
                                        modifier = Modifier.clickable { txFilter = f },
                                    ) {
                                        Text(
                                            text = f.replaceFirstChar { it.uppercase() },
                                            color = if (active) MidnightAbyss else TextMuted,
                                            style = MaterialTheme.typography.labelSmall,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        )
                                    }
                                }
                            }
                            IconButton(onClick = {
                                val csv = uiState.local.transactions.joinToString("\n") {
                                    "${it.id},${it.type},${it.amountPkr},${it.coinsDelta},${it.provider},${it.status},${it.note}"
                                }
                                clipboard.setText(AnnotatedString(csv.ifBlank { "No transactions" }))
                                onCopyNotice("Wallet history copied as CSV!")
                            }) {
                                Icon(Icons.Filled.ContentCopy, contentDescription = "Copy CSV", tint = NeonCyan, modifier = Modifier.size(18.dp))
                            }
                        }
                        val filteredTxs = uiState.local.transactions.filter {
                            txFilter == "All" || it.type == txFilter
                        }
                        if (filteredTxs.isEmpty()) {
                            Text("No wallet transactions recorded yet.", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                        } else {
                            filteredTxs.take(15).forEach { tx ->
                                Surface(color = CardSurface, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(tx.note.ifBlank { tx.type }, color = TextPrimary, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                                            Text("${tx.provider} • ${tx.status}", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                        }
                                        Text(
                                            text = if (tx.coinsDelta != 0L) "${if (tx.coinsDelta > 0) "+" else ""}${tx.coinsDelta}c" else ZunoDomainRules.formatPkr(tx.amountPkr),
                                            color = if (tx.type == "withdrawal" || tx.coinsDelta < 0) AmberWarn else EmeraldOk,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Done", color = NeonCyan, fontWeight = FontWeight.Bold) }
        },
    )
}

@Composable
fun BlueTickDialog(
    uiState: ZunoUiState,
    onDismiss: () -> Unit,
    onActivate: (String, String) -> Unit,
) {
    var method by remember { mutableStateOf("ZUNO Wallet") }
    var tid by remember { mutableStateOf("") }
    val isActive = uiState.effectiveBlueTick

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = ElevatedNavy,
        titleContentColor = TextPrimary,
        textContentColor = TextPrimary,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Verified, contentDescription = null, tint = NeonCyan)
                Spacer(modifier = Modifier.width(8.dp))
                Text("ZUNO Blue Tick (Rs. 1,000/mo)", fontWeight = FontWeight.Bold)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(
                    color = if (isActive) EmeraldOk.copy(alpha = 0.14f) else CardSurface,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, if (isActive) EmeraldOk else BorderSlate),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = if (isActive) "Status: ACTIVE (Verified Badge)" else "Unlock Direct Messaging & Verified Trust",
                            color = if (isActive) EmeraldOk else TextPrimary,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(
                            text = "• Verified Blue Tick next to your name\n• Unlock 1-on-1 Private Chat in Inbox\n• Priority creator visibility (30 days)",
                            color = TextMuted,
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }

                if (!isActive) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                        listOf("ZUNO Wallet", "Easypaisa", "JazzCash").forEach { m ->
                            val selected = method == m
                            Surface(
                                color = if (selected) NeonCyan else CardSurface,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { method = m },
                            ) {
                                Text(
                                    text = m,
                                    color = if (selected) MidnightAbyss else TextPrimary,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(8.dp),
                                )
                            }
                        }
                    }
                    if (method != "ZUNO Wallet") {
                        Text(
                            text = "Deposit Rs. 1,000 to ${uiState.local.ownerReceivingAccount}",
                            color = NeonCyan,
                            style = MaterialTheme.typography.labelSmall,
                        )
                        OutlinedTextField(
                            value = tid,
                            onValueChange = { tid = it },
                            label = { Text("Transaction ID (TID)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = NeonCyan, unfocusedBorderColor = BorderSlate, focusedTextColor = TextPrimary, unfocusedTextColor = TextPrimary),
                        )
                    } else {
                        Text(
                            text = "Wallet PKR: ${ZunoDomainRules.formatPkr(uiState.local.walletPkr)}",
                            color = TextMuted,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
            }
        },
        confirmButton = {
            if (!isActive) {
                Button(
                    onClick = {
                        onActivate(method, tid)
                        onDismiss()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                ) {
                    Text("Activate (Rs. 1,000)", fontWeight = FontWeight.Bold)
                }
            } else {
                TextButton(onClick = onDismiss) { Text("Close", color = NeonCyan) }
            }
        },
        dismissButton = {
            if (!isActive) {
                TextButton(onClick = onDismiss) { Text("Cancel", color = TextMuted) }
            }
        },
    )
}

@Composable
fun ActivityDashboardDialog(
    uiState: ZunoUiState,
    onDismiss: () -> Unit,
) {
    val me = uiState.currentUser ?: return
    val myVideos = uiState.videos.filter { it.creatorUid == me.uid }
    val totalLikes = myVideos.sumOf { it.likesCount }
    val totalViews = myVideos.sumOf { it.viewsCount }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = ElevatedNavy,
        titleContentColor = TextPrimary,
        textContentColor = TextPrimary,
        title = { Text("Creator Activity Center", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DashboardStatRow("ZUNO Member ID", me.zunoId.ifBlank { "100501" })
                DashboardStatRow("Videos Watched", uiState.local.videosWatched.toString())
                DashboardStatRow("Posts Uploaded", myVideos.size.toString())
                DashboardStatRow("Total Views", ZunoDomainRules.formatCompactCount(totalViews))
                DashboardStatRow("Total Likes", ZunoDomainRules.formatCompactCount(totalLikes))
                DashboardStatRow("Followers", maxOf(me.followersCount, uiState.followerUids.size.toLong()).toString())
                DashboardStatRow("ZUNO Coins", uiState.effectiveCoins.toString())
                DashboardStatRow("Wallet PKR", ZunoDomainRules.formatPkr(uiState.local.walletPkr))
                DashboardStatRow("Blue Tick", if (uiState.effectiveBlueTick) "Active" else "Inactive")
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close", color = NeonCyan, fontWeight = FontWeight.Bold) }
        },
    )
}

@Composable
private fun DashboardStatRow(label: String, value: String) {
    Surface(color = CardSurface, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(label, color = TextMuted, style = MaterialTheme.typography.bodySmall)
            Text(value, color = TextPrimary, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun PrivacySettingsDialog(
    settings: PrivacySettings,
    onDismiss: () -> Unit,
    onSave: (PrivacySettings) -> Unit,
) {
    var draft by remember { mutableStateOf(settings) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color.White,
        titleContentColor = Color(0xFF111827),
        textContentColor = Color(0xFF111827),
        title = { Text("Privacy & Safety Controls", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Private Account", fontWeight = FontWeight.SemiBold, color = Color(0xFF111827))
                        Text("Approve who follows you", color = Color(0xFF6B7280), style = MaterialTheme.typography.labelSmall)
                    }
                    Switch(
                        checked = draft.isPrivateAccount,
                        onCheckedChange = { draft = draft.copy(isPrivateAccount = it) },
                        colors = SwitchDefaults.colors(checkedTrackColor = Color(0xFF2563EB)),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Auto-Captions (CC) Default", fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        Text("Show captions on feed videos", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                    }
                    Switch(
                        checked = draft.autoCaptionsDefault,
                        onCheckedChange = { draft = draft.copy(autoCaptionsDefault = it) },
                        colors = SwitchDefaults.colors(checkedTrackColor = NeonCyan),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Push Notifications", fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        Text("Likes, comments, gifts & DMs", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                    }
                    Switch(
                        checked = draft.notificationsEnabled,
                        onCheckedChange = { draft = draft.copy(notificationsEnabled = it) },
                        colors = SwitchDefaults.colors(checkedTrackColor = NeonCyan),
                    )
                }

                Text("Who Can Send You Direct Messages", color = TextMuted, style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf("everyone", "followers", "nobody").forEach { opt ->
                        val active = draft.whoCanMessage == opt
                        Surface(
                            color = if (active) Color(0xFF2563EB) else Color(0xFFF3F4F6),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { draft = draft.copy(whoCanMessage = opt) },
                        ) {
                            Text(
                                text = opt.replaceFirstChar { it.uppercase() },
                                color = if (active) Color.White else Color(0xFF111827),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(8.dp),
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(draft)
                    onDismiss()
                },
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB), contentColor = Color.White),
            ) {
                Text("Save", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextMuted) }
        },
    )
}

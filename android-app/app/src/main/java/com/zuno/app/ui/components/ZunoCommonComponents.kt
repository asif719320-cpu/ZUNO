package com.zuno.app.ui.components

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.VideoComment
import com.zuno.app.core.model.ZunoCatalog
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.core.safety.ModerationPolicyMode
import com.zuno.app.core.safety.ZunoSafetyModeration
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

fun parseColorHexOrNull(hexOrEmpty: String): Color? {
    val clean = hexOrEmpty.trim()
    if (clean.isBlank()) return null
    return runCatching {
        when {
            clean.startsWith("#") -> Color(android.graphics.Color.parseColor(clean))
            clean.startsWith("0x", ignoreCase = true) -> Color(clean.removePrefix("0x").toLong(16))
            clean.startsWith("rgba(", ignoreCase = true) || clean.startsWith("rgb(", ignoreCase = true) -> {
                val inner = clean.substringAfter("(").substringBeforeLast(")")
                val parts = inner.split(",").map { it.trim().toFloat() }
                if (parts.size >= 3) {
                    val r = (parts[0] / 255f).coerceIn(0f, 1f)
                    val g = (parts[1] / 255f).coerceIn(0f, 1f)
                    val b = (parts[2] / 255f).coerceIn(0f, 1f)
                    val a = if (parts.size >= 4) parts[3].coerceIn(0f, 1f) else 1f
                    Color(red = r, green = g, blue = b, alpha = a)
                } else {
                    null
                }
            }
            else -> null
        }
    }.getOrNull()
}

fun buildFilterColorFilter(filterIdOrStyle: String): ColorFilter? {
    if (filterIdOrStyle.isBlank()) return null
    val preset = ZunoCatalog.filterPresetById(filterIdOrStyle)
    if (preset != null) {
        if (preset.id == "normal") return null
        val sat = preset.saturate
        val contrast = preset.contrast
        val bright = (preset.brightness - 1f) * 255f
        val matrix = ColorMatrix().apply {
            setToSaturation(if (preset.grayscale > 0.5f) 0f else sat)
        }
        val arr = matrix.values
        if (contrast != 1f || bright != 0f) {
            val translate = (1f - contrast) * 127.5f + bright
            arr[0] *= contrast; arr[4] += translate
            arr[6] *= contrast; arr[9] += translate
            arr[12] *= contrast; arr[14] += translate
        }
        return ColorFilter.colorMatrix(ColorMatrix(arr))
    }

    // Fallback for Web CSS filter strings (e.g. "contrast(1.32) saturate(1.48) brightness(1.06)")
    val contrast = Regex("""contrast\(([0-9.]+)\)""").find(filterIdOrStyle)?.groupValues?.get(1)?.toFloatOrNull() ?: 1f
    val sat = Regex("""saturate\(([0-9.]+)\)""").find(filterIdOrStyle)?.groupValues?.get(1)?.toFloatOrNull() ?: 1f
    val brightFactor = Regex("""brightness\(([0-9.]+)\)""").find(filterIdOrStyle)?.groupValues?.get(1)?.toFloatOrNull() ?: 1f
    val grayscale = Regex("""grayscale\(([0-9.]+)\)""").find(filterIdOrStyle)?.groupValues?.get(1)?.toFloatOrNull() ?: 0f
    if (contrast == 1f && sat == 1f && brightFactor == 1f && grayscale == 0f) return null

    val matrix = ColorMatrix().apply {
        setToSaturation(if (grayscale > 0.5f) 0f else sat)
    }
    val arr = matrix.values
    val bright = (brightFactor - 1f) * 255f
    if (contrast != 1f || bright != 0f) {
        val translate = (1f - contrast) * 127.5f + bright
        arr[0] *= contrast; arr[4] += translate
        arr[6] *= contrast; arr[9] += translate
        arr[12] *= contrast; arr[14] += translate
    }
    return ColorFilter.colorMatrix(ColorMatrix(arr))
}

@Composable
fun ZunoMediaImage(
    source: String,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    colorFilter: ColorFilter? = null,
) {
    val decodedBitmap: ImageBitmap? = remember(source) {
        if (source.startsWith("data:image", ignoreCase = true) && source.contains("base64,")) {
            runCatching {
                val b64 = source.substringAfter("base64,")
                val bytes = Base64.decode(b64, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
            }.getOrNull()
        } else {
            null
        }
    }

    if (decodedBitmap != null) {
        Image(
            bitmap = decodedBitmap,
            contentDescription = contentDescription,
            modifier = modifier,
            contentScale = contentScale,
            colorFilter = colorFilter,
        )
    } else if (source.isNotBlank() && !source.startsWith("data:", ignoreCase = true)) {
        AsyncImage(
            model = source,
            contentDescription = contentDescription,
            modifier = modifier,
            contentScale = contentScale,
            colorFilter = colorFilter,
        )
    } else {
        Box(
            modifier = modifier.background(
                Brush.linearGradient(listOf(CardSurface, ElevatedNavy))
            ),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Filled.Person,
                contentDescription = contentDescription,
                tint = TextMuted,
                modifier = Modifier.size(28.dp),
            )
        }
    }
}

@Composable
fun ZunoAvatar(
    photoUrl: String,
    displayName: String,
    size: Dp = 44.dp,
    borderColor: Color = NeonCyan,
    onClick: (() -> Unit)? = null,
) {
    val mod = Modifier
        .size(size)
        .clip(CircleShape)
        .border(1.5.dp, borderColor, CircleShape)
        .background(CardSurface)
        .let { if (onClick != null) it.clickable(onClick = onClick) else it }

    if (photoUrl.isNotBlank()) {
        ZunoMediaImage(
            source = photoUrl,
            contentDescription = displayName,
            modifier = mod,
            contentScale = ContentScale.Crop,
        )
    } else {
        Box(modifier = mod, contentAlignment = Alignment.Center) {
            Text(
                text = displayName.firstOrNull()?.uppercaseChar()?.toString() ?: "Z",
                color = NeonCyan,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
fun ZunoBlueTickBadge(
    modifier: Modifier = Modifier,
    size: Dp = 16.dp,
) {
    Icon(
        imageVector = Icons.Filled.Verified,
        contentDescription = "Blue Tick Verified",
        tint = NeonCyan,
        modifier = modifier.size(size),
    )
}

@Composable
fun ZunoConfigErrorBanner(
    message: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = RoseAlert.copy(alpha = 0.16f),
        shape = RoundedCornerShape(14.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, RoseAlert.copy(alpha = 0.6f)),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(
                text = "Firebase Configuration Required",
                style = MaterialTheme.typography.titleSmall,
                color = RoseAlert,
                fontWeight = FontWeight.Bold,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                color = TextPrimary,
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommentsBottomSheet(
    comments: List<VideoComment>,
    onDismiss: () -> Unit,
    onSubmitComment: (String) -> Unit,
    onOpenAuthor: (String) -> Unit = {},
) {
    var draft by remember { mutableStateOf("") }
    var moderationNotice by remember { mutableStateOf<String?>(null) }
    var autoMaskEnabled by remember { mutableStateOf(true) }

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
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Comments (${comments.size})",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Surface(
                        color = EmeraldOk.copy(alpha = 0.15f),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.clickable { autoMaskEnabled = !autoMaskEnabled },
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(Icons.Filled.Shield, contentDescription = null, tint = EmeraldOk, modifier = Modifier.size(12.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (autoMaskEnabled) "Auto-Mask ON" else "Strict Block",
                                color = EmeraldOk,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Filled.Close, contentDescription = "Close", tint = TextMuted)
                }
            }

            if (comments.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(130.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "No comments yet. Be the first to comment!",
                        color = TextMuted,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 120.dp, max = 300.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(comments, key = { it.id }) { comment ->
                        val masked = remember(comment.text) {
                            ZunoSafetyModeration.maskProhibitedText(comment.text).maskedText
                        }
                        Surface(
                            color = CardSurface,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(
                                        text = comment.authorName,
                                        color = NeonCyan,
                                        style = MaterialTheme.typography.labelLarge,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.clickable {
                                            if (comment.authorUid.isNotBlank()) {
                                                onDismiss()
                                                onOpenAuthor(comment.authorUid)
                                            }
                                        },
                                    )
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        Text(
                                            text = "Reply",
                                            color = NeonCyan,
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.clickable {
                                                val prefix = "@${comment.authorName.trim()} "
                                                if (!draft.startsWith(prefix)) {
                                                    draft = (prefix + draft).take(200)
                                                }
                                                moderationNotice = null
                                            },
                                        )
                                        Text(
                                            text = ZunoDomainRules.formatDateTime(comment.createdAtMs),
                                            color = TextMuted,
                                            style = MaterialTheme.typography.labelSmall,
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = masked,
                                    color = TextPrimary,
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Quick polite comment chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ZunoSafetyModeration.POLITE_QUICK_COMMENTS.forEach { quick ->
                    Surface(
                        color = CardSurface,
                        shape = RoundedCornerShape(10.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate),
                        modifier = Modifier.clickable {
                            draft = quick
                            moderationNotice = null
                        },
                    ) {
                        Text(
                            text = quick,
                            color = TextPrimary,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                }
            }

            if (moderationNotice != null) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = moderationNotice!!,
                    color = RoseAlert,
                    style = MaterialTheme.typography.labelSmall,
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = draft,
                    onValueChange = {
                        if (it.length <= 200) {
                            draft = it
                            moderationNotice = null
                        }
                    },
                    placeholder = { Text("Add a polite comment...", color = TextMuted) },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NeonCyan,
                        unfocusedBorderColor = BorderSlate,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                    ),
                    shape = RoundedCornerShape(14.dp),
                )
                Spacer(modifier = Modifier.width(8.dp))
                IconButton(
                    onClick = {
                        val mode = if (autoMaskEnabled) {
                            ModerationPolicyMode.AUTO_MASK
                        } else {
                            ModerationPolicyMode.STRICT_BLOCK
                        }
                        val check = ZunoSafetyModeration.moderateChatMessage(draft, mode)
                        if (!check.allowed) {
                            moderationNotice = check.reason ?: "Comment blocked by ZUNO Safety."
                            return@IconButton
                        }
                        onSubmitComment(check.sanitizedText)
                        moderationNotice = if (check.action == "mask") check.reason else null
                        draft = ""
                    },
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(Brush.horizontalGradient(listOf(NeonCyan, VioletAccent))),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Send,
                        contentDescription = "Post Comment",
                        tint = MidnightAbyss,
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConnectionsBottomSheet(
    title: String,
    users: List<PublicProfile>,
    followingUids: Set<String>,
    myUid: String,
    onDismiss: () -> Unit,
    onOpenProfile: (String) -> Unit,
    onToggleFollow: (String) -> Unit,
) {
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
                Text(
                    text = "$title (${users.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Filled.Close, contentDescription = "Close", tint = TextMuted)
                }
            }
            if (users.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(140.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("No creators in this list yet.", color = TextMuted)
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 120.dp, max = 360.dp)
                        .padding(bottom = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    items(users, key = { it.uid }) { profile ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(CardSurface)
                                .clickable {
                                    onDismiss()
                                    onOpenProfile(profile.uid)
                                }
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            ZunoAvatar(
                                photoUrl = profile.photoUrl,
                                displayName = profile.displayName,
                                size = 44.dp,
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = profile.displayName,
                                        color = TextPrimary,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (profile.blueTickActive) {
                                        Spacer(modifier = Modifier.width(4.dp))
                                        ZunoBlueTickBadge()
                                    }
                                }
                                if (profile.zunoId.isNotBlank()) {
                                    Text(
                                        text = "ZUNO ID: ${profile.zunoId}",
                                        color = TextMuted,
                                        style = MaterialTheme.typography.labelSmall,
                                    )
                                }
                            }
                            if (profile.uid != myUid) {
                                val isFollowing = followingUids.contains(profile.uid)
                                TextButton(onClick = { onToggleFollow(profile.uid) }) {
                                    Text(
                                        text = if (isFollowing) "Following" else "Follow",
                                        color = if (isFollowing) TextMuted else NeonPink,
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
}

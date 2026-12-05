package com.zuno.app.core.model

import com.zuno.app.core.firebase.ZunoFirebaseConfig
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor

enum class UserRole(val raw: String) {
    OWNER("owner"),
    ADMIN("admin"),
    CREATOR("creator");

    companion object {
        fun fromRaw(value: String?): UserRole =
            when (value?.lowercase()) {
                "owner" -> OWNER
                "admin" -> ADMIN
                else -> CREATOR
            }
    }
}

data class PublicProfile(
    val uid: String = "",
    val zunoId: String = "",
    val displayName: String = "ZUNO Creator",
    val photoUrl: String = "",
    val role: UserRole = UserRole.CREATOR,
    val blueTickActive: Boolean = false,
    val followersCount: Long = 0L,
    val bio: String = "",
    val isVisible: Boolean = true,
    val createdAtMs: Long = 0L,
    val updatedAtMs: Long = 0L,
)

data class PrivateUser(
    val uid: String = "",
    val zunoId: String = "",
    val email: String = "",
    val phoneNumber: String = "",
    val authProvider: String = "",
    val displayName: String = "ZUNO Creator",
    val fcmToken: String = "",
    val role: UserRole = UserRole.CREATOR,
    val walletPkr: Double = 0.0,
    val coins: Long = 0L,
    val blueTickActive: Boolean = false,
)

data class VideoPost(
    val id: String = "",
    val creatorUid: String = "",
    val creatorName: String = "ZUNO Creator",
    val creatorAvatar: String = "",
    val creatorZunoId: String = "",
    val creatorBlueTick: Boolean = false,
    val title: String = "",
    val caption: String = "",
    val thumbnail: String = "",
    val mediaType: String = "video",
    val durationSec: Int = 1,
    val audioLabel: String = "Original Audio",
    val audioTrackId: String = "",
    val filterStyle: String = "",
    val filterTint: String = "",
    val mimeType: String = "video/mp4",
    val chunkCount: Int = 0,
    val videoUrl: String = "",
    val storagePath: String = "",
    val likesCount: Long = 0L,
    val viewsCount: Long = 0L,
    val commentsCount: Long = 0L,
    val repostCount: Long = 0L,
    val isPublic: Boolean = true,
    val isSensitive: Boolean = false,
    val createdAtMs: Long = 0L,
)

sealed interface PlaybackSource {
    data class RemoteUrl(val url: String) : PlaybackSource
    data class LegacyFirestoreChunks(val videoId: String, val chunkCount: Int, val mimeType: String) : PlaybackSource
    data class PhotoOnly(val thumbnail: String) : PlaybackSource
}

data class VideoComment(
    val id: String = "",
    val videoId: String = "",
    val authorUid: String = "",
    val authorName: String = "ZUNO User",
    val text: String = "",
    val createdAtMs: Long = 0L,
)

data class DmThread(
    val id: String = "",
    val participantUids: List<String> = emptyList(),
    val peerUid: String = "",
    val peerName: String = "ZUNO Creator",
    val peerAvatar: String = "",
    val peerBlueTick: Boolean = false,
    val lastMessageText: String = "",
    val lastSenderUid: String = "",
    val updatedAtMs: Long = 0L,
)

data class DmMessage(
    val id: String = "",
    val threadId: String = "",
    val participantUids: List<String> = emptyList(),
    val senderUid: String = "",
    val senderName: String = "",
    val text: String = "",
    val imageData: String = "",
    val createdAtMs: Long = 0L,
)

data class AppNotification(
    val id: String = "",
    val recipientUid: String = "",
    val actorUid: String = "",
    val actorName: String = "",
    val type: String = "follow",
    val targetId: String = "",
    val title: String = "",
    val body: String = "",
    val read: Boolean = false,
    val createdAtMs: Long = 0L,
)

data class MediaValidationResult(
    val isValid: Boolean,
    val errorMessage: String? = null,
)

// Monetization, Gifts & Wallet Models (1:1 parity with Web)
data class VirtualGiftItem(
    val id: String,
    val name: String,
    val coins: Long,
    val tier: String,
    val badgeEmoji: String,
)

data class CoinBundle(
    val coins: Long,
    val pricePkr: Long,
    val badge: String? = null,
)

enum class PayoutProvider(val label: String) {
    EASYPAISA("Easypaisa"),
    JAZZCASH("JazzCash");

    companion object {
        fun fromRaw(raw: String?): PayoutProvider =
            if (raw.equals("JazzCash", ignoreCase = true)) JAZZCASH else EASYPAISA
    }
}

data class BoundPayoutAccount(
    val provider: PayoutProvider = PayoutProvider.EASYPAISA,
    val accountTitle: String = "",
    val mobileNumber: String = "",
    val boundAtMs: Long = 0L,
)

data class WalletTransactionRecord(
    val id: String,
    val type: String, // "deposit" | "withdrawal" | "gift" | "coins" | "bluetick"
    val amountPkr: Double,
    val coinsDelta: Long = 0L,
    val provider: String = "",
    val status: String = "Completed", // "Completed" | "Processing" | "Rejected"
    val note: String = "",
    val timestampMs: Long = System.currentTimeMillis(),
)

data class WithdrawalReviewItem(
    val id: String,
    val userUid: String,
    val userName: String,
    val zunoId: String,
    val provider: String,
    val mobileNumber: String,
    val amountPkr: Double,
    val status: String, // "pending" | "approved" | "rejected"
    val requestedAtMs: Long,
)

data class BlueTickSubscription(
    val active: Boolean = false,
    val expiresAtMs: Long = 0L,
    val paymentMethod: String = "",
    val status: String = "none", // "none" | "pending" | "approved" | "rejected"
)

data class BlueTickRequestItem(
    val id: String,
    val userUid: String,
    val userName: String,
    val zunoId: String,
    val paymentMethod: String,
    val transactionId: String,
    val status: String, // "pending" | "approved" | "rejected"
    val requestedAtMs: Long,
)

data class LiveRequestItem(
    val id: String,
    val userUid: String,
    val userName: String,
    val zunoId: String,
    val followersCount: Long,
    val accountAgeDays: Int,
    val status: String, // "pending" | "approved" | "rejected"
    val requestedAtMs: Long,
)

data class LiveChatMessage(
    val id: String,
    val senderName: String,
    val text: String,
    val isGift: Boolean = false,
    val timestampMs: Long = System.currentTimeMillis(),
)

data class SafetyReportItem(
    val id: String,
    val reporterName: String,
    val targetUid: String,
    val targetName: String,
    val targetType: String, // "user" | "video" | "chat"
    val reason: String,
    val status: String = "open", // "open" | "warned" | "suspended" | "dismissed"
    val createdAtMs: Long = System.currentTimeMillis(),
)

data class PrivacySettings(
    val isPrivateAccount: Boolean = false,
    val whoCanMessage: String = "everyone", // "everyone" | "followers" | "nobody"
    val autoCaptionsDefault: Boolean = true,
    val notificationsEnabled: Boolean = true,
    val appLanguage: String = "en", // "en" | "ur"
    val autoplayVideos: Boolean = true,
    val dataSaver: Boolean = false,
    val downloadsWifiOnly: Boolean = true,
    val reduceMotion: Boolean = false,
    val largerText: Boolean = false,
    val highContrast: Boolean = false,
    val sensitiveContent: Boolean = false,
    val personalizedRecommendations: Boolean = true,
    val likeNotifications: Boolean = true,
    val commentNotifications: Boolean = true,
    val followNotifications: Boolean = true,
    val messageNotifications: Boolean = true,
)

data class GiftSupporterRecord(
    val supporterUid: String,
    val supporterName: String,
    val recipientUid: String,
    val totalCoins: Long,
    val lastGiftName: String,
    val timestampMs: Long = System.currentTimeMillis(),
)

data class GiftBurstEvent(
    val id: Long,
    val senderName: String,
    val recipientName: String,
    val giftName: String,
    val emoji: String,
    val combo: Int,
    val totalCoins: Long,
)

data class DuetSourceInfo(
    val videoId: String,
    val creatorName: String,
    val caption: String,
    val thumbnail: String,
    val audioLabel: String,
)

data class LiveEligibilityResult(
    val eligible: Boolean,
    val followersOk: Boolean,
    val ageOk: Boolean,
    val followersCount: Long,
    val accountAgeDays: Int,
)

// Camera Filters, Visual Effects & Music Presets (1:1 parity with Web CreateScreen.tsx & royaltyFreeAudio.ts)
data class CameraFilterPreset(
    val id: String,
    val name: String,
    val category: String,
    val contrast: Float = 1f,
    val saturate: Float = 1f,
    val brightness: Float = 1f,
    val hueRotateDeg: Float = 0f,
    val sepia: Float = 0f,
    val grayscale: Float = 0f,
    val tintArgb: Long = 0x00000000L,
    val swatchStartArgb: Long,
    val swatchEndArgb: Long,
)

data class RoyaltyFreeTrack(
    val id: String,
    val title: String,
    val artist: String = "Royalty-Free • No Copyright",
    val category: String,
    val durationLabel: String,
    val bpm: Int,
    val rootMidi: Int,
    val scale: List<Int>,
    val pattern: String,
    val accentArgb: Long,
)

object ZunoCatalog {
    const val PKR_PER_COIN = 1.25 // Rs. 1,000 = 800 Coins
    const val COINS_PER_1000_PKR = 800L
    const val CREATOR_PKR_PER_COIN = 0.70 // Rs. 0.70 creator share
    const val MIN_WITHDRAWAL_PKR = 500.0
    const val REVIEW_WITHDRAWAL_THRESHOLD_PKR = 5000.0
    const val LIVE_MIN_FOLLOWERS = 30000L
    const val LIVE_MIN_AGE_DAYS = 30
    const val DEFAULT_OWNER_RECEIVING_ACCOUNT = "03001234567"

    val GIFT_COMBO_OPTIONS = listOf(1, 5, 10, 25, 50, 100)

    val GIFT_CATALOG = listOf(
        VirtualGiftItem("heart", "Heart", 1L, "basic", "❤️"),
        VirtualGiftItem("rose", "Neon Rose", 5L, "basic", "🌹"),
        VirtualGiftItem("star", "Neon Star", 25L, "basic", "⭐"),
        VirtualGiftItem("gem", "Glow Gem", 50L, "popular", "💎"),
        VirtualGiftItem("crown", "Cosmic Crown", 100L, "popular", "👑"),
        VirtualGiftItem("galaxy", "Galaxy Heart", 250L, "popular", "🌌"),
        VirtualGiftItem("car", "Cyber Ride", 500L, "luxury", "🏎️"),
        VirtualGiftItem("lion", "ZUNO Lion", 1000L, "luxury", "🦁"),
    )

    val COIN_BUNDLES = listOf(
        CoinBundle(coins = 8L, pricePkr = 10L),
        CoinBundle(coins = 80L, pricePkr = 100L),
        CoinBundle(coins = 240L, pricePkr = 300L),
        CoinBundle(coins = 400L, pricePkr = 500L, badge = "Popular"),
        CoinBundle(coins = 800L, pricePkr = 1000L, badge = "Best Choice"),
        CoinBundle(coins = 2000L, pricePkr = 2500L, badge = "VIP Pack"),
    )

    val QUICK_COIN_AMOUNTS = listOf(8L, 40L, 80L, 240L, 400L, 800L)

    val FILTER_CATEGORIES = listOf("All", "Neon", "Monochrome", "Night", "Portrait", "Vibe")

    val VISUAL_EFFECTS = listOf("None", "Neon Edge", "Violet Aura", "Mirror", "Cinematic", "Vignette")

    val CAMERA_FILTERS = listOf(
        CameraFilterPreset("normal", "Normal", "Portrait", 1f, 1f, 1f, 0f, 0f, 0f, 0x00000000L, 0xFF1B2A6B, 0xFF0891B2),
        CameraFilterPreset("neon-cyan", "Neon Cyan", "Neon", 1.32f, 1.48f, 1.06f, 12f, 0f, 0f, 0x3300E5FFL, 0xFF04142E, 0xFF00E5FF),
        CameraFilterPreset("neon-magenta", "Neon Pink", "Neon", 1.28f, 1.52f, 1.04f, -18f, 0f, 0f, 0x38EC4899L, 0xFF1E0B36, 0xFFEC4899),
        CameraFilterPreset("neon-crisp", "Neon Crisp", "Neon", 1.26f, 1.38f, 1.05f, 0f, 0f, 0f, 0x2400E5FFL, 0xFF0F172A, 0xFF22D3EE),
        CameraFilterPreset("mono-noir", "Mono Noir", "Monochrome", 1.42f, 0f, 0.96f, 0f, 0f, 1f, 0x18000000L, 0xFF000000, 0xFFD4D4D8),
        CameraFilterPreset("silver-chrome", "Silver B&W", "Monochrome", 1.18f, 0f, 1.08f, 0f, 0f, 1f, 0x14FFFFFFL, 0xFF0F172A, 0xFFFFFFFF),
        CameraFilterPreset("soft-mono", "Soft Mono", "Monochrome", 0.96f, 0.08f, 1.05f, 0f, 0.12f, 0.92f, 0x1278716CL, 0xFF1C1917, 0xFFE7E5E4),
        CameraFilterPreset("cyber-noir", "Cyber Noir", "Monochrome", 1.35f, 0f, 0.98f, 0f, 0f, 1f, 0x220A112CL, 0xFF0A0A0A, 0xFFD4D4D4),
        CameraFilterPreset("navy-dusk", "Navy Dusk", "Night", 1.14f, 0.92f, 0.96f, 195f, 0.08f, 0f, 0x380E1E54L, 0xFF05091A, 0xFF38BDF8),
        CameraFilterPreset("violet-haze", "Violet Haze", "Vibe", 1.08f, 1.28f, 1.02f, 250f, 0.1f, 0f, 0x2E8B5CF6L, 0xFF170F38, 0xFFA78BFA),
        CameraFilterPreset("warm-glow", "Warm Glow", "Portrait", 1.06f, 1.2f, 1.06f, -12f, 0.22f, 0f, 0x1AF59E0BL, 0xFF451A03, 0xFFFCD34D),
        CameraFilterPreset("soft-film", "Soft Film", "Portrait", 0.94f, 0.86f, 1.07f, 0f, 0.14f, 0f, 0x1264748BL, 0xFF1E293B, 0xFFCBD5E1),
        CameraFilterPreset("ice-mint", "Ice Mint", "Vibe", 1.12f, 1.15f, 1.03f, 155f, 0f, 0f, 0x2422D3EEL, 0xFF042F2E, 0xFF5EEAD4),
    )

    val MUSIC_CATEGORIES = listOf("All", "Trending", "Beats", "Chill", "Synth", "Desi Vibe", "Upbeat")

    val ROYALTY_FREE_TRACKS = listOf(
        RoyaltyFreeTrack("rf-neon-pulse", "Neon Pulse", category = "Trending", durationLabel = "0:30", bpm = 118, rootMidi = 48, scale = listOf(0, 3, 5, 7, 10, 12), pattern = "synth", accentArgb = 0xFF00E5FF),
        RoyaltyFreeTrack("rf-lahore-nights", "Lahore Midnight", category = "Desi Vibe", durationLabel = "0:45", bpm = 96, rootMidi = 50, scale = listOf(0, 2, 3, 7, 8, 12), pattern = "desi", accentArgb = 0xFFF59E0B),
        RoyaltyFreeTrack("rf-cyber-phonk", "Cyber Drift", category = "Beats", durationLabel = "0:30", bpm = 132, rootMidi = 43, scale = listOf(0, 1, 5, 7, 8, 12), pattern = "phonk", accentArgb = 0xFFEC4899),
        RoyaltyFreeTrack("rf-midnight-lofi", "Midnight Lo-Fi", category = "Chill", durationLabel = "1:00", bpm = 78, rootMidi = 53, scale = listOf(0, 3, 5, 7, 10, 12), pattern = "lofi", accentArgb = 0xFF8B5CF6),
        RoyaltyFreeTrack("rf-starlight-pop", "Starlight Bounce", category = "Upbeat", durationLabel = "0:30", bpm = 122, rootMidi = 55, scale = listOf(0, 2, 4, 7, 9, 12), pattern = "pop", accentArgb = 0xFF38BDF8),
        RoyaltyFreeTrack("rf-sufi-drift", "Velvet Caravan", category = "Desi Vibe", durationLabel = "0:45", bpm = 92, rootMidi = 48, scale = listOf(0, 1, 4, 5, 7, 10), pattern = "desi", accentArgb = 0xFFF97316),
        RoyaltyFreeTrack("rf-turbo-trap", "Turbo Bass 808", category = "Beats", durationLabel = "0:30", bpm = 140, rootMidi = 45, scale = listOf(0, 3, 7, 8, 10, 12), pattern = "trap", accentArgb = 0xFF22D3EE),
        RoyaltyFreeTrack("rf-sunset-guitar", "Sunset Pluck", category = "Chill", durationLabel = "0:45", bpm = 88, rootMidi = 52, scale = listOf(0, 2, 4, 7, 9, 12), pattern = "guitar", accentArgb = 0xFFFBBF24),
        RoyaltyFreeTrack("rf-cosmic-arp", "Cosmic Arpwave", category = "Synth", durationLabel = "0:40", bpm = 114, rootMidi = 48, scale = listOf(0, 2, 5, 7, 9, 12), pattern = "synth", accentArgb = 0xFFA78BFA),
        RoyaltyFreeTrack("rf-street-bounce", "Street Groove", category = "Trending", durationLabel = "0:30", bpm = 108, rootMidi = 46, scale = listOf(0, 3, 5, 7, 10, 12), pattern = "trap", accentArgb = 0xFF34D399),
        RoyaltyFreeTrack("rf-ocean-ambient", "Ocean Breeze", category = "Chill", durationLabel = "1:00", bpm = 72, rootMidi = 50, scale = listOf(0, 2, 4, 7, 9, 12), pattern = "ambient", accentArgb = 0xFF60A5FA),
        RoyaltyFreeTrack("rf-electric-rush", "Electric Rush", category = "Upbeat", durationLabel = "0:30", bpm = 126, rootMidi = 50, scale = listOf(0, 3, 5, 7, 10, 12), pattern = "pop", accentArgb = 0xFF00E5FF),
        RoyaltyFreeTrack("rf-golden-hour", "Golden Acoustic", category = "Trending", durationLabel = "0:45", bpm = 94, rootMidi = 55, scale = listOf(0, 2, 4, 7, 11, 12), pattern = "guitar", accentArgb = 0xFFF59E0B),
        RoyaltyFreeTrack("rf-club-horizon", "Club Horizon", category = "Beats", durationLabel = "0:30", bpm = 124, rootMidi = 45, scale = listOf(0, 3, 7, 10, 12), pattern = "phonk", accentArgb = 0xFFC084FC),
        RoyaltyFreeTrack("rf-rainy-cafe", "Rainy Window", category = "Chill", durationLabel = "0:50", bpm = 76, rootMidi = 48, scale = listOf(0, 3, 5, 7, 10, 12), pattern = "lofi", accentArgb = 0xFF94A3B8),
        RoyaltyFreeTrack("rf-desert-mirage", "Royal Mirage", category = "Desi Vibe", durationLabel = "0:40", bpm = 100, rootMidi = 50, scale = listOf(0, 1, 4, 5, 7, 8, 12), pattern = "desi", accentArgb = 0xFFFB7185),
        RoyaltyFreeTrack("rf-skyline-groove", "Skyline Drive", category = "Synth", durationLabel = "0:35", bpm = 112, rootMidi = 52, scale = listOf(0, 3, 5, 7, 10, 12), pattern = "synth", accentArgb = 0xFF2DD4BF),
        RoyaltyFreeTrack("rf-party-spark", "Festival Spark", category = "Upbeat", durationLabel = "0:30", bpm = 128, rootMidi = 53, scale = listOf(0, 2, 4, 7, 9, 12), pattern = "pop", accentArgb = 0xFFF472B6),
    )

    val TRENDING_HASHTAGS = listOf(
        "#ZunoNeon",
        "#NightBeat",
        "#CyberFlow",
        "#SynthWave",
        "#LahoreNights",
        "#CreatorLife",
    )

    val EXPLORE_CATEGORIES = listOf("All", "Music", "Street", "Design", "Nightlife", "Videos", "Photos")

    fun filterPresetById(id: String): CameraFilterPreset? =
        CAMERA_FILTERS.firstOrNull { it.id == id }
}

object ZunoDomainRules {
    const val MAX_VIDEO_BYTES = 50L * 1024L * 1024L
    const val MAX_FIRESTORE_VIDEO_BYTES = 14_500_000L
    const val FIRESTORE_VIDEO_CHUNK_BYTES = 550_000
    const val MAX_FIRESTORE_CHUNKS = 30
    const val MAX_IMAGE_BYTES = 5L * 1024L * 1024L
    const val MAX_VIDEO_DURATION_SEC = 600
    const val BLUE_TICK_PRICE_PKR = 1000L

    fun deriveFallbackZunoId(seed: String): String {
        var hash = 0
        for (ch in seed) {
            hash = (hash * 31 + ch.code) % 899999
        }
        return (ZunoFirebaseConfig.STARTING_ZUNO_MEMBER_ID + abs(hash)).toString()
    }

    fun isVerifiedOwner(email: String?, emailVerified: Boolean): Boolean {
        val clean = email?.trim()?.lowercase(Locale.US).orEmpty()
        return emailVerified && clean == ZunoFirebaseConfig.PRIMARY_OWNER_EMAIL
    }

    fun normalizePhoneNumber(rawPhone: String): String {
        val stripped = rawPhone.replace(Regex("[\\s()-]"), "").trim()
        if (stripped.isEmpty()) return ""
        if (stripped.startsWith("+")) return stripped
        if (stripped.startsWith("00")) return "+${stripped.drop(2)}"
        if (Regex("^03\\d{9}$").matches(stripped)) return "+92${stripped.drop(1)}"
        if (Regex("^923\\d{9}$").matches(stripped)) return "+$stripped"
        return "+$stripped"
    }

    fun resolveVideoPlaybackSource(video: VideoPost): PlaybackSource {
        if (video.mediaType == "photo") {
            return PlaybackSource.PhotoOnly(video.thumbnail)
        }
        if (video.videoUrl.isNotBlank()) {
            return PlaybackSource.RemoteUrl(video.videoUrl)
        }
        if (video.chunkCount > 0) {
            return PlaybackSource.LegacyFirestoreChunks(
                videoId = video.id,
                chunkCount = video.chunkCount,
                mimeType = video.mimeType.ifBlank { "video/webm" }
            )
        }
        return PlaybackSource.PhotoOnly(video.thumbnail)
    }

    fun validateMediaUpload(
        sizeBytes: Long,
        mimeType: String,
        durationSec: Int,
        isVideo: Boolean,
    ): MediaValidationResult {
        if (sizeBytes <= 0L) {
            return MediaValidationResult(false, "Selected media file is empty.")
        }
        if (isVideo) {
            if (!mimeType.startsWith("video/") && mimeType.isNotBlank()) {
                return MediaValidationResult(false, "Unsupported video format: $mimeType")
            }
            if (sizeBytes > MAX_VIDEO_BYTES) {
                return MediaValidationResult(false, "Video exceeds 50 MB limit. Please select a smaller clip.")
            }
            if (durationSec > MAX_VIDEO_DURATION_SEC) {
                return MediaValidationResult(false, "Video duration cannot exceed 10 minutes.")
            }
        } else {
            if (!mimeType.startsWith("image/") && mimeType.isNotBlank()) {
                return MediaValidationResult(false, "Unsupported image format: $mimeType")
            }
            if (sizeBytes > MAX_IMAGE_BYTES) {
                return MediaValidationResult(false, "Image exceeds 5 MB limit.")
            }
        }
        return MediaValidationResult(true)
    }

    fun canSendDirectMessage(hasBlueTick: Boolean, isOwner: Boolean): Boolean =
        hasBlueTick || isOwner

    fun coinsFromPkr(pkrAmount: Double): Long {
        if (pkrAmount <= 0.0) return 0L
        return floor(pkrAmount / ZunoCatalog.PKR_PER_COIN).toLong().coerceAtLeast(0L)
    }

    fun pkrCostForCoins(coins: Long): Double =
        coins.coerceAtLeast(0L) * ZunoCatalog.PKR_PER_COIN

    fun creatorEarningsPkr(coins: Long): Double =
        coins.coerceAtLeast(0L) * ZunoCatalog.CREATOR_PKR_PER_COIN

    fun checkLiveEligibility(followersCount: Long, createdAtMs: Long, isOwner: Boolean): LiveEligibilityResult {
        val ageDays = if (createdAtMs > 0L) {
            ((System.currentTimeMillis() - createdAtMs) / (1000L * 60L * 60L * 24L)).toInt().coerceAtLeast(1)
        } else {
            1
        }
        if (isOwner) {
            return LiveEligibilityResult(
                eligible = true,
                followersOk = true,
                ageOk = true,
                followersCount = followersCount,
                accountAgeDays = maxOf(ageDays, ZunoCatalog.LIVE_MIN_AGE_DAYS),
            )
        }
        val followersOk = followersCount >= ZunoCatalog.LIVE_MIN_FOLLOWERS
        val ageOk = ageDays >= ZunoCatalog.LIVE_MIN_AGE_DAYS
        return LiveEligibilityResult(
            eligible = followersOk && ageOk,
            followersOk = followersOk,
            ageOk = ageOk,
            followersCount = followersCount,
            accountAgeDays = ageDays,
        )
    }

    fun buildDmThreadId(uidA: String, uidB: String): String {
        val sorted = listOf(uidA, uidB).sorted()
        val first = sorted[0].replace(Regex("[^a-zA-Z0-9_-]"), "_").take(50)
        val second = sorted[1].replace(Regex("[^a-zA-Z0-9_-]"), "_").take(50)
        return "dm_${first}_${second}"
    }

    fun formatCompactCount(count: Long): String = when {
        count >= 1_000_000L -> String.format(Locale.US, "%.1fM", count / 1_000_000.0)
        count >= 1_000L -> String.format(Locale.US, "%.1fK", count / 1_000.0)
        else -> count.coerceAtLeast(0L).toString()
    }

    fun formatPkr(amount: Double): String =
        String.format(Locale.US, "Rs. %,.0f", amount.coerceAtLeast(0.0))

    fun formatDateTime(millis: Long): String {
        if (millis <= 0L) return "Just now"
        val formatter = SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault())
        return formatter.format(Date(millis))
    }
}

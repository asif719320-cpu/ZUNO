package com.zuno.app.core.safety

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.OpenableColumns
import kotlin.math.abs

enum class ModerationCategory {
    SAFE,
    EXPLICIT,
    HARASSMENT,
    HATE_SPEECH,
    ILLEGAL,
    PROFANITY,
    SPAM_LINK,
    POLICY_LENGTH,
}

enum class ModerationPolicyMode {
    STRICT_BLOCK,
    AUTO_MASK,
}

data class TextModerationResult(
    val allowed: Boolean,
    val action: String, // "allow" | "mask" | "block"
    val category: ModerationCategory,
    val sanitizedText: String,
    val reason: String? = null,
)

data class MaskTextResult(
    val maskedText: String,
    val wasMasked: Boolean,
    val matchedCategories: Set<ModerationCategory>,
)

data class ImageModerationResult(
    val allowed: Boolean,
    val reason: String? = null,
    val skinRatioPct: Int = 0,
)

object ZunoSafetyModeration {

    val POLITE_QUICK_MESSAGES = listOf(
        "Hello!",
        "Hi, how are you?",
        "Assalam-o-Alaikum!",
        "Kaisi ho?",
        "Nice video!",
        "Thank you!",
    )

    val POLITE_QUICK_COMMENTS = listOf(
        "Nice video!",
        "Love this edit!",
        "Great work!",
        "Awesome lighting!",
    )

    private val explicitPatterns = listOf(
        Regex("\\b(sex|sexual|sexy|sexx|porn|porno|xxx|nsfw|nude|nudes|naked|erotic|hentai|fetish|boobs|tits|nipple|vagina|penis|dick|cock|pussy|horny|orgasm|masturbate|blowjob|handjob|fuckme|sleep with me|make love|hot pic|hot girl|hot boy|send pic|send nudes|dirty pic|dirty picture|dirty photo|onlyfans|strip|bra|panty|panties|lingerie|bikini|kiss|kissing|french kiss|adult story|sexy story|love story|romance|romantic|dirty talk|dirty chat|bad chat|18\\+|romance me|come to bed|undress)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(gandi|ganda|ganday|gandi tasveer|gandi pic|nangi|nanga|fahash|behaya|besharam|chummi|bistar|jism|chudai|lund|phudi|phuddi|gaand|randi|khoti|maal|item|choli|seene|hothon|pyar ki kahani)\\b", RegexOption.IGNORE_CASE),
        Regex("(سیکس|سیکسی|فحش|ننگی|ننگا|گندی|گندا|گندی تصویر|گندی پکچر|بے حیا|جسم|بستر|چمی|بوسہ)"),
    )

    private val hateSpeechPatterns = listOf(
        Regex("\\b(nigger|nigga|faggot|fag|tranny|chink|spic|kike|wetback|paki|raghead|sandnigger|white power|nazi|heil hitler|subhuman|vermin|go back to your country|ethnic cleansing|genocide)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(kafir|murtad|ghaddar|terrorist|jahannumi)\\b", RegexOption.IGNORE_CASE),
        Regex("(دہشتگرد|غدار|کافر)"),
    )

    private val harassmentPatterns = listOf(
        Regex("\\b(fuck|fucking|fucker|shit|bitch|asshole|bastard|slut|whore|cunt|motherfucker|idiot|stupid|moron|loser|ugly|trash|kill yourself|kys|die|hate you|stalk|harass|abuse|blackmail|extort|rape|threat|shut up|go to hell|screw you|dumbass|retard|send number|give number|phone number|video call)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(kamina|kameena|harami|kutta|kutte|kutti|ullu|gadha|badtameez|ghatiya|zalil|bakwas|mar ja|dafa ho|chup kar|pagal|bewakoof|kanjar|bharwa|number do)\\b", RegexOption.IGNORE_CASE),
        Regex("(کمینہ|حرامی|کتے|کتیا|بکواس|بدتمیز|گھٹیا|دھمکی|مر جا|دفع ہو|نمبر دو)"),
    )

    private val illegalPatterns = listOf(
        Regex("\\b(cocaine|heroin|meth|weed|marijuana|cannabis|drugs|lsd|mdma|gun|pistol|rifle|bomb|explosive|weapon|murder|terror|kidnap|hack|hacking|phishing|scam|fraud|stolen|credit card|cvv|otp|bribe|smuggle|counterfeit|darkweb|child porn|cp|underage)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(chars|charas|afeem|nasha|aslah|bandook|goli maar|chori|dhoka)\\b", RegexOption.IGNORE_CASE),
        Regex("(منشیات|چرس|افیم|اسلحہ|بندوق|بم|چوری|دھوکہ|قتل|اغوا)"),
    )

    private val borderlinePatterns = listOf(
        Regex("\\b(damn|hell|crap|wtf|suck|sucks|jerk|freak|shut\\s+it|lame|weirdo|annoying|pissed|bs)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(uff|tuba|bekar|fazool|khatam)\\b", RegexOption.IGNORE_CASE),
    )

    private val offPlatformPattern = Regex(
        "(https?://|www\\.|\\.(com|net|org|xyz|top|io|me|tk)\\b|whatsapp|telegram|snapchat|t\\.me|wa\\.me|\\+?\\d[\\d\\s-]{8,}\\d)",
        RegexOption.IGNORE_CASE
    )

    private val unsafeFilenamePattern = Regex(
        "(nude|naked|nsfw|sexy|porn|xxx|18\\+|adult|erotic|lingerie|bikini|underwear|gandi|nangi|explicit|violence|blood|gore|weapon|gun|drugs)",
        RegexOption.IGNORE_CASE
    )

    private fun normalizeObfuscation(text: String): String =
        text.replace(Regex("[@4]"), "a")
            .replace(Regex("[!1|]"), "i")
            .replace("3", "e")
            .replace("0", "o")
            .replace("$", "s")
            .replace(Regex("\\s+"), " ")

    private fun maskToken(found: String): String {
        val trimmed = found.trim()
        if (trimmed.length <= 2) return "**"
        return trimmed.first() + "*".repeat((trimmed.length - 1).coerceIn(2, 8))
    }

    private fun replacePatterns(
        patterns: List<Regex>,
        input: String,
        category: ModerationCategory,
        matched: MutableSet<ModerationCategory>,
    ): String {
        var out = input
        for (regex in patterns) {
            out = regex.replace(out) { result ->
                matched.add(category)
                maskToken(result.value)
            }
        }
        return out
    }

    fun maskProhibitedText(rawText: String): MaskTextResult {
        if (rawText.isEmpty()) return MaskTextResult("", false, emptySet())
        val matched = linkedSetOf<ModerationCategory>()
        var out = rawText
        out = replacePatterns(hateSpeechPatterns, out, ModerationCategory.HATE_SPEECH, matched)
        out = replacePatterns(harassmentPatterns, out, ModerationCategory.HARASSMENT, matched)
        out = replacePatterns(explicitPatterns, out, ModerationCategory.EXPLICIT, matched)
        out = replacePatterns(illegalPatterns, out, ModerationCategory.ILLEGAL, matched)
        out = replacePatterns(borderlinePatterns, out, ModerationCategory.PROFANITY, matched)
        return MaskTextResult(out, matched.isNotEmpty(), matched)
    }

    fun moderateChatMessage(
        rawText: String,
        mode: ModerationPolicyMode = ModerationPolicyMode.STRICT_BLOCK,
    ): TextModerationResult {
        val text = rawText.trim()
        if (text.isEmpty()) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.POLICY_LENGTH,
                sanitizedText = "",
                reason = "Please enter a message before sending.",
            )
        }
        val normalized = normalizeObfuscation(text)

        if (hateSpeechPatterns.any { it.containsMatchIn(text) || it.containsMatchIn(normalized) }) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.HATE_SPEECH,
                sanitizedText = maskProhibitedText(text).maskedText,
                reason = "Blocked: Hate speech and discriminatory slurs are strictly prohibited on ZUNO.",
            )
        }
        if (explicitPatterns.any { it.containsMatchIn(text) || it.containsMatchIn(normalized) }) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.EXPLICIT,
                sanitizedText = maskProhibitedText(text).maskedText,
                reason = "Blocked: Explicit, romantic/adult, or inappropriate chat is not allowed on ZUNO. Keep messages polite.",
            )
        }
        if (harassmentPatterns.any { it.containsMatchIn(text) || it.containsMatchIn(normalized) }) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.HARASSMENT,
                sanitizedText = maskProhibitedText(text).maskedText,
                reason = "Blocked: Harassment, abusive language, or bullying cannot be sent on ZUNO.",
            )
        }
        if (illegalPatterns.any { it.containsMatchIn(text) || it.containsMatchIn(normalized) }) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.ILLEGAL,
                sanitizedText = maskProhibitedText(text).maskedText,
                reason = "Blocked: Content violating laws or community safety rules is strictly prohibited.",
            )
        }
        if (offPlatformPattern.containsMatchIn(text)) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.SPAM_LINK,
                sanitizedText = text,
                reason = "Blocked: External links, phone numbers, and off-platform handles are blocked on ZUNO.",
            )
        }
        if (borderlinePatterns.any { it.containsMatchIn(text) || it.containsMatchIn(normalized) }) {
            val masked = maskProhibitedText(text)
            if (mode == ModerationPolicyMode.AUTO_MASK) {
                return TextModerationResult(
                    allowed = true,
                    action = "mask",
                    category = ModerationCategory.PROFANITY,
                    sanitizedText = masked.maskedText,
                    reason = "Prohibited words were automatically masked before posting.",
                )
            }
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.PROFANITY,
                sanitizedText = masked.maskedText,
                reason = "Blocked: Rude or prohibited keywords are not permitted. Switch to polite phrasing.",
            )
        }
        if (text.length > 200) {
            return TextModerationResult(
                allowed = false,
                action = "block",
                category = ModerationCategory.POLICY_LENGTH,
                sanitizedText = text,
                reason = "Blocked: Keep messages short and friendly (under 200 characters).",
            )
        }
        return TextModerationResult(
            allowed = true,
            action = "allow",
            category = ModerationCategory.SAFE,
            sanitizedText = text,
        )
    }

    private fun isSkinPixel(r: Int, g: Int, b: Int): Boolean {
        if (!(r > 95 && g > 40 && b > 20 && r > g && r > b && abs(r - g) > 15)) return false
        val max = maxOf(r, g, b)
        val min = minOf(r, g, b)
        if (max - min <= 15) return false
        val cb = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b
        val cr = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b
        return cb in 77.0..127.0 && cr in 133.0..173.0
    }

    fun moderateImageUri(context: Context, uri: Uri): ImageModerationResult {
        val resolver = context.contentResolver
        val mime = resolver.getType(uri).orEmpty()
        if (mime.isNotBlank() && !mime.startsWith("image/")) {
            return ImageModerationResult(false, "Blocked: Only safe image files (JPG, PNG, WEBP) can be attached.")
        }

        var fileName = uri.lastPathSegment.orEmpty()
        runCatching {
            resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) fileName = c.getString(idx) ?: fileName
                }
            }
        }
        if (unsafeFilenamePattern.containsMatchIn(fileName)) {
            return ImageModerationResult(
                false,
                "Blocked by Image Safety Shield: Flagged inappropriate or unsafe photo cannot be sent.",
            )
        }

        val bitmap = runCatching {
            resolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream)
            }
        }.getOrNull() ?: return ImageModerationResult(
            false,
            "Blocked: Unable to verify image safety. Try another photo.",
        )

        val size = 96
        val scaled = Bitmap.createScaledBitmap(bitmap, size, size, true)
        var totalPixels = 0
        var skinPixels = 0
        var centerPixels = 0
        var centerSkinPixels = 0

        for (y in 0 until size) {
            for (x in 0 until size) {
                val px = scaled.getPixel(x, y)
                val alpha = (px ushr 24) and 0xFF
                if (alpha < 128) continue
                val r = (px ushr 16) and 0xFF
                val g = (px ushr 8) and 0xFF
                val b = px and 0xFF
                totalPixels++
                val inCenter = x in 20..76 && y in 20..76
                if (inCenter) centerPixels++
                if (isSkinPixel(r, g, b)) {
                    skinPixels++
                    if (inCenter) centerSkinPixels++
                }
            }
        }
        if (scaled != bitmap) scaled.recycle()

        if (totalPixels == 0) return ImageModerationResult(true)
        val totalRatio = skinPixels.toDouble() / totalPixels.toDouble()
        val centerRatio = if (centerPixels > 0) centerSkinPixels.toDouble() / centerPixels.toDouble() else 0.0
        val pct = (maxOf(totalRatio, centerRatio) * 100.0).toInt()
        if (totalRatio > 0.38 || centerRatio > 0.45) {
            return ImageModerationResult(
                allowed = false,
                reason = "Blocked by Image Safety Shield: High skin-exposure or potentially inappropriate picture cannot be sent on ZUNO.",
                skinRatioPct = pct,
            )
        }
        return ImageModerationResult(allowed = true, skinRatioPct = (totalRatio * 100.0).toInt())
    }
}

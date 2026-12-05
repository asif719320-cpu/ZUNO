package com.zuno.app

import com.zuno.app.core.firebase.ZunoFirebaseConfig
import com.zuno.app.core.model.PlaybackSource
import com.zuno.app.core.model.VideoPost
import com.zuno.app.core.model.ZunoCatalog
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.core.safety.ModerationPolicyMode
import com.zuno.app.core.safety.ZunoSafetyModeration
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ZunoCoreLogicTest {

    @Test
    fun firebaseConfigPointsToExistingZunoNamedDatabase() {
        assertEquals("sonorous-boulevard-2q7xb", ZunoFirebaseConfig.PROJECT_ID)
        assertEquals(
            "ai-studio-zuno-91f484ff-15c7-4e46-996a-2f7ed8b6929d",
            ZunoFirebaseConfig.FIRESTORE_DATABASE_ID
        )
        assertEquals("asifrn0041@gmail.com", ZunoFirebaseConfig.PRIMARY_OWNER_EMAIL)
    }

    @Test
    fun fallbackZunoIdIsDeterministicAndInRange() {
        val idA = ZunoDomainRules.deriveFallbackZunoId("uid_alpha_123")
        val idB = ZunoDomainRules.deriveFallbackZunoId("uid_alpha_123")
        assertEquals(idA, idB)
        assertTrue(idA.toLong() >= ZunoFirebaseConfig.STARTING_ZUNO_MEMBER_ID)
    }

    @Test
    fun ownerCheckRequiresVerifiedOwnerEmail() {
        assertTrue(ZunoDomainRules.isVerifiedOwner("ASIFRN0041@GMAIL.COM", true))
        assertFalse(ZunoDomainRules.isVerifiedOwner("asifrn0041@gmail.com", false))
        assertFalse(ZunoDomainRules.isVerifiedOwner("someone@example.com", true))
    }

    @Test
    fun phoneNumberNormalizationFormatsPakistaniAndE164Numbers() {
        assertEquals("+923001234567", ZunoDomainRules.normalizePhoneNumber("0300-1234567"))
        assertEquals("+923001234567", ZunoDomainRules.normalizePhoneNumber("00923001234567"))
        assertEquals("+14155552671", ZunoDomainRules.normalizePhoneNumber("+14155552671"))
    }

    @Test
    fun playbackSourceSupportsStorageUrlsAndLegacyFirestoreChunks() {
        val cloudVideo = VideoPost(
            id = "v1",
            mediaType = "video",
            videoUrl = "https://firebasestorage.googleapis.com/v0/b/demo/o/v1.mp4",
            chunkCount = 0
        )
        val cloudSource = ZunoDomainRules.resolveVideoPlaybackSource(cloudVideo)
        assertTrue(cloudSource is PlaybackSource.RemoteUrl)

        val legacyVideo = VideoPost(
            id = "v2",
            mediaType = "video",
            videoUrl = "",
            chunkCount = 5,
            mimeType = "video/webm"
        )
        val legacySource = ZunoDomainRules.resolveVideoPlaybackSource(legacyVideo)
        assertTrue(legacySource is PlaybackSource.LegacyFirestoreChunks)
        assertEquals(5, (legacySource as PlaybackSource.LegacyFirestoreChunks).chunkCount)
    }

    @Test
    fun mediaUploadValidationEnforcesSizeAndDurationLimits() {
        assertTrue(
            ZunoDomainRules.validateMediaUpload(
                sizeBytes = 10L * 1024L * 1024L,
                mimeType = "video/mp4",
                durationSec = 45,
                isVideo = true
            ).isValid
        )
        assertFalse(
            ZunoDomainRules.validateMediaUpload(
                sizeBytes = 65L * 1024L * 1024L,
                mimeType = "video/mp4",
                durationSec = 45,
                isVideo = true
            ).isValid
        )
        assertFalse(
            ZunoDomainRules.validateMediaUpload(
                sizeBytes = 10L * 1024L * 1024L,
                mimeType = "video/mp4",
                durationSec = 700,
                isVideo = true
            ).isValid
        )
    }

    @Test
    fun directMessagingRequiresBlueTickOrOwnerAndCanonicalThreadId() {
        assertFalse(ZunoDomainRules.canSendDirectMessage(hasBlueTick = false, isOwner = false))
        assertTrue(ZunoDomainRules.canSendDirectMessage(hasBlueTick = true, isOwner = false))
        assertTrue(ZunoDomainRules.canSendDirectMessage(hasBlueTick = false, isOwner = true))
        assertEquals(
            ZunoDomainRules.buildDmThreadId("uid_b", "uid_a"),
            ZunoDomainRules.buildDmThreadId("uid_a", "uid_b")
        )
    }

    @Test
    fun coinAndCreatorPayoutRatesMatchZunoWeb() {
        assertEquals(800L, ZunoDomainRules.coinsFromPkr(1000.0))
        assertEquals(1000.0, ZunoDomainRules.pkrCostForCoins(800L), 0.01)
        assertEquals(70.0, ZunoDomainRules.creatorEarningsPkr(100L), 0.01)
        assertEquals(8, ZunoCatalog.GIFT_CATALOG.size)
        assertEquals(13, ZunoCatalog.CAMERA_FILTERS.size)
        assertEquals(18, ZunoCatalog.ROYALTY_FREE_TRACKS.size)
    }

    @Test
    fun liveEligibilityRequiresThirtyThousandFollowersAndAccountAgeOrPrivilegedUser() {
        val thirtyTwoDaysAgo = System.currentTimeMillis() - (32L * 24L * 60L * 60L * 1000L)
        val fiveDaysAgo = System.currentTimeMillis() - (5L * 24L * 60L * 60L * 1000L)
        assertTrue(ZunoDomainRules.checkLiveEligibility(30000L, thirtyTwoDaysAgo, isOwner = false).eligible)
        assertFalse(ZunoDomainRules.checkLiveEligibility(29999L, thirtyTwoDaysAgo, isOwner = false).eligible)
        assertFalse(ZunoDomainRules.checkLiveEligibility(30000L, fiveDaysAgo, isOwner = false).eligible)
        assertTrue(ZunoDomainRules.checkLiveEligibility(0L, fiveDaysAgo, isOwner = true).eligible)
    }

    @Test
    fun safetyModerationMasksAndBlocksProhibitedContent() {
        val masked = ZunoSafetyModeration.moderateChatMessage("this damn filter", ModerationPolicyMode.AUTO_MASK)
        assertTrue(masked.allowed)
        assertEquals("mask", masked.action)
        assertFalse(masked.sanitizedText.contains("damn", ignoreCase = true))

        val strictBorderline = ZunoSafetyModeration.moderateChatMessage("this damn filter", ModerationPolicyMode.STRICT_BLOCK)
        assertFalse(strictBorderline.allowed)
        assertEquals("block", strictBorderline.action)

        val blocked = ZunoSafetyModeration.moderateChatMessage("you are a moron", ModerationPolicyMode.AUTO_MASK)
        assertFalse(blocked.allowed)
        assertEquals("block", blocked.action)

        val clean = ZunoSafetyModeration.moderateChatMessage("Awesome ZUNO edit!", ModerationPolicyMode.STRICT_BLOCK)
        assertTrue(clean.allowed)
        assertEquals("allow", clean.action)
    }
}

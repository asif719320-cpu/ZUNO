package com.zuno.app.data.local

import android.content.Context
import com.zuno.app.core.model.BlueTickRequestItem
import com.zuno.app.core.model.BlueTickSubscription
import com.zuno.app.core.model.BoundPayoutAccount
import com.zuno.app.core.model.GiftSupporterRecord
import com.zuno.app.core.model.LiveRequestItem
import com.zuno.app.core.model.PayoutProvider
import com.zuno.app.core.model.PrivacySettings
import com.zuno.app.core.model.SafetyReportItem
import com.zuno.app.core.model.WalletTransactionRecord
import com.zuno.app.core.model.WithdrawalReviewItem
import com.zuno.app.core.model.ZunoCatalog
import org.json.JSONArray
import org.json.JSONObject

class ZunoLocalStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("zuno_app_state_v1", Context.MODE_PRIVATE)

    // Saved videos
    fun getSavedVideoIds(uid: String): Set<String> =
        prefs.getStringSet("saved_videos_$uid", emptySet())?.toSet().orEmpty()

    fun setSavedVideoIds(uid: String, ids: Set<String>) {
        prefs.edit().putStringSet("saved_videos_$uid", ids).apply()
    }

    // Blocked users
    fun getBlockedUids(uid: String): Set<String> =
        prefs.getStringSet("blocked_uids_$uid", emptySet())?.toSet().orEmpty()

    fun setBlockedUids(uid: String, ids: Set<String>) {
        prefs.edit().putStringSet("blocked_uids_$uid", ids).apply()
    }

    // Videos watched count
    fun getVideosWatched(uid: String): Int = prefs.getInt("watched_count_$uid", 0)

    fun incrementVideosWatched(uid: String): Int {
        val next = getVideosWatched(uid) + 1
        prefs.edit().putInt("watched_count_$uid", next).apply()
        return next
    }

    // Coins local ledger (synced on top of Firestore baseline coins)
    fun getCoins(uid: String, firestoreCoins: Long): Long {
        val key = "coins_$uid"
        return if (prefs.contains(key)) prefs.getLong(key, firestoreCoins) else firestoreCoins
    }

    fun setCoins(uid: String, coins: Long) {
        prefs.edit().putLong("coins_$uid", coins.coerceAtLeast(0L)).apply()
    }

    // Wallet PKR
    fun getWalletPkr(uid: String, firestorePkr: Double): Double {
        val key = "wallet_pkr_$uid"
        return if (prefs.contains(key)) {
            prefs.getString(key, null)?.toDoubleOrNull() ?: firestorePkr
        } else {
            firestorePkr
        }
    }

    fun setWalletPkr(uid: String, pkr: Double) {
        prefs.edit().putString("wallet_pkr_$uid", pkr.coerceAtLeast(0.0).toString()).apply()
    }

    // Bound payout account
    fun getBoundAccount(uid: String): BoundPayoutAccount? {
        val raw = prefs.getString("bound_account_$uid", null) ?: return null
        return runCatching {
            val obj = JSONObject(raw)
            BoundPayoutAccount(
                provider = PayoutProvider.fromRaw(obj.optString("provider")),
                accountTitle = obj.optString("accountTitle"),
                mobileNumber = obj.optString("mobileNumber"),
                boundAtMs = obj.optLong("boundAtMs"),
            )
        }.getOrNull()
    }

    fun setBoundAccount(uid: String, account: BoundPayoutAccount?) {
        val key = "bound_account_$uid"
        if (account == null) {
            prefs.edit().remove(key).apply()
        } else {
            val obj = JSONObject()
                .put("provider", account.provider.label)
                .put("accountTitle", account.accountTitle)
                .put("mobileNumber", account.mobileNumber)
                .put("boundAtMs", account.boundAtMs)
            prefs.edit().putString(key, obj.toString()).apply()
        }
    }

    // User 4-digit PIN
    fun getUserPin(uid: String): String = prefs.getString("user_pin_$uid", "") ?: ""

    fun setUserPin(uid: String, pin: String) {
        prefs.edit().putString("user_pin_$uid", pin).apply()
    }

    // Owner receiving account, PIN & Treasury PKR
    fun getOwnerReceivingAccount(): String =
        prefs.getString("owner_receiving_account", ZunoCatalog.DEFAULT_OWNER_RECEIVING_ACCOUNT)
            ?: ZunoCatalog.DEFAULT_OWNER_RECEIVING_ACCOUNT

    fun setOwnerReceivingAccount(mobile: String) {
        prefs.edit().putString("owner_receiving_account", mobile).apply()
    }

    fun getOwnerControlPin(): String = prefs.getString("owner_control_pin", "1005") ?: "1005"

    fun setOwnerControlPin(pin: String) {
        prefs.edit().putString("owner_control_pin", pin).apply()
    }

    fun getAdminRevenuePkr(): Double =
        prefs.getString("admin_revenue_pkr", "0.0")?.toDoubleOrNull() ?: 0.0

    fun setAdminRevenuePkr(amount: Double) {
        prefs.edit().putString("admin_revenue_pkr", amount.coerceAtLeast(0.0).toString()).apply()
    }

    // Transactions
    fun getTransactions(key: String): List<WalletTransactionRecord> {
        val raw = prefs.getString("txs_$key", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        WalletTransactionRecord(
                            id = o.optString("id"),
                            type = o.optString("type"),
                            amountPkr = o.optDouble("amountPkr", 0.0),
                            coinsDelta = o.optLong("coinsDelta", 0L),
                            provider = o.optString("provider"),
                            status = o.optString("status", "Completed"),
                            note = o.optString("note"),
                            timestampMs = o.optLong("timestampMs", 0L),
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun setTransactions(key: String, list: List<WalletTransactionRecord>) {
        val arr = JSONArray()
        list.take(80).forEach { tx ->
            arr.put(
                JSONObject()
                    .put("id", tx.id)
                    .put("type", tx.type)
                    .put("amountPkr", tx.amountPkr)
                    .put("coinsDelta", tx.coinsDelta)
                    .put("provider", tx.provider)
                    .put("status", tx.status)
                    .put("note", tx.note)
                    .put("timestampMs", tx.timestampMs)
            )
        }
        prefs.edit().putString("txs_$key", arr.toString()).apply()
    }

    // Blue Tick subscription local metadata (30d expiry + pending state)
    fun getBlueTickSubscription(uid: String): BlueTickSubscription {
        val raw = prefs.getString("bluetick_sub_$uid", null) ?: return BlueTickSubscription()
        return runCatching {
            val o = JSONObject(raw)
            BlueTickSubscription(
                active = o.optBoolean("active", false),
                expiresAtMs = o.optLong("expiresAtMs", 0L),
                paymentMethod = o.optString("paymentMethod"),
                status = o.optString("status", "none"),
            )
        }.getOrDefault(BlueTickSubscription())
    }

    fun setBlueTickSubscription(uid: String, sub: BlueTickSubscription) {
        val o = JSONObject()
            .put("active", sub.active)
            .put("expiresAtMs", sub.expiresAtMs)
            .put("paymentMethod", sub.paymentMethod)
            .put("status", sub.status)
        prefs.edit().putString("bluetick_sub_$uid", o.toString()).apply()
    }

    // Blue Tick review requests (for Owner panel)
    fun getBlueTickRequests(): List<BlueTickRequestItem> {
        val raw = prefs.getString("bluetick_requests", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        BlueTickRequestItem(
                            id = o.optString("id"),
                            userUid = o.optString("userUid"),
                            userName = o.optString("userName"),
                            zunoId = o.optString("zunoId"),
                            paymentMethod = o.optString("paymentMethod"),
                            transactionId = o.optString("transactionId"),
                            status = o.optString("status", "pending"),
                            requestedAtMs = o.optLong("requestedAtMs", 0L),
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun setBlueTickRequests(items: List<BlueTickRequestItem>) {
        val arr = JSONArray()
        items.take(60).forEach { r ->
            arr.put(
                JSONObject()
                    .put("id", r.id)
                    .put("userUid", r.userUid)
                    .put("userName", r.userName)
                    .put("zunoId", r.zunoId)
                    .put("paymentMethod", r.paymentMethod)
                    .put("transactionId", r.transactionId)
                    .put("status", r.status)
                    .put("requestedAtMs", r.requestedAtMs)
            )
        }
        prefs.edit().putString("bluetick_requests", arr.toString()).apply()
    }

    // Live Requests
    fun getLiveRequests(): List<LiveRequestItem> {
        val raw = prefs.getString("live_requests", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        LiveRequestItem(
                            id = o.optString("id"),
                            userUid = o.optString("userUid"),
                            userName = o.optString("userName"),
                            zunoId = o.optString("zunoId"),
                            followersCount = o.optLong("followersCount", 0L),
                            accountAgeDays = o.optInt("accountAgeDays", 1),
                            status = o.optString("status", "pending"),
                            requestedAtMs = o.optLong("requestedAtMs", 0L),
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun setLiveRequests(items: List<LiveRequestItem>) {
        val arr = JSONArray()
        items.take(60).forEach { r ->
            arr.put(
                JSONObject()
                    .put("id", r.id)
                    .put("userUid", r.userUid)
                    .put("userName", r.userName)
                    .put("zunoId", r.zunoId)
                    .put("followersCount", r.followersCount)
                    .put("accountAgeDays", r.accountAgeDays)
                    .put("status", r.status)
                    .put("requestedAtMs", r.requestedAtMs)
            )
        }
        prefs.edit().putString("live_requests", arr.toString()).apply()
    }

    // Withdrawal reviews >= Rs 5,000
    fun getWithdrawalReviews(): List<WithdrawalReviewItem> {
        val raw = prefs.getString("withdrawal_reviews", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        WithdrawalReviewItem(
                            id = o.optString("id"),
                            userUid = o.optString("userUid"),
                            userName = o.optString("userName"),
                            zunoId = o.optString("zunoId"),
                            provider = o.optString("provider"),
                            mobileNumber = o.optString("mobileNumber"),
                            amountPkr = o.optDouble("amountPkr", 0.0),
                            status = o.optString("status", "pending"),
                            requestedAtMs = o.optLong("requestedAtMs", 0L),
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun setWithdrawalReviews(items: List<WithdrawalReviewItem>) {
        val arr = JSONArray()
        items.take(60).forEach { w ->
            arr.put(
                JSONObject()
                    .put("id", w.id)
                    .put("userUid", w.userUid)
                    .put("userName", w.userName)
                    .put("zunoId", w.zunoId)
                    .put("provider", w.provider)
                    .put("mobileNumber", w.mobileNumber)
                    .put("amountPkr", w.amountPkr)
                    .put("status", w.status)
                    .put("requestedAtMs", w.requestedAtMs)
            )
        }
        prefs.edit().putString("withdrawal_reviews", arr.toString()).apply()
    }

    // Safety reports
    fun getSafetyReports(): List<SafetyReportItem> {
        val raw = prefs.getString("safety_reports", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        SafetyReportItem(
                            id = o.optString("id"),
                            reporterName = o.optString("reporterName"),
                            targetUid = o.optString("targetUid"),
                            targetName = o.optString("targetName"),
                            targetType = o.optString("targetType"),
                            reason = o.optString("reason"),
                            status = o.optString("status", "open"),
                            createdAtMs = o.optLong("createdAtMs", 0L),
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun setSafetyReports(items: List<SafetyReportItem>) {
        val arr = JSONArray()
        items.take(80).forEach { r ->
            arr.put(
                JSONObject()
                    .put("id", r.id)
                    .put("reporterName", r.reporterName)
                    .put("targetUid", r.targetUid)
                    .put("targetName", r.targetName)
                    .put("targetType", r.targetType)
                    .put("reason", r.reason)
                    .put("status", r.status)
                    .put("createdAtMs", r.createdAtMs)
            )
        }
        prefs.edit().putString("safety_reports", arr.toString()).apply()
    }

    // Privacy settings
    fun getPrivacySettings(uid: String): PrivacySettings {
        val raw = prefs.getString("privacy_$uid", null) ?: return PrivacySettings()
        return runCatching {
            val o = JSONObject(raw)
            PrivacySettings(
                isPrivateAccount = o.optBoolean("isPrivateAccount", false),
                whoCanMessage = o.optString("whoCanMessage", "everyone"),
                autoCaptionsDefault = o.optBoolean("autoCaptionsDefault", true),
                notificationsEnabled = o.optBoolean("notificationsEnabled", true),
                appLanguage = o.optString("appLanguage", "en"),
                autoplayVideos = o.optBoolean("autoplayVideos", true),
                dataSaver = o.optBoolean("dataSaver", false),
                downloadsWifiOnly = o.optBoolean("downloadsWifiOnly", true),
                reduceMotion = o.optBoolean("reduceMotion", false),
                largerText = o.optBoolean("largerText", false),
                highContrast = o.optBoolean("highContrast", false),
                sensitiveContent = o.optBoolean("sensitiveContent", false),
                personalizedRecommendations = o.optBoolean("personalizedRecommendations", true),
                likeNotifications = o.optBoolean("likeNotifications", true),
                commentNotifications = o.optBoolean("commentNotifications", true),
                followNotifications = o.optBoolean("followNotifications", true),
                messageNotifications = o.optBoolean("messageNotifications", true),
            )
        }.getOrDefault(PrivacySettings())
    }

    fun setPrivacySettings(uid: String, settings: PrivacySettings) {
        val o = JSONObject()
            .put("isPrivateAccount", settings.isPrivateAccount)
            .put("whoCanMessage", settings.whoCanMessage)
            .put("autoCaptionsDefault", settings.autoCaptionsDefault)
            .put("notificationsEnabled", settings.notificationsEnabled)
            .put("appLanguage", settings.appLanguage)
            .put("autoplayVideos", settings.autoplayVideos)
            .put("dataSaver", settings.dataSaver)
            .put("downloadsWifiOnly", settings.downloadsWifiOnly)
            .put("reduceMotion", settings.reduceMotion)
            .put("largerText", settings.largerText)
            .put("highContrast", settings.highContrast)
            .put("sensitiveContent", settings.sensitiveContent)
            .put("personalizedRecommendations", settings.personalizedRecommendations)
            .put("likeNotifications", settings.likeNotifications)
            .put("commentNotifications", settings.commentNotifications)
            .put("followNotifications", settings.followNotifications)
            .put("messageNotifications", settings.messageNotifications)
        prefs.edit().putString("privacy_$uid", o.toString()).apply()
    }

    // Gift supporters leaderboard
    fun getGiftSupporters(): List<GiftSupporterRecord> {
        val raw = prefs.getString("gift_supporters", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        GiftSupporterRecord(
                            supporterUid = o.optString("supporterUid"),
                            supporterName = o.optString("supporterName"),
                            recipientUid = o.optString("recipientUid"),
                            totalCoins = o.optLong("totalCoins", 0L),
                            lastGiftName = o.optString("lastGiftName"),
                            timestampMs = o.optLong("timestampMs", 0L),
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun setGiftSupporters(items: List<GiftSupporterRecord>) {
        val arr = JSONArray()
        items.take(80).forEach { s ->
            arr.put(
                JSONObject()
                    .put("supporterUid", s.supporterUid)
                    .put("supporterName", s.supporterName)
                    .put("recipientUid", s.recipientUid)
                    .put("totalCoins", s.totalCoins)
                    .put("lastGiftName", s.lastGiftName)
                    .put("timestampMs", s.timestampMs)
            )
        }
        prefs.edit().putString("gift_supporters", arr.toString()).apply()
    }
}

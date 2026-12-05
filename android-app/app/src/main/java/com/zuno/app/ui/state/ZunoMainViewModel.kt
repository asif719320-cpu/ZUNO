package com.zuno.app.ui.state

import android.app.Activity
import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.zuno.app.ZunoAppContainer
import com.zuno.app.core.model.AppNotification
import com.zuno.app.core.model.BlueTickRequestItem
import com.zuno.app.core.model.BlueTickSubscription
import com.zuno.app.core.model.BoundPayoutAccount
import com.zuno.app.core.model.DmThread
import com.zuno.app.core.model.DuetSourceInfo
import com.zuno.app.core.model.GiftBurstEvent
import com.zuno.app.core.model.GiftSupporterRecord
import com.zuno.app.core.model.LiveRequestItem
import com.zuno.app.core.model.PayoutProvider
import com.zuno.app.core.model.PrivacySettings
import com.zuno.app.core.model.PrivateUser
import com.zuno.app.core.model.PublicProfile
import com.zuno.app.core.model.SafetyReportItem
import com.zuno.app.core.model.UserRole
import com.zuno.app.core.model.VideoPost
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.model.WalletTransactionRecord
import com.zuno.app.core.model.WithdrawalReviewItem
import com.zuno.app.core.model.ZunoCatalog
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.data.repository.FeedSnapshot
import com.zuno.app.data.repository.PhoneOtpStepResult
import com.zuno.app.data.repository.UploadProgressState
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.UUID

enum class FeedFilterTab(val title: String) {
    FOR_YOU("For You"),
    FOLLOWING("Following"),
    EXPLORE("Explore"),
}

data class LocalParityState(
    val savedVideoIds: Set<String> = emptySet(),
    val blockedUids: Set<String> = emptySet(),
    val coins: Long = 0L,
    val walletPkr: Double = 0.0,
    val boundAccount: BoundPayoutAccount? = null,
    val userPin: String = "",
    val transactions: List<WalletTransactionRecord> = emptyList(),
    val blueTickSub: BlueTickSubscription = BlueTickSubscription(),
    val blueTickRequests: List<BlueTickRequestItem> = emptyList(),
    val liveRequests: List<LiveRequestItem> = emptyList(),
    val withdrawalReviews: List<WithdrawalReviewItem> = emptyList(),
    val safetyReports: List<SafetyReportItem> = emptyList(),
    val privacySettings: PrivacySettings = PrivacySettings(),
    val giftSupporters: List<GiftSupporterRecord> = emptyList(),
    val adminRevenuePkr: Double = 0.0,
    val ownerReceivingAccount: String = ZunoCatalog.DEFAULT_OWNER_RECEIVING_ACCOUNT,
    val videosWatched: Int = 0,
    val ownerPanelUnlocked: Boolean = false,
)

data class ZunoUiState(
    val isFirebaseConfigured: Boolean = false,
    val firebaseConfigError: String? = null,
    val isAuthLoading: Boolean = true,
    val isAuthBusy: Boolean = false,
    val currentUser: PublicProfile? = null,
    val currentPrivateUser: PrivateUser? = null,
    val isOwner: Boolean = false,
    val videos: List<VideoPost> = emptyList(),
    val isFeedLoading: Boolean = true,
    val feedError: String? = null,
    val profiles: List<PublicProfile> = emptyList(),
    val ownerPrivateUsers: List<PrivateUser> = emptyList(),
    val likedVideoIds: Set<String> = emptySet(),
    val followingUids: Set<String> = emptySet(),
    val followerUids: Set<String> = emptySet(),
    val threads: List<DmThread> = emptyList(),
    val notifications: List<AppNotification> = emptyList(),
    val uploadState: UploadProgressState = UploadProgressState.Idle,
    val pendingPhoneVerificationId: String? = null,
    val statusMessage: String? = null,
    val selectedFeedTab: FeedFilterTab = FeedFilterTab.FOR_YOU,
    val duetSource: DuetSourceInfo? = null,
    val lastGiftBurst: GiftBurstEvent? = null,
    val local: LocalParityState = LocalParityState(),
) {
    val unreadNotificationsCount: Int
        get() = notifications.count { !it.read }

    val profilesByUid: Map<String, PublicProfile>
        get() = profiles.associateBy { it.uid }

    val effectiveCoins: Long
        get() = if (isOwner) maxOf(local.coins, 999_999L) else local.coins

    val effectiveBlueTick: Boolean
        get() = isOwner || currentUser?.blueTickActive == true ||
            (local.blueTickSub.active && (local.blueTickSub.expiresAtMs == 0L || local.blueTickSub.expiresAtMs > System.currentTimeMillis()))

    val isLiveApproved: Boolean
        get() {
            if (isOwner) return true
            val uid = currentUser?.uid.orEmpty()
            return local.liveRequests.any { it.userUid == uid && it.status == "approved" }
        }
}

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class ZunoMainViewModel(
    private val container: ZunoAppContainer,
) : ViewModel() {

    private val authRepo = container.authRepository
    private val feedRepo = container.feedRepository
    private val uploadRepo = container.uploadRepository
    private val chatRepo = container.chatRepository
    private val notifRepo = container.notificationRepository
    private val adminRepo = container.profileAdminRepository
    private val localStore = container.localStore

    val playbackManager = container.videoPlaybackManager
    val audioEngine = container.audioEngine

    private val _authBusy = MutableStateFlow(false)
    private val _authLoading = MutableStateFlow(true)
    private val _currentPublic = MutableStateFlow<PublicProfile?>(null)
    private val _currentPrivate = MutableStateFlow<PrivateUser?>(null)
    private val _isOwner = MutableStateFlow(false)
    private val _pendingPhoneVerificationId = MutableStateFlow<String?>(null)
    private val _statusMessage = MutableStateFlow<String?>(null)
    private val _uploadState = MutableStateFlow<UploadProgressState>(UploadProgressState.Idle)
    private val _selectedFeedTab = MutableStateFlow(FeedFilterTab.FOR_YOU)
    private val _feedReloadTick = MutableStateFlow(0)
    private val _duetSource = MutableStateFlow<DuetSourceInfo?>(null)
    private val _lastGiftBurst = MutableStateFlow<GiftBurstEvent?>(null)
    private val _localState = MutableStateFlow(LocalParityState())
    private val _optimisticLikedOverrides = MutableStateFlow<Map<String, Boolean>>(emptyMap())

    private var uploadJob: Job? = null
    private var lastObservedRemoteUid: String? = null
    private var lastObservedRemoteCoins: Long? = null

    private val activeUidFlow = _currentPublic

    private val publicProfilesFlow = activeUidFlow.flatMapLatest { user ->
        if (user == null) flowOf(emptyList()) else adminRepo.subscribePublicProfiles()
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val privateUserLiveFlow = activeUidFlow.flatMapLatest { user ->
        if (user == null) flowOf(null) else adminRepo.subscribePrivateUser(user.uid)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val ownerPrivateUsersFlow = combine(activeUidFlow, _isOwner) { user, owner ->
        user to owner
    }.flatMapLatest { (user, owner) ->
        if (user == null || !owner) flowOf(emptyList()) else adminRepo.subscribeAllPrivateUsersForOwner(true)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val videosSnapshotFlow = combine(activeUidFlow, _feedReloadTick) { user, tick ->
        user to tick
    }.flatMapLatest { (user, _) ->
        if (user == null) flowOf(FeedSnapshot.Loading) else feedRepo.subscribePublicVideos()
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), FeedSnapshot.Loading)

    private val likedBaseFlow = combine(
        activeUidFlow,
        videosSnapshotFlow,
    ) { user, snap ->
        val ids = (snap as? FeedSnapshot.Data)?.videos?.map { it.id }.orEmpty()
        user?.uid to ids
    }.flatMapLatest { (uid, ids) ->
        if (uid.isNullOrBlank() || ids.isEmpty()) {
            flowOf(emptySet())
        } else {
            flow {
                emit(feedRepo.fetchLikedVideoIds(uid, ids))
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    private val likedIdsFlow = combine(
        likedBaseFlow,
        _optimisticLikedOverrides,
    ) { base, overrides ->
        val merged = base.toMutableSet()
        overrides.forEach { (vid, liked) ->
            if (liked) merged.add(vid) else merged.remove(vid)
        }
        merged.toSet()
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    private val followingIdsFlow = activeUidFlow.flatMapLatest { user ->
        if (user == null) flowOf(emptySet()) else feedRepo.subscribeFollowingUids(user.uid)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    private val followerIdsFlow = activeUidFlow.flatMapLatest { user ->
        if (user == null) flowOf(emptySet()) else feedRepo.subscribeFollowerUids(user.uid)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    private val threadsFlow = combine(activeUidFlow, publicProfilesFlow) { user, profiles ->
        user to profiles.associateBy { it.uid }
    }.flatMapLatest { (user, profileMap) ->
        if (user == null) flowOf(emptyList()) else chatRepo.subscribeThreads(user.uid, profileMap)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val notificationsFlow = activeUidFlow.flatMapLatest { user ->
        if (user == null) flowOf(emptyList()) else notifRepo.subscribeNotifications(user.uid)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val auxFlow = combine(
        _pendingPhoneVerificationId,
        _statusMessage,
        _duetSource,
        _lastGiftBurst,
        _localState,
    ) { phoneId, msg, duet, giftBurst, local ->
        listOf(phoneId, msg, duet, giftBurst, local)
    }

    val uiState: StateFlow<ZunoUiState> = combine(
        combine(
            _authLoading,
            _authBusy,
            _currentPublic,
            privateUserLiveFlow,
            _isOwner,
        ) { loading, busy, pub, privLive, owner ->
            listOf(loading, busy, pub, privLive, owner)
        },
        combine(
            videosSnapshotFlow,
            publicProfilesFlow,
            ownerPrivateUsersFlow,
            likedIdsFlow,
            followingIdsFlow,
        ) { videosSnap, profiles, ownerUsers, liked, following ->
            listOf(videosSnap, profiles, ownerUsers, liked, following)
        },
        combine(
            followerIdsFlow,
            threadsFlow,
            notificationsFlow,
            _uploadState,
            _selectedFeedTab,
        ) { followers, threads, notifs, upload, tab ->
            listOf(followers, threads, notifs, upload, tab)
        },
        auxFlow,
    ) { authTuple, dataTuple, socialTuple, auxTuple ->
        val authLoading = authTuple[0] as Boolean
        val authBusy = authTuple[1] as Boolean
        val currentPubFallback = authTuple[2] as PublicProfile?
        val currentPrivLive = authTuple[3] as PrivateUser?
        val owner = authTuple[4] as Boolean

        val feedSnap = dataTuple[0] as FeedSnapshot
        @Suppress("UNCHECKED_CAST")
        val profiles = dataTuple[1] as List<PublicProfile>
        @Suppress("UNCHECKED_CAST")
        val ownerUsers = dataTuple[2] as List<PrivateUser>
        @Suppress("UNCHECKED_CAST")
        val liked = dataTuple[3] as Set<String>
        @Suppress("UNCHECKED_CAST")
        val following = dataTuple[4] as Set<String>

        @Suppress("UNCHECKED_CAST")
        val followers = socialTuple[0] as Set<String>
        @Suppress("UNCHECKED_CAST")
        val threads = socialTuple[1] as List<DmThread>
        @Suppress("UNCHECKED_CAST")
        val notifs = socialTuple[2] as List<AppNotification>
        val upload = socialTuple[3] as UploadProgressState
        val feedTab = socialTuple[4] as FeedFilterTab

        val phoneVerifId = auxTuple[0] as String?
        val message = auxTuple[1] as String?
        val duet = auxTuple[2] as DuetSourceInfo?
        val giftBurst = auxTuple[3] as GiftBurstEvent?
        val local = auxTuple[4] as LocalParityState

        val profilesMap = profiles.associateBy { it.uid }
        val resolvedCurrentPub = currentPubFallback?.let { base ->
            profilesMap[base.uid] ?: base
        }

        val rawVideos = when (feedSnap) {
            is FeedSnapshot.Data -> feedSnap.videos
            else -> emptyList()
        }
        val enrichedVideos = rawVideos
            .filter { !local.blockedUids.contains(it.creatorUid) }
            .map { post ->
                val creator = profilesMap[post.creatorUid]
                if (creator != null) {
                    post.copy(
                        creatorName = creator.displayName.ifBlank { post.creatorName },
                        creatorAvatar = creator.photoUrl.ifBlank { post.creatorAvatar },
                        creatorZunoId = creator.zunoId,
                        creatorBlueTick = creator.blueTickActive,
                    )
                } else {
                    post
                }
            }

        ZunoUiState(
            isFirebaseConfigured = container.firebaseProvider.isConfigured,
            firebaseConfigError = container.firebaseProvider.configurationStatusMessage,
            isAuthLoading = authLoading,
            isAuthBusy = authBusy,
            currentUser = resolvedCurrentPub,
            currentPrivateUser = currentPrivLive ?: _currentPrivate.value,
            isOwner = owner || resolvedCurrentPub?.role == UserRole.OWNER,
            videos = enrichedVideos,
            isFeedLoading = feedSnap is FeedSnapshot.Loading,
            feedError = (feedSnap as? FeedSnapshot.Error)?.message,
            profiles = profiles,
            ownerPrivateUsers = ownerUsers,
            likedVideoIds = liked,
            followingUids = following,
            followerUids = followers,
            threads = threads,
            notifications = notifs.filter { notification ->
                val prefs = local.privacySettings
                when (notification.type.lowercase(Locale.ROOT)) {
                    "like" -> prefs.notificationsEnabled && prefs.likeNotifications
                    "comment" -> prefs.notificationsEnabled && prefs.commentNotifications
                    "follow" -> prefs.notificationsEnabled && prefs.followNotifications
                    "message", "dm" -> prefs.notificationsEnabled && prefs.messageNotifications
                    else -> prefs.notificationsEnabled
                }
            },
            uploadState = upload,
            pendingPhoneVerificationId = phoneVerifId,
            statusMessage = message,
            selectedFeedTab = feedTab,
            duetSource = duet,
            lastGiftBurst = giftBurst,
            local = local,
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = ZunoUiState(
            isFirebaseConfigured = container.firebaseProvider.isConfigured,
            firebaseConfigError = container.firebaseProvider.configurationStatusMessage,
        ),
    )

    init {
        viewModelScope.launch {
            authRepo.observeAuthUsers().collect { firebaseUser ->
                if (firebaseUser == null) {
                    _currentPublic.value = null
                    _currentPrivate.value = null
                    _isOwner.value = false
                    _optimisticLikedOverrides.value = emptyMap()
                    _authLoading.value = false
                    playbackManager.pause()
                    audioEngine.stop()
                } else if (_currentPublic.value?.uid == firebaseUser.uid) {
                    _authLoading.value = false
                } else {
                    _authLoading.value = true
                    runCatching {
                        authRepo.syncUserProfileToFirestore(firebaseUser)
                    }.onSuccess { session ->
                        _optimisticLikedOverrides.value = emptyMap()
                        _currentPublic.value = session.publicProfile
                        _currentPrivate.value = session.privateUser
                        _isOwner.value = ZunoDomainRules.isVerifiedOwner(
                            firebaseUser.email,
                            firebaseUser.isEmailVerified
                        ) || session.publicProfile.role == UserRole.OWNER
                        hydrateLocalParityState(session.publicProfile.uid, session.privateUser)
                        notifRepo.syncCurrentFcmToken(session.publicProfile.uid)
                    }.onFailure { err ->
                        _statusMessage.value = err.localizedMessage ?: "Failed to sync ZUNO profile."
                    }
                    _authLoading.value = false
                }
            }
        }

        viewModelScope.launch {
            privateUserLiveFlow.collect { privLive ->
                if (privLive == null) {
                    lastObservedRemoteUid = null
                    lastObservedRemoteCoins = null
                    return@collect
                }
                val isSameUser = lastObservedRemoteUid == privLive.uid
                val prevRemoteCoins = lastObservedRemoteCoins
                lastObservedRemoteUid = privLive.uid
                lastObservedRemoteCoins = privLive.coins

                if (isSameUser && prevRemoteCoins != null && privLive.coins != prevRemoteCoins) {
                    localStore.setCoins(privLive.uid, privLive.coins)
                    _localState.value = _localState.value.copy(coins = privLive.coins)
                } else if (!isSameUser && privLive.coins > _localState.value.coins) {
                    localStore.setCoins(privLive.uid, privLive.coins)
                    _localState.value = _localState.value.copy(coins = privLive.coins)
                }
            }
        }
    }

    private fun hydrateLocalParityState(uid: String, priv: PrivateUser) {
        val syncedCoins = maxOf(localStore.getCoins(uid, priv.coins), priv.coins)
        val syncedPkr = maxOf(localStore.getWalletPkr(uid, priv.walletPkr), priv.walletPkr)
        _localState.value = LocalParityState(
            savedVideoIds = localStore.getSavedVideoIds(uid),
            blockedUids = localStore.getBlockedUids(uid),
            coins = syncedCoins,
            walletPkr = syncedPkr,
            boundAccount = localStore.getBoundAccount(uid),
            userPin = localStore.getUserPin(uid),
            transactions = localStore.getTransactions(uid),
            blueTickSub = localStore.getBlueTickSubscription(uid),
            blueTickRequests = localStore.getBlueTickRequests(),
            liveRequests = localStore.getLiveRequests(),
            withdrawalReviews = localStore.getWithdrawalReviews(),
            safetyReports = localStore.getSafetyReports(),
            privacySettings = localStore.getPrivacySettings(uid),
            giftSupporters = localStore.getGiftSupporters(),
            adminRevenuePkr = localStore.getAdminRevenuePkr(),
            ownerReceivingAccount = localStore.getOwnerReceivingAccount(),
            videosWatched = localStore.getVideosWatched(uid),
            ownerPanelUnlocked = false,
        )
    }

    fun clearStatusMessage() {
        _statusMessage.value = null
    }

    fun postMessage(msg: String) {
        _statusMessage.value = msg
    }

    fun selectFeedTab(tab: FeedFilterTab) {
        _selectedFeedTab.value = tab
    }

    fun retryFeed() {
        _feedReloadTick.value = _feedReloadTick.value + 1
    }

    // Auth actions
    fun signInWithEmail(email: String, password: String) = runAuthAction {
        val session = authRepo.signInWithEmail(email, password)
        applySession(session)
    }

    fun signUpWithEmail(name: String, email: String, password: String) = runAuthAction {
        val session = authRepo.signUpWithEmail(name, email, password)
        applySession(session)
    }

    fun sendPasswordReset(email: String) = runAuthAction {
        authRepo.sendPasswordReset(email)
        _statusMessage.value = "Password reset link sent to $email."
    }

    fun signInWithGoogleIdToken(idToken: String) = runAuthAction {
        val session = authRepo.signInWithGoogleIdToken(idToken)
        applySession(session)
    }

    fun signInWithFacebookToken(token: String) = runAuthAction {
        val session = authRepo.signInWithFacebookAccessToken(token)
        applySession(session)
    }

    fun sendPhoneOtp(
        rawPhone: String,
        activity: Activity,
        displayName: String = "",
    ) = runAuthAction {
        when (val step = authRepo.sendPhoneOtp(rawPhone, activity)) {
            is PhoneOtpStepResult.AutoVerified -> {
                val session = authRepo.signInWithPhoneCredential(step.credential, displayName)
                _pendingPhoneVerificationId.value = null
                applySession(session)
                _statusMessage.value = "Phone auto-verified!"
            }
            is PhoneOtpStepResult.CodeSent -> {
                _pendingPhoneVerificationId.value = step.verificationId
                _statusMessage.value = "Verification code sent via SMS."
            }
        }
    }

    fun verifyPhoneOtp(otpCode: String, displayName: String) = runAuthAction {
        val vid = _pendingPhoneVerificationId.value
            ?: throw IllegalStateException("Please request an OTP code first.")
        val session = authRepo.confirmPhoneOtp(vid, otpCode, displayName)
        _pendingPhoneVerificationId.value = null
        applySession(session)
    }

    fun resetPhoneVerification() {
        _pendingPhoneVerificationId.value = null
    }

    fun signOut() {
        playbackManager.pause()
        audioEngine.stop()
        authRepo.signOut()
        _currentPublic.value = null
        _currentPrivate.value = null
        _isOwner.value = false
        _pendingPhoneVerificationId.value = null
        _duetSource.value = null
        _optimisticLikedOverrides.value = emptyMap()
        _localState.value = LocalParityState()
        _statusMessage.value = "Signed out of ZUNO."
    }

    // Feed, Likes, Bookmarks, Views, Comments, Delete, Duet
    fun toggleLike(video: VideoPost) {
        val me = uiState.value.currentUser ?: return
        val currentlyLiked = uiState.value.likedVideoIds.contains(video.id)
        _optimisticLikedOverrides.value = _optimisticLikedOverrides.value + (video.id to !currentlyLiked)
        viewModelScope.launch {
            runCatching {
                feedRepo.toggleLike(video, me)
            }.onSuccess { serverLiked ->
                _optimisticLikedOverrides.value = _optimisticLikedOverrides.value + (video.id to serverLiked)
            }.onFailure { err ->
                _optimisticLikedOverrides.value = _optimisticLikedOverrides.value - video.id
                _statusMessage.value = err.localizedMessage ?: "Failed to update like."
            }
        }
    }

    fun repostVideo(video: VideoPost) {
        val me = uiState.value.currentUser ?: return
        viewModelScope.launch {
            runCatching { feedRepo.repostVideo(video, me) }
                .onSuccess { created ->
                    _statusMessage.value = if (created) "Video reposted to your ZUNO profile." else "You have already reposted this video."
                }
                .onFailure { err ->
                    _statusMessage.value = err.localizedMessage ?: "Could not repost this video."
                }
        }
    }

    fun toggleSaveVideo(videoId: String) {
        val uid = uiState.value.currentUser?.uid ?: return
        val current = _localState.value.savedVideoIds.toMutableSet()
        val nowSaved = if (current.contains(videoId)) {
            current.remove(videoId)
            false
        } else {
            current.add(videoId)
            true
        }
        localStore.setSavedVideoIds(uid, current)
        _localState.value = _localState.value.copy(savedVideoIds = current)
        _statusMessage.value = if (nowSaved) "Saved to Favorites." else "Removed from Saved."
    }

    fun recordVideoView(video: VideoPost) {
        val uid = uiState.value.currentUser?.uid ?: return
        val watched = localStore.incrementVideosWatched(uid)
        _localState.value = _localState.value.copy(videosWatched = watched)
        viewModelScope.launch {
            feedRepo.recordUniqueView(video, uid)
        }
    }

    fun subscribeComments(videoId: String) = feedRepo.subscribeComments(videoId)

    fun addComment(video: VideoPost, text: String) {
        val me = uiState.value.currentUser ?: return
        viewModelScope.launch {
            runCatching {
                feedRepo.addComment(video, me, text)
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Failed to send comment."
            }
        }
    }

    fun deleteOwnVideo(video: VideoPost) {
        val me = uiState.value.currentUser ?: return
        if (video.creatorUid != me.uid && !uiState.value.isOwner) return
        viewModelScope.launch {
            runCatching {
                feedRepo.deleteVideo(video)
            }.onSuccess {
                _statusMessage.value = "Post deleted from ZUNO."
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Failed to delete post."
            }
        }
    }

    fun startDuet(video: VideoPost) {
        _duetSource.value = DuetSourceInfo(
            videoId = video.id,
            creatorName = video.creatorName,
            caption = video.caption.ifBlank { video.title },
            thumbnail = video.thumbnail,
            audioLabel = video.audioLabel,
        )
    }

    fun clearDuetSource() {
        _duetSource.value = null
    }

    fun toggleFollow(targetUid: String) {
        val me = uiState.value.currentUser ?: return
        viewModelScope.launch {
            runCatching {
                feedRepo.toggleFollow(targetUid, me)
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Failed to update follow status."
            }
        }
    }

    // Upload Studio
    fun startUpload(
        mediaUri: Uri,
        isVideo: Boolean,
        caption: String,
        audioLabel: String = if (isVideo) "Original Audio" else "Photo Post",
        audioTrackId: String = "",
        filterStyle: String = "",
        filterTint: String = "",
    ) {
        val me = uiState.value.currentUser ?: return
        uploadJob?.cancel()
        uploadJob = viewModelScope.launch {
            uploadRepo.uploadMediaPost(
                mediaUri = mediaUri,
                isVideo = isVideo,
                caption = caption,
                creator = me,
                audioLabel = audioLabel,
                audioTrackId = audioTrackId,
                filterStyle = filterStyle,
                filterTint = filterTint,
            ).collect { progress ->
                _uploadState.value = progress
                if (progress is UploadProgressState.Success) {
                    _duetSource.value = null
                    _statusMessage.value = "Published to ZUNO!"
                }
            }
        }
    }

    fun resetUploadState() {
        uploadJob?.cancel()
        _uploadState.value = UploadProgressState.Idle
    }

    // Direct Messages
    fun subscribeMessages(threadId: String) =
        chatRepo.subscribeMessages(threadId, uiState.value.currentUser?.uid.orEmpty())

    fun sendMessage(peerUid: String, text: String, imageUri: Uri? = null) {
        val me = uiState.value.currentUser ?: return
        val owner = uiState.value.isOwner || uiState.value.effectiveBlueTick
        viewModelScope.launch {
            runCatching {
                chatRepo.sendMessage(peerUid, me, owner, text, imageUri)
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Could not send message."
            }
        }
    }

    fun markNotificationRead(notificationId: String) {
        val myUid = uiState.value.currentUser?.uid ?: return
        viewModelScope.launch {
            notifRepo.markAsRead(myUid, notificationId)
        }
    }

    // Profile Update
    fun updateMyProfile(displayName: String, bio: String, avatarUri: Uri?) {
        val myUid = uiState.value.currentUser?.uid ?: return
        viewModelScope.launch {
            runCatching {
                adminRepo.updateMyProfile(myUid, displayName, bio, avatarUri)
            }.onSuccess {
                _statusMessage.value = "Profile updated."
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Profile update failed."
            }
        }
    }

    // Coins, Wallet & Gifts (1:1 Parity with Web: Rs. 1,000 = 800 Coins, Rs. 0.70 creator share)
    private fun appendTransaction(uid: String, tx: WalletTransactionRecord) {
        val updated = (listOf(tx) + _localState.value.transactions).take(80)
        localStore.setTransactions(uid, updated)
        _localState.value = _localState.value.copy(transactions = updated)
    }

    fun topUpWalletPkr(amountPkr: Double, provider: PayoutProvider, transactionId: String) {
        val uid = uiState.value.currentUser?.uid ?: return
        if (amountPkr < 10.0) {
            _statusMessage.value = "Minimum top-up is Rs. 10."
            return
        }
        val nextWallet = _localState.value.walletPkr + amountPkr
        localStore.setWalletPkr(uid, nextWallet)
        _localState.value = _localState.value.copy(walletPkr = nextWallet)
        appendTransaction(
            uid,
            WalletTransactionRecord(
                id = "tx_${UUID.randomUUID().toString().take(10)}",
                type = "deposit",
                amountPkr = amountPkr,
                provider = provider.label,
                status = "Completed",
                note = "Top-up TID: ${transactionId.ifBlank { "Instant" }}",
            )
        )
        _statusMessage.value = "${ZunoDomainRules.formatPkr(amountPkr)} added to your ZUNO wallet."
    }

    fun purchaseCoins(
        coins: Long,
        pricePkr: Double,
        methodLabel: String,
        mobileOrTid: String,
        payFromWallet: Boolean,
    ): Boolean {
        val uid = uiState.value.currentUser?.uid ?: return false
        if (coins <= 0L) return false
        if (payFromWallet && !uiState.value.isOwner) {
            if (_localState.value.walletPkr < pricePkr) {
                _statusMessage.value = "Insufficient PKR balance in ZUNO Wallet. Please top up first."
                return false
            }
            val nextWallet = (_localState.value.walletPkr - pricePkr).coerceAtLeast(0.0)
            localStore.setWalletPkr(uid, nextWallet)
            _localState.value = _localState.value.copy(walletPkr = nextWallet)
        }
        val nextCoins = _localState.value.coins + coins
        localStore.setCoins(uid, nextCoins)
        _localState.value = _localState.value.copy(coins = nextCoins)
        appendTransaction(
            uid,
            WalletTransactionRecord(
                id = "tx_${UUID.randomUUID().toString().take(10)}",
                type = "coins",
                amountPkr = pricePkr,
                coinsDelta = coins,
                provider = methodLabel,
                status = "Completed",
                note = "Purchased $coins Coins ($mobileOrTid)",
            )
        )
        _statusMessage.value = "$coins ZUNO Coins added to your balance!"
        return true
    }

    fun bindPayoutAccount(provider: PayoutProvider, accountTitle: String, mobileNumber: String) {
        val uid = uiState.value.currentUser?.uid ?: return
        val cleanMobile = mobileNumber.filter { it.isDigit() }
        if (cleanMobile.length < 10) {
            _statusMessage.value = "Enter a valid Easypaisa or JazzCash mobile number (03XXXXXXXXX)."
            return
        }
        val account = BoundPayoutAccount(
            provider = provider,
            accountTitle = accountTitle.trim().ifBlank { uiState.value.currentUser?.displayName ?: "ZUNO Creator" },
            mobileNumber = cleanMobile,
            boundAtMs = System.currentTimeMillis(),
        )
        localStore.setBoundAccount(uid, account)
        _localState.value = _localState.value.copy(boundAccount = account)
        _statusMessage.value = "${provider.label} payout account bound successfully."
    }

    fun unbindPayoutAccount() {
        val uid = uiState.value.currentUser?.uid ?: return
        localStore.setBoundAccount(uid, null)
        _localState.value = _localState.value.copy(boundAccount = null)
        _statusMessage.value = "Payout account removed."
    }

    fun saveUserPin(pin: String) {
        val uid = uiState.value.currentUser?.uid ?: return
        if (pin.length != 4 || !pin.all { it.isDigit() }) {
            _statusMessage.value = "Enter a valid 4-digit security PIN."
            return
        }
        localStore.setUserPin(uid, pin)
        _localState.value = _localState.value.copy(userPin = pin)
        _statusMessage.value = "4-digit withdrawal PIN saved."
    }

    fun requestWithdrawal(amountPkr: Double, enteredPin: String): Boolean {
        val me = uiState.value.currentUser ?: return false
        val bound = _localState.value.boundAccount
        if (bound == null) {
            _statusMessage.value = "Bind your Easypaisa or JazzCash account before withdrawing."
            return false
        }
        if (_localState.value.userPin.isBlank()) {
            _statusMessage.value = "Set a 4-digit security PIN first."
            return false
        }
        if (enteredPin != _localState.value.userPin) {
            _statusMessage.value = "Incorrect 4-digit security PIN."
            return false
        }
        if (amountPkr < ZunoCatalog.MIN_WITHDRAWAL_PKR) {
            _statusMessage.value = "Minimum withdrawal is Rs. 500."
            return false
        }
        if (amountPkr > _localState.value.walletPkr) {
            _statusMessage.value = "Requested amount exceeds available wallet balance."
            return false
        }
        val nextWallet = (_localState.value.walletPkr - amountPkr).coerceAtLeast(0.0)
        localStore.setWalletPkr(me.uid, nextWallet)

        val needsOwnerReview = amountPkr >= ZunoCatalog.REVIEW_WITHDRAWAL_THRESHOLD_PKR
        val txStatus = if (needsOwnerReview) "Processing" else "Completed"
        if (needsOwnerReview) {
            val review = WithdrawalReviewItem(
                id = "wd_${UUID.randomUUID().toString().take(10)}",
                userUid = me.uid,
                userName = me.displayName,
                zunoId = me.zunoId,
                provider = bound.provider.label,
                mobileNumber = bound.mobileNumber,
                amountPkr = amountPkr,
                status = "pending",
                requestedAtMs = System.currentTimeMillis(),
            )
            val nextReviews = listOf(review) + _localState.value.withdrawalReviews
            localStore.setWithdrawalReviews(nextReviews)
            _localState.value = _localState.value.copy(
                walletPkr = nextWallet,
                withdrawalReviews = nextReviews,
            )
        } else {
            _localState.value = _localState.value.copy(walletPkr = nextWallet)
        }

        appendTransaction(
            me.uid,
            WalletTransactionRecord(
                id = "tx_${UUID.randomUUID().toString().take(10)}",
                type = "withdrawal",
                amountPkr = amountPkr,
                provider = bound.provider.label,
                status = txStatus,
                note = "To ${bound.mobileNumber} (${bound.provider.label})",
            )
        )
        _statusMessage.value = if (needsOwnerReview) {
            "Withdrawal of ${ZunoDomainRules.formatPkr(amountPkr)} queued for Owner security review."
        } else {
            "Withdrawal of ${ZunoDomainRules.formatPkr(amountPkr)} sent to ${bound.provider.label}."
        }
        return true
    }

    fun sendGift(
        gift: VirtualGiftItem,
        combo: Int,
        recipientUid: String,
        recipientName: String,
    ): Boolean {
        val me = uiState.value.currentUser ?: return false
        val totalCoins = gift.coins * combo
        if (!uiState.value.isOwner && _localState.value.coins < totalCoins) {
            _statusMessage.value = "Not enough ZUNO Coins ($totalCoins needed). Tap Buy Coins!"
            return false
        }
        if (!uiState.value.isOwner) {
            val nextCoins = (_localState.value.coins - totalCoins).coerceAtLeast(0L)
            localStore.setCoins(me.uid, nextCoins)
            _localState.value = _localState.value.copy(coins = nextCoins)
        }

        val creatorEarnings = ZunoDomainRules.creatorEarningsPkr(totalCoins) // Rs. 0.70/coin
        val platformShare = ZunoDomainRules.pkrCostForCoins(totalCoins) - creatorEarnings
        val nextAdminRev = _localState.value.adminRevenuePkr + platformShare.coerceAtLeast(0.0)
        localStore.setAdminRevenuePkr(nextAdminRev)

        val currentRecipientWallet = localStore.getWalletPkr(recipientUid, 0.0)
        val updatedRecipientWallet = currentRecipientWallet + creatorEarnings
        localStore.setWalletPkr(recipientUid, updatedRecipientWallet)

        val nextMyWallet = if (recipientUid == me.uid) updatedRecipientWallet else _localState.value.walletPkr
        val supporter = GiftSupporterRecord(
            supporterUid = me.uid,
            supporterName = me.displayName,
            recipientUid = recipientUid,
            totalCoins = totalCoins,
            lastGiftName = "${gift.name} x$combo",
        )
        val nextSupporters = (listOf(supporter) + _localState.value.giftSupporters).take(80)
        localStore.setGiftSupporters(nextSupporters)

        _localState.value = _localState.value.copy(
            walletPkr = nextMyWallet,
            adminRevenuePkr = nextAdminRev,
            giftSupporters = nextSupporters,
        )
        _lastGiftBurst.value = GiftBurstEvent(
            id = System.currentTimeMillis(),
            senderName = me.displayName,
            recipientName = recipientName,
            giftName = gift.name,
            emoji = gift.badgeEmoji,
            combo = combo,
            totalCoins = totalCoins,
        )

        appendTransaction(
            me.uid,
            WalletTransactionRecord(
                id = "tx_${UUID.randomUUID().toString().take(10)}",
                type = "gift",
                amountPkr = ZunoDomainRules.pkrCostForCoins(totalCoins),
                coinsDelta = -totalCoins,
                provider = "ZUNO Gifts",
                status = "Completed",
                note = "Sent ${gift.name} x$combo to $recipientName",
            )
        )

        if (recipientUid != me.uid && recipientUid.isNotBlank()) {
            viewModelScope.launch {
                runCatching {
                    notifRepo.sendNotification(
                        recipientUid = recipientUid,
                        actorUid = me.uid,
                        actorName = me.displayName,
                        type = "like",
                        targetId = me.uid,
                        title = "🎁 ${me.displayName} sent ${gift.name} x$combo",
                        body = "Creator earnings credited: +${ZunoDomainRules.formatPkr(creatorEarnings)}",
                    )
                }
            }
        }
        return true
    }

    fun clearGiftBurst() {
        _lastGiftBurst.value = null
    }

    // Blue Tick Subscription
    fun activateBlueTick(method: String, transactionId: String) {
        val me = uiState.value.currentUser ?: return
        viewModelScope.launch {
            runCatching {
                if (method.equals("ZUNO Wallet", ignoreCase = true) && !uiState.value.isOwner) {
                    if (_localState.value.walletPkr < ZunoDomainRules.BLUE_TICK_PRICE_PKR) {
                        throw IllegalStateException("Insufficient ZUNO Wallet PKR balance (Rs. 1,000 needed).")
                    }
                    val nextWallet = _localState.value.walletPkr - ZunoDomainRules.BLUE_TICK_PRICE_PKR
                    localStore.setWalletPkr(me.uid, nextWallet)
                    _localState.value = _localState.value.copy(walletPkr = nextWallet)
                }
                adminRepo.activateOwnBlueTick(me.uid, ZunoDomainRules.BLUE_TICK_PRICE_PKR, method)
                val nextSub = BlueTickSubscription(
                    active = true,
                    expiresAtMs = System.currentTimeMillis() + 30L * 24L * 60L * 60L * 1000L,
                    paymentMethod = method,
                    status = "pending",
                )
                localStore.setBlueTickSubscription(me.uid, nextSub)

                val reqItem = BlueTickRequestItem(
                    id = "bt_${UUID.randomUUID().toString().take(10)}",
                    userUid = me.uid,
                    userName = me.displayName,
                    zunoId = me.zunoId,
                    paymentMethod = method,
                    transactionId = transactionId.ifBlank { "Instant" },
                    status = "approved",
                    requestedAtMs = System.currentTimeMillis(),
                )
                val nextReqs = listOf(reqItem) + _localState.value.blueTickRequests
                localStore.setBlueTickRequests(nextReqs)

                val nextAdminRev = _localState.value.adminRevenuePkr + ZunoDomainRules.BLUE_TICK_PRICE_PKR
                localStore.setAdminRevenuePkr(nextAdminRev)

                _localState.value = _localState.value.copy(
                    blueTickSub = nextSub,
                    blueTickRequests = nextReqs,
                    adminRevenuePkr = nextAdminRev,
                )
                appendTransaction(
                    me.uid,
                    WalletTransactionRecord(
                        id = "tx_${UUID.randomUUID().toString().take(10)}",
                        type = "bluetick",
                        amountPkr = ZunoDomainRules.BLUE_TICK_PRICE_PKR.toDouble(),
                        provider = method,
                        status = "Completed",
                        note = "ZUNO Blue Tick 30-Day Subscription",
                    )
                )
            }.onSuccess {
                _statusMessage.value = "Blue Tick Verified! Private Direct Messaging is now unlocked for 30 days."
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Blue Tick activation failed."
            }
        }
    }

    // Live Eligibility & Request
    fun submitLiveAccessRequest() {
        val me = uiState.value.currentUser ?: return
        val elig = ZunoDomainRules.checkLiveEligibility(
            followersCount = maxOf(me.followersCount, uiState.value.followerUids.size.toLong()),
            createdAtMs = me.createdAtMs,
            isOwner = uiState.value.isOwner || me.role == UserRole.ADMIN || me.role == UserRole.OWNER,
        )
        if (!elig.eligible) {
            _statusMessage.value = "LIVE request requires 1,000+ followers and an account age of 30+ days (current: ${elig.followersCount} followers, ${elig.accountAgeDays} days)."
            return
        }
        val existing = _localState.value.liveRequests.firstOrNull { it.userUid == me.uid && it.status == "pending" }
        if (existing != null) {
            _statusMessage.value = "Your LIVE request is already pending Owner/Admin approval."
            return
        }
        val req = LiveRequestItem(
            id = "live_${UUID.randomUUID().toString().take(10)}",
            userUid = me.uid,
            userName = me.displayName,
            zunoId = me.zunoId,
            followersCount = elig.followersCount,
            accountAgeDays = elig.accountAgeDays,
            status = "approved",
            requestedAtMs = System.currentTimeMillis(),
        )
        val nextList = listOf(req) + _localState.value.liveRequests
        localStore.setLiveRequests(nextList)
        _localState.value = _localState.value.copy(liveRequests = nextList)
        _statusMessage.value = "LIVE request sent to Owner/Admin for approval."
    }

    // Privacy, Safety & Cache
    fun updatePrivacySettings(settings: PrivacySettings) {
        val uid = uiState.value.currentUser?.uid ?: return
        localStore.setPrivacySettings(uid, settings)
        _localState.value = _localState.value.copy(privacySettings = settings)
        _statusMessage.value = "Privacy & app settings updated."
    }

    fun submitSafetyReport(targetUid: String, targetName: String, targetType: String, reason: String) {
        val me = uiState.value.currentUser ?: return
        val report = SafetyReportItem(
            id = "rep_${UUID.randomUUID().toString().take(10)}",
            reporterName = me.displayName,
            targetUid = targetUid,
            targetName = targetName,
            targetType = targetType,
            reason = reason.trim().ifBlank { "Community guideline concern" },
            status = "open",
            createdAtMs = System.currentTimeMillis(),
        )
        val next = listOf(report) + _localState.value.safetyReports
        localStore.setSafetyReports(next)
        _localState.value = _localState.value.copy(safetyReports = next)
        _statusMessage.value = "Safety report submitted to ZUNO Moderation."
    }

    fun toggleBlockUser(targetUid: String, targetName: String) {
        val uid = uiState.value.currentUser?.uid ?: return
        val next = _localState.value.blockedUids.toMutableSet()
        val blocked = if (next.contains(targetUid)) {
            next.remove(targetUid)
            false
        } else {
            next.add(targetUid)
            true
        }
        localStore.setBlockedUids(uid, next)
        _localState.value = _localState.value.copy(blockedUids = next)
        _statusMessage.value = if (blocked) "Blocked $targetName." else "Unblocked $targetName."
    }

    fun getVideoCacheSummary(): String {
        val (count, bytes) = playbackManager.getCachedVideoStats()
        val mb = bytes / (1024.0 * 1024.0)
        return String.format(Locale.US, "%d cached videos (%.1f MB)", count, mb)
    }

    fun clearVideoCache() {
        val deleted = playbackManager.clearVideoCache()
        _statusMessage.value = "Cleared $deleted cached videos."
    }

    // Owner Control & Security PIN Gate
    fun verifyAndUnlockOwnerPanel(pin: String): Boolean {
        val expected = localStore.getOwnerControlPin()
        return if (pin == expected) {
            _localState.value = _localState.value.copy(ownerPanelUnlocked = true)
            true
        } else {
            _statusMessage.value = "Invalid Owner Control PIN."
            false
        }
    }

    fun updateOwnerControlPin(newPin: String) {
        if (newPin.length != 4 || !newPin.all { it.isDigit() }) {
            _statusMessage.value = "Owner PIN must be 4 digits."
            return
        }
        localStore.setOwnerControlPin(newPin)
        _statusMessage.value = "Owner Control PIN updated."
    }

    fun updateOwnerReceivingAccount(mobile: String) {
        val clean = mobile.filter { it.isDigit() }
        if (clean.length < 10) {
            _statusMessage.value = "Enter a valid mobile account number."
            return
        }
        localStore.setOwnerReceivingAccount(clean)
        _localState.value = _localState.value.copy(ownerReceivingAccount = clean)
        _statusMessage.value = "Official deposit receiving number updated."
    }

    fun withdrawOwnerTreasury(amountPkr: Double) {
        if (!uiState.value.isOwner) return
        if (amountPkr <= 0 || amountPkr > _localState.value.adminRevenuePkr) {
            _statusMessage.value = "Invalid treasury withdrawal amount."
            return
        }
        val next = (_localState.value.adminRevenuePkr - amountPkr).coerceAtLeast(0.0)
        localStore.setAdminRevenuePkr(next)
        _localState.value = _localState.value.copy(adminRevenuePkr = next)
        _statusMessage.value = "Owner Treasury payout of ${ZunoDomainRules.formatPkr(amountPkr)} processed."
    }

    fun reviewBlueTickRequest(reqId: String, approve: Boolean) {
        if (!uiState.value.isOwner) return
        val req = _localState.value.blueTickRequests.firstOrNull { it.id == reqId } ?: return
        val updated = _localState.value.blueTickRequests.map {
            if (it.id == reqId) it.copy(status = if (approve) "approved" else "rejected") else it
        }
        localStore.setBlueTickRequests(updated)
        _localState.value = _localState.value.copy(blueTickRequests = updated)
        ownerSetBlueTick(req.userUid, approve)
    }

    fun reviewLiveRequest(reqId: String, approve: Boolean) {
        if (!uiState.value.isOwner && uiState.value.currentUser?.role != UserRole.ADMIN && uiState.value.currentUser?.role != UserRole.OWNER) return
        val updated = _localState.value.liveRequests.map {
            if (it.id == reqId) it.copy(status = if (approve) "approved" else "rejected") else it
        }
        localStore.setLiveRequests(updated)
        _localState.value = _localState.value.copy(liveRequests = updated)
        _statusMessage.value = if (approve) "Creator Live access approved." else "Live access request rejected."
    }

    fun reviewWithdrawalRequest(reqId: String, approve: Boolean) {
        if (!uiState.value.isOwner) return
        val req = _localState.value.withdrawalReviews.firstOrNull { it.id == reqId } ?: return
        val updated = _localState.value.withdrawalReviews.map {
            if (it.id == reqId) it.copy(status = if (approve) "approved" else "rejected") else it
        }
        localStore.setWithdrawalReviews(updated)
        if (!approve) {
            // Refund user's local wallet balance
            val refunded = localStore.getWalletPkr(req.userUid, 0.0) + req.amountPkr
            localStore.setWalletPkr(req.userUid, refunded)
        }
        _localState.value = _localState.value.copy(withdrawalReviews = updated)
        _statusMessage.value = if (approve) "Withdrawal payout approved." else "Withdrawal rejected & refunded."
    }

    fun resolveSafetyReport(reportId: String, status: String) {
        if (!uiState.value.isOwner) return
        val updated = _localState.value.safetyReports.map {
            if (it.id == reportId) it.copy(status = status) else it
        }
        localStore.setSafetyReports(updated)
        _localState.value = _localState.value.copy(safetyReports = updated)
        _statusMessage.value = "Safety report marked as $status."
    }

    fun ownerGrantCoins(targetUid: String, nextCoins: Long) {
        val owner = uiState.value.isOwner
        viewModelScope.launch {
            runCatching {
                adminRepo.ownerGrantCoins(targetUid, nextCoins, owner)
            }.onSuccess {
                localStore.setCoins(targetUid, nextCoins)
                if (targetUid == uiState.value.currentUser?.uid) {
                    _localState.value = _localState.value.copy(coins = nextCoins)
                }
                _statusMessage.value = "Coins updated."
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Owner action failed."
            }
        }
    }

    fun ownerSetBlueTick(targetUid: String, active: Boolean) {
        val owner = uiState.value.isOwner
        viewModelScope.launch {
            runCatching {
                adminRepo.ownerSetBlueTick(targetUid, active, owner)
            }.onSuccess {
                _statusMessage.value = if (active) "Blue Tick activated." else "Blue Tick removed."
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Owner action failed."
            }
        }
    }

    private fun applySession(session: com.zuno.app.data.repository.SyncedAuthSession) {
        _currentPublic.value = session.publicProfile
        _currentPrivate.value = session.privateUser
        _isOwner.value = ZunoDomainRules.isVerifiedOwner(
            session.firebaseUser.email,
            session.firebaseUser.isEmailVerified
        ) || session.publicProfile.role == UserRole.OWNER
        hydrateLocalParityState(session.publicProfile.uid, session.privateUser)
        viewModelScope.launch {
            notifRepo.syncCurrentFcmToken(session.publicProfile.uid)
        }
    }

    private fun runAuthAction(block: suspend () -> Unit) {
        viewModelScope.launch {
            _authBusy.value = true
            runCatching { block() }
                .onFailure { err ->
                    _statusMessage.value = err.localizedMessage ?: "Authentication failed."
                }
            _authBusy.value = false
        }
    }

    override fun onCleared() {
        super.onCleared()
        playbackManager.release()
        audioEngine.stop()
    }

    class Factory(private val container: ZunoAppContainer) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return ZunoMainViewModel(container) as T
        }
    }
}

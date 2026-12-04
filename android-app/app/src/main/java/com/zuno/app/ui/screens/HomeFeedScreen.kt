package com.zuno.app.ui.screens

import android.content.Intent
import android.content.ClipData
import android.content.ClipboardManager
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.pager.PagerDefaults
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.animation.core.snap
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.ClosedCaption
import androidx.compose.material.icons.filled.Compare
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.TextButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import com.zuno.app.core.model.VideoPost
import com.zuno.app.core.model.VirtualGiftItem
import com.zuno.app.core.model.ZunoDomainRules
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.RoseAlert
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.core.theme.VioletAccent
import com.zuno.app.media.VideoPlaybackManager
import com.zuno.app.ui.components.BuyCoinsDialog
import com.zuno.app.ui.components.CommentsBottomSheet
import com.zuno.app.ui.components.GiftPickerBottomSheet
import com.zuno.app.ui.components.ZunoAvatar
import com.zuno.app.ui.components.ZunoBlueTickBadge
import com.zuno.app.ui.components.ZunoMediaImage
import com.zuno.app.ui.components.buildFilterColorFilter
import com.zuno.app.ui.components.parseColorHexOrNull
import com.zuno.app.ui.state.FeedFilterTab
import com.zuno.app.ui.state.ZunoMainViewModel
import com.zuno.app.ui.state.ZunoUiState
import kotlinx.coroutines.flow.distinctUntilChanged

@androidx.annotation.OptIn(UnstableApi::class)
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeFeedScreen(
    uiState: ZunoUiState,
    viewModel: ZunoMainViewModel,
    playbackManager: VideoPlaybackManager,
    pagerState: PagerState,
    onOpenSearch: () -> Unit,
    onOpenLive: () -> Unit,
    onOpenCreateDuet: () -> Unit,
    onOpenCreatorProfile: (String) -> Unit,
) {
    val context = LocalContext.current
    val feedMutedColor = if (uiState.local.privacySettings.highContrast) Color.White else TextMuted
    val currentDensity = LocalDensity.current
    val feedDensity = remember(currentDensity, uiState.local.privacySettings.largerText) {
        androidx.compose.ui.unit.Density(currentDensity.density, fontScale = if (uiState.local.privacySettings.largerText) (currentDensity.fontScale * 1.15f).coerceAtMost(1.6f) else currentDensity.fontScale)
    }
    val playbackState by playbackManager.state.collectAsStateWithLifecycle()
    var commentSheetVideo by remember { mutableStateOf<VideoPost?>(null) }
    var shareSheetVideo by remember { mutableStateOf<VideoPost?>(null) }
    var shareSearch by remember { mutableStateOf("") }
    var giftSheetVideo by remember { mutableStateOf<VideoPost?>(null) }
    var showBuyCoinsDialog by remember { mutableStateOf(false) }
    var captionsEnabled by remember(uiState.local.privacySettings.autoCaptionsDefault) {
        mutableStateOf(uiState.local.privacySettings.autoCaptionsDefault)
    }

    val visibleVideos = remember(
        uiState.videos,
        uiState.selectedFeedTab,
        uiState.followingUids,
        uiState.currentUser?.uid,
        uiState.local.privacySettings.sensitiveContent,
        uiState.local.privacySettings.personalizedRecommendations,
    ) {
        val allowedVideos = if (uiState.local.privacySettings.sensitiveContent) {
            uiState.videos.filterNot { it.isSensitive }
        } else {
            uiState.videos
        }
        when (uiState.selectedFeedTab) {
            FeedFilterTab.FOLLOWING -> {
                val myUid = uiState.currentUser?.uid
                allowedVideos.filter { uiState.followingUids.contains(it.creatorUid) || it.creatorUid == myUid }
            }
            FeedFilterTab.FOR_YOU, FeedFilterTab.EXPLORE -> {
                if (uiState.local.privacySettings.personalizedRecommendations) {
                    allowedVideos.sortedWith(
                        compareByDescending<com.zuno.app.core.model.VideoPost> { uiState.followingUids.contains(it.creatorUid) }
                            .thenByDescending { it.viewsCount }
                            .thenByDescending { it.createdAtMs }
                    )
                } else {
                    allowedVideos
                }
            }
        }
    }

    LaunchedEffect(uiState.selectedFeedTab, visibleVideos.size) {
        if (visibleVideos.isNotEmpty() && pagerState.currentPage >= visibleVideos.size) {
            pagerState.scrollToPage(0)
        }
    }

    LaunchedEffect(visibleVideos, pagerState) {
        snapshotFlow { pagerState.currentPage }
            .distinctUntilChanged()
            .collect { page ->
                val active = visibleVideos.getOrNull(page)
                playbackManager.bindActiveVideo(active)
                if (active != null) {
                    viewModel.recordVideoView(active)
                }
            }
    }

    val currentActiveVideo = visibleVideos.getOrNull(pagerState.currentPage)
    LaunchedEffect(uiState.local.privacySettings.dataSaver) { playbackManager.setDataSaverEnabled(uiState.local.privacySettings.dataSaver) }
    LaunchedEffect(currentActiveVideo?.id, uiState.local.privacySettings.autoplayVideos) {
        if (currentActiveVideo != null) {
            if (uiState.local.privacySettings.autoplayVideos) {
                playbackManager.resumeIfReady()
            } else {
                playbackManager.pause()
            }
        }
    }
    LaunchedEffect(currentActiveVideo?.id, currentActiveVideo?.audioTrackId, playbackState.isPausedByUser) {
        val active = currentActiveVideo
        if (active != null && active.audioTrackId.isNotBlank() && !playbackState.isPausedByUser) {
            val gain = if (active.mediaType == "photo") 0.35f else 0.25f
            viewModel.audioEngine.startTrack(active.audioTrackId, gain)
        } else {
            viewModel.audioEngine.stop()
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            playbackManager.pause()
            viewModel.audioEngine.stop()
        }
    }

    CompositionLocalProvider(LocalDensity provides feedDensity) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss),
    ) {
        when {
            uiState.isFeedLoading && visibleVideos.isEmpty() -> {
                Column(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    CircularProgressIndicator(color = NeonCyan)
                    Spacer(modifier = Modifier.height(12.dp))
                    Text("Loading ZUNO feed...", color = feedMutedColor)
                }
            }

            uiState.feedError != null && visibleVideos.isEmpty() -> {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(28.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Surface(
                        color = RoseAlert.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, RoseAlert.copy(alpha = 0.6f)),
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text(
                                text = "Could not load video feed",
                                color = RoseAlert,
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.titleMedium,
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = uiState.feedError,
                                color = TextPrimary,
                                style = MaterialTheme.typography.bodySmall,
                                textAlign = TextAlign.Center,
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Button(
                                onClick = { viewModel.retryFeed() },
                                colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                            ) {
                                Icon(Icons.Filled.Refresh, contentDescription = null)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Retry Feed", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            visibleVideos.isEmpty() -> {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(32.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = if (uiState.selectedFeedTab == FeedFilterTab.FOLLOWING) {
                            "Follow creators on For You or Explore to see their videos here."
                        } else {
                            "No videos published yet. Tap + below to share the first video!"
                        },
                        color = feedMutedColor,
                        style = MaterialTheme.typography.bodyLarge,
                        textAlign = TextAlign.Center,
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    Button(
                        onClick = { viewModel.retryFeed() },
                        colors = ButtonDefaults.buttonColors(containerColor = NeonCyan, contentColor = MidnightAbyss),
                    ) {
                        Icon(Icons.Filled.Refresh, contentDescription = null)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Refresh Feed", fontWeight = FontWeight.Bold)
                    }
                }
            }

            else -> {
                VerticalPager(
                    state = pagerState,
                    flingBehavior = if (uiState.local.privacySettings.reduceMotion) {
                        PagerDefaults.flingBehavior(state = pagerState, snapAnimationSpec = snap<Float>())
                    } else {
                        PagerDefaults.flingBehavior(state = pagerState)
                    },
                    modifier = Modifier.fillMaxSize(),
                    beyondViewportPageCount = 0,
                    key = { idx -> visibleVideos.getOrNull(idx)?.id ?: "empty_$idx" },
                ) { page ->
                    val video = visibleVideos.getOrNull(page) ?: return@VerticalPager
                    val isCurrentPage = pagerState.currentPage == page
                    val isLiked = uiState.likedVideoIds.contains(video.id)
                    val isSaved = uiState.local.savedVideoIds.contains(video.id)
                    val isFollowing = uiState.followingUids.contains(video.creatorUid)
                    val isOwnVideo = uiState.currentUser?.uid == video.creatorUid
                    val photoFilter = remember(video.filterStyle) { buildFilterColorFilter(video.filterStyle) }
                    val tintOverlay = remember(video.filterTint) { parseColorHexOrNull(video.filterTint) }

                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(MidnightAbyss)
                            .clickable {
                                if (isCurrentPage && video.mediaType != "photo") {
                                    playbackManager.togglePlayPause()
                                }
                            },
                    ) {
                        if (isCurrentPage && video.mediaType != "photo") {
                            AndroidView(
                                factory = { ctx ->
                                    PlayerView(ctx).apply {
                                        useController = false
                                        resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                                        layoutParams = FrameLayout.LayoutParams(
                                            ViewGroup.LayoutParams.MATCH_PARENT,
                                            ViewGroup.LayoutParams.MATCH_PARENT,
                                        )
                                        player = playbackManager.getOrCreatePlayer()
                                    }
                                },
                                update = { playerView ->
                                    val exo = playbackManager.getOrCreatePlayer()
                                    if (playerView.player !== exo) {
                                        playerView.player = exo
                                    }
                                },
                                modifier = Modifier.fillMaxSize(),
                            )
                        }

                        // Keep thumbnail visible under player until first frame renders, or always for photos / adjacent pages
                        if (video.mediaType == "photo" || !isCurrentPage || playbackState.activeVideoId != video.id || !playbackState.hasFirstFrame) {
                            ZunoMediaImage(
                                source = video.thumbnail,
                                contentDescription = video.caption,
                                modifier = Modifier.fillMaxSize(),
                                contentScale = ContentScale.Crop,
                                colorFilter = photoFilter,
                            )
                        }

                        if (tintOverlay != null) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(tintOverlay.copy(alpha = 0.24f)),
                            )
                        }

                        // Bottom gradient
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(290.dp)
                                .align(Alignment.BottomCenter)
                                .background(
                                    Brush.verticalGradient(
                                        listOf(Color.Transparent, MidnightAbyss.copy(alpha = 0.92f))
                                    )
                                ),
                        )

                        if (isCurrentPage && playbackState.isBuffering && playbackState.errorMessage == null) {
                            CircularProgressIndicator(
                                modifier = Modifier.align(Alignment.Center),
                                color = NeonCyan,
                            )
                        }

                        if (isCurrentPage && playbackState.isPausedByUser && !playbackState.isPhotoPost && playbackState.errorMessage == null) {
                            Box(
                                modifier = Modifier
                                    .size(68.dp)
                                    .clip(CircleShape)
                                    .background(MidnightAbyss.copy(alpha = 0.55f))
                                    .align(Alignment.Center),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.PlayArrow,
                                    contentDescription = "Paused",
                                    tint = TextPrimary,
                                    modifier = Modifier.size(38.dp),
                                )
                            }
                        }

                        if (isCurrentPage && playbackState.errorMessage != null) {
                            Surface(
                                modifier = Modifier
                                    .align(Alignment.Center)
                                    .padding(horizontal = 24.dp),
                                shape = RoundedCornerShape(16.dp),
                                color = MidnightAbyss.copy(alpha = 0.88f),
                                border = BorderStroke(1.dp, RoseAlert),
                            ) {
                                Column(
                                    modifier = Modifier.padding(18.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                ) {
                                    Text(
                                        text = playbackState.errorMessage ?: "Playback failed.",
                                        color = TextPrimary,
                                        style = MaterialTheme.typography.bodyMedium,
                                        textAlign = TextAlign.Center,
                                    )
                                    Spacer(modifier = Modifier.height(10.dp))
                                    Button(
                                        onClick = { playbackManager.retry() },
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = NeonCyan,
                                            contentColor = MidnightAbyss,
                                        ),
                                    ) {
                                        Icon(Icons.Filled.Refresh, contentDescription = null)
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text("Retry", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }

                        // Right-side action column (parity with Web HomeScreen.tsx)
                        Column(
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(end = 12.dp, bottom = 18.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Box(contentAlignment = Alignment.BottomCenter) {
                                ZunoAvatar(
                                    photoUrl = video.creatorAvatar,
                                    displayName = video.creatorName,
                                    size = 46.dp,
                                    borderColor = NeonCyan,
                                    onClick = { onOpenCreatorProfile(video.creatorUid) },
                                )
                                if (!isOwnVideo) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(if (isFollowing) Color(0xFF1E293B) else NeonPink)
                                            .clickable { viewModel.toggleFollow(video.creatorUid) }
                                            .padding(horizontal = 6.dp, vertical = 2.dp),
                                    ) {
                                        Text(
                                            text = if (isFollowing) "✓" else "+",
                                            color = Color.White,
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                            }

                            FeedActionButton(
                                icon = if (isLiked) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                                tint = if (isLiked) NeonPink else TextPrimary,
                                label = ZunoDomainRules.formatCompactCount(video.likesCount),
                                onClick = { viewModel.toggleLike(video) },
                            )

                            FeedActionButton(
                                icon = Icons.Filled.ChatBubbleOutline,
                                tint = TextPrimary,
                                label = ZunoDomainRules.formatCompactCount(video.commentsCount),
                                onClick = { commentSheetVideo = video },
                            )

                            FeedActionButton(
                                icon = Icons.Filled.CardGiftcard,
                                tint = Color(0xFFF59E0B),
                                label = "Gift",
                                onClick = { giftSheetVideo = video },
                            )

                            FeedActionButton(
                                icon = Icons.Filled.MoreVert,
                                tint = TextPrimary,
                                label = "Share",
                                onClick = { shareSheetVideo = video; shareSearch = "" },
                            )
                        }

                        // Bottom-left creator, CC & caption info
                        Column(
                            modifier = Modifier
                                .align(Alignment.BottomStart)
                                .fillMaxWidth(0.76f)
                                .padding(start = 14.dp, bottom = 18.dp),
                        ) {
                            if (captionsEnabled && (video.caption.isNotBlank() || video.title.isNotBlank())) {
                                Surface(
                                    color = MidnightAbyss.copy(alpha = 0.72f),
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(1.dp, NeonCyan.copy(alpha = 0.35f)),
                                    modifier = Modifier.padding(bottom = 8.dp),
                                ) {
                                    Text(
                                        text = video.caption.ifBlank { video.title },
                                        color = TextPrimary,
                                        style = MaterialTheme.typography.labelMedium,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.clickable { onOpenCreatorProfile(video.creatorUid) },
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = video.creatorName,
                                    color = TextPrimary,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                if (video.creatorBlueTick) {
                                    Spacer(modifier = Modifier.width(6.dp))
                                    ZunoBlueTickBadge()
                                }
                                if (video.creatorZunoId.isNotBlank()) {
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "ID ${video.creatorZunoId}",
                                        color = NeonCyan,
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                            }

                            if (video.caption.isNotBlank() || video.title.isNotBlank()) {
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = video.caption.ifBlank { video.title },
                                    color = TextPrimary.copy(alpha = 0.92f),
                                    style = MaterialTheme.typography.bodyMedium,
                                    maxLines = 3,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f, fill = false)) {
                                    Icon(
                                        imageVector = if (playbackState.isPlaying && isCurrentPage) Icons.Filled.Pause else Icons.Filled.MusicNote,
                                        contentDescription = null,
                                        tint = NeonCyan,
                                        modifier = Modifier.size(14.dp),
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = video.audioLabel.ifBlank { "Original Audio" },
                                        color = feedMutedColor,
                                        style = MaterialTheme.typography.labelMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Surface(
                                    color = if (captionsEnabled) NeonCyan.copy(alpha = 0.22f) else MidnightAbyss.copy(alpha = 0.55f),
                                    shape = RoundedCornerShape(6.dp),
                                    border = BorderStroke(1.dp, if (captionsEnabled) NeonCyan else feedMutedColor.copy(alpha = 0.4f)),
                                    modifier = Modifier.clickable { captionsEnabled = !captionsEnabled },
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Icon(Icons.Filled.ClosedCaption, contentDescription = "CC", tint = if (captionsEnabled) NeonCyan else feedMutedColor, modifier = Modifier.size(13.dp))
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Text("CC", color = if (captionsEnabled) NeonCyan else feedMutedColor, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Gift celebration burst banner
        val burst = uiState.lastGiftBurst
        if (burst != null) {
            Surface(
                color = VioletAccent.copy(alpha = 0.94f),
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.5.dp, NeonCyan),
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
                    .padding(top = 62.dp, start = 16.dp, end = 16.dp)
                    .clickable { viewModel.clearGiftBurst() },
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(burst.emoji, style = MaterialTheme.typography.headlineSmall)
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = "${burst.senderName} sent ${burst.giftName} x${burst.combo}!",
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.labelLarge,
                        )
                        Text(
                            text = "To ${burst.recipientName} • ${burst.totalCoins} Coins",
                            color = NeonCyan,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
            }
        }

        // Top Bar: ZUNO | For You | Following | Explore + Live & Search
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "ZUNO",
                    color = NeonCyan,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.ExtraBold,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Surface(
                    color = NeonPink.copy(alpha = 0.22f),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, NeonPink.copy(alpha = 0.65f)),
                    modifier = Modifier.clickable(onClick = onOpenLive),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(Icons.Filled.LiveTv, contentDescription = "Live", tint = NeonPink, modifier = Modifier.size(13.dp))
                        Spacer(modifier = Modifier.width(3.dp))
                        Text("LIVE", color = NeonPink, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                listOf(FeedFilterTab.FOR_YOU, FeedFilterTab.FOLLOWING).forEach { tab ->
                    val selected = uiState.selectedFeedTab == tab
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.clickable { viewModel.selectFeedTab(tab) },
                    ) {
                        Text(
                            text = tab.title,
                            color = if (selected) TextPrimary else feedMutedColor,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            style = MaterialTheme.typography.titleSmall,
                        )
                        if (selected) {
                            Spacer(modifier = Modifier.height(3.dp))
                            Box(
                                modifier = Modifier
                                    .width(24.dp)
                                    .height(2.5.dp)
                                    .background(NeonCyan, RoundedCornerShape(2.dp)),
                            )
                        }
                    }
                }
                Text(
                    text = "Explore",
                    color = feedMutedColor,
                    style = MaterialTheme.typography.titleSmall,
                    modifier = Modifier.clickable(onClick = onOpenSearch),
                )
            }

            IconButton(onClick = onOpenSearch) {
                Icon(
                    imageVector = Icons.Filled.Search,
                    contentDescription = "Search Users & Videos",
                    tint = TextPrimary,
                )
            }
        }

        val activeShareVideo = shareSheetVideo
        if (activeShareVideo != null) {
            val shareUrl = "https://zuno-lac.vercel.app/"
            val shareText = "Watch ${activeShareVideo.creatorName} on ZUNO: ${activeShareVideo.caption.ifBlank { activeShareVideo.title }}\n$shareUrl"
            ModalBottomSheet(
                onDismissRequest = { shareSheetVideo = null },
                containerColor = Color(0xFF101426),
                contentColor = TextPrimary,
            ) {
                Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp).padding(bottom = 24.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Send to", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        TextButton(onClick = { shareSheetVideo = null }) { Text("Close", color = NeonCyan) }
                    }
                    OutlinedTextField(
                        value = shareSearch,
                        onValueChange = { shareSearch = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        placeholder = { Text("Search friends") },
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                    )
                    val friends = uiState.profiles.filter { it.uid != uiState.currentUser?.uid &&
                        (shareSearch.isBlank() || it.displayName.contains(shareSearch, true) || it.zunoId.contains(shareSearch, true)) }
                        .take(12)
                    if (friends.isNotEmpty()) {
                        Text("Friends on ZUNO", color = NeonCyan, style = MaterialTheme.typography.labelLarge, modifier = Modifier.padding(top = 12.dp, bottom = 6.dp))
                        friends.forEach { friend ->
                            Row(
                                Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                                    .clickable {
                                        viewModel.sendMessage(friend.uid, "ZUNO video: $shareUrl")
                                        shareSheetVideo = null
                                    }.padding(vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                ZunoAvatar(photoUrl = friend.photoUrl, displayName = friend.displayName, size = 42.dp)
                                Column(Modifier.weight(1f).padding(start = 10.dp)) {
                                    Text(friend.displayName, fontWeight = FontWeight.SemiBold)
                                    Text("ZUNO ID: ${friend.zunoId}", color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                }
                                Text("Send", color = NeonCyan, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                    Text("Share options", color = NeonCyan, style = MaterialTheme.typography.labelLarge, modifier = Modifier.padding(top = 12.dp, bottom = 8.dp))
                    val options = listOf(
                        "Repost", "WhatsApp", "Copy Link", "WhatsApp Status",
                        "Facebook", "Report", "Not Interested", "Download",
                        "Add to Story", "Duet"
                    )
                    options.chunked(2).forEach { pair ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            pair.forEach { label ->
                                Surface(
                                    modifier = Modifier.weight(1f).padding(vertical = 4.dp).clickable {
                                        when (label) {
                                            "Copy Link" -> {
                                                val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as ClipboardManager
                                                clipboard.setPrimaryClip(ClipData.newPlainText("ZUNO video link", shareUrl))
                                                android.widget.Toast.makeText(context, "Link copied", android.widget.Toast.LENGTH_SHORT).show()
                                                shareSheetVideo = null
                                            }
                                            "WhatsApp", "WhatsApp Status", "Facebook", "Repost" -> {
                                                val intent = Intent(Intent.ACTION_SEND).apply {
                                                    type = "text/plain"
                                                    putExtra(Intent.EXTRA_TEXT, shareText)
                                                    if (label == "WhatsApp" || label == "WhatsApp Status") setPackage("com.whatsapp")
                                                    if (label == "Facebook") setPackage("com.facebook.katana")
                                                }
                                                runCatching { context.startActivity(Intent.createChooser(intent, label)) }
                                                shareSheetVideo = null
                                            }
                                            "Download" -> {
                                                val downloadIntent = Intent(Intent.ACTION_VIEW).apply { data = android.net.Uri.parse(shareUrl) }
                                                context.startActivity(downloadIntent)
                                                shareSheetVideo = null
                                            }
                                            "Duet" -> {
                                                viewModel.startDuet(activeShareVideo)
                                                shareSheetVideo = null
                                                onOpenCreateDuet()
                                            }
                                            "Report" -> {
                                                viewModel.submitSafetyReport(activeShareVideo.creatorUid, activeShareVideo.creatorName, "video", "Reported from video share menu")
                                                shareSheetVideo = null
                                            }
                                            "Not Interested" -> {
                                                android.widget.Toast.makeText(context, "This preference is not available yet.", android.widget.Toast.LENGTH_SHORT).show()
                                                shareSheetVideo = null
                                            }
                                            "Add to Story" -> {
                                                val storyIntent = Intent(Intent.ACTION_SEND).apply {
                                                    type = "text/plain"
                                                    putExtra(Intent.EXTRA_TEXT, shareText)
                                                }
                                                context.startActivity(Intent.createChooser(storyIntent, "Share to Story"))
                                                shareSheetVideo = null
                                            }
                                        }
                                    },
                                    color = Color(0xFF1B2340),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Box(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 13.dp), contentAlignment = Alignment.Center) {
                                        Text(label, color = TextPrimary, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
                                    }
                                }
                            }
                            if (pair.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        val activeCommentVideo = commentSheetVideo
        if (activeCommentVideo != null) {
            val comments by remember(activeCommentVideo.id) {
                viewModel.subscribeComments(activeCommentVideo.id)
            }.collectAsStateWithLifecycle(initialValue = emptyList())

            CommentsBottomSheet(
                comments = comments,
                onDismiss = { commentSheetVideo = null },
                onSubmitComment = { text -> viewModel.addComment(activeCommentVideo, text) },
                onOpenAuthor = onOpenCreatorProfile,
            )
        }

        val activeGiftVideo = giftSheetVideo
        if (activeGiftVideo != null) {
            GiftPickerBottomSheet(
                recipientName = activeGiftVideo.creatorName,
                userCoins = uiState.effectiveCoins,
                isOwner = uiState.isOwner,
                onDismiss = { giftSheetVideo = null },
                onOpenBuyCoins = {
                    giftSheetVideo = null
                    showBuyCoinsDialog = true
                },
                onSendGift = { gift: VirtualGiftItem, combo: Int ->
                    if (viewModel.sendGift(gift, combo, activeGiftVideo.creatorUid, activeGiftVideo.creatorName)) {
                        giftSheetVideo = null
                    }
                },
            )
        }

        if (showBuyCoinsDialog) {
            BuyCoinsDialog(
                uiState = uiState,
                onDismiss = { showBuyCoinsDialog = false },
                onPurchaseCoins = viewModel::purchaseCoins,
            )
        }
    }
    }
}

@Composable
private fun FeedActionButton(
    icon: ImageVector,
    tint: Color,
    label: String,
    onClick: () -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.clickable(onClick = onClick),
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(CircleShape)
                .background(MidnightAbyss.copy(alpha = 0.45f))
                .border(1.dp, Color.White.copy(alpha = 0.14f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = tint,
                modifier = Modifier.size(22.dp),
            )
        }
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = label,
            color = TextPrimary,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

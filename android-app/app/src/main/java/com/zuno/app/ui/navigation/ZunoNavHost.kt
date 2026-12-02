package com.zuno.app.ui.navigation

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.zuno.app.MainActivity
import com.zuno.app.core.theme.CardSurface
import com.zuno.app.core.theme.ElevatedNavy
import com.zuno.app.core.theme.MidnightAbyss
import com.zuno.app.core.theme.NeonCyan
import com.zuno.app.core.theme.NeonPink
import com.zuno.app.core.theme.TextMuted
import com.zuno.app.core.theme.TextPrimary
import com.zuno.app.core.theme.VioletAccent
import com.zuno.app.ui.screens.AuthScreen
import com.zuno.app.ui.screens.ChatScreen
import com.zuno.app.ui.screens.CreateUploadScreen
import com.zuno.app.ui.screens.CreatorProfileScreen
import com.zuno.app.ui.screens.ExploreScreen
import com.zuno.app.ui.screens.HomeFeedScreen
import com.zuno.app.ui.screens.InboxScreen
import com.zuno.app.ui.screens.LiveScreen
import com.zuno.app.ui.screens.OwnerControlScreen
import com.zuno.app.ui.screens.ProfileScreen
import com.zuno.app.ui.screens.SettingsPrivacyScreen
import com.zuno.app.ui.state.FeedFilterTab
import com.zuno.app.ui.state.ZunoMainViewModel
import kotlinx.coroutines.launch

@Composable
fun ZunoNavHost(
    viewModel: ZunoMainViewModel,
    activity: MainActivity,
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    LaunchedEffect(uiState.statusMessage) {
        val msg = uiState.statusMessage ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(msg)
        viewModel.clearStatusMessage()
    }

    if (uiState.isAuthLoading) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(MidnightAbyss),
            contentAlignment = Alignment.Center,
        ) {
            CircularProgressIndicator(color = NeonCyan)
        }
        return
    }

    if (uiState.currentUser == null) {
        Scaffold(
            containerColor = MidnightAbyss,
            snackbarHost = { SnackbarHost(snackbarHostState) },
        ) { padding ->
            Box(modifier = Modifier.padding(padding)) {
                AuthScreen(
                    activity = activity,
                    isFirebaseConfigured = uiState.isFirebaseConfigured,
                    firebaseConfigError = uiState.firebaseConfigError,
                    isBusy = uiState.isAuthBusy,
                    pendingVerificationId = uiState.pendingPhoneVerificationId,
                    onEmailSignIn = viewModel::signInWithEmail,
                    onEmailSignUp = viewModel::signUpWithEmail,
                    onForgotPassword = viewModel::sendPasswordReset,
                    onSendPhoneOtp = { phone, displayName -> viewModel.sendPhoneOtp(phone, activity, displayName) },
                    onVerifyPhoneOtp = viewModel::verifyPhoneOtp,
                    onResetPhoneOtp = viewModel::resetPhoneVerification,
                    onGoogleIdToken = viewModel::signInWithGoogleIdToken,
                    onFacebookToken = viewModel::signInWithFacebookToken,
                    onError = viewModel::postMessage,
                )
            }
        }
        return
    }

    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route

    val homePagerState = rememberPagerState(pageCount = {
        when (uiState.selectedFeedTab) {
            FeedFilterTab.FOLLOWING -> {
                val myUid = uiState.currentUser?.uid
                uiState.videos.count { uiState.followingUids.contains(it.creatorUid) || it.creatorUid == myUid }
            }
            else -> uiState.videos.size
        }
    })
    val exploreGridState = rememberSaveable(saver = LazyGridState.Saver) { LazyGridState() }
    val inboxListState = rememberSaveable(saver = LazyListState.Saver) { LazyListState() }

    val topLevelRoutes = setOf(
        ZunoRoute.Home.route,
        ZunoRoute.Explore.route,
        ZunoRoute.Create.route,
        ZunoRoute.Inbox.route,
        ZunoRoute.Profile.route,
    )

    val navigateToStep: (String) -> Unit = { target ->
        if (currentRoute != target) {
            navController.navigate(target) {
                launchSingleTop = true
                restoreState = true
            }
        }
    }

    val openVideoInFeed: (String) -> Unit = { videoId ->
        viewModel.selectFeedTab(FeedFilterTab.FOR_YOU)
        val idx = uiState.videos.indexOfFirst { it.id == videoId }
        if (idx >= 0) {
            coroutineScope.launch {
                homePagerState.scrollToPage(idx)
            }
        }
        navigateToStep(ZunoRoute.Home.route)
    }

    Scaffold(
        containerColor = MidnightAbyss,
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            if (currentRoute in topLevelRoutes) {
                NavigationBar(
                    containerColor = ElevatedNavy,
                    contentColor = TextPrimary,
                    modifier = Modifier.navigationBarsPadding(),
                ) {
                    NavigationBarItem(
                        selected = currentRoute == ZunoRoute.Home.route,
                        onClick = { navigateToStep(ZunoRoute.Home.route) },
                        icon = { Icon(Icons.Filled.Home, contentDescription = "Home") },
                        label = { Text("Home") },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NeonCyan,
                            selectedTextColor = NeonCyan,
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted,
                            indicatorColor = CardSurface,
                        ),
                    )
                    NavigationBarItem(
                        selected = currentRoute == ZunoRoute.Explore.route,
                        onClick = { navigateToStep(ZunoRoute.Explore.route) },
                        icon = { Icon(Icons.Filled.Explore, contentDescription = "Explore") },
                        label = { Text("Explore") },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NeonCyan,
                            selectedTextColor = NeonCyan,
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted,
                            indicatorColor = CardSurface,
                        ),
                    )
                    NavigationBarItem(
                        selected = currentRoute == ZunoRoute.Create.route,
                        onClick = { navigateToStep(ZunoRoute.Create.route) },
                        icon = {
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Brush.horizontalGradient(listOf(NeonCyan, VioletAccent, NeonPink))),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Filled.Add, contentDescription = "Create", tint = MidnightAbyss)
                            }
                        },
                        label = { Text("Create") },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NeonCyan,
                            selectedTextColor = NeonCyan,
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted,
                            indicatorColor = Color.Transparent,
                        ),
                    )
                    NavigationBarItem(
                        selected = currentRoute == ZunoRoute.Inbox.route,
                        onClick = { navigateToStep(ZunoRoute.Inbox.route) },
                        icon = {
                            BadgedBox(
                                badge = {
                                    if (uiState.unreadNotificationsCount > 0) {
                                        Badge(containerColor = NeonPink) {
                                            Text(uiState.unreadNotificationsCount.toString())
                                        }
                                    }
                                }
                            ) {
                                Icon(Icons.Filled.Email, contentDescription = "Inbox")
                            }
                        },
                        label = { Text("Inbox") },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NeonCyan,
                            selectedTextColor = NeonCyan,
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted,
                            indicatorColor = CardSurface,
                        ),
                    )
                    NavigationBarItem(
                        selected = currentRoute == ZunoRoute.Profile.route,
                        onClick = { navigateToStep(ZunoRoute.Profile.route) },
                        icon = { Icon(Icons.Filled.Person, contentDescription = "Profile") },
                        label = { Text("Profile") },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = NeonCyan,
                            selectedTextColor = NeonCyan,
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted,
                            indicatorColor = CardSurface,
                        ),
                    )
                }
            }
        },
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = ZunoRoute.Home.route,
            modifier = Modifier.padding(innerPadding),
        ) {
            composable(ZunoRoute.Home.route) {
                HomeFeedScreen(
                    uiState = uiState,
                    viewModel = viewModel,
                    playbackManager = viewModel.playbackManager,
                    pagerState = homePagerState,
                    onOpenSearch = { navigateToStep(ZunoRoute.Explore.route) },
                    onOpenLive = { navigateToStep(ZunoRoute.Live.route) },
                    onOpenCreateDuet = { navigateToStep(ZunoRoute.Create.route) },
                    onOpenCreatorProfile = { uid ->
                        if (uid == uiState.currentUser?.uid) {
                            navigateToStep(ZunoRoute.Profile.route)
                        } else {
                            navigateToStep(ZunoRoute.CreatorProfile.create(uid))
                        }
                    },
                )
            }

            composable(ZunoRoute.Explore.route) {
                ExploreScreen(
                    uiState = uiState,
                    gridState = exploreGridState,
                    onOpenCreatorProfile = { uid ->
                        if (uid == uiState.currentUser?.uid) {
                            navigateToStep(ZunoRoute.Profile.route)
                        } else {
                            navigateToStep(ZunoRoute.CreatorProfile.create(uid))
                        }
                    },
                    onSelectVideoInFeed = openVideoInFeed,
                )
            }

            composable(ZunoRoute.Create.route) {
                CreateUploadScreen(
                    uploadState = uiState.uploadState,
                    duetSource = uiState.duetSource,
                    audioEngine = viewModel.audioEngine,
                    defaultAutoCaptions = uiState.local.privacySettings.autoCaptionsDefault,
                    onClearDuet = viewModel::clearDuetSource,
                    onUpload = viewModel::startUpload,
                    onResetUploadState = viewModel::resetUploadState,
                    onUploadCompleted = {
                        viewModel.selectFeedTab(FeedFilterTab.FOR_YOU)
                        coroutineScope.launch { homePagerState.scrollToPage(0) }
                        navigateToStep(ZunoRoute.Home.route)
                    },
                    onNotify = viewModel::postMessage,
                )
            }

            composable(ZunoRoute.Inbox.route) {
                InboxScreen(
                    uiState = uiState,
                    listState = inboxListState,
                    onOpenChat = { peerUid -> navigateToStep(ZunoRoute.Chat.create(peerUid)) },
                    onOpenProfile = { uid ->
                        if (uid == uiState.currentUser?.uid) {
                            navigateToStep(ZunoRoute.Profile.route)
                        } else {
                            navigateToStep(ZunoRoute.CreatorProfile.create(uid))
                        }
                    },
                    onOpenLive = { navigateToStep(ZunoRoute.Live.route) },
                    onMarkNotificationRead = viewModel::markNotificationRead,
                    onActivateBlueTick = viewModel::activateBlueTick,
                )
            }

            composable(ZunoRoute.Profile.route) {
                ProfileScreen(
                    uiState = uiState,
                    viewModel = viewModel,
                    onOpenCreatorProfile = { uid -> navigateToStep(ZunoRoute.CreatorProfile.create(uid)) },
                    onOpenOwnerControl = { navigateToStep(ZunoRoute.OwnerControl.route) },
                    onOpenSettings = { navigateToStep(ZunoRoute.Settings.route) },
                    onOpenLive = { navigateToStep(ZunoRoute.Live.route) },
                    onSignOut = viewModel::signOut,
                    onSelectVideoInFeed = openVideoInFeed,
                )
            }

            composable(ZunoRoute.Live.route) {
                LiveScreen(
                    uiState = uiState,
                    viewModel = viewModel,
                    onBack = { navController.popBackStack() },
                )
            }

            composable(ZunoRoute.Settings.route) {
                SettingsPrivacyScreen(
                    uiState = uiState,
                    viewModel = viewModel,
                    onBack = { navController.popBackStack() },
                    onOpenOwnerControl = { navigateToStep(ZunoRoute.OwnerControl.route) },
                    onSignOut = viewModel::signOut,
                )
            }

            composable(
                route = ZunoRoute.CreatorProfile.route,
                arguments = listOf(navArgument("uid") { type = NavType.StringType }),
            ) { entry ->
                val targetUid = Uri.decode(entry.arguments?.getString("uid").orEmpty())
                CreatorProfileScreen(
                    targetUid = targetUid,
                    uiState = uiState,
                    viewModel = viewModel,
                    onBack = { navController.popBackStack() },
                    onOpenChat = { peerUid -> navigateToStep(ZunoRoute.Chat.create(peerUid)) },
                    onSelectVideoInFeed = openVideoInFeed,
                )
            }

            composable(
                route = ZunoRoute.Chat.route,
                arguments = listOf(navArgument("peerUid") { type = NavType.StringType }),
            ) { entry ->
                val peerUid = Uri.decode(entry.arguments?.getString("peerUid").orEmpty())
                ChatScreen(
                    peerUid = peerUid,
                    uiState = uiState,
                    viewModel = viewModel,
                    onBack = { navController.popBackStack() },
                    onOpenCreatorProfile = { uid -> navigateToStep(ZunoRoute.CreatorProfile.create(uid)) },
                )
            }

            composable(ZunoRoute.OwnerControl.route) {
                OwnerControlScreen(
                    uiState = uiState,
                    viewModel = viewModel,
                    onBack = { navController.popBackStack() },
                    onVisitProfile = { uid ->
                        if (uid == uiState.currentUser?.uid) {
                            navigateToStep(ZunoRoute.Profile.route)
                        } else {
                            navigateToStep(ZunoRoute.CreatorProfile.create(uid))
                        }
                    },
                )
            }
        }
    }
}

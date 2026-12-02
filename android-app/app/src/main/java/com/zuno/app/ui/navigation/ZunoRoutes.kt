package com.zuno.app.ui.navigation

import android.net.Uri

sealed class ZunoRoute(val route: String) {
    data object Auth : ZunoRoute("auth")
    data object Home : ZunoRoute("home")
    data object Explore : ZunoRoute("explore")
    data object Create : ZunoRoute("create")
    data object Inbox : ZunoRoute("inbox")
    data object Profile : ZunoRoute("profile")
    data object OwnerControl : ZunoRoute("owner_control")
    data object Live : ZunoRoute("live")
    data object Settings : ZunoRoute("settings")

    data object CreatorProfile : ZunoRoute("creator_profile/{uid}") {
        fun create(uid: String): String = "creator_profile/${Uri.encode(uid)}"
    }

    data object Chat : ZunoRoute("chat/{peerUid}") {
        fun create(peerUid: String): String = "chat/${Uri.encode(peerUid)}"
    }
}

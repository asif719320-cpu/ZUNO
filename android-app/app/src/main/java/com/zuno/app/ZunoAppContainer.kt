package com.zuno.app

import android.content.Context
import com.zuno.app.core.firebase.ZunoFirebaseProvider
import com.zuno.app.data.local.ZunoLocalStore
import com.zuno.app.data.repository.AuthRepository
import com.zuno.app.data.repository.ChatRepository
import com.zuno.app.data.repository.FeedRepository
import com.zuno.app.data.repository.NotificationRepository
import com.zuno.app.data.repository.ProfileAdminRepository
import com.zuno.app.data.repository.UploadRepository
import com.zuno.app.media.VideoPlaybackManager
import com.zuno.app.media.ZunoAudioEngine

class ZunoAppContainer(context: Context) {
    private val appContext = context.applicationContext

    val firebaseProvider = ZunoFirebaseProvider(appContext)
    val localStore = ZunoLocalStore(appContext)
    val audioEngine = ZunoAudioEngine(appContext)
    val notificationRepository = NotificationRepository(firebaseProvider)
    val authRepository = AuthRepository(firebaseProvider)
    val feedRepository = FeedRepository(firebaseProvider, notificationRepository)
    val uploadRepository = UploadRepository(appContext, firebaseProvider)
    val chatRepository = ChatRepository(appContext, firebaseProvider, notificationRepository)
    val profileAdminRepository = ProfileAdminRepository(appContext, firebaseProvider)
    val videoPlaybackManager = VideoPlaybackManager(appContext) {
        if (firebaseProvider.isConfigured) firebaseProvider.firestore else null
    }
}

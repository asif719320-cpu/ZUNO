package com.zuno.app

import android.app.Application
import com.zuno.app.notifications.ZunoMessagingService

class ZunoApplication : Application() {
    lateinit var container: ZunoAppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = ZunoAppContainer(this)
        ZunoMessagingService.ensureChannel(this)
    }
}

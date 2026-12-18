package com.oglife.app

import android.app.Application
import com.onesignal.OneSignal

class OgLifeApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        val appId = getString(R.string.onesignal_app_id)
        if (appId.isNotBlank()) OneSignal.initWithContext(this, appId)
    }
}

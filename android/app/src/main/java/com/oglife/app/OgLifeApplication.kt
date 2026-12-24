package com.oglife.app

import android.app.Application
import com.onesignal.OneSignal
import java.io.File

class OgLifeApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        forgetOldPages()
        val appId = getString(R.string.onesignal_app_id)
        if (appId.isNotBlank()) OneSignal.initWithContext(this, appId)
    }

    /** The web view keeps the app's pages, and after an update it would show the old ones first. */
    private fun forgetOldPages() {
        val pages = getSharedPreferences("pages", MODE_PRIVATE)
        val updated = packageManager.getPackageInfo(packageName, 0).lastUpdateTime
        if (pages.getLong("from", 0) == updated) return
        File(applicationInfo.dataDir, "app_webview/Default/Service Worker").deleteRecursively()
        pages.edit().putLong("from", updated).apply()
    }
}

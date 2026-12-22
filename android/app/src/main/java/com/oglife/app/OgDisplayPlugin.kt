package com.oglife.app

import android.app.Activity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "OgDisplay")
class OgDisplayPlugin : Plugin() {
    companion object {
        private const val KEY = "fullscreen"

        private fun enabled(host: Activity) =
            host.getPreferences(Activity.MODE_PRIVATE).getBoolean(KEY, true)

        fun restore(host: Activity) {
            if (enabled(host)) applyMode(host, true)
        }

        /** Some phones bring the bars back with the keyboard and leave them there. */
        fun keep(host: Activity) {
            ViewCompat.setOnApplyWindowInsetsListener(host.window.decorView) { view, insets ->
                val typing = insets.isVisible(WindowInsetsCompat.Type.ime())
                val barsShown = insets.isVisible(WindowInsetsCompat.Type.systemBars())
                if (barsShown && !typing) view.post { restore(host) }
                ViewCompat.onApplyWindowInsets(view, insets)
            }
        }

        private fun applyMode(host: Activity, fullscreen: Boolean) {
            val window = host.window
            val controller = WindowCompat.getInsetsController(window, window.decorView)
            if (fullscreen) {
                controller.systemBarsBehavior =
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                controller.hide(WindowInsetsCompat.Type.systemBars())
            } else {
                controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
                controller.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }

    @PluginMethod
    fun getMode(call: PluginCall) {
        call.resolve(JSObject().put("enabled", enabled(activity)))
    }

    @PluginMethod
    fun setMode(call: PluginCall) {
        val fullscreen = call.getBoolean("enabled") ?: return call.reject("Missing display mode")
        val host = activity
        host.runOnUiThread {
            host.getPreferences(Activity.MODE_PRIVATE).edit().putBoolean(KEY, fullscreen).apply()
            applyMode(host, fullscreen)
            call.resolve()
        }
    }
}

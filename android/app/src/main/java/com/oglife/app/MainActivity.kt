package com.oglife.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import com.getcapacitor.BridgeActivity

/**
 * Closes the form or the bookshelf on top as Escape does, so it asks before typed words are
 * thrown away, and tells whether there was one. What is fading out already no longer counts.
 */
private const val CLOSE_TOP = """
    (() => {
        const top = [...document.querySelectorAll('dialog[open]:not([inert])')].pop()
        top?.dispatchEvent(new Event('cancel', { cancelable: true }))
        return !!top
    })()
"""

class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(OgWidgetsPlugin::class.java)
        registerPlugin(OgDisplayPlugin::class.java)
        registerPlugin(OgPushPlugin::class.java)
        super.onCreate(savedInstanceState)
        OgDisplayPlugin.keep(this)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = goBack()
        })

        handleIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        OgDisplayPlugin.restore(this)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) OgDisplayPlugin.restore(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    /** The phone's Back: out of what is open, then one page back, then out of the app. */
    private fun goBack() {
        val web = bridge?.webView ?: return finish()
        web.evaluateJavascript(CLOSE_TOP) { closed ->
            if (closed == "true") return@evaluateJavascript
            if (web.canGoBack()) web.goBack() else moveTaskToBack(true)
        }
    }

    private fun handleIntent(intent: Intent?) {
        val screen = intent?.getStringExtra("screen")
        if (screen == "calendar" || screen == "shopping") {
            // Pass the screen param to the web app via URL
            bridge?.let { b ->
                b.webView?.post {
                    b.webView?.loadUrl("javascript:window.location.href='/?screen=$screen'")
                }
            }
        }
    }
}

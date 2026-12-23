package com.oglife.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.onesignal.OneSignal
import com.onesignal.notifications.INotificationClickEvent
import com.onesignal.notifications.INotificationClickListener
import com.onesignal.user.subscriptions.IPushSubscriptionObserver
import com.onesignal.user.subscriptions.PushSubscriptionChangedState
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

@CapacitorPlugin(name = "OgPush")
class OgPushPlugin : Plugin(), IPushSubscriptionObserver, INotificationClickListener {
    private val scope = MainScope()

    override fun load() {
        if (!OneSignal.isInitialized) return
        OneSignal.User.pushSubscription.addObserver(this)
        OneSignal.Notifications.addClickListener(this)
    }

    override fun handleOnDestroy() {
        if (OneSignal.isInitialized) {
            OneSignal.User.pushSubscription.removeObserver(this)
            OneSignal.Notifications.removeClickListener(this)
        }
        scope.cancel()
        super.handleOnDestroy()
    }

    override fun onPushSubscriptionChange(state: PushSubscriptionChangedState) {
        notifyListeners("change", JSObject())
    }

    override fun onClick(event: INotificationClickEvent) {
        val data = event.notification.additionalData ?: return
        val opens = JSObject().put("path", data.optString("url")).put("view", data.optString("view"))
        notifyListeners("open", opens, true)
    }

    @PluginMethod
    fun login(call: PluginCall) {
        val userId = call.getString("userId")
        if (userId.isNullOrBlank() || !OneSignal.isInitialized) {
            call.reject("Push is not configured.")
            return
        }
        OneSignal.login(userId)
        call.resolve()
    }

    @PluginMethod
    fun logout(call: PluginCall) {
        if (OneSignal.isInitialized) {
            OneSignal.logout()
            OneSignal.Notifications.clearAllNotifications()
        }
        call.resolve()
    }

    @PluginMethod
    fun state(call: PluginCall) {
        if (!OneSignal.isInitialized) {
            call.reject("Push is not configured.")
            return
        }
        val sub = OneSignal.User.pushSubscription
        call.resolve(JSObject().apply {
            put("id", sub.id)
            put("externalId", OneSignal.User.externalId)
            put("permitted", OneSignal.Notifications.permission)
            put("optedIn", sub.optedIn)
            put("hasToken", sub.token.isNotBlank())
        })
    }

    @PluginMethod
    fun enable(call: PluginCall) {
        scope.launch {
            try {
                if (OneSignal.Notifications.permission || OneSignal.Notifications.requestPermission(true)) {
                    OneSignal.User.pushSubscription.optIn()
                }
                call.resolve()
            } catch (e: Exception) {
                call.reject("Could not enable notifications.", e)
            }
        }
    }

    @PluginMethod
    fun disable(call: PluginCall) {
        OneSignal.User.pushSubscription.optOut()
        call.resolve()
    }
}

import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import OneSignal from 'react-onesignal'
import { supabase } from './supabaseClient'
import { isAndroidNative } from './widgetBridge'

type Subscription = {
  id?: string | null
  externalId?: string
  hasToken: boolean
  optedIn: boolean
  permitted: boolean
}
const android = registerPlugin<{
  login(options: { userId: string }): Promise<void>
  logout(): Promise<void>
  state(): Promise<Subscription>
  enable(): Promise<void>
  disable(): Promise<void>
  addListener(
    name: 'change' | 'open',
    callback: (data: { path?: string }) => void,
  ): Promise<PluginListenerHandle>
}>('OgPush')

const native = isAndroidNative()
let initPromise: Promise<void> | undefined
let currentUser: string | undefined
let lastRegistration: string | undefined
let sessionQueue = Promise.resolve()
const changed = () => window.dispatchEvent(new Event('og:push-change'))

export function isOneSignalConfigured() {
  return Boolean(import.meta.env.VITE_ONESIGNAL_APP_ID?.trim())
}
export function isOneSignalRuntimeEnabled() {
  if (!isOneSignalConfigured()) return false
  if (native || import.meta.env.VITE_ONESIGNAL_ALLOW_LOCALHOST === 'true')
    return true
  return !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
}

function openNotification({ path }: { path?: string }) {
  if (
    !path ||
    !/^\/app(?:\?screen=(?:shopping|calendar(?:&date=\d{4}-\d{2}-\d{2})?))?$/.test(
      path,
    )
  )
    return
  if (location.pathname + location.search !== path) location.assign(path)
}

async function setup() {
  if (native) {
    await android.addListener('open', openNotification)
    await android.addListener('change', subscriptionChanged)
    return
  }
  await OneSignal.init({
    appId: import.meta.env.VITE_ONESIGNAL_APP_ID!.trim(),
    allowLocalhostAsSecureOrigin:
      import.meta.env.VITE_ONESIGNAL_ALLOW_LOCALHOST === 'true',
    serviceWorkerPath: '/onesignal/OneSignalSDKWorker.js',
    serviceWorkerUpdaterPath: '/onesignal/OneSignalSDKUpdaterWorker.js',
    serviceWorkerParam: { scope: '/onesignal/' },
    autoResubscribe: true,
  })
  OneSignal.User.PushSubscription.addEventListener(
    'change',
    subscriptionChanged,
  )
  OneSignal.Notifications.addEventListener(
    'permissionChange',
    subscriptionChanged,
  )
}

function init() {
  if (!initPromise)
    initPromise = setup().catch((error) => {
      initPromise = undefined
      throw error
    })
  return initPromise
}

async function readSubscription(): Promise<Subscription> {
  if (native) return android.state()
  const sub = OneSignal.User.PushSubscription
  return {
    id: sub.id,
    externalId: OneSignal.User.externalId,
    hasToken: !!sub.token,
    optedIn: !!sub.optedIn,
    permitted: OneSignal.Notifications.permission,
  }
}

async function forget(userId: string, id: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('onesignal_player_id', id)
  if (error) throw error
  if (lastRegistration === id) lastRegistration = undefined
}

async function sync(userId: string, sub: Subscription) {
  if (!supabase || userId !== currentUser) return
  const active =
    sub.permitted && sub.optedIn && sub.hasToken && sub.externalId === userId
  if (lastRegistration && (!active || sub.id !== lastRegistration))
    await forget(userId, lastRegistration)
  if (
    !active ||
    !sub.id ||
    lastRegistration === sub.id ||
    userId !== currentUser
  )
    return
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(
      { user_id: userId, onesignal_player_id: sub.id },
      { onConflict: 'user_id,onesignal_player_id' },
    )
  if (error) throw error
  if (currentUser === userId) lastRegistration = sub.id
}

function subscriptionChanged() {
  changed()
  const id = currentUser
  if (id)
    void readSubscription()
      .then((sub) => sync(id, sub))
      .catch(() =>
        console.warn('Could not sync this notification subscription.'),
      )
}

export function linkOneSignalUser(userId: string) {
  if (!isOneSignalRuntimeEnabled()) return Promise.resolve()
  sessionQueue = sessionQueue
    .catch(() => {})
    .then(async () => {
      await init()
      if (currentUser !== userId) {
        if (native) await android.login({ userId })
        else await OneSignal.login(userId)
        currentUser = userId
        lastRegistration = undefined
      }
      await sync(userId, await readSubscription())
      changed()
    })
  return sessionQueue
}

export async function unlinkOneSignalUserForSignOut(
  userId: string | undefined,
) {
  if (!isOneSignalRuntimeEnabled()) return
  sessionQueue = sessionQueue
    .catch(() => {})
    .then(async () => {
      currentUser = undefined
      let sid = lastRegistration
      lastRegistration = undefined
      try {
        await init()
        sid = (await readSubscription()).id || sid
      } finally {
        try {
          if (native) await android.logout()
          else if (initPromise) await OneSignal.logout()
        } finally {
          if (userId && sid) await forget(userId, sid)
        }
      }
    })
  await sessionQueue.catch(() =>
    console.warn('Could not fully disconnect this notification subscription.'),
  )
}

export type PushStatus = 'unsupported' | 'blocked' | 'off' | 'pending' | 'on'
export async function pushStatus(userId: string): Promise<PushStatus> {
  await sessionQueue
  await init()
  if (!native && !OneSignal.Notifications.isPushSupported())
    return 'unsupported'
  if (!native && OneSignal.Notifications.permissionNative === 'denied')
    return 'blocked'
  const sub = await readSubscription()
  if (!sub.permitted || !sub.optedIn) return 'off'
  if (
    !sub.id ||
    !sub.hasToken ||
    sub.externalId !== userId ||
    currentUser !== userId
  )
    return 'pending'
  await sync(userId, sub)
  return 'on'
}

// Called from a direct tap, after the SDK is ready. This also handles re-enabling
// a subscription when the OS permission is already granted.
export async function setPushEnabled(enabled: boolean, userId: string) {
  if (enabled) {
    if (native) await android.enable()
    else await OneSignal.User.PushSubscription.optIn()
  } else {
    const { id } = await readSubscription()
    if (native) await android.disable()
    else await OneSignal.User.PushSubscription.optOut()
    if (id) await forget(userId, id)
  }
  changed()
}

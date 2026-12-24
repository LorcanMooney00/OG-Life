import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import OneSignal from 'react-onesignal'
import { addressNow, placeAt } from './addresses'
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

function openNotification({ path, view }: { path?: string; view?: string }) {
  if (
    !path ||
    !/^\/app(?:\?screen=(?:shopping|notes|(?:calendar|goals)(?:&date=\d{4}-\d{2}-\d{2})?))?$/.test(
      path,
    )
  )
    return
  const isKnown = view === 'Week' || view === 'Reminders'
  const asked = path + (isKnown ? '&view=' + view : '')
  const url = addressNow(asked.slice('/app'.length))
  if (location.pathname + location.search === url) return
  // As anywhere in the app, Back goes to the page before the one that is open.
  const open = location.pathname === '/app' && placeAt(location.search)
  if (open === placeAt(url.slice('/app'.length))) location.replace(url)
  else location.assign(url)
}

async function setup() {
  if (native) {
    await android.addListener('open', openNotification)
    await android.addListener('change', changed)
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
  OneSignal.User.PushSubscription.addEventListener('change', changed)
  OneSignal.Notifications.addEventListener('permissionChange', changed)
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
      }
      changed()
    })
  return sessionQueue
}

export async function unlinkOneSignalUserForSignOut() {
  if (!isOneSignalRuntimeEnabled()) return
  sessionQueue = sessionQueue
    .catch(() => {})
    .then(async () => {
      currentUser = undefined
      if (native) return android.logout()
      await init()
      await OneSignal.logout()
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
  return 'on'
}

// Called from a direct tap, after the SDK is ready. This also handles re-enabling
// a subscription when the OS permission is already granted.
export async function setPushEnabled(enabled: boolean) {
  if (enabled) {
    if (native) await android.enable()
    else await OneSignal.User.PushSubscription.optIn()
  } else {
    if (native) await android.disable()
    else await OneSignal.User.PushSubscription.optOut()
  }
  changed()
}

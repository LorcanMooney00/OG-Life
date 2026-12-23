import { useEffect, useState } from 'react'
import { AlertChoices } from './AlertChoices'
import { supabase } from '../lib/supabaseClient'
import { isAndroidNative } from '../lib/widgetBridge'
import {
  isOneSignalConfigured,
  isOneSignalRuntimeEnabled,
  linkOneSignalUser,
  pushStatus,
  setPushEnabled,
  type PushStatus,
} from '../lib/onesignal'

const messages = {
  loading: 'Checking this device…',
  unsupported:
    'Push is unavailable in this browser. On iPhone, add OG Life to your Home Screen from Safari and open it there.',
  blocked:
    'Allow notifications for OG Life in your device or browser settings, then return here.',
  off: 'Notifications are off on this device.',
  pending:
    'Waiting for this device to register. If this continues, check notification permissions and try again.',
  on: 'Notifications are on for this device.',
  error: 'Could not verify notifications. Check your connection and try again.',
}

function WebPushLink() {
  const site = import.meta.env.VITE_SITE_URL?.replace(/\/$/, '')
  if (!site?.startsWith('https://')) return null
  return (
    <a
      className="text-action"
      href={site + '/app/settings'}
      target="_blank"
      rel="noopener noreferrer"
    >
      Open web notification settings
    </a>
  )
}

export function NotificationSettings({ userId }: { userId: string }) {
  const [status, setStatus] = useState<PushStatus | 'loading' | 'error'>(
    'loading',
  )
  const [busy, setBusy] = useState(false)
  const [attempt, retry] = useState(0)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!isOneSignalRuntimeEnabled()) return
    let current = true,
      version = 0,
      timer = 0,
      checks = 0
    const refresh = async () => {
      if (document.hidden) return
      const request = ++version
      window.clearTimeout(timer)
      try {
        const next = await pushStatus(userId)
        if (!current || version !== request) return
        setStatus(next)
        if (next === 'pending' && checks++ < 8)
          timer = window.setTimeout(refresh, 2000)
      } catch {
        if (current && version === request) setStatus('error')
      }
    }
    const timeout = window.setTimeout(() => {
      if (current) setStatus((s) => (s === 'loading' ? 'error' : s))
    }, 12000)
    void refresh()
    window.addEventListener('og:push-change', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      current = false
      window.clearTimeout(timeout)
      window.clearTimeout(timer)
      window.removeEventListener('og:push-change', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [userId, attempt])

  async function toggle() {
    setBusy(true)
    setNotice('')
    try {
      if (status === 'error' || status === 'pending')
        await linkOneSignalUser(userId)
      else await setPushEnabled(status !== 'on')
      const next = await pushStatus(userId)
      setStatus(next)
      if (status === 'off' && next === 'off')
        setNotice(
          'Allow notifications when prompted. If no prompt appears, check your device settings.',
        )
      retry((n) => n + 1)
    } catch {
      setStatus('error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel settings-card">
      <h2 id="notifications">Notifications</h2>
      {!isOneSignalConfigured() ? (
        <p>Notifications are unavailable for this installation.</p>
      ) : !isOneSignalRuntimeEnabled() ? (
        <>
          <p>
            Push is disabled in this local preview. Use the live website to
            enable notifications.
          </p>
          <WebPushLink />
        </>
      ) : (
        <>
          <p role="status">{messages[status]}</p>
          {status !== 'on' && isAndroidNative() && (
            <>
              <p>
                If Android registration is unavailable, you can enable web
                notifications in Chrome.
              </p>
              <WebPushLink />
            </>
          )}
          {notice && <p role="status">{notice}</p>}
          {status !== 'loading' &&
            status !== 'unsupported' &&
            status !== 'blocked' && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void toggle()}
              >
                {busy
                  ? 'Updating…'
                  : status === 'on'
                    ? 'Turn off notifications'
                    : status === 'off'
                      ? 'Enable notifications'
                      : 'Check again'}
              </button>
            )}
        </>
      )}
      {isOneSignalConfigured() && (
        <>
          <AlertChoices userId={userId} />
          <NotificationTest />
        </>
      )}
    </section>
  )
}

const testResults: Record<string, string> = {
  accepted:
    'OneSignal accepted the test. Check your registered devices for the notification.',
  unsubscribed:
    'No devices are registered for this account. Enable notifications on the device you want to use.',
  failed: 'The notification service could not send the test.',
  unknown: 'The test was queued, but its result could not be verified.',
}

function NotificationTest() {
  const [result, setResult] = useState('')
  const [waiting, setWaiting] = useState(false)
  useEffect(() => {
    if (!waiting || !supabase) return
    const client = supabase
    let cancelled = false,
      timer = 0,
      attempts = 0
    const poll = async () => {
      const { data, error } = await client.rpc('push_test_status')
      if (cancelled) return
      if (!error && data === 'queued' && ++attempts < 18) {
        timer = window.setTimeout(poll, 2000)
        return
      }
      setResult(testResults[data] || testResults.unknown)
      setWaiting(false)
    }
    timer = window.setTimeout(poll, 1200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [waiting])
  const [sending, setSending] = useState(false)
  async function send() {
    if (!supabase || sending || waiting) return
    setSending(true)
    setResult('')
    try {
      const { error } = await supabase.rpc('request_test_push')
      if (error)
        setResult(
          error.code === 'P0001'
            ? error.message
            : 'Could not queue a test. Please try again.',
        )
      else setWaiting(true)
    } catch {
      setResult('Could not queue a test. Please try again.')
    } finally {
      setSending(false)
    }
  }
  return (
    <>
      <p>
        Send a test to all devices with notifications enabled on your account.
      </p>
      <button
        className="secondary"
        disabled={sending || waiting}
        onClick={() => void send()}
      >
        {sending
          ? 'Queuing test…'
          : waiting
            ? 'Checking test…'
            : 'Send test notification'}
      </button>
      {result && <p role="status">{result}</p>}
    </>
  )
}

import { useState } from 'react'
import { useSpace, type Person } from '../lib/space'
import { supabase } from '../lib/supabaseClient'
import { Icon, Sheet, SheetClose } from './Design'
import { NotebookStudio } from './NotebookStudio'

export function Portrait({ person }: { person: Person }) {
  return (
    <span className="portrait" aria-label={person.name}>
      {person.avatar ? (
        <img src={person.avatar} alt={person.name} />
      ) : (
        person.name.trim().charAt(0).toUpperCase()
      )}
    </span>
  )
}
export function Pair() {
  const { me, partners } = useSpace()
  return (
    <span className="pair">
      <Portrait person={me} />
      {partners.slice(0, 2).map((p) => (
        <Portrait key={p.id} person={p} />
      ))}
    </span>
  )
}
async function resizePhoto(file: File, avatar: boolean) {
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    const ratio = Math.min(
      1,
      (avatar ? 170 : 1600) / Math.max(img.naturalWidth, img.naturalHeight),
    )
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ProfilePhoto() {
  const { me, refresh, online } = useSpace()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(file?: File) {
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    try {
      const avatar_data = file ? await resizePhoto(file, true) : null
      const { error } = await supabase
        .from('user_profiles')
        .update({ avatar_data })
        .eq('id', me.id)
        .select('id')
        .single()
      if (error) throw error
      await refresh(true)
    } catch {
      setError('Could not save your photo. Try a different image.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="profile-photo">
      <Portrait person={me} />
      {online && (
        <>
          <label className="text-action">
            {busy ? 'Saving…' : me.avatar ? 'Change photo' : 'Add photo'}
            <input
              className="sr-only"
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void save(f)
                e.target.value = ''
              }}
            />
          </label>
          {me.avatar && (
            <button
              className="text-action"
              disabled={busy}
              onClick={() => void save()}
            >
              Remove
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
export function Customize() {
  const { prefs, customize: store, ticksShared } = useSpace()
  const [error, setError] = useState('')
  const customize = (changes: Parameters<typeof store>[0]) =>
    setError(
      store(changes)
        ? ''
        : 'Couldn’t save that. This device’s storage is full or turned off.',
    )
  return (
    <div className="customize form-stack">
      <label>
        Space name
        <input
          maxLength={40}
          placeholder="Our space"
          value={prefs.title}
          onChange={(e) => customize({ title: e.target.value })}
        />
      </label>
      <div>
        <h3>Accent colour</h3>
        <div className="swatches">
          {(['forest', 'ocean', 'iris', 'plum', 'clay'] as const).map(
            (accent) => (
              <button
                key={accent}
                data-swatch={accent}
                aria-label={accent}
                aria-pressed={prefs.accent === accent}
                onClick={() => customize({ accent })}
              >
                {prefs.accent === accent && <Icon name="check" />}
              </button>
            ),
          )}
        </div>
      </div>
      <div>
        <h3>Page artwork</h3>
        <div className="wallpapers">
          <button
            aria-pressed={!prefs.wallpaper}
            className="paper-choice"
            onClick={() => customize({ wallpaper: '' })}
          >
            Paper
          </button>
          <button
            aria-pressed={prefs.wallpaper === 'mist'}
            className="moonrise"
            onClick={() => customize({ wallpaper: 'mist' })}
          >
            Mist
          </button>
          <button
            aria-pressed={prefs.wallpaper === 'coast'}
            className="coast"
            onClick={() => customize({ wallpaper: 'coast' })}
          >
            Coast
          </button>
          <button
            aria-pressed={prefs.wallpaper === 'dusk'}
            className="dusk"
            onClick={() => customize({ wallpaper: 'dusk' })}
          >
            Dusk
          </button>
          <label
            className="photo-choice"
            style={
              prefs.wallpaper.startsWith('data:image/jpeg;')
                ? {
                    backgroundImage:
                      'linear-gradient(#0003,#0007),url(' +
                      prefs.wallpaper +
                      ')',
                  }
                : undefined
            }
          >
            Your photo
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                e.target.value = ''
                try {
                  customize({ wallpaper: await resizePhoto(file, false) })
                } catch {
                  setError('That image couldn’t be opened. Choose another one.')
                }
              }}
            />
          </label>
        </div>
      </div>
      <label className="toggle-row">
        Shopping preview
        <input
          type="checkbox"
          checked={prefs.showShopping}
          onChange={(e) => customize({ showShopping: e.target.checked })}
        />
      </label>
      <label className="toggle-row">
        Recent activity
        <input
          type="checkbox"
          checked={prefs.showActivity}
          onChange={(e) => customize({ showActivity: e.target.checked })}
        />
      </label>
      <p className="series-note">
        Artwork, preferences{ticksShared ? '' : ', ticked-off events'} and your
        calendar bookmark stay on this device.
      </p>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
export function Partners() {
  const { partners, invites, refresh, online, ready } = useSpace()
  const [email, setEmail] = useState('')
  const [unlink, setUnlink] = useState<Person | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [inviting, setInviting] = useState(false)
  async function action(
    rpc: string,
    args: Record<string, unknown>,
    result: string,
  ) {
    if (!supabase || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await supabase.rpc(rpc, args)
      if (error) {
        setMessage(
          error.code === 'P0001'
            ? error.message
            : 'Couldn’t update your space. Check your connection and try again.',
        )
        return
      }
      setEmail('')
      setInviting(false)
      setUnlink(null)
      setMessage(result)
      await refresh(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="partner-tools">
      {partners.map((p) => (
        <div className="partner-row" key={p.id}>
          <Portrait person={p} />
          <b>{p.name}</b>
          <button className="text-action" onClick={() => setUnlink(p)}>
            Unlink
          </button>
        </div>
      ))}
      {invites.map((i) => (
        <div className="invitation" key={i.other_id + String(i.incoming)}>
          <p>
            {i.incoming ? 'Invitation from ' : 'Waiting for '}
            {i.email}
          </p>
          {i.incoming && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void action(
                  'respond_to_space',
                  { other_id: i.other_id, accept_invite: true },
                  'You’re linked.',
                )
              }
            >
              Accept
            </button>
          )}
          <button
            className="text-action"
            disabled={busy}
            onClick={() =>
              void action(
                'respond_to_space',
                { other_id: i.other_id, accept_invite: false },
                'Invitation closed.',
              )
            }
          >
            {i.incoming ? 'Decline' : 'Cancel invite'}
          </button>
        </div>
      ))}
      {online && partners.length > 0 && !inviting ? (
        <button className="text-action" onClick={() => setInviting(true)}>
          Invite someone else
        </button>
      ) : online ? (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault()
            void action(
              'invite_to_space',
              { email_address: email.trim() },
              'Invitation sent in OG Life. It expires in 7 days.',
            )
          }}
        >
          <label>
            Partner’s OG Life email
            <input
              type="email"
              placeholder="partner@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <p className="series-note">
            Once accepted, you can both see and edit each other’s calendar,
            shopping list, notes and reminders, and see recent activity.
          </p>
          <button className="secondary" disabled={!email.trim() || busy}>
            Send in-app invitation
          </button>
        </form>
      ) : (
        <p className="empty-line">
          {ready
            ? 'Partner invitations aren’t available yet.'
            : 'Loading your space…'}
        </p>
      )}
      {message && (
        <p role="status" className="empty-line">
          {message}
        </p>
      )}
      {unlink && (
        <Sheet title="Unlink partner" onClose={() => setUnlink(null)}>
          <h2>Unlink {unlink.name}?</h2>
          <p className="empty-line">
            You’ll each keep the items you created and lose access to each
            other’s plans and lists.
          </p>
          <div className="field-pair">
            <SheetClose className="secondary">Cancel</SheetClose>
            <button
              disabled={busy}
              className="danger"
              onClick={() =>
                void action(
                  'unlink_space',
                  { other_id: unlink.id },
                  'Partner unlinked.',
                )
              }
            >
              Unlink
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
export function Setup({
  onClose,
  initial = 0,
}: {
  onClose: () => void
  initial?: number
}) {
  const { customize, me, partners } = useSpace()
  const [step, setStep] = useState(initial)
  const close = () => {
    customize({ onboarded: true })
    onClose()
  }
  if (initial !== 0) {
    const title =
      initial === 2
        ? 'Personalise Overview'
        : partners.length
          ? 'Your people'
          : 'Invite your partner'
    return (
      <Sheet title={title} onClose={onClose}>
        <div className="sheet-heading">
          <h2>{title}</h2>
          <SheetClose>Done</SheetClose>
        </div>
        {initial === 2 ? <Customize /> : <Partners />}
      </Sheet>
    )
  }
  return (
    <Sheet title="Set up your space" onClose={close}>
      <div className="setup-top">
        <Pair />
        <span>{step + 1} of 3</span>
        <SheetClose>Close</SheetClose>
      </div>
      <h2>
        {
          [
            'Welcome, ' + me.name,
            partners.length ? 'Your people' : 'Invite your partner',
            'Make these notebooks yours',
          ][step]
        }
      </h2>
      {step === 0 ? (
        <>
          <p className="empty-line">
            Plan your week together, leave a note or share the next shop. Start
            with a photo your partner will recognise.
          </p>
          <ProfilePhoto />
        </>
      ) : step === 1 ? (
        <Partners />
      ) : (
        <NotebookStudio />
      )}
      <div className="setup-buttons">
        {step > 0 && (
          <button className="text-action" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button
          className="primary"
          onClick={() => (step === 2 ? close() : setStep(step + 1))}
        >
          {step === 2
            ? 'Open Overview'
            : step === 1 && !partners.length
              ? 'Continue for now'
              : 'Continue'}
          <Icon name="arrow" size={16} />
        </button>
      </div>
    </Sheet>
  )
}

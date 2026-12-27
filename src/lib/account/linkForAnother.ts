import { guestHere, isMadeHere } from '../guest/guest'

type Account = { id: string; email?: string }

/** Whose session this is. The server signs it, and it is only read here to tell people apart. */
function accountIn(token: string): Account | null {
  try {
    const [, text] = token.split('.')
    const bytes = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
    const { sub, email } = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0))),
    )
    return typeof sub === 'string' ? { id: sub, email } : null
  } catch {
    return null
  }
}

/**
 * The link that confirms a new account signs in with it as well. Where somebody else is
 * signed in, that would put them out of their own planner, and the device where the account
 * was made signs in by itself. So this says whose account a link has only confirmed.
 */
export function linkForAnother(
  hash: string,
  here: Account | null,
): Account | null {
  const said = new URLSearchParams(hash.slice(1))
  if (!here || said.get('type') !== 'signup') return null
  const account = accountIn(said.get('access_token') ?? '')
  if (!account || account.id === here.id) return null
  const guest = guestHere()
  return guest && isMadeHere(account, guest) ? null : account
}

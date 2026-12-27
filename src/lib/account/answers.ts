/** The password is right, but the link in our email has not been opened yet. */
export const isUnconfirmed = (message: string) =>
  /email not confirmed/i.test(message)

export const isWrongPassword = (message: string) =>
  /invalid login credentials/i.test(message)

/** What the sign-in service answers, in our words. */
export function inPlainWords(message: string): string {
  const m = message.toLowerCase()
  const seconds = m.match(/request this after (\d+) second/)?.[1]
  if (seconds)
    return `We’ve only just sent you an email. Try again in ${seconds} ${seconds === '1' ? 'second' : 'seconds'}.`
  if (m.includes('email rate limit') || m.includes('sending'))
    return 'We can’t send any emails right now. Try again in an hour.'
  if (m.includes('not authorized') && m.includes('email'))
    return 'We can’t send email to that address yet.'
  if (m.includes('rate limit')) {
    return 'Too many attempts. Wait a few minutes, then try again.'
  }
  if (isWrongPassword(m))
    return 'That email and password don’t match. Check both, or reset your password.'
  if (isUnconfirmed(m))
    return 'Confirm your email first. We sent you a link when you signed up.'
  if (m.includes('already registered'))
    return 'There’s already an account with that email. Sign in instead.'
  if (m.includes('email') && m.includes('invalid'))
    return 'That email address doesn’t look right. Check it, then try again.'
  // Each browser says it in its own way. The last one is Safari.
  if (/fetch|network|load failed/.test(m))
    return 'Couldn’t reach OG Life. Check your connection and try again.'
  return message
}

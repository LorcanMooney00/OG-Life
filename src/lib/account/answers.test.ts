import { expect, test } from 'vitest'
import { inPlainWords } from './answers'

// As the service writes them.
test.each([
  [
    'For security purposes, you can only request this after 43 seconds.',
    'We’ve only just sent you an email. Try again in 43 seconds.',
  ],
  [
    'For security purposes, you can only request this after 1 second.',
    'We’ve only just sent you an email. Try again in 1 second.',
  ],
  [
    'email rate limit exceeded',
    'We can’t send any emails right now. Try again in an hour.',
  ],
  [
    'Error sending confirmation email',
    'We can’t send any emails right now. Try again in an hour.',
  ],
  [
    'Email address "kim@example.com" cannot be used as it is not authorized',
    'We can’t send email to that address yet.',
  ],
  [
    'Request rate limit reached',
    'Too many attempts. Wait a few minutes, then try again.',
  ],
  [
    'Invalid login credentials',
    'That email and password don’t match. Check both, or reset your password.',
  ],
  [
    'Email not confirmed',
    'Confirm your email first. We sent you a link when you signed up.',
  ],
  [
    'User already registered',
    'There’s already an account with that email. Sign in instead.',
  ],
  [
    'Unable to validate email address: invalid format',
    'That email address doesn’t look right. Check it, then try again.',
  ],
  [
    'Email address "kim@example" is invalid',
    'That email address doesn’t look right. Check it, then try again.',
  ],
  [
    'Failed to fetch',
    'Couldn’t reach OG Life. Check your connection and try again.',
  ],
  [
    'Load failed',
    'Couldn’t reach OG Life. Check your connection and try again.',
  ],
  // This one is plain enough.
  [
    'Password should be at least 6 characters.',
    'Password should be at least 6 characters.',
  ],
])('says %j in plain words', (message, words) =>
  expect(inPlainWords(message)).toBe(words),
)

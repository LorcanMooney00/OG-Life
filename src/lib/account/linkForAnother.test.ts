import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeStorage } from '../guest/fakeStorage'
import { awaitEmail, welcomeGuest } from '../guest/guest'
import { linkForAnother } from './linkForAnother'

const sam = { id: 'sam' }
const robin = { id: 'robin', email: 'robin.müller@example.com' }
const link = (type = 'signup', { id, email } = robin) => {
  const bytes = new TextEncoder().encode(JSON.stringify({ sub: id, email }))
  const claims = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-')
  const token = 'a.' + claims.replaceAll('/', '_') + '.c'
  return '#access_token=' + token + '&refresh_token=r&type=' + type
}

beforeEach(() => void fakeStorage())
afterEach(() => vi.unstubAllGlobals())

it('only confirms an account where somebody else is signed in', () => {
  expect(linkForAnother(link(), sam)).toEqual(robin)
})

it('signs in where nobody is, or the same person', () => {
  expect(linkForAnother(link(), null)).toBeNull()
  expect(linkForAnother(link(), robin)).toBeNull()
})

it('signs in where the account was made, even if somebody else is there now', () => {
  welcomeGuest()
  expect(linkForAnother(link(), sam)).toEqual(robin)
  awaitEmail('Robin.Müller@example.com')
  expect(linkForAnother(link(), sam)).toBeNull()
})

it('leaves every other link alone', () => {
  // A new password can only be chosen once it has signed in.
  expect(linkForAnother(link('recovery'), sam)).toBeNull()
  for (const hash of [
    '',
    '#partner',
    '#type=signup',
    '#type=signup&access_token=x',
  ])
    expect(linkForAnother(hash, sam)).toBeNull()
})

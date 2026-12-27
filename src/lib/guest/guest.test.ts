import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeStorage } from './fakeStorage'
import {
  asUser,
  awaitEmail,
  farewell,
  guestHere,
  hadAccount,
  isGuest,
  rememberAccount,
  welcomeGuest,
} from './guest'

let device: ReturnType<typeof fakeStorage>
beforeEach(() => (device = fakeStorage()))
afterEach(() => vi.unstubAllGlobals())

it('is the same guest until they leave', () => {
  expect(guestHere()).toBeNull()
  const guest = welcomeGuest()
  expect(isGuest(guest.id)).toBe(true)
  expect(welcomeGuest()).toEqual(guest)
  expect(asUser(guestHere()!).id).toBe(guest.id)
  farewell()
  expect(guestHere()).toBeNull()
  expect(welcomeGuest().id).not.toBe(guest.id)
})

it('remembers which email it waits for', () => {
  awaitEmail('alex@example.com')
  expect(guestHere()).toBeNull()
  const guest = welcomeGuest()
  awaitEmail('alex@example.com')
  expect(guestHere()).toEqual({ ...guest, email: 'alex@example.com' })
  awaitEmail(undefined)
  expect(guestHere()).toEqual(guest)
})

it('takes nobody else for a guest', () => {
  expect(isGuest('11111111-1111-4111-8111-111111111111')).toBe(false)
  device.rows['og:guest'] = '{"id":"alex"}'
  expect(guestHere()).toBeNull()
  device.rows['og:guest'] = 'broken'
  expect(guestHere()).toBeNull()
})

it('lets somebody in where nothing can be kept', () => {
  device.fillUp()
  expect(isGuest(welcomeGuest().id)).toBe(true)
})

it('knows that somebody had an account here', () => {
  device.rows['og:home:' + welcomeGuest().id] = '{}'
  expect(hadAccount()).toBe(false)
  rememberAccount('alex')
  expect(hadAccount()).toBe(true)
})

it('knows it also of somebody who signed out before there were guests', () => {
  expect(hadAccount()).toBe(false)
  device.rows['og:heavy-ends'] = '{}'
  expect(hadAccount()).toBe(true)
})

it('leaves what somebody chose as it is', () => {
  device.rows['og:home:alex'] = '{"paper":"lined"}'
  rememberAccount('alex')
  expect(device.rows['og:home:alex']).toBe('{"paper":"lined"}')
})

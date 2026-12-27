import { expect, test } from 'vitest'
import { fromEmailTo, goingOnTo, toAccount } from './goingOn'

test('goes on to where somebody came from, if that is a page of ours', () => {
  for (const place of [
    '/app',
    '/app?screen=shopping',
    '/app/settings',
    '/app/settings?partner',
    toAccount('partner').state.from,
    toAccount('alerts').state.from,
    toAccount('keep').state.from,
  ])
    expect(goingOnTo(place)).toBe(place)
})

test('goes to the planner from anywhere else', () => {
  for (const place of [
    undefined,
    null,
    7,
    '',
    '/',
    '/login',
    '/apples',
    '/app/other',
    '/app/settings/more',
    '//example.com/app',
    'https://example.com/app/settings#partner',
    'javascript:alert(1)//app',
  ])
    expect(goingOnTo(place)).toBe('/app')
})

test('leaves the # to the server in the address of an email', () => {
  expect(fromEmailTo('/app/settings#partner')).toBe('/app/settings?partner')
  expect(fromEmailTo('/app/settings')).toBe('/app/settings')
  expect(fromEmailTo('/app')).toBe('/app')
  expect(fromEmailTo('/app?screen=shopping')).toBe('/app')
})

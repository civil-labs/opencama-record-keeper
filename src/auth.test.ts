import type { User } from 'oidc-client-ts'
import { describe, expect, test } from 'vitest'
import {
  DEFAULT_RETURN_TO,
  hasValidSession,
  safeReturnTo,
  userManagerSettings,
} from './auth.ts'

function base64url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fakeJwt(claims: Record<string, unknown>): string {
  return `${base64url('{"alg":"none"}')}.${base64url(JSON.stringify(claims))}.sig`
}

function userWith(fields: Partial<User>): User {
  return fields as User
}

describe('hasValidSession', () => {
  const now = 1_000_000
  test('valid when the access token expires after the skew', () => {
    expect(hasValidSession(userWith({ access_token: 'a', expires_at: now + 60 }), now)).toBe(true)
  })
  test('expired within the 30 s skew', () => {
    expect(hasValidSession(userWith({ access_token: 'a', expires_at: now + 10 }), now)).toBe(false)
  })
  test('expired', () => {
    expect(hasValidSession(userWith({ access_token: 'a', expires_at: now - 1 }), now)).toBe(false)
  })
  test('no user, no access token, or no expires_at', () => {
    expect(hasValidSession(null, now)).toBe(false)
    expect(hasValidSession(userWith({ expires_at: now + 60 }), now)).toBe(false)
    expect(hasValidSession(userWith({ access_token: '', expires_at: now + 60 }), now)).toBe(false)
    expect(hasValidSession(userWith({ access_token: 'a' }), now)).toBe(false)
  })
  test("ignores the ID token's expiry", () => {
    const user = userWith({
      access_token: 'a',
      expires_at: now + 60,
      id_token: fakeJwt({ exp: now - 3600 }),
    })
    expect(hasValidSession(user, now)).toBe(true)
  })
})

describe('safeReturnTo', () => {
  test('keeps a same-origin path', () => {
    expect(safeReturnTo({ returnTo: '/parcels/abc?x=1#y' })).toBe('/parcels/abc?x=1#y')
  })
  test.each([
    ['no state', undefined],
    ['no returnTo', {}],
    ['absolute URL', { returnTo: 'https://evil.example/' }],
    ['protocol-relative', { returnTo: '//evil.example/' }],
    ['backslash trick', { returnTo: '/\\evil.example/' }],
    ['non-string', { returnTo: 7 }],
  ])('falls back for %s', (_name, state) => {
    expect(safeReturnTo(state)).toBe(DEFAULT_RETURN_TO)
  })
})

describe('userManagerSettings', () => {
  test('asks for the scope from config.json', () => {
    const scope = 'openid offline_access audience:server:client_id:civil-os'
    const settings = userManagerSettings(
      'https://idp.example.test',
      'record-keeper-test',
      scope,
      'https://app.example.test',
      localStorage,
    )
    expect(settings.scope).toBe(scope)
    expect(settings.client_id).toBe('record-keeper-test')
  })
})

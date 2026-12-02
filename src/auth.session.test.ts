// Session renewal and tab sync (spec: Session renewal), against a fake
// UserManager whose "stored user" stands in for localStorage.
import type { User, UserManagerEvents } from 'oidc-client-ts'
import { describe, expect, test, vi } from 'vitest'
import { Auth, type UserManagerLike } from './auth.ts'

const AUTHORITY = 'http://localhost:5556/dex'
const CLIENT_ID = 'record-keeper-dev'
const KEY = `oidc.user:${AUTHORITY}:${CLIENT_ID}`

let tokenCount = 0

/** A distinct opaque access token, and the expires_at a token response gives it. */
function session(expiresInSeconds: number): Pick<User, 'access_token' | 'expires_at'> {
  tokenCount += 1
  return {
    access_token: `access-${String(tokenCount)}`,
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
  }
}

function user(fields: Partial<User>): User {
  return { profile: { sub: 'u1' }, ...fields } as User
}

const valid = () => user({ ...session(3600), refresh_token: 'r1' })
const expired = (refresh_token?: string) => user({ ...session(-60), refresh_token })

class FakeUserManager {
  stored: User | null
  private loaded: ((user: User) => void)[] = []
  private unloaded: (() => void)[] = []
  expiring: (() => void)[] = []

  constructor(stored: User | null) {
    this.stored = stored
  }

  settings = { authority: AUTHORITY, client_id: CLIENT_ID }

  events = {
    addUserLoaded: (cb: (user: User) => void) => this.loaded.push(cb),
    addUserUnloaded: (cb: () => void) => this.unloaded.push(cb),
    addAccessTokenExpiring: (cb: () => void) => this.expiring.push(cb),
  } as unknown as UserManagerEvents

  getUser = vi.fn((raiseEvent = false) => {
    if (raiseEvent && this.stored) for (const cb of this.loaded) cb(this.stored)
    return Promise.resolve(this.stored)
  })

  removeUser = vi.fn(() => {
    this.stored = null
    for (const cb of this.unloaded) cb()
    return Promise.resolve()
  })

  signinRedirect = vi.fn(() => Promise.resolve())
  signinCallback = vi.fn()
  signinSilent = vi.fn((): Promise<User | null> => Promise.resolve(null))

  /** What a successful refresh does: store the user and raise userLoaded. */
  store(next: User) {
    this.stored = next
    for (const cb of this.loaded) cb(next)
  }
}

function setup(stored: User | null) {
  const um = new FakeUserManager(stored)
  const auth = new Auth(um as unknown as UserManagerLike)
  return { um, auth }
}

describe('getAccessToken', () => {
  test('returns a valid stored access token without renewing', async () => {
    const stored = valid()
    const { um, auth } = setup(stored)
    expect(await auth.getAccessToken()).toBe(stored.access_token)
    expect(um.signinSilent).not.toHaveBeenCalled()
  })

  test('renews an expired access token with the refresh token', async () => {
    const { um, auth } = setup(expired('r1'))
    const renewed = valid()
    um.signinSilent.mockImplementation(() => {
      um.store(renewed)
      return Promise.resolve(renewed)
    })
    expect(await auth.getAccessToken()).toBe(renewed.access_token)
    expect(um.signinSilent).toHaveBeenCalledOnce()
  })

  test('a refresh that returns no new access token is a failed renewal', async () => {
    // The stored user keeps the old access token and its past expires_at.
    const old = expired('r1')
    const { um, auth } = setup(old)
    um.signinSilent.mockImplementation(() => {
      const kept = user({
        access_token: old.access_token,
        expires_at: old.expires_at,
        refresh_token: 'r2',
      })
      um.store(kept)
      return Promise.resolve(kept)
    })
    expect(await auth.getAccessToken()).toBeNull()
  })

  test('after a failed renewal, uses a user another tab stored', async () => {
    const { um, auth } = setup(expired('r1'))
    const fromOtherTab = valid()
    um.signinSilent.mockImplementation(() => {
      // The other tab rotated the refresh token first, so ours is rejected.
      um.stored = fromOtherTab
      return Promise.reject(new Error('invalid_grant'))
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await auth.getAccessToken()).toBe(fromOtherTab.access_token)
  })

  test('without a refresh token, never renews', async () => {
    const { um, auth } = setup(expired())
    expect(await auth.getAccessToken()).toBeNull()
    expect(um.signinSilent).not.toHaveBeenCalled()
  })

  test('an expired ID token alone does not end the session', async () => {
    const stored = user({ ...session(3600), id_token: 'expired.id.token' })
    const { um, auth } = setup(stored)
    expect(await auth.getAccessToken()).toBe(stored.access_token)
    expect(um.signinSilent).not.toHaveBeenCalled()
  })

  test('no stored user', async () => {
    const { auth } = setup(null)
    expect(await auth.getAccessToken()).toBeNull()
  })

  test('concurrent calls share one renewal', async () => {
    const { um, auth } = setup(expired('r1'))
    const renewed = valid()
    um.signinSilent.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 10))
      um.store(renewed)
      return renewed
    })
    const tokens = await Promise.all([
      auth.getAccessToken(),
      auth.getAccessToken(),
      auth.getAccessToken(),
    ])
    expect(tokens).toEqual([renewed.access_token, renewed.access_token, renewed.access_token])
    expect(um.signinSilent).toHaveBeenCalledOnce()
  })
})

describe('renewal before expiry', () => {
  test('accessTokenExpiring renews with the refresh token', async () => {
    const { um, auth } = setup(valid())
    await auth.start(new EventTarget() as Window)
    for (const cb of um.expiring) cb()
    await auth.renew()
    expect(um.signinSilent).toHaveBeenCalledOnce()
  })
})

describe('tab sync', () => {
  async function started(stored: User | null) {
    const { um, auth } = setup(stored)
    const win = new EventTarget() as Window
    await auth.start(win)
    const storage = (key: string | null, newValue: string | null) => {
      win.dispatchEvent(new StorageEvent('storage', { key, newValue }))
      return new Promise((r) => setTimeout(r, 0))
    }
    return { um, auth, storage }
  }

  test('start loads the stored user', async () => {
    const stored = valid()
    const { auth } = await started(stored)
    expect(auth.getUser()).toBe(stored)
  })

  test('another tab renewing updates the user and notifies subscribers', async () => {
    const { um, auth, storage } = await started(valid())
    const listener = vi.fn()
    auth.subscribe(listener)
    const renewed = valid()
    um.stored = renewed
    await storage(KEY, '{}')
    expect(auth.getUser()).toBe(renewed)
    expect(listener).toHaveBeenCalled()
  })

  test('another tab signing out sends this tab to sign-in', async () => {
    const { um, auth, storage } = await started(valid())
    um.stored = null
    await storage(KEY, null)
    expect(auth.getUser()).toBeNull()
    expect(um.signinRedirect).toHaveBeenCalledOnce()
  })

  test('ignores other keys', async () => {
    const { um, storage } = await started(valid())
    um.stored = null
    await storage('something-else', null)
    expect(um.signinRedirect).not.toHaveBeenCalled()
  })
})

describe('sign-out', () => {
  test('removes the stored user, then redirects to sign-in returning to /parcels', async () => {
    const { um, auth } = setup(valid())
    await auth.start(new EventTarget() as Window)
    const order: string[] = []
    um.removeUser.mockImplementation(() => {
      order.push('removeUser')
      um.stored = null
      return Promise.resolve()
    })
    um.signinRedirect.mockImplementation(() => {
      order.push('signinRedirect')
      return Promise.resolve()
    })
    void auth.signOut()
    await new Promise((r) => setTimeout(r, 0))
    expect(order).toEqual(['removeUser', 'signinRedirect'])
    expect(um.signinRedirect).toHaveBeenCalledWith({
      state: { returnTo: '/parcels' },
    })
  })

  test('runs sign-out hooks while the user is still signed in, then redirects', async () => {
    const { um, auth } = setup(valid())
    await auth.start(new EventTarget() as Window)
    const order: string[] = []
    auth.onSignOut(() => order.push(`hook 1, user ${auth.getUser()?.profile.sub}`))
    auth.onSignOut(() => {
      order.push('hook 2 throws')
      throw new Error('broken hook')
    })
    auth.onSignOut(() => order.push('hook 3'))
    um.removeUser.mockImplementation(() => {
      order.push('removeUser')
      um.stored = null
      return Promise.resolve()
    })
    um.signinRedirect.mockImplementation(() => {
      order.push('signinRedirect')
      return Promise.resolve()
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    void auth.signOut()
    await new Promise((r) => setTimeout(r, 0))
    expect(order).toEqual([
      'hook 1, user u1',
      'hook 2 throws',
      'hook 3',
      'removeUser',
      'signinRedirect',
    ])
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })

  test('an unregistered hook does not run', async () => {
    const { auth } = setup(valid())
    const hook = vi.fn()
    const unregister = auth.onSignOut(hook)
    unregister()
    void auth.signOut()
    await new Promise((r) => setTimeout(r, 0))
    expect(hook).not.toHaveBeenCalled()
  })

  test('clearAndSignIn (an expired or rejected session) runs no hooks', async () => {
    const { um, auth } = setup(valid())
    const hook = vi.fn()
    auth.onSignOut(hook)
    void auth.clearAndSignIn('/parcels/x')
    await new Promise((r) => setTimeout(r, 0))
    expect(hook).not.toHaveBeenCalled()
    expect(um.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/parcels/x' } })
  })
})

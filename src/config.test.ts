import { afterEach, describe, expect, test, vi } from 'vitest'
import { ConfigError, hasScope, loadConfig, parseConfig } from './config.ts'

const valid = {
  gatewayUrl: 'http://localhost:8080/',
  clientId: 'civil-os-dev',
  scope: 'openid profile email offline_access audience:server:client_id:civil-os',
  basemapStyleUrl: 'https://tiles.example.org/styles/positron',
}

describe('parseConfig', () => {
  test('accepts a valid config and trims trailing slashes', () => {
    expect(parseConfig(valid)).toEqual({
      ...valid,
      gatewayUrl: 'http://localhost:8080',
    })
  })

  test.each([
    ['not an object', 'nope'],
    ['null', null],
    ['an array', []],
    ['missing gatewayUrl', { ...valid, gatewayUrl: undefined }],
    ['empty clientId', { ...valid, clientId: '' }],
    ['non-string clientId', { ...valid, clientId: 7 }],
    ['malformed URL', { ...valid, gatewayUrl: 'localhost:8080' }],
    ['non-http URL', { ...valid, basemapStyleUrl: 'ftp://example.org/style' }],
    ['missing scope', { ...valid, scope: undefined }],
    ['empty scope', { ...valid, scope: '' }],
    ['blank scope', { ...valid, scope: '   ' }],
    ['non-string scope', { ...valid, scope: ['openid'] }],
    ['scope without openid', { ...valid, scope: 'profile email offline_access' }],
    ['scope with openidx only', { ...valid, scope: 'openidx offline_access' }],
    ['scope with myopenid only', { ...valid, scope: 'myopenid offline_access' }],
  ])('rejects %s', (_name, raw) => {
    expect(() => parseConfig(raw)).toThrow(ConfigError)
  })
})

describe('scope', () => {
  test('collapses whitespace', () => {
    const scope = '  openid\tprofile\n  offline_access  '
    expect(parseConfig({ ...valid, scope }).scope).toBe('openid profile offline_access')
  })

  test('names a missing scope in the error', () => {
    expect(() => parseConfig({ ...valid, scope: undefined })).toThrow(
      'config.json: "scope" must be a non-empty string',
    )
    expect(() => parseConfig({ ...valid, scope: 'profile' })).toThrow(
      'config.json: "scope" must include openid',
    )
  })

  test('hasScope matches whole words only', () => {
    expect(hasScope('openid offline_access', 'openid')).toBe(true)
    expect(hasScope('openidx offline_access', 'openid')).toBe(false)
    expect(hasScope('myopenid', 'openid')).toBe(false)
  })
})

describe('loadConfig', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function serve(body: unknown) {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(body)))),
    )
  }

  test('a scope with offline_access loads without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    serve(valid)
    expect((await loadConfig()).scope).toBe(valid.scope)
    expect(warn).not.toHaveBeenCalled()
  })

  test('a scope without offline_access loads, and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    serve({ ...valid, scope: 'openid profile email' })
    expect((await loadConfig()).scope).toBe('openid profile email')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      'config.json: "scope" has no offline_access, so sessions end when the token expires',
    )
  })
})

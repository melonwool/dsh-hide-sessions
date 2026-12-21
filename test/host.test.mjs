import { test } from 'node:test'
import assert from 'node:assert/strict'

const profileDir = process.env.DSH_PROFILE_DIR
if (profileDir === undefined) {
  // DSH_PROFILE_DIR is set by the profile-launched Harness shell; skip outside it.
  test('host Config validates rules', { skip: 'DSH_PROFILE_DIR is not set' }, () => {})
} else {
  const { Config, name } = await import('../index.js')

  // Schemastery returns a volatile accessor for live-editable fields; the
  // settings service projects it with plainConfig(). Unwrap the same way here.
  const plain = (value) => {
    if (value === null || typeof value !== 'object') return value
    if (typeof value.get === 'function') return plain(value.get())
    if (Array.isArray(value)) return value.map(plain)
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, plain(child)]))
  }

  test('host plugin exports a Config schema with an empty default rule list', () => {
    assert.equal(name, 'dsh-session-filter')
    assert.notEqual(Config, undefined)
    const resolved = plain(Config({}))
    assert.deepEqual(resolved.rules, [])
    const custom = plain(Config({
      rules: [
        { match: 'contains', value: 'release', enabled: true },
        { match: 'regex', value: '^wip', enabled: false },
      ],
    }))
    assert.equal(custom.rules.length, 2)
    assert.equal(custom.rules[1].match, 'regex')
    assert.equal(custom.rules[1].enabled, false)
  })

  test('rules field is volatile and rejects an unknown match mode', () => {
    assert.equal(Config.dict.rules.meta.volatile, true)
    assert.throws(() => Config({ rules: [{ match: 'bogus', value: 'x', enabled: true }] }))
  })
}

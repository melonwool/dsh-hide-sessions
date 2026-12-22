import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
let definition
globalThis.window = {
  __ModuleLoader__: {
    load(next) {
      definition = next
    },
  },
}
new Function(source)()

assert.equal(definition.id, 'dsh-session-filter')
const fakeReact = {
  createElement: () => null,
  useEffect: () => {},
  useMemo: fn => fn(),
  useState: value => [value, () => {}],
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
}
const mod = definition.factory(name => {
  if (name === 'react') return fakeReact
  throw new Error(`unexpected module: ${name}`)
})
const { compileRules, sessionMatches, filterListState, normalizeRules, sessionLabel, sessionTitles } = mod._internals

const state = {
  ids: ['alpha-1', 'design-2', 'wip-3', 'guide-4'],
  byId: {
    'alpha-1': { id: 'alpha-1', title: 'Alpha release notes', displayTitle: 'Alpha release notes', blank: false },
    'design-2': { id: 'design-2', title: 'Design review', displayTitle: 'Design review', blank: false },
    'wip-3': { id: 'wip-3', title: 'Another WIP thread', displayTitle: 'Another WIP thread', blank: false },
    'guide-4': { id: 'guide-4', title: 'Onboarding guide', displayTitle: 'Onboarding guide', blank: false },
  },
  phase: 'ready',
  projectionsBySession: {},
}

test('normalizes unknown or malformed rules', () => {
  assert.deepEqual(normalizeRules(null), [])
  assert.deepEqual(normalizeRules([{ match: 'bogus', value: 12 }]), [{ match: 'prefix', value: '', enabled: true }])
  assert.deepEqual(normalizeRules([{ match: 'regex', value: '^a', enabled: false }]), [{ match: 'regex', value: '^a', enabled: false }])
})

test('prefix and contains match case-insensitively', () => {
  const prefix = compileRules([{ match: 'prefix', value: 'ALPHA', enabled: true }])
  assert.equal(sessionMatches(state.byId['alpha-1'], prefix), true)
  assert.equal(sessionMatches(state.byId['design-2'], prefix), false)

  const contains = compileRules([{ match: 'contains', value: 'wip', enabled: true }])
  assert.equal(sessionMatches(state.byId['wip-3'], contains), true)
  assert.equal(sessionMatches(state.byId['guide-4'], contains), false)
})

test('equals, suffix and regex modes work', () => {
  assert.equal(sessionMatches(state.byId['design-2'], compileRules([{ match: 'equals', value: 'Design review', enabled: true }])), true)
  assert.equal(sessionMatches(state.byId['wip-3'], compileRules([{ match: 'suffix', value: 'thread', enabled: true }])), true)
  assert.equal(sessionMatches(state.byId['alpha-1'], compileRules([{ match: 'regex', value: '^Alpha\\s', enabled: true }])), true)
  assert.equal(sessionMatches(state.byId['guide-4'], compileRules([{ match: 'regex', value: '^Alpha\\s', enabled: true }])), false)
})

test('disabled, empty and invalid regex rules are skipped, and any enabled rule hides', () => {
  const compiled = compileRules([
    { match: 'prefix', value: '', enabled: true },
    { match: 'regex', value: '([', enabled: true },
    { match: 'prefix', value: 'Alpha', enabled: false },
    { match: 'regex', value: 'review|^Alpha\\s', enabled: true },
  ])
  assert.equal(compiled.length, 1)
  const filtered = filterListState(state, compiled)
  assert.deepEqual(filtered.ids, ['wip-3', 'guide-4'])
  assert.equal('alpha-1' in filtered.byId, false)
  assert.equal('design-2' in filtered.byId, false)
  assert.equal(filtered.byId['wip-3'].title, 'Another WIP thread')

  const either = filterListState(state, compileRules([
    { match: 'prefix', value: 'Alpha', enabled: true },
    { match: 'contains', value: 'Onboarding', enabled: true },
  ]))
  assert.deepEqual(either.ids, ['design-2', 'wip-3'])
})

test('no matching rule keeps the exact state object', () => {
  const filtered = filterListState(state, compileRules([{ match: 'prefix', value: 'zzz', enabled: true }]))
  assert.equal(filtered, state)
  assert.equal(filterListState(state, compileRules([])), state)
})

test('plain-mode values ignore surrounding whitespace', () => {
  const compiled = compileRules([{ match: 'prefix', value: '  ALPHA  ', enabled: true }])
  assert.equal(sessionMatches(state.byId['alpha-1'], compiled), true)
})

test('title-less rows, directory fallbacks and blank rows never match', () => {
  const rules = compileRules([{ match: 'contains', value: 'workspace', enabled: true }])
  const untitled = { id: 'x', title: undefined, displayTitle: 'project workspace', blank: false }
  assert.equal(sessionMatches(untitled, rules), false)
  assert.equal(sessionLabel(untitled), 'project workspace')
  const blank = { id: 'y', title: 'workspace draft', displayTitle: 'workspace draft', blank: true }
  assert.equal(sessionMatches(blank, compileRules([{ match: 'prefix', value: 'workspace', enabled: true }])), false)
  assert.deepEqual(sessionTitles(untitled), [])
  assert.deepEqual(sessionTitles(blank), [])
})

test('rows with durable titles match', () => {
  const rules = compileRules([{ match: 'prefix', value: 'Alpha', enabled: true }])
  assert.equal(sessionMatches(state.byId['alpha-1'], rules), true)
})

test('fallback titles cover title-less rows without matching blank rows', () => {
  const rules = compileRules([{ match: 'prefix', value: 'Alpha', enabled: true }])
  const untitled = { id: 'alpha-x', title: undefined, displayTitle: 'project workspace', blank: false }
  assert.equal(sessionMatches(untitled, rules, 'Alpha release notes'), true)
  assert.equal(sessionMatches(untitled, rules), false)
  const blank = { id: 'blank', title: undefined, blank: true }
  assert.equal(sessionMatches(blank, rules, 'Alpha release notes'), false)
  const extra = { id: 'other', title: 'Other', displayTitle: 'Other', blank: false }
  const list = { ids: ['alpha-x', 'other'], byId: { 'alpha-x': untitled, other: extra }, phase: 'ready', projectionsBySession: {} }
  const filtered = filterListState(list, rules, id => (id === 'alpha-x' ? 'Alpha release notes' : undefined))
  assert.deepEqual(filtered.ids, ['other'])
  assert.equal(sessionLabel(untitled, 'Alpha release notes'), 'Alpha release notes')
})

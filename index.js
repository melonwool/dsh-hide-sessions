/**
 * dsh-session-filter — Host half.
 *
 * The Host half exists so the plugin row has a valid Node entry and so the
 * editable rule list is validated and exposed as profile configuration
 * (settings namespace = this row's entry id). Filtering itself runs in the
 * Client half, on the session list snapshot the sidebar occupant renders.
 */
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const name = 'dsh-session-filter'

/** The rule list starts empty; users add their own rules on the settings page. */
const DEFAULT_RULES = []

/**
 * Candidate resolution anchors for `@deepseek-ai/schemastery`.
 *
 * This plugin is a local directory linked into a profile, so Node resolves
 * bare imports from the directory's real path and cannot see the profile's
 * node_modules. The running DSH Web process also exports no DSH_* variables,
 * so the Harness anchors must be derived from argv and the standard home.
 * @returns require() anchors in decreasing reliability order.
 */
function schemasteryAnchors() {
  const anchors = []
  for (const key of ['DSH_PROFILE_DIR', 'DSH_INSTALL_DIR']) {
    const dir = process.env[key]
    if (dir) anchors.push(join(dir, 'package.json'))
  }
  // `process.argv[1]` is the `dsh` CLI entry (a bin symlink); its real path is
  // `<dsh-install>/lib/bin.js`, whose sibling node_modules carries Schemastery.
  try {
    if (process.argv[1]) anchors.push(realpathSync(process.argv[1]))
  } catch {
    // no CLI entry to anchor on
  }
  // Profile-local dependency, including the default Web profile when no
  // --profile argument was passed.
  const home = process.env.HOME || homedir()
  const argv = process.argv.slice(2)
  const profiles = new Set(['web'])
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--profile' && argv[index + 1]) profiles.add(argv[index + 1])
    else if (arg.startsWith('--profile=')) profiles.add(arg.slice('--profile='.length))
  }
  if (process.env.DSH_PROFILE) profiles.add(process.env.DSH_PROFILE)
  for (const profile of profiles) {
    anchors.push(join(home, '.dsh', 'profiles', profile, 'package.json'))
  }
  // The default home-level dependency, then a plain bare import.
  anchors.push(join(home, '.dsh', 'package.json'))
  return anchors
}

/**
 * Resolve schemastery against the running Harness anchors.
 * @returns the Schemastery default export, or null when it cannot be resolved.
 */
async function loadSchemastery() {
  for (const anchor of schemasteryAnchors()) {
    try {
      const requireFromAnchor = createRequire(anchor)
      const resolved = requireFromAnchor.resolve('@deepseek-ai/schemastery')
      return (await import(pathToFileURL(resolved).href)).default
    } catch {
      // try the next anchor
    }
  }
  try {
    return (await import('@deepseek-ai/schemastery')).default
  } catch {
    return null
  }
}

const Schema = await loadSchemastery()
if (Schema === null) {
  console.warn(
    '[dsh-session-filter] @deepseek-ai/schemastery is not resolvable here; the rule list has no Host schema '
    + 'and its settings form is unavailable.',
  )
}

const RULE_MATCH_MODES = ['prefix', 'contains', 'equals', 'suffix', 'regex']

/**
 * Row Config. `rules` is volatile so the settings bridge can live-edit it
 * without remounting the Host row.
 */
export const Config = Schema === null
  ? undefined
  : Schema.object({
    rules: Schema.array(Schema.object({
      match: Schema.union(RULE_MATCH_MODES).default('prefix'),
      value: Schema.string().default(''),
      enabled: Schema.boolean().default(true),
    })).default(DEFAULT_RULES).volatile(),
  })

/**
 * The Host half keeps no runtime state; the Client half reads the rule list
 * from configuration.
 */
export function apply() {}

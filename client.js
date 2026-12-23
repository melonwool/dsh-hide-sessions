/**
 * dsh-session-filter — Web client half.
 *
 * Registers:
 *   - a `plugins.bundle.config` page (keyed by the bundle package name) where
 *     the user edits the rule list;
 *   - a higher-priority wrapper for the active `sidebar.workspaces` occupant
 *     that filters the `useSessions` standard hook it receives.
 *
 * Filtering runs only on the snapshot handed to the sidebar occupant: session
 * data, archive state and running sessions are untouched.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-filter',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useState, useSyncExternalStore } = React

    const PACKAGE = 'dsh-session-filter'
    const ENTRY_ID = 'session-filter'
    const NS = 'sessionFilter'
    const MATCH_MODES = ['prefix', 'contains', 'equals', 'suffix', 'regex']
    const EMPTY_RULES = []

    const ZH = {
      title: '会话显示过滤',
      description: '按会话标题在侧边栏工作区隐藏会话（前缀 / 包含 / 完全等于 / 后缀 / 正则，不区分大小写）。只匹配带持久标题的会话，不影响“新会话”与未命名会话；不归档、不删除、不停止会话。',
      loading: '正在读取配置…',
      unavailable: '当前 profile 未提供该插件的配置命名空间，无法编辑规则。',
      notWritable: '当前配置为只读（可能被上层配置覆盖），无法保存。',
      rulesTitle: '规则',
      noRules: '还没有规则。点击“添加规则”创建第一条。',
      enabled: '启用',
      matchLabel: '匹配方式',
      valueLabel: '匹配内容',
      valuePlaceholder: '匹配内容，例如：release',
      remove: '删除',
      addRule: '添加规则',
      save: '保存',
      saving: '保存中…',
      discard: '撤销修改',
      saved: '已保存',
      saveRejected: '保存被拒绝：请检查规则格式或配置层级。',
      saveFailed: '保存失败：{message}',
      unsaved: '有未保存的更改',
      modePrefix: '前缀',
      modeContains: '包含',
      modeEquals: '完全等于',
      modeSuffix: '后缀',
      modeRegex: '正则',
      ruleEmpty: '启用的规则必须填写匹配内容。',
      ruleBadRegex: '正则表达式无效，请检查括号、转义和量词。',
      ariaEnabled: '启用第 {n} 条规则',
      ariaMatch: '第 {n} 条规则的匹配方式',
      ariaValue: '第 {n} 条规则的匹配内容',
      ariaRemove: '删除第 {n} 条规则',
      previewTitle: '匹配预览',
      matchedNone: '没有会话会被隐藏。',
      matchedCount: '当前将隐藏 {n} 个会话。',
      matchedDraft: '保存后将隐藏 {n} 个会话。',
      matchedSamples: '匹配到的会话：{titles}',
      listSeparator: '、',
      conflict: '配置已在其他地方更新；保存当前修改会覆盖最新配置。',
      sidebarIncompatible: '当前侧栏插件声明了子插槽，本插件无法在其外层挂载过滤；规则目前不会生效。请先安装并启用 dsh-better-workspace（或其他不声明子插槽的侧栏 occupant）。',
      sidebarAbsent: '未找到可挂载的侧栏会话列表；规则目前不会生效。',
      sidebarError: '挂载侧栏过滤失败；规则目前不会生效（详见浏览器控制台）。',
      helpTitle: '匹配说明',
      helpBody: '规则匹配会话的持久标题（即侧栏通常显示的标题）；未命名会话和“新会话”不会命中。任意一条启用的规则命中即隐藏。普通匹配不区分大小写并忽略首尾空格；正则保留原样、使用 i 标志编译。空内容或无效正则会显示错误且不会被应用。规则保存在当前 profile 的插件配置中。',
    }

    const EN = {
      title: 'Session visibility filter',
      description: 'Hide sessions in the sidebar workspace list by title rules (prefix, contains, equals, suffix, regex; case-insensitive). Only titled sessions match; the New Session and untitled rows are never hidden. Display only: no archiving, deletion, or stopping.',
      loading: 'Loading configuration…',
      unavailable: 'This profile does not expose a configuration namespace for the plugin, so its rules cannot be edited.',
      notWritable: 'Configuration is read-only here (possibly overridden by a higher layer), so rules cannot be saved.',
      rulesTitle: 'Rules',
      noRules: 'No rules yet. Choose “Add rule” to create the first one.',
      enabled: 'Enabled',
      matchLabel: 'Match mode',
      valueLabel: 'Match text',
      valuePlaceholder: 'Match text, e.g. release',
      remove: 'Remove',
      addRule: 'Add rule',
      save: 'Save',
      saving: 'Saving…',
      discard: 'Discard changes',
      saved: 'Saved',
      saveRejected: 'Save was rejected. Check the rule format or configuration layer.',
      saveFailed: 'Save failed: {message}',
      unsaved: 'Unsaved changes',
      modePrefix: 'Prefix',
      modeContains: 'Contains',
      modeEquals: 'Equals',
      modeSuffix: 'Suffix',
      modeRegex: 'Regex',
      ruleEmpty: 'An enabled rule needs match text.',
      ruleBadRegex: 'Invalid regular expression; check parentheses, escapes, and quantifiers.',
      ariaEnabled: 'Enable rule {n}',
      ariaMatch: 'Match mode for rule {n}',
      ariaValue: 'Match text for rule {n}',
      ariaRemove: 'Remove rule {n}',
      previewTitle: 'Match preview',
      matchedNone: 'No session would be hidden.',
      matchedCount: 'Hiding {n} session(s) now.',
      matchedDraft: 'Saving will hide {n} session(s).',
      matchedSamples: 'Matched sessions: {titles}',
      listSeparator: ', ',
      conflict: 'The configuration changed elsewhere; saving these edits will overwrite the latest configuration.',
      sidebarIncompatible: 'The current sidebar plugin declares child slots, so this plugin cannot wrap it; the rules are not taking effect. Install and enable dsh-better-workspace (or another sidebar occupant without child slots).',
      sidebarAbsent: 'No sidebar session list is available to attach to; the rules are not taking effect.',
      sidebarError: 'Attaching the sidebar filter failed; the rules are not taking effect (see the browser console).',
      helpTitle: 'How matching works',
      helpBody: 'Rules match a session’s durable title (the title the sidebar normally shows); untitled rows and the New Session row never match. Any enabled matching rule hides the session. Plain modes compare case-insensitively and ignore surrounding whitespace; regex rules keep their text and compile with the i flag. Empty text and invalid regexes are flagged and not applied. Rules persist in this profile’s plugin configuration.',
    }

    /** Keep a rule list JSON-shaped, dropping unknown fields. */
    function normalizeRules(input) {
      if (!Array.isArray(input)) return []
      const out = []
      for (const raw of input) {
        const rule = raw !== null && typeof raw === 'object' ? raw : {}
        out.push({
          match: MATCH_MODES.includes(rule.match) ? rule.match : 'prefix',
          value: typeof rule.value === 'string' ? rule.value : '',
          enabled: rule.enabled !== false,
        })
      }
      return out
    }

    /** Compile the enabled rules; empty text and invalid regexes are skipped. */
    function compileRules(input) {
      const compiled = []
      for (const rule of normalizeRules(input)) {
        if (!rule.enabled) continue
        if (rule.value.trim() === '') continue
        if (rule.match === 'regex') {
          try {
            compiled.push({ match: 'regex', value: rule.value, regex: new RegExp(rule.value, 'i') })
          } catch {
            // invalid regex: the settings page reports it and no rule is applied
          }
          continue
        }
        compiled.push({ match: rule.match, value: rule.value.trim() })
      }
      return compiled
    }

    function ruleMatches(title, rule) {
      if (rule.match === 'regex') return rule.regex.test(title)
      const candidate = title.toLowerCase()
      const pattern = rule.value.toLowerCase()
      switch (rule.match) {
        case 'prefix': return candidate.startsWith(pattern)
        case 'contains': return candidate.includes(pattern)
        case 'equals': return candidate === pattern
        case 'suffix': return candidate.endsWith(pattern)
        default: return false
      }
    }

    /**
     * Title a session is matched under: only the durable title, as the sidebar
     * shows it. Blank rows and rows without a title (shown as "New Session" /
     * "Untitled") never match the directory-name fallback.
     */
    function sessionTitles(session) {
      if (session === null || typeof session !== 'object') return []
      if (session.blank === true) return []
      if (typeof session.title === 'string' && session.title !== '') return [session.title]
      return []
    }

    function sessionTitlesWithFallback(session, fallbackTitle) {
      const titles = sessionTitles(session)
      if (titles.length > 0) return titles
      if (session === null || typeof session !== 'object' || session.blank === true) return []
      return typeof fallbackTitle === 'string' && fallbackTitle !== '' ? [fallbackTitle] : []
    }

    function sessionMatches(session, compiledRules, fallbackTitle) {
      if (compiledRules.length === 0) return false
      const titles = sessionTitlesWithFallback(session, fallbackTitle)
      if (titles.length === 0) return false
      return compiledRules.some(rule => titles.some(title => ruleMatches(title, rule)))
    }

    /** Return a new list state without the matching sessions; identity is kept when nothing matches. */
    function filterListState(state, compiledRules, fallbackTitleOf) {
      if (compiledRules.length === 0 || state === null || typeof state !== 'object'
        || !Array.isArray(state.ids) || state.byId === null || typeof state.byId !== 'object') {
        return state
      }
      const hidden = new Set()
      for (const id of state.ids) {
        const fallback = typeof fallbackTitleOf === 'function' ? fallbackTitleOf(id) : undefined
        if (sessionMatches(state.byId[id], compiledRules, fallback)) hidden.add(id)
      }
      if (hidden.size === 0) return state
      const byId = {}
      const ids = []
      for (const id of state.ids) {
        if (hidden.has(id)) continue
        ids.push(id)
        byId[id] = state.byId[id]
      }
      return { ...state, ids, byId }
    }

    function sessionLabel(session, fallbackTitle) {
      if (session === null || typeof session !== 'object') return ''
      if (typeof session.title === 'string' && session.title !== '') return session.title
      if (typeof fallbackTitle === 'string' && fallbackTitle !== '') return fallbackTitle
      if (typeof session.displayTitle === 'string' && session.displayTitle !== '') return session.displayTitle
      return typeof session.id === 'string' ? session.id : ''
    }

    /*
     * Cold list rows can lack a title while the session log already carries a
     * durable title (source: fallback). Opening the session materializes the
     * title in the summary; on a later refresh the cold row may be title-less
     * again. Keep titles seen in this browser and recover missing ones with a
     * read-only projection request so rules can match without opening rows.
     */
    const TITLE_CACHE_KEY = 'dsh-session-filter.titles.v1'
    const TITLE_CACHE_LIMIT = 1000
    const PROJECTION_REQUEST_LIMIT = 50
    const titleCache = new Map()
    const projectionRequested = new Set()
    try {
      const storage = typeof window !== 'undefined' ? window.localStorage : undefined
      const raw = storage && typeof storage.getItem === 'function' ? storage.getItem(TITLE_CACHE_KEY) : null
      if (typeof raw === 'string' && raw !== '') {
        const parsed = JSON.parse(raw)
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
          for (const [id, title] of Object.entries(parsed)) {
            if (typeof id === 'string' && id !== '' && typeof title === 'string' && title !== '') {
              titleCache.set(id, title)
            }
          }
        }
      }
    } catch {
      // storage unavailable or malformed: start with an empty cache
    }
    function persistTitleCache() {
      try {
        const storage = typeof window !== 'undefined' ? window.localStorage : undefined
        if (storage && typeof storage.setItem === 'function') {
          storage.setItem(TITLE_CACHE_KEY, JSON.stringify(Object.fromEntries(titleCache)))
        }
      } catch {
        // storage unavailable: the in-memory cache still serves this page
      }
    }
    function rememberTitle(id, title) {
      if (typeof id !== 'string' || id === '' || typeof title !== 'string' || title === '') return
      if (titleCache.get(id) === title) return
      titleCache.delete(id)
      titleCache.set(id, title)
      while (titleCache.size > TITLE_CACHE_LIMIT) {
        const oldest = titleCache.keys().next().value
        titleCache.delete(oldest)
      }
      persistTitleCache()
    }
    function rememberTitlesFromState(state) {
      if (state === null || typeof state !== 'object' || state.byId === null || typeof state.byId !== 'object') return
      const ids = Array.isArray(state.ids) ? state.ids : Object.keys(state.byId)
      for (const id of ids) {
        const summary = state.byId[id]
        if (summary && summary.blank !== true && typeof summary.title === 'string' && summary.title !== '') {
          rememberTitle(id, summary.title)
        }
      }
    }

    /** Observable mount state of the sidebar wrapper, shown on the settings page. */
    let sidebarStatus = { state: 'unknown' }
    const sidebarStatusListeners = new Set()
    function publishSidebarStatus(state) {
      if (sidebarStatus.state === state) return
      sidebarStatus = { state }
      for (const listener of [...sidebarStatusListeners]) {
        try {
          listener()
        } catch {
          // a status subscriber must not break the wrapper sync
        }
      }
    }
    function subscribeSidebarStatus(listener) {
      sidebarStatusListeners.add(listener)
      return () => { sidebarStatusListeners.delete(listener) }
    }
    function getSidebarStatus() {
      return sidebarStatus
    }

    function useNoSessionsList() {
      return undefined
    }

    const STYLES = `
.dsh-sf-page{display:flex;flex-direction:column;gap:14px;max-width:760px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;padding-bottom:24px}
.dsh-sf-head{display:flex;flex-direction:column;gap:4px}
.dsh-sf-title{margin:0;font-size:18px;font-weight:600;line-height:26px}
.dsh-sf-desc{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}
.dsh-sf-card{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1);padding:12px;display:flex;flex-direction:column;gap:10px}
.dsh-sf-card-title{font-size:14px;font-weight:500;line-height:20px}
.dsh-sf-rule-block{display:flex;flex-direction:column;gap:4px}
.dsh-sf-rule{display:grid;grid-template-columns:auto minmax(96px,120px) minmax(0,1fr) auto;align-items:center;gap:8px}
.dsh-sf-toggle{display:inline-flex;align-items:center;gap:4px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;white-space:nowrap;cursor:pointer}
.dsh-sf-rule input[type=checkbox]{width:16px;height:16px;accent-color:var(--dsw-alias-brand-primary);cursor:pointer;margin:0}
.dsh-sf-select,.dsh-sf-input{box-sizing:border-box;width:100%;height:32px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;padding:0 8px;outline:none}
.dsh-sf-select:focus-visible,.dsh-sf-input:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-1px}
.dsh-sf-input[aria-invalid=true]{border-color:var(--dsw-alias-state-error-primary)}
.dsh-sf-btn{box-sizing:border-box;height:30px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:18px;cursor:pointer;white-space:nowrap}
.dsh-sf-btn:disabled{opacity:.5;cursor:default}
.dsh-sf-btn-primary{border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary);font-weight:500}
.dsh-sf-btn-danger{color:var(--dsw-alias-label-secondary)}
@media (hover:hover){.dsh-sf-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-sf-btn:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}
.dsh-sf-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.dsh-sf-spacer{flex:1}
.dsh-sf-empty,.dsh-sf-meta,.dsh-sf-samples{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:18px;overflow-wrap:anywhere}
.dsh-sf-samples{color:var(--dsw-alias-label-tertiary)}
.dsh-sf-dirty{color:var(--dsw-alias-state-warn-label,var(--dsw-alias-state-warn-primary));font-size:12px}
.dsh-sf-warning{margin:0;color:var(--dsw-alias-state-warn-label,var(--dsw-alias-state-warn-primary));font-size:12.5px;line-height:18px;overflow-wrap:anywhere}
.dsh-sf-error{margin:0;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px}
.dsh-sf-message{margin:0;font-size:12.5px;line-height:18px}
.dsh-sf-message[data-tone=success]{color:var(--dsw-alias-state-success-primary)}
.dsh-sf-message[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.dsh-sf-help{color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:18px}
.dsh-sf-help summary{cursor:pointer;color:var(--dsw-alias-label-secondary)}
.dsh-sf-help p{margin:6px 0 0}
@media (pointer:coarse){.dsh-sf-input,.dsh-sf-select{font-size:16px}}
`

    /**
     * Build the wrapper component for one sidebar occupant. The wrapper passes
     * every prop through unchanged except `useSessions`, which returns the list
     * with sessions matched by the current saved rules removed.
     */
    function createOccupant(originalComponent, form, sessionsService) {
      const subscribe = (listener) => form.subscribe(listener)
      const getSnapshot = () => form.getSnapshot()

      function SessionFilterOccupant(props) {
        const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
        const rawRules = snap !== null && snap !== undefined && snap.status === 'ready'
          && snap.value !== null && snap.value !== undefined && Array.isArray(snap.value.rules)
          ? snap.value.rules
          : EMPTY_RULES
        const rulesKey = JSON.stringify(normalizeRules(rawRules))
        const compiled = useMemo(() => compileRules(rawRules), [rulesKey])
        const originalUseSessions = props.useSessions
        const useRawSessions = typeof originalUseSessions === 'function' ? originalUseSessions : useNoSessionsList
        const rawState = useRawSessions(s => s)
        useEffect(() => {
          if (rawState === null || rawState === undefined) return
          rememberTitlesFromState(rawState)
          if (compiled.length === 0 || projectionRequested.size >= PROJECTION_REQUEST_LIMIT) return
          if (!sessionsService || typeof sessionsService.refreshProjections !== 'function') return
          const ids = Array.isArray(rawState.ids) ? rawState.ids : []
          for (const id of ids) {
            if (projectionRequested.size >= PROJECTION_REQUEST_LIMIT) break
            const summary = rawState.byId ? rawState.byId[id] : undefined
            if (!summary || summary.blank === true) continue
            if (typeof summary.title === 'string' && summary.title !== '') continue
            if (titleCache.has(id) || projectionRequested.has(id)) continue
            projectionRequested.add(id)
            Promise.resolve(sessionsService.refreshProjections(id)).catch(() => {})
          }
        }, [rawState, compiled, sessionsService])
        const useFilteredSessions = useMemo(() => {
          if (typeof originalUseSessions !== 'function') return originalUseSessions
          if (compiled.length === 0) return originalUseSessions
          let lastState
          let lastFiltered
          return function useFilteredSessionList(selector, equal) {
            return originalUseSessions((state) => {
              if (state !== lastState) {
                lastState = state
                lastFiltered = filterListState(state, compiled, id => titleCache.get(id))
              }
              return typeof selector === 'function' ? selector(lastFiltered) : lastFiltered
            }, equal)
          }
        }, [originalUseSessions, compiled])
        return h(originalComponent, { ...props, useSessions: useFilteredSessions })
      }
      SessionFilterOccupant.displayName = 'SessionFilterOccupant'
      return SessionFilterOccupant
    }

    /**
     * Keep the highest-priority non-own `sidebar.workspaces` occupant wrapped.
     * Re-wraps when the winning occupant changes (plugin reload, disabling the
     * sidebar plugin, another wrapper arriving).
     */
    function installSidebarWrap(ctx, form, sessionsService) {
      const ownComponents = new WeakSet()
      const warned = new WeakSet()
      let currentTarget = null
      let disposeEntry = null

      const disposeCurrent = () => {
        currentTarget = null
        if (disposeEntry !== null) {
          const dispose = disposeEntry
          disposeEntry = null
          try {
            dispose()
          } catch (error) {
            console.warn('[dsh-session-filter] failed to dispose the sidebar wrapper:', error)
          }
        }
      }

      const sync = () => {
        const entries = ctx.slots.entries('sidebar.workspaces') || []
        const others = entries
          .filter(entry => entry.component !== null && entry.component !== undefined
            && (typeof entry.component === 'function' || typeof entry.component === 'object')
            && !ownComponents.has(entry.component))
          .sort((left, right) => (left.options?.priority ?? 0) - (right.options?.priority ?? 0))
        const target = others[0]
        if (target === undefined) {
          disposeCurrent()
          publishSidebarStatus('absent')
          return
        }
        // The shipped WorkspaceBrowser declares the child slots of this seat.
        // A wrapper has no authorized renderSlot binding for them and may not
        // re-declare them, so wrapping that occupant would crash it.
        const children = target.children
        if (children !== undefined && children !== null && Object.keys(children).length > 0) {
          disposeCurrent()
          publishSidebarStatus('incompatible')
          if (!warned.has(target)) {
            warned.add(target)
            console.warn(
              '[dsh-session-filter] the active sidebar.workspaces occupant declares child slots; '
              + 'session filtering cannot wrap it and stays inactive. Install and enable dsh-better-workspace.',
            )
          }
          return
        }
        if (target === currentTarget && disposeEntry !== null) return
        disposeCurrent()
        const wrapper = createOccupant(target.component, form, sessionsService)
        ownComponents.add(wrapper)
        const priorities = others.map(entry => (typeof entry.options?.priority === 'number' ? entry.options.priority : 0))
        const lowestPriority = Math.min(...priorities)
        const options = {
          name: 'sidebar.workspaces',
          priority: lowestPriority - 1,
          registrant: 'dsh-session-filter',
        }
        if (target.locale !== undefined) options.locale = target.locale
        if (target.store !== undefined) options.store = target.store
        if (typeof target.inject === 'function') options.inject = target.inject
        try {
          disposeEntry = ctx.slots.register(options, wrapper)
          currentTarget = target
          publishSidebarStatus('wrapped')
        } catch (error) {
          disposeEntry = null
          currentTarget = null
          publishSidebarStatus('error')
          throw error
        }
      }

      const onChange = () => {
        try {
          sync()
        } catch (error) {
          console.warn('[dsh-session-filter] sidebar wrapper sync failed:', error)
        }
      }

      const off = ctx.slots.subscribe('sidebar.workspaces', onChange)
      onChange()
      return () => {
        off()
        disposeCurrent()
        publishSidebarStatus('unknown')
      }
    }

    function createConfigPage(tFallback, form) {
      const subscribeForm = (listener) => form.subscribe(listener)
      const getFormSnapshot = () => form.getSnapshot()
      return function SessionFilterConfigPage(props) {
        const t = typeof props.t === 'function' ? props.t : tFallback
        const snap = useSyncExternalStore(subscribeForm, getFormSnapshot, getFormSnapshot)
        const ready = snap !== null && snap !== undefined && snap.status === 'ready'
        const value = ready ? snap.value : undefined
        const rawRules = value !== null && value !== undefined && Array.isArray(value.rules) ? value.rules : EMPTY_RULES
        const saved = useMemo(() => normalizeRules(rawRules), [rawRules])
        const savedKey = JSON.stringify(saved)
        // null means "no local edits": the page then follows the saved rules
        // directly, so a loading -> ready transition never shows a stale draft.
        const [draft, setDraft] = useState(null)
        const [saving, setSaving] = useState(false)
        const [message, setMessage] = useState(null)
        const sessionsState = props.useSessions(s => s)
        const workspacesState = props.useWorkspaces(s => s)
        const sidebarState = useSyncExternalStore(subscribeSidebarStatus, getSidebarStatus, getSidebarStatus)

        const activeRules = draft === null ? saved : draft.rules
        const activeKey = JSON.stringify(activeRules)
        const dirty = draft !== null && activeKey !== savedKey
        const conflict = draft !== null && draft.baseKey !== savedKey && activeKey !== savedKey
        const writable = ready && snap.writable === true
        const editing = writable && !saving

        const previewCompiled = useMemo(() => compileRules(activeRules), [activeKey])
        const matchedIds = useMemo(() => {
          if (previewCompiled.length === 0 || sessionsState === null || typeof sessionsState !== 'object'
            || !Array.isArray(sessionsState.ids) || sessionsState.byId === null || typeof sessionsState.byId !== 'object') {
            return []
          }
          const archived = new Set(
            Array.isArray(workspacesState?.archivedSessionIds) ? workspacesState.archivedSessionIds : [],
          )
          return sessionsState.ids.filter(
            id => !archived.has(id) && sessionMatches(sessionsState.byId[id], previewCompiled, titleCache.get(id)),
          )
        }, [sessionsState, workspacesState, previewCompiled])

        const issues = useMemo(() => {
          const map = new Map()
          activeRules.forEach((rule, index) => {
            if (!rule.enabled) return
            if (rule.value.trim() === '') {
              map.set(index, t('ruleEmpty'))
              return
            }
            if (rule.match === 'regex') {
              try {
                new RegExp(rule.value, 'i')
              } catch {
                map.set(index, t('ruleBadRegex'))
              }
            }
          })
          return map
        }, [activeKey, t])

        const updateRule = (index, patch) => {
          if (!editing) return
          setDraft(prev => {
            const base = prev === null ? saved : prev.rules
            const baseKey = prev === null ? savedKey : prev.baseKey
            return { rules: base.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)), baseKey }
          })
          setMessage(null)
        }
        const addRule = () => {
          if (!editing) return
          setDraft(prev => {
            const base = prev === null ? saved : prev.rules
            const baseKey = prev === null ? savedKey : prev.baseKey
            return { rules: [...base, { match: 'prefix', value: '', enabled: true }], baseKey }
          })
          setMessage(null)
        }
        const removeRule = (index) => {
          if (!editing) return
          setDraft(prev => {
            const base = prev === null ? saved : prev.rules
            const baseKey = prev === null ? savedKey : prev.baseKey
            return { rules: base.filter((_, i) => i !== index), baseKey }
          })
          setMessage(null)
        }
        const discard = () => {
          if (!editing) return
          setDraft(null)
          setMessage(null)
        }
        const save = async () => {
          if (!editing || issues.size > 0 || !dirty) return
          const submitted = activeRules.map(rule => ({
            match: rule.match,
            value: rule.match === 'regex' ? rule.value : rule.value.trim(),
            enabled: rule.enabled === true,
          }))
          setSaving(true)
          setMessage(null)
          try {
            const accepted = await form.set('rules', submitted)
            if (accepted) {
              setDraft(null)
              setMessage({ tone: 'success', text: t('saved') })
            } else {
              setMessage({ tone: 'error', text: t('saveRejected') })
            }
          } catch (error) {
            setMessage({
              tone: 'error',
              text: t('saveFailed', { message: error && error.message ? error.message : String(error) }),
            })
          } finally {
            setSaving(false)
          }
        }

        let statusLine = null
        if (!ready) {
          statusLine = h('p', { className: 'dsh-sf-meta', role: 'status' },
            t(snap !== null && snap !== undefined && snap.status === 'unavailable' ? 'unavailable' : 'loading'))
        } else if (!writable) {
          statusLine = h('p', { className: 'dsh-sf-meta', role: 'status' }, t('notWritable'))
        }
        let sidebarWarning = null
        if (sidebarState.state === 'incompatible') sidebarWarning = t('sidebarIncompatible')
        else if (sidebarState.state === 'absent') sidebarWarning = t('sidebarAbsent')
        else if (sidebarState.state === 'error') sidebarWarning = t('sidebarError')

        if (!ready) {
          return h('section', { className: 'dsh-sf-page', 'data-dsh-plugin': PACKAGE },
            h('style', null, STYLES),
            h('header', { className: 'dsh-sf-head' },
              h('h2', { className: 'dsh-sf-title' }, t('title')),
              h('p', { className: 'dsh-sf-desc' }, t('description'))),
            statusLine)
        }

        return h('section', { className: 'dsh-sf-page', 'data-dsh-plugin': PACKAGE },
          h('style', null, STYLES),
          h('header', { className: 'dsh-sf-head' },
            h('h2', { className: 'dsh-sf-title' }, t('title')),
            h('p', { className: 'dsh-sf-desc' }, t('description'))),
          statusLine,
          sidebarWarning !== null
            ? h('p', { className: 'dsh-sf-warning', role: 'status' }, sidebarWarning)
            : null,
          h('div', { className: 'dsh-sf-card' },
            h('div', { className: 'dsh-sf-card-title' }, t('rulesTitle')),
            activeRules.length === 0
              ? h('p', { className: 'dsh-sf-empty' }, t('noRules'))
              : activeRules.map((rule, index) => h('div', { className: 'dsh-sf-rule-block', key: index },
                h('div', { className: 'dsh-sf-rule' },
                  h('label', { className: 'dsh-sf-toggle' },
                    h('input', {
                      type: 'checkbox',
                      checked: rule.enabled === true,
                      disabled: !editing,
                      'aria-label': t('ariaEnabled', { n: index + 1 }),
                      onChange: (event) => updateRule(index, { enabled: event.target.checked }),
                    }),
                    h('span', null, t('enabled'))),
                  h('select', {
                    className: 'dsh-sf-select',
                    value: rule.match,
                    disabled: !editing,
                    'aria-label': t('ariaMatch', { n: index + 1 }),
                    onChange: (event) => updateRule(index, { match: event.target.value }),
                  }, MATCH_MODES.map(mode => h('option', { key: mode, value: mode }, t('mode' + mode.charAt(0).toUpperCase() + mode.slice(1))))),
                  h('input', {
                    className: 'dsh-sf-input',
                    type: 'text',
                    value: rule.value,
                    placeholder: t('valuePlaceholder'),
                    disabled: !editing,
                    'aria-label': t('ariaValue', { n: index + 1 }),
                    'aria-invalid': issues.has(index) ? 'true' : undefined,
                    onChange: (event) => updateRule(index, { value: event.target.value }),
                  }),
                  h('button', {
                    type: 'button',
                    className: 'dsh-sf-btn dsh-sf-btn-danger',
                    disabled: !editing,
                    'aria-label': t('ariaRemove', { n: index + 1 }),
                    onClick: () => removeRule(index),
                  }, t('remove'))),
                issues.has(index) ? h('p', { className: 'dsh-sf-error', role: 'alert' }, issues.get(index)) : null)),
            h('div', { className: 'dsh-sf-actions' },
              h('button', { type: 'button', className: 'dsh-sf-btn', disabled: !editing, onClick: addRule }, t('addRule')),
              h('span', { className: 'dsh-sf-spacer' }),
              dirty ? h('span', { className: 'dsh-sf-dirty' }, t('unsaved')) : null,
              h('button', { type: 'button', className: 'dsh-sf-btn', disabled: !editing || !dirty, onClick: discard }, t('discard')),
              h('button', {
                type: 'button',
                className: 'dsh-sf-btn dsh-sf-btn-primary',
                disabled: !editing || !dirty || issues.size > 0,
                onClick: save,
              }, saving ? t('saving') : t('save'))),
            message !== null
              ? h('p', {
                className: 'dsh-sf-message',
                'data-tone': message.tone,
                role: message.tone === 'error' ? 'alert' : 'status',
              }, message.text)
              : null,
            conflict
              ? h('p', { className: 'dsh-sf-warning', role: 'status' }, t('conflict'))
              : null),
          h('div', { className: 'dsh-sf-card' },
            h('div', { className: 'dsh-sf-card-title' }, t('previewTitle')),
            h('p', { className: 'dsh-sf-meta' },
              matchedIds.length === 0
                ? t('matchedNone')
                : dirty
                  ? t('matchedDraft', { n: matchedIds.length })
                  : t('matchedCount', { n: matchedIds.length })),
            matchedIds.length > 0
              ? h('p', { className: 'dsh-sf-samples' }, t('matchedSamples', {
                titles: matchedIds.slice(0, 5)
                  .map(id => sessionLabel(sessionsState.byId[id], titleCache.get(id)))
                  .join(t('listSeparator')),
              }))
              : null),
          h('details', { className: 'dsh-sf-help' },
            h('summary', null, t('helpTitle')),
            h('p', null, t('helpBody'))))
      }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-session-filter: locale')
      const form = ctx.configForms.get(ENTRY_ID)
      const fallbackT = ctx.locale.bind(NS)

      const ConfigPage = createConfigPage(fallbackT, form)
      ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: PACKAGE,
        locale: NS,
      }, ConfigPage))

      ctx.slots.inject('sidebar.workspaces', () => installSidebarWrap(ctx, form, ctx.sessions))
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'sessions'],
      apply,
      _internals: {
        normalizeRules,
        compileRules,
        ruleMatches,
        sessionTitles,
        sessionMatches,
        filterListState,
        sessionLabel,
      },
    }
  },
})

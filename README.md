# dsh-hide-sessions

Hide sessions in the DeepSeek Harness (DSH) Web sidebar workspace list by editable title rules.

## Features

- Add, edit, enable/disable and remove any number of rules.
- Match by **prefix**, **contains**, **equals**, **suffix**, or **regular expression**.
- Preview which visible, unarchived sessions the saved or draft rules match before saving.
- Rules persist in the profile's plugin configuration and apply live to every connected browser.
- Display-only: sessions stay in storage, keep running, and remain available to other entry points; archive state, pins and schedules are untouched.

## Requirements

- DSH Web profile.
- An enabled `sidebar.workspaces` occupant that declares no child slots. The supported occupant is [`dsh-better-workspace`](https://github.com/KannaKuron/dsh-better-workspace); it is declared as a peer dependency and must be installed and enabled in the same profile.
- The shipped `WorkspaceBrowser` declares child slots, so it cannot be wrapped. Without a compatible occupant the filter stays inactive and the plugin page shows a warning.

Installing this plugin does not enable `dsh-better-workspace` automatically. Install and enable it first:

```sh
dsh plugin --profile <profile> add dsh-better-workspace
dsh plugin --profile <profile> add dsh-hide-sessions
```

## Install

From a local checkout or directory:

```sh
dsh plugin --profile <profile> add /absolute/path/to/dsh-hide-sessions
```

Or install from the repository URL through **Plugins → Add plugin**. Requires DSH `>= 0.3.0-rc.1` (tested on `0.3.0-rc.2`).

## Configure

Open the **Plugins** panel, select **dsh-hide-sessions**, and edit the rule list in the **隐藏会话 / Hide sessions** card. The plugin ships with no rules; add your own, then click **Save**.

Rule modes:

- **Prefix** — title starts with the text
- **Contains** — title contains the text
- **Equals** — title equals the text
- **Suffix** — title ends with the text
- **Regex** — JavaScript regular expression, compiled with the `i` flag

Rules match the session's durable title, which is the title the sidebar normally shows. Rows without a title (untitled / New Session) and blank rows are never matched; directory-name fallbacks are not used. Plain modes are case-insensitive and ignore surrounding whitespace; regex text is kept as written. Any enabled matching rule hides the session. Empty text is flagged and ignored; invalid regular expressions are flagged and not applied.

A cold list row can lack a title while the session log already carries one (for example a fallback title). In that window the sidebar shows the row as untitled. The plugin remembers titles it has seen in this browser (localStorage, keyed by session id) and, when rules are active, asks the Host for a read-only projection refresh of title-less non-blank rows. Sessions whose title matches a rule are then hidden without opening them, and stay hidden after a refresh once their title has been learned.

## How it works

The client plugin wraps the active `sidebar.workspaces` occupant with a lower-priority registration (the same composition pattern used by other DSH UI plugins), forwards every prop and injected face, and overrides only the `useSessions` standard hook it passes down. The returned session list snapshot has matching sessions removed from `ids` and `byId`; the host, session logs and running agents are not changed.

The wrapper works with occupants that do not declare child slots on this seat — currently `dsh-better-workspace`. The shipped `WorkspaceBrowser` declares those child slots, so if a slot-declaring occupant is active the filter cannot attach; the settings page shows a warning and stays inactive rather than crashing the sidebar. Because the list snapshot is shared with the sidebar plugin, code in that plugin which expects every host session to have a summary (for example better-workspace's legacy group migration or title cache refresh) will not see hidden sessions.

## Notes

- Renamed from `dsh-session-filter` 1.x. The new package is `dsh-hide-sessions`; the Host row id and configuration key changed from `session-filter` to `hide-sessions`, so existing rule lists need to be re-entered or migrated in the profile configuration.
- The Host row loads in any profile that enables the bundle; the client half is `platform: web`, so filtering and the settings page exist only in the Web client.
- Content-search results produced by a sidebar plugin's own search path are not re-filtered here; the normal workspace list and title search follow the wrapped list hook.
- No telemetry, network requests, credentials or build scripts.

## License

MIT

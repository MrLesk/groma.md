---
id: TASK-732
title: Show scanner warnings and Plugins only on maps that run scanners
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:45Z'
updated_date: '2026-12-15T22:59:30Z'
field_updated_at:
  status: '2026-12-15T22:47:48.192Z'
  assignee: '2026-12-15T22:35:51.911Z'
  content: '2026-12-15T22:59:30.190Z'
labels: []
dependencies: []
references:
  - web-server
  - browser-data
  - display-settings
modified_files:
  - src/viewers/web/payload.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/data.ts
  - test-bun/web-workspace.test.ts
  - docs/viewers/web/index.md
  - docs/scanners/setup.md
type: bug
ordinal: 765000
workflow_history:
  - at: '2026-12-15T22:31:45Z'
    status: To Do
  - at: '2026-12-15T22:35:51Z'
    from: To Do
    status: In Progress
  - at: '2026-12-15T22:47:47Z'
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
  - at: '2026-12-15T22:47:48Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Anyone who opens groma web on a repository that mounts other projects sees an amber "Scanning needs attention" triangle on the combined map, also inside Backlog.md's Architecture page. Clicking it, or Settings then Plugins, opens a dialog that says "Could not load plugins: SyntaxError: Unexpected token '<'". The combined map runs no scanners; each mounted project scans on its own map. The page still asks for plugin settings and reads the map page it gets back as an error. The warning is false and makes a healthy workspace look broken.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A combined map, at a superproject root or at a nested superproject, shows no scanning warning, no Plugins entry and no Set up scanners action, and its page makes no failing plugin request.
- [x] #2 Settings on a standalone combined map still offers Theme; in the Backlog embed, where Theme is hidden, a combined map shows no Settings button.
- [x] #3 A single project's map, including a mounted project opened from the project switcher, keeps its scanning warning, Plugins dialog and live plugin updates.
- [x] #4 Read-only and exported maps behave as before.
- [x] #5 The web viewer documentation says that scanner state and plugins are managed on each project's own map.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Acceptance criteria have objective verification evidence.
- [x] #2 Relevant checks pass and changes remain task-scoped.
- [x] #3 Public contracts or documentation are updated when behavior changes.
- [x] #4 Implementation Plan reflects the final approach; correction history and verification are recorded in Implementation Notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. The web server states in the live delivery whether the map has plugin settings: true exactly when the map session runs a scanner session (map-session.ts). A combined map (superproject root or nested superproject) and a read-only map have none.
2. The browser data source offers readPluginSettings and changePluginSettings only when the delivery says so (data.ts). The existing gate in settings/control.ts then hides the scanning warning, the Plugins entry and Set up scanners, and makes no plugin request. In the Backlog embed the existing CSS rule hides Settings when Plugins is hidden.
3. Document in docs/viewers/web/index.md that scanner state and plugins are managed on each project's own map; point the Plugins entry in docs/scanners/setup.md to a project's own map.
4. Test (web-workspace.test.ts): one flow test that starts groma web on a superproject with a nested superproject and a leaf, reads each page's boot payload and builds the data source. Rule: task AC 1 and 3. Wrong result caught: a combined map's data source offers plugin settings, so its page asks /plugin-settings, gets the HTML page back and shows a false warning. Gap: no test covers plugin settings on a superproject; scanner-update.test.ts only reads /plugin-settings on a single project. Smallest check: / and /projects/commerce/ offer no plugin settings, /projects/first/ does.
5. Verify in the browser on a playground copy: standalone root, nested superproject with embed=backlog, a leaf project, and that no /plugin-settings request is made on combined maps.
6. bun run check, codehygiene on changed lines, commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation: the live delivery now carries pluginSettings, set by map-session.ts from the same condition that registers the /plugin-settings routes (scannerSession !== undefined). data.ts splits the plugin functions out of liveWriters into livePluginSettings and offers them only when the delivery says so. settings/control.ts and the Backlog embed CSS rule in atoms/chrome.ts needed no change: without plugin functions they already hide the warning, Plugins, Set up scanners and, in the embed, the Settings button. No new 404 for /plugin-settings on combined maps: the page no longer asks.

Verification:
- Regression test "combined superproject maps offer no plugin settings, while a mounted project map keeps them" (test-bun/web-workspace.test.ts) fails before the fix (Expected false, Received true at /) and passes after.
- Browser on a scratch copy of the playground (groma web --no-scan from this worktree): / shows no warning, Plugins hidden, Settings with Theme only, no plugin-settings request; /?embed=backlog and /projects/commerce/?embed=backlog show no warning and no Settings button, no plugin-settings request; /projects/storefront-web/?embed=backlog keeps Settings and Plugins, requests plugin-settings and the dialog lists the installed scanners.
- Standalone single project (groma web in storefront-web copy): delivery pluginSettings true, GET /plugin-settings answers 200 JSON.
- groma scanner setup --no-interactive runs at a superproject root (docs claim).
- bun run check passed twice (after the change and after review fixes): Biome, scrollbar lint, types, Node 29 pass, Bun 1004 pass 0 fail.
- codehygiene: one dense_line in the new test helper, split; clean after.

Not verified live: a leaf map with a real scanning problem (its warning path is unchanged and covered by the existing scannerWarning model tests); a read-only map in the browser (same gate as before by construction).

Review correction (cold review): renamed the delivery flag pluginSettings to hasPluginSettings in payload.ts, map-session.ts and data.ts, so it no longer reads like the PluginSettings state object; added a one-line comment on WebDataSource that the two plugin settings functions are present only when the server runs the project's scanners; deleted "Settings is always available in live web." from docs/scanners/setup.md, which was wrong for a combined map in the Backlog embed. bun run check passed again (Node 29 pass, Bun 1004 pass 0 fail); codehygiene clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Combined superproject maps (root and nested) no longer show a false "Scanning needs attention" warning, a failing Plugins entry or Set up scanners. The server now states in the live delivery whether the map has plugin settings (exactly when it runs a scanner session), and the browser data source offers plugin functions only then; the existing settings gate hides the rest, including the Settings button in the Backlog embed. Single project maps, mounted or standalone, keep Plugins, the warning and live updates; read-only and exported maps are unchanged. Docs say scanner state and plugins are managed on each project's own map, and the root's own scanners with groma scanner setup. Verified by a regression test, browser checks on a playground copy (standalone and embed=backlog) and bun run check.
<!-- SECTION:FINAL_SUMMARY:END -->

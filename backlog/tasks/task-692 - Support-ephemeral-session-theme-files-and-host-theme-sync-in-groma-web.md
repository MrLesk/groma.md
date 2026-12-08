---
id: TASK-692
title: Support ephemeral session theme files and host theme sync in groma web
status: Done
assignee: []
created_date: '2026-12-08T15:35:53Z'
updated_date: '2026-12-08T16:20:16Z'
labels: []
dependencies: []
references:
  - src/cli.ts
  - src/themes/configured.ts
  - src/viewers/web/server.ts
  - src/viewers/web/workspace/server.ts
  - src/viewers/web/project-site.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/atoms/theme.ts
  - src/viewers/web/startup/page.ts
  - src/viewers/web/page.ts
  - src/viewers/web/chrome/theme-control.ts
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
documentation:
  - docs/viewers/web/index.md
modified_files:
  - src/themes/configured.ts
  - src/viewers/web/atoms/theme.ts
  - src/viewers/web/startup/page.ts
  - src/viewers/web/map-session.ts
  - src/viewers/web/project-site.ts
  - src/viewers/web/workspace/server.ts
  - src/viewers/web/server.ts
  - src/cli.ts
  - src/viewers/web/chrome/theme-control.ts
  - src/viewers/web/embedding.ts
  - src/viewers/web/render.ts
  - src/viewers/web/page.ts
  - docs/viewers/web/index.md
  - test-bun/themes.test.ts
type: feature
ordinal: 726000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Allow host integrations like Backlog.md to pass ephemeral Groma 0.8 *.theme.json files to groma web via --theme-file without modifying the repository config.json, apply those themes across both the setup wizard and the architecture map, hide the embedded Settings theme picker for ?embed=backlog, and apply host theme updates without overwriting the standalone localStorage theme preference.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma web accepts repeatable --theme-file <path> arguments and loads validated ThemeDefinition JSON files for that server session without modifying config.json
- [x] #2 Session theme files are available on both the live architecture map (including subproject and linked project routes) and the uninitialized setup page
- [x] #3 When embedded with ?embed=backlog, the Settings theme picker is hidden and ?theme=<id> plus { gromaTheme } postMessage updates switch the active theme without overwriting localStorage["groma.theme"]
- [x] #4 bun run check passes across Biome, TypeScript, and the Node and Bun test suites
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
1. Add loadSessionThemes(repositoryRoot, themeFiles) in src/themes/configured.ts reusing themeDefinition and parsedThemeFile without touching config.json or GROMA_ACCENT.
2. Add repeatable --theme-file <path> on groma web in src/cli.ts and thread themeFiles through startWebViewer, createWebSiteRouter, createProjectSite, createWebMapSession, and renderSetupPage.
3. Extend src/viewers/web/atoms/theme.ts and src/viewers/web/startup/page.ts so setup pages include extra session themes, honor ?theme=<id> before saved localStorage, accept { gromaTheme } postMessage when ?embed=backlog is set, and keep query parameters on 303 redirects.
4. Add select(mode, persist) to ThemeControl in src/viewers/web/chrome/theme-control.ts, route { gromaTheme } in src/viewers/web/embedding.ts with persist=false, and hide #theme (plus an otherwise empty #settings-menu) under body[data-embed="backlog"] in src/viewers/web/page.ts.
5. Document --theme-file in docs/viewers/web/index.md and add focused tests.

Tests (authority: user request and AC #1-#3):
- Extend test-bun/themes.test.ts for loadSessionThemes loading external *.theme.json files without mutating config.json and reporting file paths on invalid JSON (catches ignored session themes or accidental config.json writes; closes gap over config.json-only theme loading).
- Add web setup/embed theme test verifying session theme CSS on setup and map pages and non-persistent host theme switching (catches unstyled embedded setup wizard or localStorage clobbering).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified NO_COLOR=1 bun run check (Biome lint, scrollbar lint, tsc --noEmit, and 972 passing tests across 181 files), cccc cognitive complexity (max 4 across modified functions), codehygiene --check, and live browser verification embedded inside Backlog.md in both dark (backlog-dark) and light (backlog-light) modes on initialized maps and uninitialized setup pages without touching config.json or localStorage["groma.theme"].

Refined embedded Backlog header in src/viewers/web/page.ts: hid redundant #stats .project-name under body[data-embed="backlog"], kept C4 world-counts aligned on the left above 1180px, and snapped .time-machine to the left edge when world-counts collapses. Verified live at 1500x900 and 1280x800.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added repeatable --theme-file <path> support to groma web so host integrations can load validated ephemeral *.theme.json definitions across both the first-run setup wizard and the architecture map (including subprojects and linked external projects) without modifying config.json or Groma brand --accent. Updated ?embed=backlog embedding to hide the embedded Settings theme picker and apply ?theme=<id> and live { gromaTheme } postMessage updates without overwriting standalone localStorage["groma.theme"].
<!-- SECTION:FINAL_SUMMARY:END -->

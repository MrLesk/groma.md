---
id: TASK-738
title: Show the project title and a true scanner line in the Groma launcher
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:51Z'
updated_date: '2026-12-15T23:51:22Z'
field_updated_at:
  status: '2026-12-15T23:51:22.516Z'
  assignee: '2026-12-15T23:40:18.751Z'
  content: '2026-12-15T23:51:22.516Z'
labels: []
dependencies: []
references:
  - welcome-screen
  - plugin-settings
modified_files:
  - src/welcome/model.ts
  - src/plugins/settings-model.ts
  - src/plugins/settings.ts
  - test-bun/scanner-settings.test.ts
  - test-bun/welcome-model.test.ts
  - test-bun/terminal-lifecycle.test.ts
type: bug
ordinal: 771000
workflow_history:
  - at: '2026-12-15T22:31:51Z'
    status: To Do
  - at: '2026-12-15T23:40:18Z'
    from: To Do
    status: In Progress
  - at: '2026-12-15T23:51:15Z'
    checked: {ac: [1, 2, 3, 4], dod: [1, 2, 3, 4]}
  - at: '2026-12-15T23:51:22Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The launcher heads every project with its folder name, such as "playground", while the maps show the title from project.md, "Orbit Cloud". At a superproject root without scanners of its own it also says "No source project detected", although `groma scan` there scans every mounted project. The launcher is the first screen a person sees, and both lines misdescribe the project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The launcher shows the project's title, or the folder name when the project has none.
- [x] #2 In a folder that mounts projects and has no matching scanner of its own, the launcher and its Plugins page say that the mounted projects scan on their own, not that no source project exists.
- [x] #3 A single project and a root with its own matching scanners keep their current scanner line.
- [x] #4 The launcher still offers no `groma view` row, and its keys are unchanged.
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
1. Title: loadWelcomeModel (src/welcome/model.ts) takes the project title from project.md and falls back to the folder name when the project has none. The plain launcher, the interactive launcher header and the Plugins page header all read this one field.
2. Scanner line: scannerNotice (src/plugins/settings-model.ts) takes whether the folder mounts projects as a required input. When no scanner of the folder matches, a folder that mounts projects says that mounted projects scan with their own scanners; a single project keeps "No source project detected". Every earlier rule (blocked, no matching installed, gaps, limits, unknown match) is unchanged, so a root with its own matching scanners keeps its line.
3. readPluginSettings (src/plugins/settings.ts) reads that fact from config.json projects, which it already loads, and passes it through scannerSettingsState. The launcher and its Plugins page both read readPluginSettings, so they show the same line.
4. Tests (rule, wrong result, gap):
   a. scannerNotice (cognitive 7): new case beside the existing notice test. Rule: AC 2 and AC 3. Wrong results: a folder that mounts projects says "No source project detected"; a superproject root with its own matching files loses its line. Gap: no case passes a folder that mounts projects.
   b. Launcher flow at a superproject root (new test-bun/welcome-model.test.ts): loadWelcomeModel on a temp git folder with project.md and config.json projects. Rule: AC 1 and AC 2 through the real config read. Wrong results: the folder name instead of the title; readPluginSettings not passing the mounted projects, so the line still says "No source project". Gap: no test reads the launcher model at a superproject root or checks its project line.
   c. The existing 80 by 24 resize test built its folder from model.project; it now uses the fixture folder name and a 200-column start so the wide header still shows the whole folder.
5. Verify by hand in a scratch copy of the playground: plain launcher and scanner settings JSON at the root, a nested superproject (commerce), a leaf with scanners (storefront-web) and a single project with none configured; the interactive launcher in tmux at the root.
6. bun run check, codehygiene on changed lines, restore AGENTS.md, commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Title: loadWelcomeModel reads the title from project.md (loadProjectProfile) and falls back to the folder name. The plain launcher, the interactive launcher header and the Plugins page header all read WelcomeModel.project.

Scanner line: scannerNotice takes a required mountsProjects flag; readPluginSettings sets it from config.json projects, which it already reads (readGromaConfig gives projects only when the list is non-empty, the same condition superprojectTreeIfConfigured uses for groma scan). Only the last rule changed: with no matching scanner of its own, a folder that mounts projects says "Mounted projects scan with their own scanners." instead of "No source project detected. Showing saved architecture." "Showing saved architecture" was dropped there because the mounted projects do update the composed map from code. scannerSettingsState takes the flag before its optional checks, so every caller states it.

Correction: test-bun/terminal-lifecycle.test.ts built its long folder from model.project, which used to be the folder name. With the 24-character fixture title the 100-character folder no longer fits a 160-column header, which is the TASK-724 fitting rule working. The test now ends the folder with the fixture folder name and starts at 200 columns; the 80 by 24 resize and its assertions are unchanged.

Verification:
- Regression tests fail before the fix: welcome-model.test.ts got "groma-launcher-<random>" instead of "Orbit", and with the settings wiring removed it got "No source project detected"; the scanner-settings mount test got "No source project detected".
- Scratch copy of the playground, plain launcher and groma scanner settings: root "Orbit Cloud" + mounted line; commerce (nested superproject) "Orbit Commerce" + mounted line; platform "Orbit Platform" + mounted line; storefront-web and analytics-pipeline title + empty line (own scanners match); a new single project with scanners [] "Solo Service" + "No source project detected"; a hub with only config.json projects shows its folder name + mounted line; the root with its own package.json keeps "No matching scanners installed"; groma --in commerce --plain shows "Orbit Commerce".
- tui-test at the root (120x36): launcher header "project: Orbit Cloud", row "[s] Scanners · Mounted projects scan with their own scanners.", rows web, scan, Plugins, instructions, Advanced commands and the same key hints; s opened the Plugins page with the same header and footer line; Esc returned; q quit. No process left.
- scan: no groma/ change. bun run check: Biome, scrollbars, types, 29 Node tests, 1009 Bun tests pass (67 skipped). codehygiene: no finding on changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The launcher now heads a project with its project.md title, or the folder name when it has none, and a folder that mounts projects without a matching scanner of its own says "Mounted projects scan with their own scanners." on the launcher and its Plugins page instead of "No source project detected". The title is worked out once in loadWelcomeModel; the scanner line once in scannerNotice, which now takes a required mountsProjects flag that readPluginSettings reads from config.json projects. Single projects and roots with their own matching scanners keep their lines; rows and keys are unchanged. Verified with two regression tests that fail before the fix, by hand at the root, a nested superproject, leaves, a single project without scanners and a hub without project.md in a playground copy, with tui-test on the launcher and Plugins page, and with bun run check. The 80 by 24 resize test now builds its folder from the fixture folder name and starts at 200 columns, because the longer title no longer leaves room for its 100-character folder at 160.
<!-- SECTION:FINAL_SUMMARY:END -->

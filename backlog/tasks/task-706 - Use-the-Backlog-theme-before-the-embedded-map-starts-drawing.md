---
id: TASK-706
title: Use the Backlog theme before the embedded map starts drawing
status: Done
assignee:
  - '@codex'
created_date: '2026-12-12T00:00:31Z'
updated_date: '2026-12-12T00:05:30Z'
labels: []
dependencies: []
references:
  - src/viewers/web/page.ts
modified_files:
  - test-bun/themes.test.ts
  - src/viewers/web/page.ts
  - docs/viewers/web/index.md
type: bug
ordinal: 740000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The embedded architecture map flashes white in a dark Backlog tab. Groma currently sends a light default palette and applies the supplied theme only when the renderer runs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The embedded map uses the requested theme background before its renderer loads in both dark and light Backlog.
- [x] #2 Existing theme switching and the default choice when no enabled theme is requested still work.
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
1. Delay the map response and renderer independently to isolate the reported white flash. Backlog already shows its dark surface while waiting for the frame.
2. The current theme test checks for palette definitions but misses a map painted white before the renderer starts. Extend the embedded theme test to verify that the initial document selects the requested palette.
3. Use the existing theme resolver to select the enabled Backlog theme in the first HTML. Leave automatic theme choice and later switching intact. Verify dark and light loads with the delayed renderer, then run bun run check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced the white flash on the embedded map by delaying its HTML by 3.1 seconds and render.js by 5 seconds. Backlog was already dark while the iframe was empty. Groma then showed a white background until the script ran. The new assertion for the initial HTML failed before the fix. All nine focused tests passed after it.

On the same slow load after the fix, the map background stayed #0D1A26 in dark mode and #FFFFFF in light mode, both before and after the map appeared. Switching from dark to light and back worked. Auto, missing and unknown theme values left the initial theme unset. Verified the linked component in the shared preview.

Documented the initial theme and live changes in the web viewer guide. bun run check passed with 29 Node tests and 993 Bun tests passing, 67 skipped, and no failures. The two changed code files passed lint and the codehygiene review found no issues on the changed lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The embedded map now starts with the enabled theme Backlog requests, so it no longer flashes white while the renderer loads in dark mode. Verified slow loads, live theme changes and default behavior. The full local check passed.
<!-- SECTION:FINAL_SUMMARY:END -->

---
id: TASK-742
title: Leave project switching to Backlog in the embedded map
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:55Z'
updated_date: '2026-12-15T23:28:06Z'
field_updated_at:
  status: '2026-12-15T23:17:26.456Z'
  assignee: '2026-12-15T23:06:47.017Z'
  content: '2026-12-15T23:28:06.026Z'
labels: []
dependencies: []
references:
  - web-page
  - shared-controls
  - browser-session
modified_files:
  - src/viewers/web/page.ts
  - src/viewers/web/atoms/chrome.ts
  - src/viewers/web/embedding.ts
  - docs/viewers/web/index.md
  - test-bun/web-workspace.test.ts
  - src/viewers/web/chrome/shell.ts
  - test-bun/web-embedding.test.ts
type: enhancement
ordinal: 775000
workflow_history:
  - at: '2026-12-15T22:31:56Z'
    status: To Do
  - at: '2026-12-15T23:06:47Z'
    from: To Do
    status: In Progress
  - at: '2026-12-15T23:17:22Z'
    checked: {ac: [1, 2, 3, 4], dod: [1, 2, 3, 4]}
  - at: '2026-12-15T23:17:26Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Inside Backlog's architecture page, the map shows its own project switcher beside Backlog's project sidebar. Choosing a project there moves only the map. Backlog's address, sidebar and task links stay on the old project. Backlog's sidebar already chooses which project the map shows, and two switchers that disagree make task ownership unclear.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A map embedded in Backlog shows no project switcher, at a workspace root and in a mounted project.
- [x] #2 No other project link takes its place in the embedded header.
- [x] #3 The standalone map keeps its project switcher and its behaviour.
- [x] #4 The embedded header keeps its search, revision and map controls usable at 900 px and wider.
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
1. page.ts renderPage: the one embed condition (`inBacklog`, from `?embed=backlog`) leaves the switcher out of the page, because Backlog's project sidebar chooses the project. Do not render it rather than hide it in CSS: a hidden switcher would still steer every `:has(#project-switcher)` header rule (search and revision widths, search folding, time machine placement), so the embedded workspace header would lay out unlike the embedded single-project header.
2. page.ts brand: the back link belongs to a project opened from another project's map (no workspace project list), not to "no switcher was rendered". Otherwise the embedded mounted project (workspaceUrl `/`) would get a "Projects" link in the switcher's place. Standalone results stay identical; the linked-project back link stays in the embed.
3. atoms/chrome.ts: drop `#project-switcher` from the two embed-only `:not(:has(...))` selectors, and embedding.ts: drop `#project-switcher a[href]` from the Backlog-only theme href rewrite. Both now name an element the embed never has.
4. docs/viewers/web/index.md: one sentence at the switcher bullet saying the Backlog embed has none and Backlog's sidebar chooses the project.
5. Test (test-bun/web-workspace.test.ts), one flow test through startWebViewer. Rule: AC #1 to #3. Wrong result it catches: a switcher in `?embed=backlog` pages (current main), a "Projects" home link in the embedded mounted project (the trap of step 2), or a standalone map without its switcher. Gap: no test covers the switcher or the home link today.
6. Verify live: standalone and `?embed=backlog` at root and a mounted project, header at 900 and 1150 px wide; Backlog page if a scratch Backlog can be run safely. Then bun run check and codehygiene.

7. After review: bind the switcher's popover with the other header popovers in chrome/shell.ts bindChromeActions (render.ts is at its 500-line limit), not in embedding.ts, since the switcher now exists only outside the Backlog embed; drop the test window's now unused document stub in test-bun/web-embedding.test.ts. Reword the stale header sentence in docs/viewers/web/index.md: only a project opened from another project's map links back, with the lockup and the other project's name.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approach: the page builder (page.ts renderPage) leaves the switcher out when the page is opened with ?embed=backlog, the same condition that already sets data-embed and the Backlog theme. Not hidden in CSS: a hidden switcher still matched every :has(#project-switcher) header rule (search and revision widths, search folding while choosing revisions, time machine placement), so the embedded workspace header would have laid out unlike the embedded single-project header. The back link now depends on the map having no workspace project list instead of on no switcher being rendered; otherwise the embedded mounted project (workspaceUrl /) showed a "Projects" link in the switcher's place. Standalone output is unchanged; the back link of a linked project (/linked/<id>/) stays in the embed. Removed #project-switcher from the two embed-only :not(:has(...)) selectors in atoms/chrome.ts and from the Backlog-only theme href rewrite in embedding.ts, since the embed never has a switcher now. No WebDelivery field (unlike TASK-732): the server delivery is the same for both; whether Backlog hosts the map is a property of the page address, which renderPage already reads.

Verification:
- test-bun/web-workspace.test.ts "a map embedded in Backlog leaves project switching to Backlog, while the standalone map keeps its switcher": fails on main with ["switcher"] for /?embed=backlog; fails with ["back link"] for /projects/first/?embed=backlog when only the switcher is skipped; passes with the change.
- Live, Backlog browser (batch backlog-bin with GROMA_BIN running this worktree) on a scratch copy of the Orbit playground: /architecture (iframe /plugins/groma/?embed=backlog) and /projects/storefront-web/architecture (iframe .../projects/storefront-web/?embed=backlog) show no switcher and no link in the header context; at map frame widths 900 and 1150 the header does not overflow and revision, search and map controls sit inside it; the revision picker and "compare 2 revisions" open at 900 with search folding to its icon. A linked project inside the embed (/projects/storefront-web/linked/checkout-api/) keeps its "Storefront Web" back link and a gromaTheme message still updates that link's theme parameter.
- Live, standalone groma web on the same copy: root shows the "Orbit Cloud" switcher; choosing Storefront Web opens /projects/storefront-web/ with its switcher; /projects/commerce/ keeps the switcher and /projects/commerce/?embed=backlog has none; the standalone linked project keeps its back link.
- bun run check: Biome (2 warnings in untouched test files), scrollbar lint, types, Node tests 29 pass, Bun tests 1005 pass, 67 skip, 0 fail. codehygiene: no findings on changed lines.

Review follow-up (rebased onto main 87929793):
- docs/viewers/web/index.md "Header, search, and controls" said the lockup with the word Projects links back when a workspace serves the project, stale since TASK-726 and contrary to the back-link rule in page.ts. It now says that on a project opened from another project's map the lockup and the other project's name (workspaceLabel = originTitle in workspace/server.ts) link back to it, and links the existing section anchor instead of the missing #several-projects.
- The switcher popover is bound in chrome/shell.ts bindChromeActions beside Help and Credits instead of in embedding.ts bindEmbeddedHost. Verified on standalone groma web (/projects/storefront-web/): the switcher opens on its summary and closes on a pointerdown outside it; the same page with ?embed=backlog has no switcher, no back link, opens Help and logs no errors. test-bun/web-embedding.test.ts no longer stubs document.getElementById, which only the moved lookup used.
- Left for a separate decision (coordinator): the details pane's Repository link and linkedProjectRow drop ?embed=backlog, and the setup page shows its own Projects link inside Backlog.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A map embedded in Backlog (?embed=backlog) no longer renders its own project switcher, at a workspace root or in a mounted project, because Backlog's project sidebar already chooses which project the map shows. The page builder decides this with the condition that already marks the Backlog embed. The header's back link now belongs only to a project opened from another project's map, so no "Projects" link takes the switcher's place in an embedded mounted project. The standalone map keeps its switcher unchanged; its popover is now bound with the other header popovers in chrome/shell.ts. CSS selectors and the theme href rewrite no longer name a switcher the embed never has. The web viewer docs say the embed has no switcher and describe the back link correctly. Verified by a new workspace flow test that fails on main, live in Backlog's architecture page at map widths 900 and 1150, live on the standalone map, and bun run check. Left for a separate decision: the details pane's Repository and linked-project links leave embed mode, and the setup page of an uninitialized mounted project shows its own "Projects" link inside Backlog.
<!-- SECTION:FINAL_SUMMARY:END -->

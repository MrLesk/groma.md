---
id: TASK-743
title: Hand Cmd/Ctrl+K to Backlog's search in the embedded map
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:56Z'
updated_date: '2026-12-16T02:25:02Z'
field_updated_at:
  status: '2026-12-16T01:54:10.108Z'
  assignee: '2026-12-16T01:46:32.668Z'
  content: '2026-12-16T02:25:02.948Z'
labels: []
dependencies:
  - TASK-742
references:
  - web-search
modified_files:
  - src/viewers/web/embedding.ts
  - src/viewers/web/search/control.ts
  - src/viewers/web/search/session.ts
  - src/viewers/web/render.ts
  - src/viewers/web/page.ts
  - docs/viewers/web/index.md
  - src/viewers/web/url.ts
  - test-bun/web-embedding.test.ts
  - groma/systems/groma-md/containers/browser-map/components/web-search.md
type: enhancement
ordinal: 776000
workflow_history:
  - at: '2026-12-15T22:31:57Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Inside Backlog's architecture page, Backlog's search and the map's search show the same Cmd/Ctrl+K hint. Which one opens depends on where focus last was, so after a click on the map the key opens the map's search. Backlog's search owns that key on every other Backlog page. The map's own search stays available through its field and /.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 In a map embedded in Backlog, the map's search field shows no Cmd/Ctrl+K hint, and Help lists / to open it.
- [x] #2 Pressing Cmd/Ctrl+K while the embedded map has focus opens Backlog's search, not the map's.
- [x] #3 / and a click on the field still open the map's search in the embed.
- [x] #4 The standalone map keeps Cmd/Ctrl+K, its hint and its Help text.
- [x] #5 The web viewer documentation states the embed's search keys and the message it sends to Backlog.
- [x] #6 A map embedded by a Backlog that sends embed=backlog without search=backlog keeps its own Cmd/Ctrl+K search, its hint and its Help text.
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
1. Signal: Backlog hands over search only when the map's address carries both embed=backlog and search=backlog. Groma and Backlog ship separately, so a Backlog that predates the message (it sends embed=backlog alone) keeps today's map search. search is not otherwise a query parameter of the map. One rule, backlogOwnsSearch in url.ts, is read by the page builder (Help text) and by the browser (keys and hint), so they cannot disagree.
2. embedding.ts: backlogSearchRequest returns the request that posts { gromaOpenSearch: true } to the parent at the map's own origin, like gromaOpenTask, when backlogOwnsSearch holds; otherwise undefined.
3. url.ts keeps the entry in every address the map writes: ViewState.searchHost (read from search, written back as search), and embeddingEntries lists the embedding page's entries (inset, embed, search) for render.ts syncUrl, which keeps render.ts within 500 lines. page.ts embedQuerySuffix carries search in the map's own links next to embed and theme.
4. search/control.ts (via search/session.ts, wired in render.ts): an optional openHostSearch option. When set, Cmd+K or Ctrl+K on any platform (as Backlog's own pages accept) cancels an open map search and calls it, and the field drops its keycap. / and a click on the field keep opening the map's search. Without it, the map keeps its own rule: Cmd+K on Apple platforms, Ctrl+K elsewhere.
5. page.ts helpControl: with backlogOwnsSearch the Help row "Open search" lists / only; otherwise "/ or Cmd/Ctrl K".
6. docs/viewers/web/index.md: a "Backlog's search" subsection under URLs and iframe embedding documents the parameter and the message together as the contract Backlog relies on; the Search bullet links to it.
7. Test (test-bun/web-embedding.test.ts), one contract test. Rule: the coordinator's version-skew decision (a newer Groma inside an older Backlog keeps its search) and the documented contract. Wrong results it catches: the hand-off for embed=backlog alone (the first commit of this task), and an address rewritten by the map that loses search=backlog. Gap: nothing covered the hand-off or the embedding entries the map keeps. The key listener itself has no DOM harness and is verified live.
8. Verify live in Backlog (old frame address, and the frame address with search=backlog) and standalone, then bun run check and codehygiene.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approach: the map hands Cmd/Ctrl+K to Backlog only when its address carries embed=backlog and search=backlog. Groma and Backlog ship separately, so a Backlog that sends embed=backlog alone (1.57.4, or 2.0 before BACK-1050) keeps the map's own search. backlogOwnsSearch in url.ts is the one rule: the page builder (page.ts helpControl) lists only / under Help > Open search, and in the browser embedding.ts backlogSearchRequest returns the request that posts { gromaOpenSearch: true } to the parent at the map's own origin, like gromaOpenTask; otherwise it returns undefined. It has no parent check, unlike isBacklogMap, because the page builder cannot see a parent; in a page opened directly the parent is the page itself, so the message reaches no other page. render.ts passes the request to the search session. The search control (search/control.ts) then drops its keycap, and Cmd+K or Ctrl+K on any platform (isCmdOrCtrlK, as Backlog's own pages accept) cancels an open map search and calls the request. / and a click on the field still open the map's search. Without the request the map keeps its own rule (isPlatformCommandK: Cmd+K on Apple platforms, Ctrl+K elsewhere). opensWebSearch, exported but unused elsewhere, became the predicates isPlatformCommandK, isCmdOrCtrlK and isSlash, read by one handleKey.

The map keeps search=backlog in the addresses it writes (ViewState.searchHost through readView and writeView, and embeddingEntries for syncUrl) and in its header links (page.ts embedQuerySuffix). The name search was checked first: the map reads and writes no other search entry (its URL state is revision, from, the selection kinds, relationship, group, task, flow, step, tab, file, line, tag, match, not, view, hide, theme, hud, inset, embed, and the revisions request). In code the entry is ViewState.searchHost, so it is not mistaken for location.search. Docs: a "Backlog's search" subsection in docs/viewers/web/index.md documents the parameter and the message as the contract Backlog relies on; the Search bullet links to it. Architecture: groma scan records symbol: createSearchControl for control.ts in groma/systems/groma-md/containers/browser-map/components/web-search.md, because createSearchControl is now that file's only export. TASK-739 files were not touched.

Correction: the first commit handed the key over for every embed=backlog address (through isBacklogMap), added no test, and was verified only under that rule. The version-skew review round replaced it with the rule above; that commit's verification and its limits about Ctrl+K on a Mac and a directly opened address no longer apply.

Limits:
- Backlog opens its search only once BACK-1050 handles the message.
- "Switch to <linked project>" in the details (organisms/details.ts) keeps only theme. It dropped embed before this task and drops search too; left as it is for Alex.
- Unchanged and unverified (read in code): the search's capture listener takes Cmd/Ctrl+K before the Markdown editor's Mod-k link shortcut, standalone and embedded.

Verification (version-skew round):
- Server HTML from standalone groma web (port 6744): Help > Open search reads "/ or Cmd/Ctrl K" for /, for ?embed=backlog&theme=backlog-dark and for ?search=backlog alone, and "/" for ?embed=backlog&theme=backlog-dark&search=backlog. The linked project /projects/storefront-web/linked/checkout-api/ with the parameter lists "/" and its back link is /projects/storefront-web/?embed=backlog&theme=backlog-dark&search=backlog.
- Backlog 1.57.4 snapshot (port 6743, frame /plugins/groma/?embed=backlog&theme=backlog-dark): the map shows ⌘K, Help reads "/ or Cmd/Ctrl K", and Cmd+K after a click on the map opens and focuses the map's own search with no message to Backlog. This is the upgrade path.
- Same page with the frame address changed to add &search=backlog and a stand-in for BACK-1050 (a listener that answers gromaOpenSearch with the sidebar's own Cmd+K): the map rewrote its address to ?view=iso&hide=&theme=backlog-dark&embed=backlog&search=backlog; no hint; Help lists "/"; Cmd+K and Ctrl+K each posted { gromaOpenSearch: true } from http://127.0.0.1:6743 and opened Backlog's search dialog with the map search closed; / opened the map search, and Ctrl+K then closed it and opened Backlog's search; after reloading the frame at its rewritten address, Cmd+K still went to Backlog and a click on the field opened the map search.
- Standalone groma web on macOS: ⌘K hint and "/ or Cmd/Ctrl K"; Cmd+K opens the map search and Ctrl+K does not, as before. No console errors. Servers stopped by PID.

Cold review round:
- groma scan from this worktree changes only web-search.md (symbol: createSearchControl); it is committed with the code and recorded in the modified files.
- The docs sentence now says the map keeps both entries in the addresses it writes and in its header links.
- test-bun/web-embedding.test.ts: the contract test uses an inline empty world, and the fake parent records the target origin. It fails when backlogSearchRequest posts to '*' and when writeView drops search, and with embed=backlog alone the hand-off does not exist; it passes with the change (file: 5 pass).
- One line each on why embeddingEntries and embedQuerySuffix hold different entries, and why backlogSearchRequest has no parent check; isCommandK is now isPlatformCommandK.
- bun run check: Biome 2 warnings and 2 infos in untouched files, scrollbar lint, types, Node tests 29 pass, Bun tests 1017 pass, 67 skip, 0 fail.
- codehygiene: no findings in changed lines (page.ts lines 88 to 93 and url.ts lines 143 and 158 are untouched code). Every changed file is under 500 lines (render.ts 499).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Backlog's search can now own Cmd/Ctrl+K on its architecture page, as on every other Backlog page, without breaking older Backlogs. The map hands the key over only when its address carries embed=backlog and search=backlog; Backlog adds search=backlog with BACK-1050. Then the map's search field shows no shortcut hint, its Help lists only / to open it, and Cmd+K or Ctrl+K posts { gromaOpenSearch: true } to Backlog at the map's own origin (closing the map's own search if open), while / and a click on the field still open the map's search. A Backlog that sends embed=backlog alone, and the standalone map, keep the map's own Cmd/Ctrl+K search, hint and Help. One rule in url.ts (backlogOwnsSearch) drives both the page builder's Help and the browser's keys, and the map keeps search=backlog in the addresses it writes and in its header links. docs/viewers/web/index.md documents the parameter and the message as the contract Backlog relies on, and the architecture records createSearchControl as the search control's symbol. Verified by a contract test that fails on the first version of this change, on a rewritten address that drops the entry and on a message sent to any origin; live in Backlog 1.57.4 with and without the parameter (with a stand-in for BACK-1050); live on the standalone map; and by bun run check. Backlog opens its own search on the message once BACK-1050 lands.
<!-- SECTION:FINAL_SUMMARY:END -->

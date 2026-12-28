---
id: TASK-575
title: Find elements and flows by words from the CLI
status: Done
assignee:
  - '@codex'
created_date: '2026-10-08T15:14:00Z'
updated_date: '2026-12-16T07:39:41Z'
field_updated_at:
  status: '2026-12-16T07:39:41.530Z'
  assignee: '2026-12-16T07:35:18.584Z'
  content: '2026-12-16T07:39:41.530Z'
labels: []
dependencies: []
references:
  - search
  - src-cli
  - src-core
  - src/search.ts
  - src/plain-world.ts
  - docs/agent-instructions/inspect.md
modified_files:
  - test-bun/plain-view.test.ts
  - src/search.ts
  - src/cli.ts
  - docs/agent-instructions/inspect.md
type: feature
ordinal: 652000
workflow_history:
  - at: '2026-12-16T07:35:18Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T07:39:41Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5, 6], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A bug report or a feature request names a feature in words, not a file. Agents then grep the source, because groma.md offers no way from words to an element: there is no search command. The browser map has a search box (src/search.ts) built for typing: fuse.js fuzzy matching over title, id, ancestor path and overview at a low weight (0.05). It does not search descriptions or flows. In a review on 2026-10-08, four of five coding agents asked for a CLI search that prints ids and files they can act on, and one warned that reusing the fuzzy browser search would miss descriptions and flows.

Add `groma find <words...>`, deterministic and literal:
- Split the input on whitespace. Each word is a case-insensitive literal substring. A record matches when every word appears in at least one of its searched fields; different words may match different fields.
- Searched fields: element ids, titles, descriptions, overviews and group names; flow ids, titles, overviews and step actions.
- Rank by the lowest-priority field needed to match all the words: id or title first, then description or group name, then overview or flow text. Break ties by id.
- One line per hit: id, kind (`flow` for a flow), title, parent (`-` for a flow and for a top-level element), and for a component the first source path it owns in lexical order, or `-` when it owns none. A hit that needs prose to match adds an excerpt of at most 120 characters around the first match.
- Page through the existing list window (src/list-window.ts) and support `--count`. TASK-571 extends paging to more outputs; this command does not wait for it.
- Like grep, exit 1 when nothing matches, and say that no stored text matches: the map is partial, so no hit does not mean the feature is absent.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 groma find <words...> splits its input on whitespace and matches each word as a case-insensitive literal substring in any searched field of a record: element ids, titles, descriptions, overviews and group names, and flow ids, titles, overviews and step actions.
- [x] #2 Hits are ranked by the lowest-priority field needed to match all words: id or title, then description or group name, then overview or flow text; ties are broken by id.
- [x] #3 Each hit is one line with id, kind (flow for a flow), title, parent (- for a flow or a top-level element) and, for a component, its first owned source path in lexical order or -; a hit that needs prose adds an excerpt of at most 120 characters.
- [x] #4 The output pages through the shared list window and supports --count.
- [x] #5 With no match the command says that no stored text matches and that the map is partial, and exits 1.
- [x] #6 The inspect guide documents the command and its ranking.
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
Match all words in saved records, rank by the weakest field needed and use the shared list window. Test the CLI across fields, literal matches, paging and no results.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Literal lookup searches words across names, descriptions, groups, overviews and flow steps. It ranks by the last field needed. Verified with 15 view and list-window tests, types and lint. On a copied combined map a two-row page reported 14 hits, --count agreed, and a missing term exited 1 with a partial-map notice.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Literal lookup searches words across names, descriptions, groups, overviews and flow steps. It ranks by the last field needed. Verified with 15 view and list-window tests, types and lint. On a copied combined map a two-row page reported 14 hits, --count agreed, and a missing term exited 1 with a partial-map notice.
<!-- SECTION:FINAL_SUMMARY:END -->

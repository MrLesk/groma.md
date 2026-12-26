---
id: TASK-777
title: Accept a planned system or container only with parts that have code
status: Done
assignee:
  - '@claude'
created_date: '2026-12-26T01:48:41Z'
updated_date: '2026-12-26T01:51:35Z'
field_updated_at:
  content: '2026-12-26T01:51:34.134Z'
  status: '2026-12-26T01:51:35.243Z'
labels: []
milestone: m-7
dependencies: []
references:
  - src/drafts/accept.ts
modified_files:
  - test-bun/draft-accept.test.ts
  - src/drafts/accept.ts
type: bug
ordinal: 802000
workflow_history:
  - at: '2026-12-26T01:48:43Z'
    status: In Progress
  - at: '2026-12-26T01:51:13Z'
    checked: {ac: [1, 2], dod: [1, 2, 3, 4]}
  - at: '2026-12-26T01:51:35Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma accept` marks a planned part as built with what the scan found for it. For a planned system or container it takes every ID it knows, also one that no scan can find. `groma accept billing stripe` deletes the record of the external system Stripe and marks the planned system Billing as built, although no code belongs to it. The plan of the draft that asked for Stripe then points at Billing.

Reproduced on `main` at a9832411 with an external system that a draft planned with one sentence, so its record holds no further text. A component that a person declared without code builds a planned container in the same way.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Accepting a planned system or container with an external system, a person or a part without any code is refused, names that part and leaves every record and page as it was.
- [x] #2 A planned system or container still takes over found systems, containers, components and source files.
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
Where it belongs. C4: systems, containers and components stay what they are. OKF: nothing is stored in addition. Groma owns the rule that only discovered parts count as built, and `src/drafts/accept.ts` applies it.

1. `takenParts` in `src/drafts/accept.ts` refuses a named part when neither it nor anything that stands on it owns a source file. A scan creates systems and containers only together with files, so nothing it found is refused. The rule covers external systems, people, declared components and emptied containers at once, so none of them needs a check of its own. A planned component already asks for source files (`filesOf` in `take-code.ts`).

Test: one new test in `test-bun/draft-accept.test.ts`.
- Rule: a drafted part becomes real with the code that the scan found for it (guide for agents, contract of `groma accept`).
- Wrong result: the external system is deleted, and the planned system counts as built without code.
- Gap: the tests name files and found components only.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Reproduced with the commands on `main` first: `groma accept billing stripe` removed `groma/externals/stripe.md` and marked Billing as built with nothing on it. `groma accept ledger bank-account` did the same with a component that a person had declared.

Verification:
- The new test fails before the fix (both names were taken) and passes after it.
- With the commands on the fixed code, an external system, a person and a declared component are each refused for a planned system and for a planned container. Only the hidden write counter in `groma/.groma-state/` moves, as with every command that opens the architecture for writing.
- With the commands, planned systems and containers still take over a found container, found components and a source file. A system that the first scan of an empty project found is taken over with its component.
- `bun run check` in parts: lint without findings in changed files, types, 26 Node tests and 901 Bun tests. The compiler and packaging tests run on GitHub.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A planned system or container is built only from parts that have code of their own, or on which something with code stands. `groma accept` refuses an external system, a person or a declared component there and names it.

One check in `takenParts` (`src/drafts/accept.ts`) covers all of them. The guides already said that a system or container is accepted by the ID a scan found, so they stay as they are.
<!-- SECTION:FINAL_SUMMARY:END -->

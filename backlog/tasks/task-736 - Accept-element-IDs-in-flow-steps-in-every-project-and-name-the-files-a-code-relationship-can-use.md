---
id: TASK-736
title: >-
  Accept element IDs in flow steps in every project and name the files a code
  relationship can use
status: Done
assignee:
  - '@codex'
created_date: '2026-12-15T22:31:49Z'
updated_date: '2026-12-16T07:33:52Z'
field_updated_at:
  status: '2026-12-16T07:33:52.113Z'
  assignee: '2026-12-16T07:18:28.241Z'
  content: '2026-12-16T07:33:52.113Z'
labels: []
dependencies: []
references:
  - flow-model
  - architecture-relationships
  - cli-commands
modified_files:
  - src/element-links.ts
  - test-bun/flows.test.ts
  - test-bun/relation-endpoints.test.ts
  - src/flow-authoring.ts
  - src/supergraph-flows.ts
  - src/relationship-markdown.ts
  - src/relation.ts
  - src/supergraph-links.ts
  - src/write-commands.ts
  - docs/agent-instructions/relationships.md
  - docs/component-markdown.md
type: bug
ordinal: 769000
workflow_history:
  - at: '2026-12-15T22:31:50Z'
    status: To Do
  - at: '2026-12-16T02:41:37Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T07:33:52Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
At a superproject root, `groma add flow --steps` accepts element IDs as link targets. In a single project the same input fails with "step endpoint does not resolve to an element", and no help or guide mentions IDs, so agents hand-build paths relative to the flow file. `groma add relation` between two components that own code fails with "code relationships require source-file endpoints" without naming a file to use.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 In a single project, `groma add flow` and `groma edit <flow> --steps` accept an element ID as a step endpoint link target and store the same relative link a path gives.
- [x] #2 A superproject root keeps accepting qualified IDs and paths as today.
- [x] #3 `--steps` help and the agent relationships guide show the ID form next to the path form.
- [x] #4 The code-relationship error from add, edit and accept, in one project and at a superproject root, lists the files of the component named by ID, in the form the command accepts there.
- [x] #5 Path input and stored flow files are unchanged.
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
1. One place for step endpoints given by ID: src/element-links.ts. Its withElementLinks rewrites the end links of a kept section (From and To of a step) from a document path. A new sibling, withElementLinksAcceptingIds, does the same for text a person just typed and also resolves an end whose link target is an element ID: plain in one project (`cartdrawer`, `shopper`), qualified at a superproject root (`storefront-web::cartdrawer`, actors plain), from the elements the caller passes. It stores the same link a path gives. Both share one private loop, so the section and end-cell rules stay one rule.
2. Callers: flow-authoring.ts writeFlow (single project add and edit with new steps) and supergraph-flows.ts addSuperprojectFlow and editSuperprojectFlow call it instead of withElementLinks. expandStepElementIds in supergraph-flows.ts goes away: it expanded IDs anywhere in the steps text, so an ID link in an Action cell became an element link too; now Action cells and prose stay as typed, as withElementLinks already treats them. Stored records keep going through withElementLinks only (paths), so relinking never reads an ID.
3. Code-relationship error: one function next to allowsNamedElements in relationship-markdown.ts, requireAllowedNamedElements(source, target, typedFile), throws "code relationships require source-file endpoints." followed by "Name <id> by one of its files: <files>." for each named element that owns code (files deduplicated). Callers pass how a stored file is typed where the command runs: relation.ts resolveLiveEnds (add, edit, accept, remove in one project: the repository-relative file as is) and supergraph-links.ts add/accept and edit (the superproject's display path, such as storefront-web/src/components/CartDrawer.tsx, from the write target's own map). The stored-file validation in readRow keeps its own message (not CLI input).
4. Docs: --steps help in add and edit (write-commands.ts) names both forms; docs/agent-instructions/relationships.md Flow steps shows an ID example next to the path example and says IDs are qualified at a superproject root; docs/component-markdown.md flow section says --steps also accepts an element ID as a link target.
5. Tests (rule: AC #1, #2, #4, #5; reproduced failures in a single-project playground copy: "step endpoint does not resolve to an element: shopper" and an error naming no file):
   - test-bun/flows.test.ts: in one project, add a flow and edit its steps with ID links; the stored file equals the one the path form stores. Fails today.
   - A relation test: in one project, add relation entry worker (both own code) names src/entry.ts and src/worker.ts; at a superproject root, add and edit with first::checkout-client name first/src/client.ts. Fails today (no file named). Gap: no test checks this error at all.
   - Superproject ID steps stay covered by test-bun/web-workspace.test.ts.
6. bun run check, codehygiene on changed lines, and hand checks on a playground copy (single project and superproject root, add and edit, the help output and the agent guide).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Newly authored step endpoints accept IDs or paths and persist the same document links. Review found two gaps. Tests first reproduced Action text being rewritten and missing file advice for an existing endpoint. Both now pass with the other 24 focused checks. bun run check passed (1,026 tests, 67 skipped), as did code hygiene.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Newly authored step endpoints accept IDs or paths and persist the same document links. Review found two gaps. Tests first reproduced Action text being rewritten and missing file advice for an existing endpoint. Both now pass with the other 24 focused checks. bun run check passed (1,026 tests, 67 skipped), as did code hygiene.
<!-- SECTION:FINAL_SUMMARY:END -->

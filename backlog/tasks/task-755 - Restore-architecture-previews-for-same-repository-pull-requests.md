---
id: TASK-755
title: Restore architecture previews for same-repository pull requests
status: Done
assignee:
  - '@codex'
created_date: '2026-12-17T23:51:29Z'
updated_date: '2026-12-17T23:57:47Z'
field_updated_at:
  content: '2026-12-17T23:57:47.361Z'
  status: '2026-12-17T23:57:47.361Z'
labels: []
dependencies: []
references:
  - .github/workflows/architecture.yml
  - https://github.com/MrLesk/groma.md/actions/runs/50180045492
modified_files:
  - .github/workflows/groma-pr-request.yml
  - .github/workflows/architecture.yml
type: bug
ordinal: 788000
workflow_history:
  - at: '2026-12-17T23:51:31Z'
    status: In Progress
  - at: '2026-12-17T23:57:47Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
GitHub blocks pull_request_target before the Groma architecture jobs start. The 1.0 release PR lost automatic comparison updates even though its regular CI passed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Same-repository pull requests request a comparison without elevated permissions or a checkout of the proposed code.
- [x] #2 A successful same-repository request triggers the trusted publisher from the default branch. Failed and fork requests cannot publish. Pushes to main and manual comparisons keep working.
- [x] #3 Workflow validation and the repository checks pass with no change to the comparison format.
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
1. Verify the GitHub startup annotation and compare how Backlog separates its PR request from the publisher.
2. Add a permission-free PR signal and gate the existing all-open-PR publisher. Keep manual review for fork comparisons and remove closed PRs on the next publication.
3. Check trigger conditions, workflow syntax and repository tests. Verify the main deployment and 1.0 PR comparison.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
GitHub rejected the pull_request_target event before any jobs ran in 50180045492. The replacement request has no token permissions, no checkout and no artifacts. The default-branch workflow lists pull requests through the GitHub API and retains the reviewed fork input. Build requires a successful listing so that a skipped request cannot reach deployment.
A local check against the parsed workflows covered 18 request, publisher and build cases, including forks, failure, cancellation, main pushes and manual dispatch. The original PR actions, manual input, comparison, deployment and comment format are preserved. Actionlint checked the request directly. Its only diagnostics on the publisher were the same two existing parallel groups. Expanding those groups in a temporary copy passed. Code Hygiene skips YAML, so both files were reviewed manually.
Bun 1.4.4 passed bun run check. All 29 Node tests passed. Bun passed 1,033 and skipped 68 with no failures. The five existing lint warnings are outside the changed files. No product contract changed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Restore architecture previews with an unprivileged pull request signal. Only successful same-repository requests trigger automatic publication from the default branch. The publisher still reads the current PR list and compares trusted base code against PR data. Confirm deployment and the release comparison on GitHub.
<!-- SECTION:FINAL_SUMMARY:END -->

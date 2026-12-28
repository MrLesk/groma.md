---
id: TASK-697
title: >-
  Preserve authored relationships across generic Markdown prose, subheadings,
  and Windows paths
status: Done
assignee:
  - '@antigravity'
created_date: '2026-12-09T21:47:39Z'
updated_date: '2026-12-09T21:57:27Z'
labels: []
dependencies: []
references:
  - src/architecture-markdown.ts
  - src/architecture-reader.ts
  - src/markdown-emitter.ts
  - src/relationship-markdown.ts
  - src/relationship-storage.ts
  - src/element-links.ts
  - src/relation.ts
  - src/supergraph-links.ts
  - src/plain-world.ts
  - src/curate.ts
  - src/project-profile.ts
  - src/project-markdown.ts
  - src/viewers/web/markdown/render-markdown.ts
  - test-bun/source-relationships.test.ts
  - test-bun/web-markdown-assets.test.ts
modified_files:
  - src/architecture-markdown.ts
  - src/architecture-reader.ts
  - src/markdown-emitter.ts
  - src/project-profile.ts
  - src/project-markdown.ts
  - src/viewers/web/markdown/render-markdown.ts
  - src/relationship-markdown.ts
  - src/relationship-storage.ts
  - src/element-links.ts
  - src/relation.ts
  - src/supergraph-links.ts
  - src/plain-world.ts
  - src/curate.ts
  - test-bun/source-relationships.test.ts
  - test-bun/web-markdown-assets.test.ts
type: bug
ordinal: 731000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Comark default HTML and MDC plugins nest top-level relationship, flow, and group sections inside unclosed angle-bracket generics (such as C# Task<Result>) or :: lines, and Comark heading-ID deduplication turns ## Relationships into id relationships-1 behind a ### Relationships subheading, causing authored relationships written to disk to disappear silently (#210). Windows CLI backslash file arguments, CRLF documents, and hand-authored backslash or out-of-repo ../ relationship links also fail or drop silently.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Architecture Markdown parsing disables Comark raw-HTML and MDC component capture so angle-bracket generics (such as Task<Result>) and :: lines in prose or table cells never swallow ## Relationships, ## Steps, or ## Members sections or truncate cell text
- [x] #2 Relationship h2 section parsing matches heading text (Relationships, Draft relationships, Derived relationships) so earlier ### subheadings in overview prose do not shadow relationship tables
- [x] #3 CLI and API file endpoints and hand-authored Markdown links normalize Windows backslashes and CRLF line endings, and relative relationship links escaping above the repository root fail validation with INVALID_RELATIONSHIP instead of dropping silently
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
1. Add parseArchitectureMarkdown(source) and normalizeRepositoryPath(value) in src/architecture-markdown.ts using createMarkdownParser({ registerDefaultPlugins: false, autoClose: false, plugins: [frontmatter(), taskList()] }), normalize backslashes in relationshipTargetFilename, and route architecture-reader.ts, markdown-emitter.ts, relationship-storage.ts, project-profile.ts, project-markdown.ts, and web render-markdown.ts (with direct GitHub [!NOTE]..[!CAUTION] callout extraction) through standard GFM parsing.
2. Match relationship h2 headings by nodeText(node).trim() in src/relationship-markdown.ts and reject file links escaping above the repository root (., .., or ../...) in single-repo element documents.
3. Normalize Windows backslash and leading ./ file arguments in src/relation.ts, src/supergraph-links.ts, src/plain-world.ts, and src/curate.ts, and normalize CRLF line endings in src/relationship-storage.ts and src/element-links.ts.
4. Extend test-bun/source-relationships.test.ts and test-bun/web-markdown-assets.test.ts, then run bun run check, codehygiene, and specification/quality reviews.
   - Test 1 (test-bun/source-relationships.test.ts, prose/CRLF/heading fidelity): (a) Authority: approved plan for GitHub #210 and docs/component-markdown.md overview/relationship contract; (b) Wrong result detected: authored relationship written to disk silently returning 0 relationships or losing <Type> cell text when overview has C# generics, :: lines, ### Relationships subheadings, or CRLF newlines, causing groma view to report none and addFlow to fail with found 0; (c) Gap: existing tests only cover fenced ## Relationships blocks with plain ASCII prose and LF newlines.
   - Test 2 (test-bun/source-relationships.test.ts, Windows paths and out-of-repo links): (a) Authority: approved plan for GitHub #210 and repository-relative source endpoint contract; (b) Wrong result detected: Windows backslash CLI inputs failing owner resolution, hand-authored backslash hrefs failing to project, or out-of-repo ../ hrefs dropping silently without INVALID_RELATIONSHIP; (c) Gap: existing tests only use POSIX forward-slash inputs and valid in-repo relative depth.
   - Test 3 (test-bun/web-markdown-assets.test.ts, web overview generics): (a) Authority: approved plan for web render-markdown.ts; (b) Wrong result detected: web overview dropping all prose after Task<CommandResult> while rendering; (c) Gap: existing renderer test checks <script> stripping but not angle-bracket generic types.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification and reviews:
- Focused test suites passed: bun test test-bun/source-relationships.test.ts test-bun/web-markdown-assets.test.ts (20 pass, 0 fail, 131 expect() calls).
- Full bun run check verified: Biome lint reported 0 warnings across all 15 touched TASK-697 files, lint-web-scrollbars.ts passed, tsc --noEmit passed with 0 errors, Node suite passed, and Bun suite passed 980 tests (also verified removal.test.ts and scanner-evidence.test.ts pass against HEAD scan-reconciler.ts while concurrent TASK-698 edits scan-reconciler.ts).
- Note on Comark alert plugin: Comark built-in alert() depends on MDC components() turning [!TIP] into a span, so parseArchitectureMarkdown uses [frontmatter(), taskList()] and web render-markdown.ts extracts plain GitHub [!NOTE]..[!CAUTION] blockquotes directly in extractPlainCallout.
- codehygiene --json verified 0 squiggles on any touched lines across modified files (scores 0.875 to 0.883/1), cccc cognitive complexity max 14 (<= 15 limit; new/modified functions max 7), and all 15 touched files <= 445 lines (<= 500 limit).
- Specification and quality reviews passed with 0 blocking findings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Fixed #210 where authored relationships written to disk disappeared silently from the architecture model, plain view, and flow resolution. Configured shared OKF architecture Markdown parsing (parseArchitectureMarkdown) and web overview rendering to disable Comark raw-HTML and MDC block capture so unbackticked angle-bracket generics (such as C# Task<Result>) and :: lines never swallow ## Relationships, ## Steps, or ## Members sections or truncate cell text. Switched relationship h2 section matching in relationship-markdown.ts from deduplicated heading IDs to heading text so ### subheadings in overviews never shadow relationship tables, normalized Windows backslash CLI/href paths and CRLF line endings, and rejected single-repo relationship links escaping above the repository root.
<!-- SECTION:FINAL_SUMMARY:END -->

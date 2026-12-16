---
id: TASK-753
title: Scan PHP 8.6 source syntax
status: Done
assignee:
  - '@lunetics'
created_date: '2026-12-13 08:40'
updated_date: '2026-12-13 09:05'
labels: []
dependencies: []
references:
  - plugins/scanners/php/src/syntax.ts
  - plugins/scanners/php/src/index.ts
  - test-bun/php-scanner.test.ts
  - plugins/scanners/php/package.json
  - docs/scanners/php/index.md
  - package.json
  - bun.lock
  - patches/php-parser@3.7.0.patch
modified_files:
  - test-bun/php-scanner.test.ts
  - patches/php-parser@3.7.0.patch
  - package.json
  - plugins/scanners/php/package.json
  - bun.lock
  - plugins/scanners/php/src/syntax.ts
  - plugins/scanners/php/src/index.ts
  - docs/scanners/php/index.md
ordinal: 748000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Developers scanning modern PHP projects need Groma to recognize declarations and operations in files using new syntax without installing a PHP runtime. The scanner currently selects PHP 8.4.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Scan representative PHP 8.5 and 8.6 source and report correct ownership, declarations and operation evidence.
- [x] #2 Reject malformed input without publishing partial evidence and preserve existing supported PHP scans.
- [x] #3 Document the parser coverage and limitations, and keep scanner distribution metadata accurate.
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
1. Keep php-parser 3.7.0 bundled and use its PHP 8.5 pipe grammar. Patch its argument parser for PHP 8.6 partial application and close gaps in PHP 8.5 clone and final promotion. Source stays intact for UTF-16 offsets. Existing OKF Code references and C4 ownership remain unchanged.
2. Exercise the packaged scanner and outline on PHP 8.5 and 8.6 syntax. Current fixtures stop before pipes and placeholders. A valid file would fail or report false invocations and HTTP requests when only a Closure is created. Check a nested executed call, the owning symbol and position, and rejection of malformed placeholders, since the current syntax failure test only checks an incomplete declaration.
3. Update scanner metadata, diagnostics and PHP docs, then run focused checks and bun run check.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The packaged regression first failed at final constructor promotion. The latest published php-parser 3.7.0 already implements pipes but lacks partial application. The Bun patch extends its grammar without rewriting source text. It also handles named arguments after unpacking directly, so the scanner no longer suppresses parser errors or filters error messages. The scanner package is 0.3.0. No new C4 or OKF concepts.
References: https://www.php.net/manual/en/migration85.new-features.php and https://www.php.net/manual/en/functions.partial-application.php. Checked placeholder ordering and clone argument naming against PHP-8.6 Zend/zend_language_parser.y, Zend/zend_compile.c and Zend/zend_builtin_functions.stub.php.
Focused verification: bun install --frozen-lockfile --ignore-scripts applied the patch. bun test test-bun/php-scanner.test.ts test-bun/php-http.test.ts passed 19 tests and 76 assertions. Biome lint passed for all three changed TS files. Scanner-flow coverage observes a real nested invocation after a non-BMP character, preserved operation ownership, a matching outline entry, absence of an immediate HTTP request and rejection of six malformed examples. The scanner does not validate runtime signatures or resolve indirect pipe calls.

Linux verification with Bun 1.4.4 and Node 26.14.0. The first container runs lacked native build tools, IPv6 for the local registry and an init process for the detached worker. After correcting the test environment, bun run check passed with 29 Node tests and 997 Bun tests, 67 skipped. The PHP fresh-checkout test was among the skips. Building the package separately and setting GROMA_TEST_PACKAGES for that test passed all seven assertions without project dependencies or language tools. The packaged scanner also refreshed a 458-component project without changing its architecture documents. Readability review flagged only unchanged lines.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The bundled PHP scanner and source outline read PHP 8.5 pipes, clone arguments and final promoted properties, plus PHP 8.6 partial applications. Placeholder calls retain evaluated arguments and source positions without claiming a target invocation. Syntax errors abort observation. The scanner remains a source analyzer and does not perform compiler-level checks.
<!-- SECTION:FINAL_SUMMARY:END -->

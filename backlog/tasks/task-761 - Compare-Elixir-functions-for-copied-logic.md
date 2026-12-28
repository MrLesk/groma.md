---
id: TASK-761
title: Compare Elixir functions for copied logic
status: Done
assignee: []
created_date: '2026-12-21T07:17:00Z'
updated_date: '2026-12-28T20:20:30Z'
field_updated_at:
  status: '2026-12-28T20:20:30.349Z'
  content: '2026-12-28T20:20:30.349Z'
labels: []
dependencies: []
references:
  - plugins/scanners/elixir/src/source.ts
  - docs/architecture-findings.md
  - docs/scanners/elixir/index.md
  - https://github.com/MrLesk/groma.md/pull/273
modified_files:
  - plugins/scanners/elixir/src/tokens.ts
  - plugins/scanners/elixir/src/source.ts
  - test/fixtures/elixir-mix/apps/tool/lib/tool/copies.ex
  - test-bun/elixir-scanner.test.ts
  - docs/scanners/elixir/index.md
  - docs/architecture-findings.md
  - features/elixir-phoenix-ash.feature
  - plugins/scanners/elixir/package.json
  - bun.lock
  - docs/scanners/elixir/validation.md
  - groma/systems/groma-md/containers/cli/components/elixir-scanner.md
ordinal: 793000
workflow_history:
  - at: '2026-12-28T19:55:44Z'
    from: Done
    status: In Progress
  - at: '2026-12-28T20:20:30Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Elixir scanner reports named functions as operations without a line range or body tokens, so scan findings and `groma lint` never compare Elixir code, while the Ruby, Python, PHP and other scanners supply that evidence. Elixir projects therefore show no copied or near-copied functions. Elixir differs from those languages in two ways the tokens must respect: one function is several clauses selected by parameter patterns and guards, and variables are declared by patterns rather than by assignment statements.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every Elixir function operation with a body supplies its inclusive line range and binding-normalized tokens covering all its clauses, including their parameter patterns and guards.
- [x] #2 Two functions that differ only in their own name and in local variable names supply equal tokens; functions that differ in a called name, module, atom, literal, operator or pattern shape do not.
- [x] #3 A name declared by the pattern of a fn, case or other arrow clause is a variable of that clause; a pinned name reads the enclosing variable.
- [x] #4 A function without a body, such as defdelegate, and macros, guards and protocol signatures supply no tokens.
- [x] #5 The Elixir scanner page and the architecture findings page state what Elixir compares.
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
OKF and C4: tokens are scanner evidence on existing operations. They add no stored metadata, no Markdown and no architecture element; core already owns the comparison and the finding.

1. plugins/scanners/elixir/src/tokens.ts reads one function's clauses into tokens: per clause `def`, the parameter patterns without the function name and the surrounding parentheses, the guard, the body. Local variables become slots in order of first appearance. A `->` clause has variables of its own: names in its pattern are declared there, `^name` and a name after `::` in a bit-string read the enclosing variable, and `cond` conditions and `after` timeouts declare nothing. Bit-string types keep their text. Called names, members, modules, attributes, `&name/arity` and `__MODULE__` forms keep their text. Quoted text without interpolation is one token.
2. plugins/scanners/elixir/src/source.ts attaches the range and tokens to each executable function operation. A function with no body (defdelegate) gets none.
3. Documentation: a Compared operations section on the Elixir page, Elixir in the covered languages of docs/architecture-findings.md, a scenario in features/elixir-phoenix-ash.feature, and the validation record.
4. Package version 0.1.2.

Test (one, in test-bun/elixir-scanner.test.ts, fixture test/fixtures/elixir-mix/apps/tool/lib/tool/copies.ex). Rule and authority: AC 1 to 4 and the compared operations rule in docs/architecture-findings.md. Wrong results it detects: a renamed copy with different tokens; a changed call or a changed clause pattern with equal tokens; a `fn` pattern name taken for the enclosing variable; a pinned name taken for a new variable; a bit-string size or a receive timeout that names another parameter, or another bit-string type, with equal tokens; a range that leaves out the second clause; tokens on a delegate. Gap: no Elixir test read tokens.

Keep the called function name in a pipeline with a bare right side. Criterion 2 requires different calls to remain distinct. The existing copies fixture has no bare pipeline, and changing the last call from save to delete still produces an identical match. Add a renamed copy and a changed call to that fixture and compare the emitted tokens.

Clause variables must point to the parameter they use. The original size case changed both the bit-string size and the timeout, which could hide a dropped reference to either. Change each one separately in the existing fixture and reuse the operation lookup for three-argument functions.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification: test-bun/elixir-scanner.test.ts passes 5 tests. The new test was checked against two deliberately wrong versions and failed on each: patterns that look up the enclosing variable, and a pin that declares a variable. bun run check: Biome and the type check pass; the Bun suite reports 1025 passed, 66 skipped and 12 failed on this computer. The 12 are in the Angular, Dart, Java and npm trust suites and come from local tools (Dart SDK and JDK versions other than the pinned ones, the local npm CA setup); the Angular one fails the same way on unmodified main. The Elixir, fresh-checkout and architecture-findings suites pass.

Qualification: the ten public repositories of the validation record, at the same commits, scanned twice with equal observations and run through init, plugin add, scan and a repeat scan with equal finding counts. Results are in docs/scanners/elixir/validation.md.

Correction during the work: the first version kept the quotation marks of every string and the parentheses of every parameter list as tokens. Functions that map one literal to another clause by clause then consisted mostly of shared punctuation and were reported as near-copies (248 livebook findings, 216 after the change). Quoted text without interpolation became one token and the parameter parentheses were dropped.

Review round (cold simplicity review, then full-context complexity review, 2026-12-21 and 22). Simplicity findings applied: the scanner page said a name bound with `=` or `<-` belongs to its clause, while a name an enclosing clause already has keeps that slot; it did not say that a clause without a body counts toward the line range or that the `do`, `end` and `do:` around a body are left out. Two conditions for cases that cannot occur were removed and three functions renamed. Defects from the full-context review, each reproduced and covered by a fixture pair that failed first: a size after `::` and a bit-string type were read as new variables, so `size(n)` and `size(m)`, and `binary` and `bits`, compared equal; a `receive ... after` timeout was read as a pattern. Finding counts on the ten repositories did not change. Not applied: moving the unary operator reader to syntax.ts, because calls.ts has its own capture test and changing it is outside this task.

Reproduced identical tokens for pipelines ending in save and delete. The scanner now keeps the function to the right of a pipe, while renamed variables still compare equally. Verified the three pipeline fixtures alongside the clause, bit-string, timeout, pinned variable and delegate cases. Five packaged scanner tests passed with 45 assertions. The full bun run check passed (1,104 Bun tests passed, 60 skipped). Readability and both simplicity reviews are complete. A bare name outside a pipe can still mean either a variable or a zero-argument call, as documented.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Elixir supplies the same operation ranges and tokens that core already compares for other languages. Pipeline calls keep their names to avoid reporting different actions as copies.
<!-- SECTION:FINAL_SUMMARY:END -->

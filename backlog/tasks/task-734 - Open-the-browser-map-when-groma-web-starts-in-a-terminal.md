---
id: TASK-734
title: Open the browser map when groma web starts in a terminal
status: Done
assignee:
  - '@claude'
created_date: '2026-12-15T22:31:47Z'
updated_date: '2026-12-16T00:39:33Z'
field_updated_at:
  status: '2026-12-16T00:15:21.647Z'
  assignee: '2026-12-16T00:00:05.333Z'
  content: '2026-12-16T00:39:33.524Z'
labels: []
dependencies: []
references:
  - src/cli.ts
modified_files:
  - src/browser-launch.ts
  - src/cli.ts
  - README.md
  - docs/product-model.md
  - docs/viewers/web/index.md
  - test-bun/web-browser-open.test.ts
  - groma/systems/groma-md/containers/cli/components/cli-commands.md
type: enhancement
ordinal: 767000
workflow_history:
  - at: '2026-12-15T22:31:48Z'
    status: To Do
  - at: '2026-12-16T00:00:05Z'
    from: To Do
    status: In Progress
  - at: '2026-12-16T00:15:21Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4, 5], dod: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`groma web`, the launcher row and the `groma init` prompt "Open the browser map now?" all say they open the browser map, but Groma only starts the server and prints its address. A person then has to copy the URL. The map should open when a person starts it in a terminal and stay closed for agents, scripts and Backlog.md, which start Groma without a terminal. `--no-open` keeps it closed on request.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `groma web` in an interactive terminal opens the printed URL in the default browser on macOS, Linux and Windows.
- [x] #2 `groma web --no-open`, and any start without an interactive terminal, including the one Backlog.md makes, opens no browser.
- [x] #3 When the browser cannot be opened, the command keeps running and the URL is still printed.
- [x] #4 Yes to "Open the browser map now?" in `groma init` and the launcher's `groma web` row open the map.
- [x] #5 Help, README and product docs describe when the map opens and the `--no-open` flag.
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
1. New src/browser-launch.ts (CLI layer, component cli-commands) with one function, openBrowserForPerson(url, { open, interactiveTerminal }). It holds the whole rule: it opens only when --no-open was not given and standard input and output are both a terminal, and does nothing otherwise. It runs the platform commands backlog browser uses (src/utils/browser-launch.ts in Backlog.md): open on macOS, xdg-open on Linux, cmd /c start "" <url> on Windows, with all output ignored. A missing opener (the spawn throws) or a failing one (its exit code is never read) changes nothing: the URL is printed first and the server keeps running. Where Groma differs from backlog browser: Backlog opens without a terminal check and also reads autoOpenBrowser and BROWSER. Groma adds the terminal check (criterion 2, maintainer decision of 2026-12-15) and has no config key (settled in scoping) and no BROWSER (not asked).
2. src/cli.ts: groma web gets --no-open. openWeb, startWeb and startWebOnNextPort take one WebStartOptions object { port, scan, open, themeFiles } instead of positional arguments, so the two flags scan and open cannot be swapped. announceWeb prints the URL, then calls openBrowserForPerson(url, { open, interactiveTerminal: interactiveTerminal() }). That happens when the server listens, before the initial scan, so the browser shows the startup progress, and it covers the normal start and the next-free-port start. The launcher row and Yes to "Open the browser map now?" in groma init call openWeb with open: true; both only run in an interactive terminal. The --no-scan help says start instead of open.
3. Texts: help for --no-open says when the browser opens; README step 2; docs/product-model.md step 1; docs/viewers/web/index.md opening paragraph. They say exactly who gets no browser: Backlog.md, and agents and scripts that run commands without a terminal; automation that runs groma web inside a terminal should pass --no-open. The launcher row, the init prompt, the human guide (src/instructions.ts) and docs/agent-instructions/inspect.md are true after the change and stay as they are (no edit to src/welcome/model.ts, which TASK-738 changes).
4. Test test-bun/web-browser-open.test.ts. Rule: criteria 1 to 3 and the maintainer decision. Gap: no test starts groma web through the CLI; web-startup and web-workspace call startWebViewer directly, so nothing covers the open. The test runs the real CLI (web --port 0 --no-scan) in an initialized temp project, with PATH set to a temp folder holding only stand-in open and xdg-open scripts that record their argument, so no real browser can be reached. Cases: (a) in a pseudo-terminal the stand-in receives exactly the printed URL; catches no open or a wrong address. (b) pseudo-terminal with --no-open records nothing for two seconds; catches an ignored flag. (c) started exactly as Backlog.md starts it (stdout and stderr piped, stdin left at Bun's default ignore) records nothing for two seconds; catches a dropped terminal check, which would open tabs for Backlog and for agents and scripts that run commands without a terminal. (d) a stand-in that fails, and no opener at all: the URL is printed, the server answers and Ctrl-C (SIGINT) still stops it with exit 0; catches an opener failure that ends or breaks the start. Every test stops the command only after /ready answers, and the fixture kills any command a failed assertion left running. POSIX only (Bun pseudo-terminals), skipped on Windows like the other POSIX-only tests.
5. Hand checks in scratch copies with a recording opener: the launcher row and Yes in groma init open the map (criterion 4); a real backlog-bin browser start of groma web records nothing (criterion 2).
6. Scan and fold the new file into cli-commands; bun run check; codehygiene on the changed lines.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented as planned. Rebased onto Groma main 12a97b13 (TASK-738) without conflicts; this task does not touch src/welcome/model.ts or src/plugins/settings*.ts.

How Backlog.md decides (read from Backlog.md origin/main, nothing run there): backlog browser passes options.open !== false to BacklogServer.start, which opens when that flag and config autoOpenBrowser (default true) allow, through src/utils/browser-launch.ts (BROWSER, else open, cmd /c start "" <url>, xdg-open); it has no terminal check. Backlog starts Groma in src/server/groma-plugin.ts with Bun.spawn([...cli.command, "web", "--port", "0", "--no-scan", ...themeArgs], { cwd, stdout: "pipe", stderr: "pipe", env }); Bun's default stdin is "ignore". No Backlog.md change is needed.

Corrections during the work:
- The first negative tests checked for a record right after stopping the command. Mutation runs showed that missed a dropped terminal check: the command stopped before the stand-in wrote. They now wait two seconds for a record (a stand-in records within about 400 ms here).
- The first positive test stopped the command before its startup finished; Ctrl-C before the startup finishes stops it with exit 130, which failed one run. Every stop now waits for /ready.
- A failed assertion left its groma web running (two servers from mutation runs in my scratch copy, pids 94301 and 95566, which I stopped). The fixture now kills every command it started.

Verification:
- bun test test-bun/web-browser-open.test.ts: 5 pass. Against main's cli.ts: 3 fail (no open; --no-open unknown option; failing opener never called).
- Mutations, each caught by one test: dropping the terminal check, or passing interactiveTerminal: true from cli.ts, fails the Backlog-start test; ignoring the open flag fails the --no-open test; removing the try/catch fails the missing-opener test (exit 130); Backlog's awaited Bun.$ opener without catch fails the failing-opener test.
- Proof that the start Backlog makes has no terminal: a parent run inside a pseudo-terminal (stdin and stdout TTY) spawned a child with Backlog's exact options; the child saw stdin and stdout not TTY. The real Backlog run below showed stdin /dev/null and stdout and stderr as sockets for the groma child.
- Hand checks in a scratch copy of the worktree whose opener was replaced by a recording script (no real browser can open), with a scratch copy of backlog-groma-playground:
  - Launcher (tui-test, groma with no arguments): Enter on the groma web row printed groma web at http://127.0.0.1:4747 and the recorder got http://127.0.0.1:4747. Ctrl-C exit 0, port free.
  - groma init in a fresh git folder (tui-test): name, folder, Yes to the first scan, Yes to "Open the browser map now?" printed groma web at http://127.0.0.1:4747 and the recorder got that URL. Ctrl-C exit 0, port free.
  - Real Backlog: backlog-bin browser --no-open --port 28734 with GROMA_BIN pointing at the scratch copy; /plugins/groma/ answered 200 and Backlog started groma web --port 0 --no-scan --theme-file ... (pid 34979); nothing was recorded. Backlog stopped by its pid 33751 (SIGTERM); the groma child ended and the port was free.
- groma web --help lists --no-open "do not open the browser (only a start from an interactive terminal opens it)" and --no-scan "start without running an initial scan"; Backlog's help probe still finds --no-scan and --theme-file.
- bun run check after the rebase: exit 0. Biome's 2 warnings and 2 infos are in untouched files (plugins/scanners/php/build.ts, test-bun/vue-scanner.test.ts, test-bun/certificate-trust.test.ts, test-bun/execution-evidence.test.ts); tsc clean; Node 29 pass; Bun 1016 pass, 67 skip, 0 fail.
- codehygiene on src/browser-launch.ts, src/cli.ts and the test: clean. Afterwards one comment in browser-launch.ts was reworded (platform commands); lint, tsc and the focused test passed again.
- groma scan created groma/.../browser-launch.md for the new file; groma edit cli-commands --combine browser-launch folded it into cli-commands, so the commit changes only cli-commands.md.

Not verified: the Windows command (cmd /c start "" <url>) and the real macOS open and Linux xdg-open launching a browser; tests and hand checks stop at the command invocation.

Routine choices: open when the server listens rather than after the initial scan, so the browser shows startup progress; no message when opening fails (the URL is printed first); no BROWSER variable and no config key; the launcher row text keeps "scan", which is a separate older issue at a superproject root.

Criterion 1 is checked on this evidence: the stand-in test on macOS (the same test runs on Linux in CI, skipped on Windows), and the three platform commands matching the opener Backlog.md ships for backlog browser. A real browser launch was not tried on purpose, because this machine is a person's desktop.

Revision after the coordinator's cold review (no blocking issue):
- The docs overclaimed. docs/viewers/web/index.md said agents, scripts and Backlog.md start groma web without an interactive terminal, and README.md said agents and scripts get only the printed address. Automation that runs inside a pseudo-terminal (tmux panes, script, expect, tui-test, terminal sessions some agent tools offer) has both streams on a terminal and does get a browser; the reviewer's pseudo-terminal driver showed it. Both places now say that agents and scripts that run commands without a terminal, and Backlog.md, get only the printed address, and that automation running groma web inside a terminal should pass --no-open. The same overclaim in the doc comments of openBrowserForPerson (src/browser-launch.ts) and interactiveTerminal (src/cli.ts) is corrected; no behaviour change.
- Rebased onto Groma main 676caca5 (TASK-741). Its new paragraph under "Layout and panels" in docs/viewers/web/index.md did not overlap this task's opening paragraph; both texts are kept.

Known limits (no code change):
- On Linux without DISPLAY or WAYLAND_DISPLAY, for example over SSH, xdg-open falls back to text browsers. The opener's ignored stdin, stdout and stderr keep them off the person's terminal streams, but a browser that reopens /dev/tty was not ruled out. The fix, if someone reports it, is to skip xdg-open when neither variable is set.
- Unlike backlog browser, Groma ignores BROWSER and has no persistent opt-out such as autoOpenBrowser; --no-open is the switch.

Checks for the revision: bun run check on the rebased tree exit 0 (Biome 2 warnings and 2 infos in the same untouched files; tsc clean; Node 29 pass; Bun 1016 pass, 67 skip, 0 fail). The interactiveTerminal comment was reworded once more while the check ran ("as when a person types the command"); Biome, tsc and test-bun/web-browser-open.test.ts (5 pass) were rerun after it. codehygiene on src/browser-launch.ts and src/cli.ts: clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
groma web now opens the printed address in the default browser when a person starts it from an interactive terminal (standard input and output both a terminal). --no-open keeps it closed, and every start without an interactive terminal stays closed: the start Backlog.md makes for its Architecture page (stdout and stderr piped, stdin ignored), so Backlog.md needs no change, and agents and scripts that run commands without a terminal. Automation that runs groma web inside a terminal (tmux, script, expect) looks like a person and should pass --no-open; the docs say so. The whole rule is one function, openBrowserForPerson(url, { open, interactiveTerminal }) in src/browser-launch.ts, called from announceWeb in src/cli.ts right after the address is printed, so the browser shows the startup progress; it runs the platform commands backlog browser uses (open, xdg-open, cmd /c start). An opener that is missing or fails is ignored: the command keeps running with its address printed. The launcher's groma web row and Yes to "Open the browser map now?" in groma init go through the same start with open: true. openWeb now takes an options object so scan and open cannot be swapped. Help, README, docs/product-model.md and docs/viewers/web/index.md say when the browser opens and name --no-open. Evidence: test-bun/web-browser-open.test.ts (5 tests through the real CLI with stand-in openers in a pseudo-terminal and in Backlog's spawn; 3 fail against main, each mutation caught), hand checks of the launcher row, groma init and a real backlog-bin browser start with a recording opener, bun run check exit 0 after rebasing onto 12a97b13. Not verified: Windows, and a real browser launch on macOS or Linux. Known limits in the notes: xdg-open without a display, and no BROWSER or persistent opt-out.
<!-- SECTION:FINAL_SUMMARY:END -->

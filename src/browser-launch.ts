/** The command that opens a URL in the default browser: the same platform commands `backlog browser` runs. */
function browserCommand(url: string): string[] {
  switch (process.platform) {
    case 'darwin': return ['open', url]
    case 'win32': return ['cmd', '/c', 'start', '', url]
    default: return ['xdg-open', url]
  }
}

/**
 * Opens the URL in the default browser only for a person: the command was started from an interactive terminal, and
 * without --no-open, which makes `open` false. Backlog.md, and agents and scripts that run commands without a terminal,
 * start Groma without one, so their runs never open a browser. Automation inside a terminal, such as a tmux pane, looks
 * like a person here and needs --no-open.
 *
 * The caller prints the URL first. A browser that cannot be opened, for example on a computer without a desktop,
 * therefore changes nothing: the command keeps running and the person opens the printed URL.
 */
export function openBrowserForPerson(url: string, start: { open: boolean; interactiveTerminal: boolean }): void {
  if (!start.open || !start.interactiveTerminal) return
  try {
    // The exit code is never read: an opener that runs and fails is ignored like one that is missing.
    Bun.spawn(browserCommand(url), { stdin: 'ignore', stdout: 'ignore', stderr: 'ignore' })
  } catch {
    // No opener command on this computer.
  }
}

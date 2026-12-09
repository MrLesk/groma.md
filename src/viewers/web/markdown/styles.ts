export const markdownCss = `
  .md-editor-field { position: relative; display: grid; gap: 6px; text-transform: none; letter-spacing: normal; }
  .md-editor-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .md-editor-shell {
    position: relative; display: flex; flex-direction: column;
    border: 1px solid var(--hairline); border-radius: 8px; overflow: visible;
    background: color-mix(in srgb, var(--paper) 82%, transparent);
  }
  .md-editor-shell:focus-within { border-color: var(--highlight); box-shadow: 0 0 0 1px var(--highlight); }

  .md-mode-tabs {
    display: inline-flex; gap: 2px; padding: 2px;
    border: 1px solid var(--hairline); border-radius: 6px;
    background: color-mix(in srgb, var(--paper) 65%, transparent);
  }
  .md-mode-tab {
    border: 0; border-radius: 4px; padding: 3px 9px; cursor: pointer;
    background: transparent; color: var(--muted); font-size: 10px; font-weight: 500;
    letter-spacing: 0.04em; text-transform: none;
  }
  .md-mode-tab:hover { color: var(--ink); }
  .md-mode-tab[aria-selected="true"] {
    color: var(--paper); background: color-mix(in srgb, var(--ink) 88%, transparent);
  }

  .md-toolbar {
    display: flex; flex-wrap: wrap; align-items: center; gap: 3px;
    padding: 6px 8px; border-bottom: 1px solid var(--hairline);
    background: color-mix(in srgb, var(--ink) 3%, var(--paper));
    border-radius: 8px 8px 0 0;
  }
  .md-toolbar[hidden] { display: none; }
  .md-tool-sep { width: 1px; height: 16px; margin: 0 3px; background: var(--hairline); flex: none; }
  .md-tool-btn {
    display: inline-flex; align-items: center; justify-content: center;
    min-width: 26px; height: 26px; padding: 0 5px; border: 1px solid transparent; border-radius: 5px;
    background: transparent; color: var(--ink); font-size: 12px; line-height: 1; cursor: pointer;
  }
  .md-tool-btn:hover { background: var(--hover); border-color: var(--hairline); }
  .md-tool-mono { font-family: 'SF Mono', ui-monospace, Menlo, monospace; font-size: 11px; }
  .md-tool-text { font-family: 'SF Mono', ui-monospace, Menlo, monospace; font-size: 10px; font-weight: 600; padding: 0 6px; }

  .md-style-trigger {
    width: 140px; flex: 0 0 140px; height: 26px; padding: 0 8px;
    display: inline-flex; align-items: center; justify-content: space-between; gap: 6px;
    border: 1px solid var(--hairline); border-radius: 5px; cursor: pointer;
    background: color-mix(in srgb, var(--paper) 85%, transparent); color: var(--ink); font-size: 11px;
  }
  .md-style-trigger:hover { background: var(--hover); }
  .md-style-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; flex: 1 1 auto; }
  .md-style-chevron { color: var(--muted); font-size: 10px; flex: none; }

  .md-popover-anchor { position: relative; display: inline-flex; }
  .md-popover {
    position: absolute; top: calc(100% + 4px); left: 0; z-index: 40;
    min-width: 190px; max-width: 280px; padding: 6px; display: grid; gap: 4px;
    border: 1px solid var(--hairline); border-radius: 8px;
    background: var(--paper); color: var(--ink);
    box-shadow: 0 12px 32px color-mix(in srgb, var(--ink) 20%, transparent);
  }
  .md-popover[hidden] { display: none; }
  .write-form .md-popover-input {
    padding: 5px 8px; height: 28px; font-size: 11px; border-radius: 5px;
    background: color-mix(in srgb, var(--ink) 4%, var(--paper));
  }
  .md-popover-submit {
    border: 1px solid var(--accent); border-radius: 5px; padding: 5px 10px;
    background: transparent; color: var(--accent-text); font-size: 11px; cursor: pointer;
  }
  .md-popover-submit:hover { background: var(--hover); }
  .md-popover-list { max-height: 190px; overflow-y: auto; display: grid; gap: 2px; }
  .md-popover-empty { padding: 8px; color: var(--muted); font-size: 11px; text-align: center; }
  .md-popover-item {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    width: 100%; border: 0; border-radius: 5px; padding: 5px 8px; text-align: left;
    background: transparent; color: var(--ink); font-size: 11px; cursor: pointer;
  }
  .md-popover-item:hover { background: var(--hover); }
  .md-popover-item code { color: var(--muted); font-size: 10px; flex: none; }
  .md-popover-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .md-grid-caption { font-size: 10px; color: var(--muted); text-align: center; padding-bottom: 2px; }
  .md-table-grid { display: grid; grid-template-columns: repeat(5, 22px); gap: 4px; justify-content: center; padding: 2px; }
  .md-grid-cell {
    width: 22px; height: 22px; padding: 0; border: 1px solid var(--hairline); border-radius: 3px;
    background: color-mix(in srgb, var(--ink) 4%, transparent); cursor: pointer;
  }
  .md-grid-cell.active { border-color: var(--highlight); background: color-mix(in srgb, var(--highlight) 28%, transparent); }

  .md-work-area { display: grid; grid-template-columns: minmax(0, 1fr); min-height: 180px; }
  .md-work-area[data-editor-mode="split"] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .md-cm-host { min-height: 180px; max-height: 360px; overflow: auto; }
  .md-cm-host[hidden], .md-preview-pane[hidden] { display: none; }
  .md-work-area[data-editor-mode="split"] .md-cm-host { border-right: 1px solid var(--hairline); }
  .md-preview-pane {
    min-height: 180px; max-height: 360px; overflow: auto; padding: 10px 12px;
    color: var(--ink); font-size: 12px; line-height: 1.6;
  }

  .md-cm-host .cm-editor { height: 100%; min-height: 180px; background: transparent; color: var(--ink); outline: none; }
  .md-cm-host .cm-scroller { font: 12px/1.6 'SF Mono', ui-monospace, Menlo, monospace; padding: 8px 0; }
  .md-cm-host .cm-content { padding: 0 10px; caret-color: var(--ink); }
  .md-cm-host .cm-line { padding: 0 2px; }
  .md-cm-host .cm-md-h1 { font-size: 1.38em; font-weight: 700; line-height: 1.35; }
  .md-cm-host .cm-md-h2 { font-size: 1.24em; font-weight: 700; line-height: 1.35; }
  .md-cm-host .cm-md-h3 { font-size: 1.13em; font-weight: 650; line-height: 1.4; }
  .md-cm-host .cm-md-h4 { font-size: 1.05em; font-weight: 600; }
  .md-cm-host .cm-md-h5 { font-size: 0.98em; font-weight: 600; }
  .md-cm-host .cm-md-h6 { font-size: 0.92em; font-weight: 600; color: var(--muted); }
  .md-cm-host .cm-md-quote { border-left: 2px solid var(--hairline); padding-left: 8px; color: var(--muted); }
  .md-cm-host .cm-md-codeblock { background: color-mix(in srgb, var(--ink) 6%, transparent); }
  .md-cm-host .cm-md-table { background: color-mix(in srgb, var(--ink) 3%, transparent); }
  .md-cm-host .cm-record-link {
    color: var(--highlight-text); text-decoration: underline; text-underline-offset: 2px;
    background: color-mix(in srgb, var(--highlight) 12%, transparent); border-radius: 3px; cursor: pointer;
  }

  .md-editor-footer {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 5px 10px; border-top: 1px solid var(--hairline);
    color: var(--muted); font-size: 10px;
    background: color-mix(in srgb, var(--ink) 2%, var(--paper));
    border-radius: 0 0 8px 8px;
  }
  .md-footer-attach {
    border: 0; padding: 0; background: transparent; color: var(--muted);
    font-size: 10px; text-align: left; cursor: pointer;
  }
  .md-footer-attach:hover { color: var(--ink); text-decoration: underline; }
  .md-cursor-pos { font-family: 'SF Mono', ui-monospace, Menlo, monospace; white-space: nowrap; }

  .md-hover-card {
    position: fixed; z-index: 80; display: flex; align-items: center; gap: 8px;
    padding: 6px 10px; border: 1px solid var(--hairline); border-radius: 8px;
    background: var(--paper); color: var(--ink); font-size: 11px;
    box-shadow: 0 10px 28px color-mix(in srgb, var(--ink) 22%, transparent);
  }
  .md-hover-card[hidden] { display: none; }
  .md-hover-card-meta { color: var(--muted); font-size: 10px; }
  .md-hover-card button, .md-hover-card a {
    border: 1px solid var(--hairline); border-radius: 5px; padding: 2px 7px;
    background: transparent; color: var(--ink); font-size: 10px; text-decoration: none; cursor: pointer;
  }
  .md-hover-card button:hover, .md-hover-card a:hover { background: var(--hover); }

  .write-form .md-synced-textarea {
    position: absolute; width: 1px; height: 1px; min-height: 0; padding: 0; margin: 0;
    border: 0; opacity: 0; pointer-events: none; overflow: hidden;
  }

  .md-prose { color: var(--ink); line-height: 1.65; overflow-wrap: anywhere; }
  .md-prose :where(h1, h2, h3, h4, h5, h6) { margin: 0.75em 0 0.35em; line-height: 1.3; color: var(--ink); }
  .md-prose :where(h1, h2, h3, h4, h5, h6):first-child { margin-top: 0; }
  .md-prose h2 { font-size: 1.24em; }
  .md-prose h3 { font-size: 1.12em; }
  .md-prose h4 { font-size: 1.03em; }
  .md-prose h5 { font-size: 0.96em; }
  .md-prose h6 { font-size: 0.9em; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
  .md-prose :where(p, ul, ol, blockquote, pre, table) { margin: 0 0 0.75em; }
  .md-prose :where(p, ul, ol, blockquote, pre, table):last-child { margin-bottom: 0; }
  .md-prose :where(ul, ol) { padding-left: 1.6em; }
  .md-prose ul.contains-task-list { list-style: none; padding-left: 0.25em; }
  .md-prose .task-list-item-checkbox { width: auto; margin-right: 6px; vertical-align: middle; }
  .md-prose code {
    padding: 1px 4px; border-radius: 4px; font: 0.92em/1.4 'SF Mono', ui-monospace, Menlo, monospace;
    background: color-mix(in srgb, var(--ink) 8%, transparent);
  }
  .md-prose pre {
    padding: 9px 11px; border-radius: 6px; border: 1px solid var(--hairline);
    overflow-x: auto; background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .md-prose pre code { padding: 0; background: transparent; }
  .md-prose blockquote {
    padding: 6px 10px; border-left: 3px solid var(--hairline); color: var(--muted);
    background: color-mix(in srgb, var(--ink) 3%, transparent); border-radius: 0 6px 6px 0;
  }
  .md-prose blockquote.md-callout { color: var(--ink); }
  .md-prose .md-callout-title { font-weight: 600; font-size: 11px; margin-bottom: 4px; letter-spacing: 0.03em; }
  .md-prose .md-callout-note { border-left-color: #3b82f6; }
  .md-prose .md-callout-tip { border-left-color: #10b981; }
  .md-prose .md-callout-important { border-left-color: #8b5cf6; }
  .md-prose .md-callout-warning { border-left-color: #f59e0b; }
  .md-prose .md-callout-caution { border-left-color: #ef4444; }
  .md-prose table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  .md-prose :where(th, td) { border: 1px solid var(--hairline); padding: 5px 8px; text-align: left; }
  .md-prose th { background: color-mix(in srgb, var(--ink) 5%, transparent); font-weight: 600; }
  .md-prose img { max-width: 100%; height: auto; border-radius: 6px; border: 1px solid var(--hairline); display: block; margin: 6px 0; }
  .md-prose hr { border: 0; border-top: 1px solid var(--hairline); margin: 10px 0; }
  .md-prose a { color: var(--highlight-text); text-underline-offset: 2px; }
  .md-prose a.md-record-link {
    display: inline-block; padding: 0 5px; border-radius: 4px; text-decoration: none;
    color: var(--highlight-text); background: color-mix(in srgb, var(--highlight) 14%, transparent);
    border: 1px solid color-mix(in srgb, var(--highlight) 28%, transparent); font-size: 0.94em;
  }
  .md-prose a.md-record-link:hover { background: color-mix(in srgb, var(--highlight) 24%, transparent); }

  .details-history-back { align-self: flex-start; margin-bottom: 12px; max-width: calc(var(--details-content, 100%) - 50px); }
  #project-editor { width: min(580px, calc(100vw - 32px)); }
  #project-editor:has([data-editor-mode="split"]), .verb-dialog:has([data-editor-mode="split"]) {
    width: min(860px, calc(100vw - 32px));
  }
  .verb-dialog { width: min(560px, calc(100vw - 32px)); }
`

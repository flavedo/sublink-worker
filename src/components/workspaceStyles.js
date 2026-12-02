export const workspaceStyles = `
  .sublink-app {
    --paper: #edf0f2;
    --surface: #f8f9f9;
    --editor: #ffffff;
    --toolbar: #f1f3f4;
    --ink: #1f2b35;
    --muted: #67737e;
    --border: #b9c3ca;
    --divider: #d5dbe0;
    --control-border: #aeb8c0;
    --soft: #e8edef;
    --accent: #3f6079;
    --selected: #e3ebf0;
    --on-selected: #29475d;
    --checkbox: #3f6079;
    --button: #3f6079;
    --button-hover: #334f66;
    --on-button: #ffffff;
    --danger: #92545a;
    --shadow: #23303a2e;
    --card-shadow: #23303a0d;
    --overlay: #16212acc;
    margin: 0;
    background:
      radial-gradient(circle at 88% 3%, #718b9e1f, transparent 28rem),
      var(--paper);
    color: var(--ink);
    color-scheme: light;
    font: 14px/1.55 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif;
  }

  .dark .sublink-app {
    --paper: #151b20;
    --surface: #1b2329;
    --editor: #202930;
    --toolbar: #252f37;
    --ink: #eef3f6;
    --muted: #aeb9c2;
    --border: #566773;
    --divider: #34414b;
    --control-border: #697b88;
    --soft: #2c3841;
    --accent: #9bb9ce;
    --selected: #263b49;
    --on-selected: #d8e9f3;
    --checkbox: #92b3c9;
    --button: #7ca3bc;
    --button-hover: #95b5cb;
    --on-button: #13212b;
    --danger: #efb0b6;
    --shadow: #00000066;
    --card-shadow: #0000002e;
    --overlay: #080d11c7;
    color-scheme: dark;
  }

  *, *::before, *::after { box-sizing: border-box; }
  [x-cloak] { display: none !important; }
  .sublink-app :is(h1, h2, h3, p, ul) { margin: 0; }
  .sublink-app ul { list-style: none; padding: 0; }
  .sublink-app :is(button, input, select, textarea) { color: inherit; font: inherit; }
  .sublink-app :is(button, summary, input[type="checkbox"]) { cursor: pointer; }
  .sublink-app a { color: inherit; }
  .sublink-app :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  .sublink-app ::placeholder { color: var(--muted); opacity: 1; }

  .sublink-workspace { min-height: 100dvh; display: flex; flex-direction: column; }
  .sublink-app .shell { width: min(100%, 1440px); padding-inline: clamp(15px, 3vw, 40px); margin-inline: auto; }
  .sublink-app main { flex: 1; padding-block: 25px 34px; }
  .app-header { background: var(--surface); border-bottom: 1px solid var(--divider); box-shadow: 0 1px 0 #ffffff80; }
  .dark .app-header { box-shadow: none; }

  .header-bar, .footer-bar, .panel-heading, .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .header-bar { min-height: 60px; padding-block: 8px; }
  .inline-actions, .dialog-actions, .footer-details, .footer-links { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  .wordmark { display: inline-flex; align-items: center; gap: 9px; font: 750 21px/1 system-ui, sans-serif; letter-spacing: -.045em; }
  .brand-icon {
    width: 29px;
    height: 29px;
    display: grid;
    place-items: center;
    border-radius: 7px;
    background: var(--button);
    color: var(--on-button);
    box-shadow: 0 5px 14px color-mix(in srgb, var(--button) 20%, transparent);
  }

  .sublink-app .action {
    min-height: 36px;
    padding: 7px 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    font-weight: 650;
    white-space: nowrap;
    text-decoration: none;
  }

  .sublink-app .action:not(:disabled):hover { background: var(--soft); }
  .sublink-app .action:disabled { opacity: .52; cursor: default; }
  .sublink-app .action.outline { background: var(--surface); border-color: var(--border); }
  .sublink-app .action.outline[aria-pressed="true"],
  .sublink-app :is(.settings-nav, .node-group-nav) .action[aria-pressed="true"] {
    background: var(--selected);
    border-color: var(--accent);
    color: var(--on-selected);
  }
  .sublink-app .action.quiet { color: var(--muted); }
  .sublink-app .action.square { width: 36px; padding: 0; }
  .sublink-app .action.primary {
    background: var(--button);
    color: var(--on-button);
    box-shadow: 0 4px 10px color-mix(in srgb, var(--button) 16%, transparent);
  }
  .sublink-app .action.primary:not(:disabled):hover { background: var(--button-hover); }
  .sublink-app .action.primary.danger { background: var(--danger); border-color: var(--danger); color: #fff; }
  .sublink-app .action.primary.danger:not(:disabled):hover { filter: brightness(.92); }
  .sublink-app :is(.action.danger, .error-text) { color: var(--danger); }

  .sublink-app h2 { font-size: 16px; font-weight: 680; }
  .sublink-app h3 { font-size: 15px; }
  .fine, .option-line small, .node-grid small { color: var(--muted); font-size: 12px; }
  .count { flex: none; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sublink-app .inline-feedback:not(:empty) { margin-top: 8px; }

  .workspace-controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
    gap: 14px;
    margin-top: 26px;
  }

  .workspace-card {
    min-width: 0;
    padding: 16px 18px;
    border: 1px solid var(--divider);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 2px 8px var(--card-shadow);
  }

  .source {
    min-width: 0;
    border: 1px solid var(--divider);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 2px 8px var(--card-shadow);
  }
  .editor-toolbar {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 9px 12px;
    padding: 10px 12px 10px 16px;
    border-radius: 9px 9px 0 0;
    border-bottom: 1px solid var(--divider);
    background: var(--toolbar);
  }

  .editor-toolbar h2 label, .section-heading h2 { display: flex; align-items: center; gap: 8px; }
  .editor-toolbar h2 label { font-size: 14px; white-space: nowrap; }
  .editor-toolbar h2 i, .section-heading h2 i { color: var(--muted); }
  .editor-actions { flex-wrap: nowrap; }
  .sublink-app .editor-size { flex: none; border-color: var(--border); }
  .short-code { display: flex; min-width: 0; align-items: center; justify-content: end; gap: 8px; font-size: 13px; }
  .short-code span { flex: none; }
  .short-code input { width: min(100%, 138px); }
  .sublink-app :is(.short-code input, .link-field, .field :is(input,textarea,select)) {
    min-width: 0;
    padding: 7px 9px;
    border: 1px solid var(--control-border);
    border-radius: 6px;
    background: var(--editor);
  }

  .sublink-app .source-input {
    display: block;
    width: 100%;
    height: 360px;
    min-height: 200px;
    resize: vertical;
    padding: 16px;
    border: 0;
    background: var(--editor);
    font: 14px/1.8 ui-monospace, "SFMono-Regular", Menlo, monospace;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .sublink-app .source-input:focus-visible { outline-offset: -2px; }
  .sublink-app .source-expanded .source-input { height: 720px; }
  .input-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 12px;
    padding: 6px 10px 6px 16px;
    border-top: 1px solid var(--divider);
  }

  .input-meta .action { min-height: 30px; }
  .editor-feedback { padding: 0 16px 10px; }
  .sublink-app .conversion-error { padding: 8px 16px; border-bottom: 1px solid var(--divider); }
  .result-panel {
    min-width: 0;
    margin-top: 14px;
    scroll-margin-block: 24px;
    padding: 16px 18px;
    border: 1px solid var(--divider);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 2px 8px var(--card-shadow);
  }
  .section-heading { min-height: 38px; padding-bottom: 12px; border-bottom: 1px solid var(--divider); }
  .section-heading h2 { font-size: 17px; }
  .workspace-card-title { min-width: 0; }
  .workspace-card-title .fine { margin-top: 2px; }
  .workspace-card .fine { font-size: 13px; }
  .status-pill {
    flex: none;
    min-height: 25px;
    padding: 3px 9px;
    border: 1px solid var(--divider);
    border-radius: 999px;
    background: var(--toolbar);
    color: var(--muted);
    font-size: 12px;
    font-weight: 650;
    line-height: 17px;
  }
  .status-pill.ready { border-color: var(--accent); background: var(--selected); color: var(--on-selected); }
  .format-list { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; padding-top: 12px; }
  .format-card {
    min-width: 0;
    min-height: 78px;
    padding: 11px;
    border: 0;
    border-radius: 9px;
    background: var(--toolbar);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 18%, transparent);
  }
  .format-card-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; }
  .format-name { display: flex; min-width: 0; align-items: center; gap: 8px; }
  .format-name i { width: 16px; color: var(--accent); text-align: center; }
  .format-name strong { font-size: 14px; }
  .format-path {
    display: block;
    min-height: 19px;
    margin-top: 7px;
    overflow: hidden;
    color: var(--muted);
    font: 12px/1.55 ui-monospace, "SFMono-Regular", Menlo, monospace;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .format-path { color: var(--ink); }
  .sublink-app .action.copy-action { min-height: 28px; padding: 3px 7px; }
  .format-card .link-field { width: 100%; margin-top: 7px; font-size: 12px; }
  .saved-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 60px;
    margin-top: 12px;
    border: 0;
    border-radius: 9px;
    background: var(--toolbar);
    color: var(--muted);
  }
  .saved-search { position: relative; display: block; margin-top: 12px; }
  .saved-search i { position: absolute; top: 50%; left: 11px; color: var(--muted); font-size: 12px; transform: translateY(-50%); }
  .saved-search input {
    width: 100%;
    min-height: 36px;
    padding: 7px 10px 7px 32px;
    border: 1px solid var(--control-border);
    border-radius: 7px;
    background: var(--editor);
  }
  .saved-list {
    display: grid;
    gap: 7px;
    max-height: 168px;
    padding: 10px 4px 0 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-color: var(--control-border) transparent;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
  }
  .saved-list:focus-visible { outline-offset: 2px; }
  .saved-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 12px;
    min-height: 44px;
    padding: 5px 6px 5px 10px;
    border: 0;
    border-radius: 9px;
    background: var(--toolbar);
  }

  .saved-key { display: flex; min-width: 0; align-items: center; gap: 8px; }
  .saved-key i { flex: none; color: var(--accent); }
  .saved-key code { min-width: 0; overflow: hidden; color: var(--ink); text-overflow: ellipsis; white-space: nowrap; }
  .saved-actions { display: flex; flex: none; align-items: center; gap: 2px; }
  .saved-actions .action { min-height: 32px; }

  .sublink-app .settings-trigger {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    min-height: 68px;
    padding: 10px 12px;
    border: 0;
    border-radius: 9px;
    background: var(--toolbar);
    text-align: start;
  }
  .settings-module .settings-trigger { width: 100%; margin-top: 12px; }

  .settings-trigger-icon {
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    border-radius: 9px;
    background: var(--selected);
    color: var(--on-selected);
  }
  .settings-trigger-copy { display: grid; min-width: 0; gap: 1px; }
  .settings-trigger-copy strong { font-size: 14px; }
  .settings-trigger-copy small { overflow: hidden; color: var(--muted); font-size: 12px; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
  .settings-trigger > i:last-child { color: var(--muted); font-size: 11px; }
  .settings-trigger:not(:disabled):hover { background: var(--soft); }
  .settings-trigger:disabled { opacity: .52; cursor: default; }
  .sublink-app:has(.settings-dialog[open]) { overflow: hidden; }

  .sublink-app .settings-dialog {
    width: min(1100px, calc(100% - 48px));
    max-width: none;
    height: min(820px, 86dvh);
    padding: 0;
    overflow: hidden;
  }

  .settings-layout { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; }
  .settings-header, .settings-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 20px;
  }

  .settings-header { border-bottom: 1px solid var(--divider); }
  .settings-header h2 { font-size: 19px; }
  .settings-footer { justify-content: end; border-top: 1px solid var(--divider); }
  .settings-footer .action { min-width: 88px; }
  .settings-main { display: grid; grid-template-columns: 170px minmax(0, 1fr); min-height: 0; }
  .settings-nav { padding: 12px 10px; border-inline-end: 1px solid var(--divider); background: var(--toolbar); }
  .sublink-app .settings-nav .action { width: 100%; justify-content: start; margin-bottom: 4px; }
  .settings-nav .action i { width: 16px; text-align: center; }
  .settings-content { min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 14px 20px 20px; background: var(--editor); }
  .settings-fields { min-width: 0; border: 0; margin: 0; padding: 0; }
  .node-group-nav { display: flex; flex-wrap: wrap; gap: 4px; padding-block: 12px 6px; }
  .sublink-app .settings-content .disclosure > summary:hover { color: var(--accent); }
  .settings-field-grid, .settings-content .field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 16px; }
  .option-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    padding-block: 6px;
    border-bottom: 1px solid var(--divider);
    cursor: pointer;
  }

  .option-line small, .node-grid small { display: block; }
  .option-line input[role="switch"] {
    appearance: none;
    position: relative;
    flex: none;
    width: 36px;
    height: 22px;
    margin: 0 1px;
    border: 1px solid var(--control-border);
    border-radius: 20px;
    background: var(--soft);
  }

  .option-line input[role="switch"]::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--muted);
  }

  .option-line input[role="switch"]:checked { background: var(--button); border-color: var(--button); }
  .option-line input[role="switch"]:checked::after { left: 17px; background: var(--on-button); }
  .node-choices, .residential-choices { margin-block: 10px; }
  .node-toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 10px; margin-bottom: 8px; }
  .node-selection-toolbar {
    margin-bottom: 10px;
    padding: 7px 9px 7px 12px;
    border: 1px solid var(--divider);
    border-radius: 8px;
    background: var(--toolbar);
  }
  .node-selection-toolbar .count { color: var(--on-selected); font-weight: 700; }
  .node-grid, .field-grid { display: grid; gap: 7px; }
  .node-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); padding: 1px 0 2px; }
  .node-grid label { display: flex; align-items: center; gap: 8px; min-height: 34px; cursor: pointer; overflow-wrap: anywhere; }
  .node-grid input[type="checkbox"] { flex: none; margin: 0; }
  .node-grid .node-option {
    min-height: 42px;
    align-items: flex-start;
    padding: 9px 10px;
    border: 1px solid var(--divider);
    border-radius: 8px;
    background: var(--editor);
    color: var(--ink);
    transition: background-color .12s ease, border-color .12s ease, box-shadow .12s ease;
  }
  .node-grid .node-option:hover {
    border-color: var(--control-border);
    background: color-mix(in srgb, var(--selected) 42%, var(--editor));
  }
  .node-grid .node-option > span { min-width: 0; padding-top: 1px; }
  .node-grid .node-option.selected {
    border-color: var(--accent);
    background: var(--selected);
    color: var(--on-selected);
    box-shadow: inset 3px 0 0 var(--accent), 0 1px 2px var(--card-shadow);
    font-weight: 650;
  }
  .node-grid .node-option:has(input:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }
  .node-option input[type="checkbox"] {
    appearance: none;
    width: 18px;
    height: 18px;
    display: grid;
    flex: none;
    place-content: center;
    margin-top: 1px;
    border: 1.5px solid var(--control-border);
    border-radius: 5px;
    background: var(--editor);
  }
  .node-option input[type="checkbox"]::after {
    content: "✓";
    color: var(--on-button);
    font-size: 12px;
    font-weight: 800;
    line-height: 1;
    opacity: 0;
    transform: scale(.7);
  }
  .node-option input[type="checkbox"]:checked {
    border-color: var(--button);
    background: var(--button);
  }
  .node-option input[type="checkbox"]:checked::after { opacity: 1; transform: scale(1); }
  .node-option input[type="checkbox"]:focus-visible { outline: none; }
  .field { display: grid; gap: 6px; margin-top: 12px; font-weight: 650; min-width: 0; }
  .sublink-app .field :is(input, textarea, select) { width: 100%; min-height: 38px; font-weight: 400; }
  .field textarea { resize: vertical; }
  .disclosure { margin-top: 8px; padding-block: 9px; border-bottom: 1px solid var(--divider); }
  .disclosure summary { font-weight: 650; }
  .disclosure .rule-grid, .accessory { margin-top: 8px; }
  .country-picker { margin: 15px 0 0; padding: 0; border: 0; min-width: 0; }
  .country-picker legend { margin-bottom: 6px; font-weight: 650; }
  .country-picker .action { min-height: 34px; padding: 4px 9px; }

  .app-footer { border-top: 1px solid var(--divider); color: var(--muted); font-size: 12px; }
  .footer-bar { flex-wrap: wrap; padding-block: 13px 16px; }
  .footer-details, .footer-links { gap: 8px 14px; }
  .footer-links a { display: inline-flex; gap: 5px; align-items: center; }
  .footer-bar a { text-decoration: none; }
  .footer-bar a:hover { text-decoration: underline; }

  .sublink-app dialog, .surface {
    padding: 20px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 18px 50px var(--shadow);
  }

  .sublink-app dialog { width: min(380px, calc(100% - 28px)); }
  .sublink-app dialog p { overflow-wrap: anywhere; }
  .sublink-app dialog::backdrop { background: var(--overlay); }
  .dialog-actions { justify-content: flex-end; margin-top: 16px; }
  .update-notice { position: fixed; bottom: 16px; right: 16px; z-index: 2; max-width: calc(100% - 32px); padding: 12px 15px; }
  .update-notice p span { color: var(--accent); font-size: 12px; }
  .update-notice .panel-heading { margin-bottom: 5px; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  @media (max-width: 860px) {
    .editor-toolbar { grid-template-columns: minmax(0, 1fr) auto; }
    .short-code { grid-column: 1 / -1; grid-row: 2; justify-content: start; }
    .short-code input { flex: 1; max-width: 220px; }
    .workspace-controls, .format-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }

  @media (max-width: 720px) {
    .workspace-controls { grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .sublink-app main { padding-top: 19px; }
    .sublink-app .source-input { height: 245px; padding-inline: 11px; }
    .sublink-app .source-expanded .source-input { height: clamp(380px, 72dvh, 720px); }
    .editor-toolbar, .input-meta { padding-inline: 10px; }
    .sublink-app .settings-dialog { width: 100%; height: 100dvh; max-height: none; margin: 0; border: 0; border-radius: 0; }
    .settings-main { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
    .settings-nav { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 8px 12px; border: 0; border-bottom: 1px solid var(--divider); }
    .sublink-app .settings-nav .action { margin: 0; }
    .settings-header, .settings-content, .settings-footer { padding-inline: 12px; }
    .settings-footer { padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
    .node-group-nav .action { padding-inline: 6px; }
  }

  @media (max-width: 480px) {
    .editor-toolbar { grid-template-columns: minmax(0, 1fr); }
    .editor-actions { flex-wrap: wrap; }
    .sublink-app .editor-actions .action:not(.square) { padding-inline: 7px; }
    .editor-actions .primary i { display: none; }
    .workspace-card, .result-panel { padding: 13px; }
    .section-heading { align-items: flex-start; }
    .workspace-card-title .fine { max-width: 220px; }
    .format-list { grid-template-columns: minmax(0, 1fr); }
    .saved-item { column-gap: 6px; padding-inline: 9px 5px; }
    .saved-actions .action.outline { padding-inline: 7px; }
    .settings-trigger-copy small { white-space: normal; }
    .settings-field-grid, .settings-content .field-grid { grid-template-columns: minmax(0, 1fr); }
  }

  @media (pointer: coarse) {
    .sublink-app .action { min-height: 44px; }
    .sublink-app .action.square { width: 44px; }
    .sublink-app :is(.source-input, .short-code input, .field :is(input, textarea, select)) { font-size: 16px; }
  }
`;

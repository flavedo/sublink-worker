export const workspaceStyles = `
  .sublink-app {
    --paper: #f3f6fb;
    --surface: #fff;
    --result: #f9fbff;
    --ink: #152540;
    --muted: #53647f;
    --border: #d8e1ef;
    --soft: #eaf0fb;
    --accent: #174794;
    --accent-hover: #103779;
    --on-accent: #fff;
    --danger: #a82f39;
    --shadow: #14356712;
    --overlay: #142b4c66;
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    color-scheme: light;
    font: 14px/1.55 "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  }

  .dark .sublink-app {
    --paper: #0e1727;
    --surface: #162136;
    --result: #15243c;
    --ink: #eef4ff;
    --muted: #aebfdb;
    --border: #384b69;
    --soft: #22385a;
    --accent: #98baff;
    --accent-hover: #b5cdff;
    --on-accent: #132343;
    --danger: #ffb2ba;
    --shadow: #0005;
    --overlay: #050a15aa;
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
  .page-heading h1:focus { outline: none; }

  .sublink-workspace {
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  .sublink-app .shell {
    width: min(100%, 1500px);
    padding-inline: clamp(16px, 3vw, 44px);
    margin-inline: auto;
  }

  .sublink-app main {
    flex: 1;
    padding-block: clamp(28px, 4.7vw, 51px) 32px;
  }

  .app-header {
    background: var(--surface);
    border-bottom: 1px solid var(--border);
  }

  .header-bar, .footer-bar, .panel-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .header-bar { min-height: 69px; padding-block: 10px; }

  .header-actions, .inline-actions, .output-actions, .dialog-actions, .footer-details, .footer-links {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .header-actions { flex-wrap: nowrap; }

  .sublink-app .wordmark {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 0;
    border: 0;
    background: none;
    font: 750 21px/1 system-ui, sans-serif;
    letter-spacing: -.05em;
  }

  .brand-icon, .entry-icon {
    width: 33px;
    height: 33px;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: var(--accent);
    color: var(--on-accent);
  }

  .sublink-app .action {
    min-height: 37px;
    padding: 7px 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: none;
    font-weight: 650;
    white-space: nowrap;
    text-decoration: none;
  }

  .sublink-app .action:hover { background: var(--soft); }
  .sublink-app .action:disabled { opacity: .62; cursor: wait; }
  .sublink-app .action.outline { background: var(--surface); border-color: var(--border); }
  .sublink-app .action.outline:hover { background: var(--soft); }
  .sublink-app .action.quiet { color: var(--muted); }
  .sublink-app .action.square { width: 37px; padding: 0; border-color: var(--border); }
  .sublink-app .action.primary { background: var(--accent); color: var(--on-accent); }
  .sublink-app .action.primary:hover { background: var(--accent-hover); }
  .sublink-app .action.plain-accent, .sublink-app [aria-current="page"] { color: var(--accent); }
  .sublink-app :is(.action.danger, .error-text) { color: var(--danger); }

  .page-heading { display: grid; gap: 9px; margin-bottom: 24px; }
  .page-heading h1 { font-size: clamp(29px, 4vw, 40px); line-height: 1.15; letter-spacing: -.045em; }
  .sublink-app h2 { font-size: 18px; line-height: 1.3; letter-spacing: -.02em; }
  .sublink-app h3 { font-size: 15px; }
  .page-heading p, .fine, .option-line small, .node-grid small { color: var(--muted); }
  .fine, .option-line small, .node-grid small { font-size: 12px; }
  .count { flex: none; font-variant-numeric: tabular-nums; white-space: nowrap; }

  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1.58fr) minmax(350px, .92fr);
    gap: 20px;
    align-items: stretch;
  }

  .surface {
    min-width: 0;
    padding: clamp(14px, 2.3vw, 24px);
    border: 1px solid var(--border);
    border-radius: 15px;
    background: var(--surface);
    box-shadow: 0 9px 24px var(--shadow);
  }

  .source { display: flex; flex-direction: column; }
  .panel-heading { min-height: 37px; margin-bottom: 12px; }
  .sublink-app .source-input, .sublink-app .link-field {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 11px 12px;
    border: 1px solid var(--border);
    border-radius: 9px;
    background: var(--paper);
    font: 13px/1.6 ui-monospace, "SFMono-Regular", Menlo, monospace;
  }

  .sublink-app .source-input {
    height: clamp(560px, 60vh, 760px);
    min-height: 560px;
    resize: vertical;
    overflow-wrap: anywhere;
  }

  .sublink-app ::placeholder { color: var(--muted); }
  .input-meta {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
    margin-top: 8px;
  }

  .sublink-app .inline-feedback:not(:empty) { margin-top: 8px; }

  .entry-icon { background: var(--soft); color: var(--accent); }
  .sublink-app .convert-action { width: 100%; min-height: 45px; margin-top: 14px; }

  .output { display: flex; flex-direction: column; background: var(--result); }
  .result-state {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    color: var(--accent);
    font-size: 12px;
    white-space: nowrap;
  }

  .format-list, .empty-result { border-top: 1px solid var(--border); }
  .format-list li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px 10px;
    padding-block: 8px;
    border-bottom: 1px solid var(--border);
  }

  .format-name {
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
  }

  .format-name:hover { color: var(--accent); }
  .format-name strong { font-size: 15px; font-weight: 700; }
  .format-name i { margin-inline-start: 7px; font-size: 9px; }
  .format-name[aria-expanded="true"] i { transform: rotate(180deg); }
  .format-name span { display: block; color: var(--muted); font-size: 12px; }
  .format-list .link-field { grid-column: 1 / -1; }
  .output-actions { justify-content: space-between; margin: 10px -4px -5px; }
  .empty-result { flex: 1; min-height: 500px; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--muted); }
  .empty-result i { color: var(--accent); font-size: 23px; }

  .app-footer { border-top: 1px solid var(--border); color: var(--muted); font-size: 12px; }
  .footer-bar { flex-wrap: wrap; padding-block: 13px 16px; }
  .footer-details, .footer-links { gap: 8px 14px; }
  .footer-links a { display: inline-flex; gap: 5px; align-items: center; }
  .footer-bar a { text-decoration: none; }
  .footer-bar a:hover { text-decoration: underline; }

  .sublink-app .back { margin: -5px 0 12px -9px; }
  .section-heading { margin-bottom: 18px; }

  .segments button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 39px;
    padding: 7px 10px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    text-align: left;
    white-space: nowrap;
  }

  .segments button:hover,
  .sublink-app .action.outline[aria-pressed="true"] {
    border-color: var(--border);
    background: var(--soft);
    color: var(--accent);
  }

  .advanced-settings {
    margin-top: 20px;
    padding: 0;
    overflow: hidden;
  }

  .advanced-settings > summary {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    min-height: 76px;
    padding: 16px clamp(16px, 2.3vw, 24px);
    list-style: none;
    cursor: pointer;
  }

  .advanced-settings > summary::-webkit-details-marker { display: none; }
  .advanced-settings > summary:hover { background: var(--soft); }
  .advanced-settings-title :is(strong, small) { display: block; }
  .advanced-settings-title strong { font-size: 17px; }
  .advanced-settings-chevron { color: var(--muted); transition: transform .18s ease; }
  .advanced-settings[open] .advanced-settings-chevron { transform: rotate(180deg); }

  .settings-grid {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 16px;
    padding: 0 clamp(16px, 2.3vw, 24px) clamp(16px, 2.3vw, 24px);
  }

  .settings-card {
    min-width: 0;
    grid-column: span 5;
    padding: clamp(15px, 1.8vw, 20px);
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--paper);
  }

  .settings-card:nth-child(odd) { grid-column: span 7; }
  .settings-card h2 { margin-bottom: 8px; }
  .option-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 53px;
    padding-block: 8px;
    border-bottom: 1px solid var(--border);
    cursor: pointer;
  }

  .option-line small, .node-grid small { display: block; }
  .option-line input[role="switch"] {
    appearance: none;
    position: relative;
    flex: none;
    width: 38px;
    height: 23px;
    margin: 0 1px;
    border: 1px solid var(--border);
    border-radius: 20px;
    background: var(--soft);
  }

  .option-line input[role="switch"]::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: var(--muted);
  }

  .option-line input[role="switch"]:checked { background: var(--accent); border-color: var(--accent); }
  .option-line input[role="switch"]:checked::after { left: 18px; background: var(--on-accent); }
  .settings-card .group-heading { margin: 16px 0 8px; }
  .segments { display: inline-flex; gap: 3px; padding: 3px; border-radius: 9px; background: var(--soft); }
  .segments button { min-height: 34px; padding: 4px 14px; border-radius: 7px; }
  .segments button[aria-pressed="true"] { border-color: var(--border); background: var(--surface); color: var(--accent); font-weight: 700; }
  .node-choices, .residential-choices { margin-top: 12px; }
  .node-toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 10px; margin-bottom: 6px; }
  .node-grid, .field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 14px; }
  .node-grid { max-height: 324px; overflow-y: auto; padding: 3px; }
  .node-grid label { display: flex; align-items: center; gap: 8px; min-height: 35px; cursor: pointer; overflow-wrap: anywhere; }
  .node-grid input { flex: none; margin: 0; accent-color: var(--accent); }

  .field { display: grid; gap: 6px; margin-top: 12px; font-weight: 650; min-width: 0; }
  .field :is(input, textarea, select) {
    width: 100%;
    min-width: 0;
    min-height: 40px;
    padding: 8px 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--paper);
    font-weight: 400;
  }

  .field textarea { resize: vertical; }
  .disclosure { margin-top: 8px; padding-block: 11px; border-bottom: 1px solid var(--border); }
  .disclosure summary { font-weight: 650; }
  .disclosure .link-field, .disclosure .rule-grid, .accessory { margin-top: 8px; }
  .country-picker { margin: 15px 0 0; padding: 0; border: 0; min-width: 0; }
  .country-picker legend { margin-bottom: 6px; font-weight: 650; }
  .country-picker .action { min-height: 34px; padding: 4px 9px; }

  .saved-item { min-height: 53px; padding-block: 5px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 7px; }
  .saved-item + .saved-item { border-top: 1px solid var(--border); }
  .saved-item code { overflow-wrap: anywhere; font-size: 14px; }

  .sublink-app dialog {
    width: min(408px, calc(100% - 28px));
    padding: 20px;
    border: 1px solid var(--border);
    border-radius: 15px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 18px 50px var(--shadow);
  }

  .sublink-app dialog::backdrop { background: var(--overlay); }
  .dialog-actions { justify-content: flex-end; margin-top: 16px; }
  .update-notice { position: fixed; bottom: 16px; right: 16px; z-index: 2; max-width: calc(100% - 32px); padding: 12px 15px; }
  .update-notice p span { color: var(--accent); font-size: 12px; }
  .update-notice .panel-heading { margin-bottom: 5px; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  @media (max-width: 1100px) {
    .settings-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .settings-card, .settings-card:nth-child(odd) { grid-column: auto; }
  }

  @media (max-width: 920px) {
    .workspace { grid-template-columns: minmax(0, 1fr); gap: 13px; }
    .empty-result { min-height: 138px; }
    .sublink-app .source-input { height: 360px; min-height: 360px; }
  }

  @media (max-width: 700px) {
    .settings-grid { grid-template-columns: minmax(0, 1fr); }
  }

  @media (max-width: 480px) {
    .header-actions { gap: 4px; }
    .header-actions .action.quiet { padding-inline: 6px; }
    .node-grid, .field-grid { grid-template-columns: minmax(0, 1fr); }
    .footer-details { flex-wrap: wrap; }
    .sublink-app .source-input { height: 300px; min-height: 300px; }
  }

  @media (pointer: coarse) {
    .sublink-app .action, .format-name, .segments button { min-height: 44px; }
    .sublink-app .action.square { width: 44px; }
    .sublink-app .source-input, .sublink-app .field :is(input, textarea, select) { font-size: 16px; }
  }
`;

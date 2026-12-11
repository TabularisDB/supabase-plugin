/** Scoped styles that follow the host theme tokens; no colours are hard-coded. */
export const styles = `
.sb-panel {display:flex;flex:1;flex-direction:column;height:100%;min-height:0;min-width:0;color:var(--text-primary);font:inherit;container-type:inline-size}
.sb-panel .sb-description {margin:0;color:var(--text-secondary);font-size:12px;line-height:1.65;max-width:76ch}
.sb-panel .sb-hint {margin:6px 0 0;color:var(--text-muted);font-size:12px;line-height:1.65;max-width:76ch}
.sb-section {min-width:0;margin:0 0 22px}
.sb-section-header {display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.sb-section-header > div:first-child {min-width:0}
.sb-section-header h3 {margin:0;font-size:13px;font-weight:600;line-height:1.5}
.sb-summary {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin:0 0 20px;padding:2px 0 18px;border-bottom:1px solid var(--border-default)}
.sb-summary > div {min-width:0}
.sb-summary dt {font-size:11px;color:var(--text-muted);margin-bottom:5px}
.sb-summary dd {margin:0;font-size:14px;font-weight:600;overflow-wrap:anywhere}
.sb-summary code,.sb-meta code {font-family:var(--font-mono);font-size:12px;font-weight:500}
.sb-meta {margin:0;padding:0}
.sb-meta > div {display:grid;grid-template-columns:140px minmax(0,1fr);gap:16px;padding:9px 0;border-bottom:1px solid var(--border-default);font-size:12px}
.sb-meta dt {color:var(--text-muted)}
.sb-meta dd {margin:0;color:var(--text-secondary);overflow-wrap:anywhere}
.sb-list {list-style:none;margin:0;padding:0;border-top:1px solid var(--border-default)}
.sb-list li {display:flex;align-items:center;gap:10px;min-height:40px;padding:6px 0;border-bottom:1px solid var(--border-default);font-size:12px}
.sb-grow {flex:1;min-width:0}
.sb-dot {display:inline-block;flex-shrink:0;width:7px;height:7px;border-radius:50%;background:var(--text-muted)}
.sb-dot.is-ok {background:var(--accent-success)}
.sb-dot.is-warning {background:var(--accent-warning)}
.sb-dot.is-error {background:var(--accent-error)}
.sb-badge {display:inline-flex;align-items:center;gap:5px;padding:2px 6px;border:1px solid var(--border-default);border-radius:var(--radius-sm);font-size:10px;font-weight:500;color:var(--text-secondary);white-space:nowrap}
.sb-badge.is-ok {color:var(--accent-success)}
.sb-badge.is-warning {color:var(--accent-warning)}
.sb-badge.is-error {color:var(--accent-error)}
.sb-row,.sb-actions {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sb-row {margin:12px 0}
.sb-actions {justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid var(--border-default)}
.sb-panel .sb-button,.sb-settings-action {display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:6px 11px;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--text-primary);font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}
.sb-panel .sb-button:enabled:hover,.sb-settings-action:hover {background:var(--surface-hover)}
.sb-panel .sb-button:disabled {opacity:.5;cursor:default}
.sb-panel .sb-button-primary {background:var(--accent-primary);border-color:transparent;color:var(--text-inverse)}
.sb-panel .sb-button-primary:enabled:hover {background:var(--accent-primary);filter:brightness(1.08)}
.sb-panel .sb-button-quiet {background:transparent;border-color:transparent;color:var(--text-secondary)}
.sb-panel .sb-link {padding:3px 0;border:0;background:none;color:var(--text-accent);font:inherit;font-size:12px;text-align:left;cursor:pointer}
.sb-panel .sb-link:disabled {opacity:.5;cursor:default}
.sb-panel .sb-button:focus-visible,.sb-panel .sb-link:focus-visible,.sb-panel .sb-field:focus-visible,.sb-settings-action:focus-visible,.sb-choice input:focus-visible {outline:2px solid var(--border-focus);outline-offset:2px}
.sb-panel .sb-label {display:block;margin:0 0 6px;color:var(--text-secondary);font-size:12px;font-weight:500}
.sb-panel .sb-field {display:block;box-sizing:border-box;width:100%;min-height:32px;padding:7px 9px;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--text-primary);font:inherit;font-size:12px}
.sb-panel .sb-field:disabled {opacity:.6}
.sb-form {display:grid;gap:16px;margin-top:18px}
.sb-columns {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.sb-choices {display:grid;gap:8px;margin:0;padding:0;border:0}
.sb-choices legend {padding:0;margin-bottom:6px;color:var(--text-secondary);font-size:12px;font-weight:500}
.sb-choice {display:flex;align-items:flex-start;gap:9px;padding:9px 11px;border:1px solid var(--border-default);border-radius:var(--radius-sm);font-size:12px;line-height:1.5;cursor:pointer}
.sb-choice input {margin-top:3px;accent-color:var(--accent-primary);flex-shrink:0}
.sb-choice strong {display:block;font-weight:500}
.sb-choice span {color:var(--text-muted)}
.sb-feedback {margin:10px 0;padding:8px 10px;border:1px solid var(--border-default);border-radius:var(--radius-sm);font-size:12px;color:var(--text-secondary);overflow-wrap:anywhere}
.sb-feedback.is-error {border-left:3px solid var(--accent-error);color:var(--accent-error)}
.sb-pending {display:flex;align-items:center;gap:8px}
.sb-pending::before {content:'';width:10px;height:10px;flex-shrink:0;border:2px solid var(--border-default);border-top-color:var(--accent-primary);border-radius:50%;animation:sb-spin .8s linear infinite}
@keyframes sb-spin {to {transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce) {.sb-pending::before {animation:none}}
.sb-account {padding:20px;box-sizing:border-box}
.sb-account h3 {margin:0 0 8px;font-size:14px}
.sb-connected {display:flex;align-items:center;justify-content:space-between;gap:12px;margin:16px 0 0;padding:10px 0;border-top:1px solid var(--border-default);border-bottom:1px solid var(--border-default)}
.sb-warnings {margin:14px 0;padding-left:20px;font-size:12px;line-height:1.6;color:var(--text-secondary)}
.sb-grid {flex:1;min-height:200px;min-width:0}
.sb-lint {padding:12px 0;border-bottom:1px solid var(--border-default);font-size:12px}
.sb-lint-title {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sb-lint p {margin:6px 0 0;color:var(--text-secondary);line-height:1.6;overflow-wrap:anywhere}
.sb-lint code {font-family:var(--font-mono);font-size:11px;color:var(--text-primary);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:0 4px}
.sb-provider-intro {padding:20px 20px 0}
.sb-provider-intro h3 {display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:14px}
@container (max-width:560px) {.sb-columns,.sb-summary {grid-template-columns:minmax(0,1fr)}.sb-meta > div {grid-template-columns:minmax(0,1fr);gap:2px}}
`;

// Style inline, dùng CSS variables để hoà theo theme dark sẵn có.

export const cssVars = `
:root {
  --fdg-bg: #1c1c1e;
  --fdg-panel: #232326;
  --fdg-border: #38383c;
  --fdg-text: #e7e7ea;
  --fdg-muted: #9a9aa2;
  --fdg-accent: #5b8cff;
  --fdg-row-alt: #202023;
  --fdg-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}
.fdg input, .fdg select, .fdg button { color-scheme: dark; }
.fdg input:focus, .fdg select:focus { outline: 2px solid var(--fdg-accent); outline-offset: 1px; }
`;

export const styles: Record<string, React.CSSProperties> = {
	root: {
		display: "flex",
		flexDirection: "column",
		gap: 20,
		color: "var(--fdg-text)",
		maxWidth: 900,
	},
	section: {
		background: "var(--fdg-panel)",
		border: "1px solid var(--fdg-border)",
		borderRadius: 8,
		padding: 14,
	},
	label: {
		fontWeight: 600,
		fontSize: 13,
		color: "var(--fdg-muted)",
		marginBottom: 6,
	},
	input: {
		background: "#141416",
		border: "1px solid var(--fdg-border)",
		borderRadius: 6,
		padding: "7px 10px",
		color: "var(--fdg-text)",
		fontSize: 14,
	},
	select: {
		background: "#141416",
		border: "1px solid var(--fdg-border)",
		borderRadius: 6,
		padding: "7px 10px",
		color: "var(--fdg-text)",
		fontSize: 14,
	},
	columnRow: {
		display: "flex",
		gap: 8,
		alignItems: "center",
		position: "relative",
	},
	hint: {
		position: "absolute",
		right: 40,
		fontSize: 11,
		color: "var(--fdg-accent)",
		pointerEvents: "none",
	},
	iconButton: {
		background: "transparent",
		border: "1px solid var(--fdg-border)",
		borderRadius: 6,
		color: "var(--fdg-muted)",
		width: 32,
		height: 32,
		cursor: "pointer",
	},
	chipButton: {
		background: "#2a2a2e",
		border: "1px solid var(--fdg-border)",
		borderRadius: 6,
		color: "var(--fdg-text)",
		padding: "6px 12px",
		fontSize: 13,
		cursor: "pointer",
	},
	primaryButton: {
		background: "var(--fdg-accent)",
		border: "none",
		borderRadius: 6,
		color: "#fff",
		padding: "9px 20px",
		fontSize: 14,
		fontWeight: 600,
		cursor: "pointer",
	},
	autoToggle: {
		display: "flex",
		alignItems: "center",
		gap: 6,
		fontSize: 12,
		color: "var(--fdg-muted)",
		cursor: "pointer",
	},
	error: {
		color: "#ff6b6b",
		fontSize: 13,
	},
	tableWrap: {
		maxHeight: 420,
		overflow: "auto",
		border: "1px solid var(--fdg-border)",
		borderRadius: 6,
	},
	th: {
		textAlign: "left",
		borderBottom: "1px solid var(--fdg-border)",
		padding: "8px 10px",
		position: "sticky",
		top: 0,
		background: "var(--fdg-panel)",
		color: "var(--fdg-muted)",
		fontWeight: 600,
	},
	td: {
		padding: "6px 10px",
		borderBottom: "1px solid #2a2a2d",
	},
};

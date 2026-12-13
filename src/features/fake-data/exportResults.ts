export type Row = Record<string, unknown>;

export function exportJson(results: Row[]) {
	downloadBlob(
		JSON.stringify(results, null, 2),
		"fake-data.json",
		"application/json",
	);
}

export function exportCsv(results: Row[]) {
	if (results.length === 0) return;
	const headers = Object.keys(results[0]);
	const csvLines = [
		headers.join(","),
		...results.map((row) =>
			headers.map((h) => csvEscape(row[h])).join(","),
		),
	];
	downloadBlob(csvLines.join("\n"), "fake-data.csv", "text/csv");
}

function csvEscape(value: unknown): string {
	const s = value === null || value === undefined ? "" : String(value);
	if (s.includes(",") || s.includes('"') || s.includes("\n")) {
		return `"${s.replace(/"/g, '""')}"`;
	}
	return s;
}

function downloadBlob(content: string, filename: string, mime: string) {
	const blob = new Blob([content], { type: mime });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}

import { exportCsv, exportJson, type Row } from "./exportResults";
import { styles } from "./styles";
import type { TableSchema } from "./types";

function formatCellValue(value: unknown): string {
	if (value === null || value === undefined) {
		return "NULL";
	}

	if (typeof value === "boolean") {
		return value ? "true" : "false";
	}

	if (typeof value === "object") {
		try {
			return JSON.stringify(value);
		} catch {
			return String(value);
		}
	}

	return String(value);
}

interface ResultsTableProps {
	results: Row[];
	/** Bảng nguồn, chỉ có khi sinh dữ liệu từ database. */
	schema: TableSchema | null;
}

export default function ResultsTable({ results, schema }: ResultsTableProps) {
	return (
		<div style={styles.section}>
			{/* Header */}

			<div
				style={{
					display: "flex",
					gap: 8,
					marginBottom: 12,
					alignItems: "center",
					flexWrap: "wrap",
				}}
			>
				<span
					style={{
						color: "#4ade80",
						fontWeight: 600,
					}}
				>
					✓ Đã sinh {results.length} bản ghi
				</span>

				{schema && (
					<span
						style={{
							color: "var(--fdg-muted)",
							fontSize: 12,
						}}
					>
						{schema.schema}.{schema.table}
					</span>
				)}

				<div
					style={{
						flex: 1,
					}}
				/>

				<button
					type="button"
					onClick={() => exportJson(results)}
					style={styles.chipButton}
				>
					Export JSON
				</button>

				<button
					type="button"
					onClick={() => exportCsv(results)}
					style={styles.chipButton}
				>
					Export CSV
				</button>
			</div>

			{/* Table */}

			<div style={styles.tableWrap}>
				<table
					style={{
						borderCollapse: "collapse",
						width: "100%",
						fontFamily: "var(--fdg-mono)",
						fontSize: 13,
					}}
				>
					<thead>
						<tr>
							<th
								style={{
									...styles.th,
									width: 50,
								}}
							>
								#
							</th>

							{Object.keys(results[0]).map((column) => (
								<th key={column} style={styles.th}>
									{column}
								</th>
							))}
						</tr>
					</thead>

					<tbody>
						{results.slice(0, 200).map((row, index) => (
							<tr
								key={index}
								style={
									index % 2 === 1
										? {
												background:
													"var(--fdg-row-alt)",
											}
										: undefined
								}
							>
								<td style={styles.td}>{index + 1}</td>

								{Object.keys(results[0]).map(
									(column) => (
										<td
											key={column}
											style={styles.td}
										>
											{formatCellValue(
												row[column],
											)}
										</td>
									),
								)}
							</tr>
						))}
					</tbody>
				</table>

				{results.length > 200 && (
					<div
						style={{
							padding: 10,
							color: "var(--fdg-muted)",
							fontSize: 12,
						}}
					>
						Chỉ hiển thị 200/
						{results.length} dòng đầu tiên. Export JSON/CSV
						để lấy toàn bộ dữ liệu.
					</div>
				)}
			</div>
		</div>
	);
}

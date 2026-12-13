// src/features/fake-data/FakeDataGenerator.tsx
//
// Component chọn loại database -> khai báo cột (tên + kiểu dữ liệu) -> nhập số
// bản ghi -> gọi lệnh Tauri `generate_fake_data` (xem fake_data.rs) để sinh
// mảng dữ liệu giả tương ứng.
//
// Cải tiến so với bản đầu:
//  - Tự động gợi ý "kind" theo tên cột (age -> tuổi 1-90, address -> địa chỉ đầy
//    đủ, id -> số tự tăng, price/amount -> tiền...), người dùng vẫn có thể chọn
//    tay để ghi đè gợi ý.
//  - Preset dựng sẵn cho vài bảng thường gặp (Người dùng, Sản phẩm, Đơn hàng).
//  - Option kiểu dữ liệu được gom nhóm (theo DB / ngữ nghĩa thông minh).
//
// Yêu cầu: @tauri-apps/api đã cài trong project (Tauri v2 -> import từ "@tauri-apps/api/core")

import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import { optionsForDb, PRESETS, type Preset } from "./columnOptions";
import DatabaseConnectionPanel from "./DatabaseConnectionPanel";
import { generateFakeDataFromSchema } from "./database.service";
import type { Row } from "./exportResults";
import ManualColumnsSection, {
	ColumnRow,
	newColumn,
} from "./ManualColumnsSection";
import ResultsTable from "./ResultsTable";
import { cssVars, styles } from "./styles";
import {
	DB_TYPES,
	type DatabaseConfig,
	type DbType,
	type TableSchema,
} from "./types";

type GeneratorMode = "manual" | "database";

export default function FakeDataGenerator() {
	const [dbType, setDbType] = useState<DbType>("PostgreSQL");

	const [mode, setMode] = useState<GeneratorMode>("manual");

	const [connection, setConnection] = useState<DatabaseConfig>({
		dbType: "PostgreSQL",

		host: "localhost",
		port: 5432,

		database: "",
		schema: "public",

		username: "",
		password: "",
	});

	const [databaseSchema, setDatabaseSchema] = useState<TableSchema | null>(
		null,
	);
	const [columns, setColumns] = useState<ColumnRow[]>([
		newColumn(optionsForDb("PostgreSQL").dbGroup[0].kind),
	]);

	const [autoDetect, setAutoDetect] = useState(true);
	const [recordCount, setRecordCount] = useState<number>(10);
	const [results, setResults] = useState<Row[] | null>(
		null,
	);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const { dbGroup, semanticGroup } = optionsForDb(dbType);

	function handleDbChange(next: DbType) {
		setDbType(next);
		setResults(null);
	}

	function applyPreset(preset: Preset) {
		setColumns(
			preset.columns.map((c) => ({
				id: crypto.randomUUID(),
				name: c.name,
				kind: c.kind,
				touched: true, // preset đã chọn kind rõ ràng, không cần auto-suggest ghi đè
			})),
		);
		setResults(null);
	}

	async function handleGenerate() {
		setError(null);

		if (!recordCount || recordCount < 1) {
			setError("Số bản ghi phải lớn hơn 0.");
			return;
		}

		// =============================
		// DATABASE MODE
		// =============================

		if (mode === "database") {
			if (!databaseSchema) {
				setError("Vui lòng kết nối database và chọn bảng.");

				return;
			}

			setLoading(true);

			try {
				const rows = await generateFakeDataFromSchema(
					databaseSchema,
					recordCount,
				);

				setResults(rows);
			} catch (e) {
				setError(
					typeof e === "string"
						? e
						: "Sinh dữ liệu từ schema thất bại.",
				);
			} finally {
				setLoading(false);
			}

			return;
		}

		// =============================
		// MANUAL MODE
		// =============================

		const trimmed = columns.map((c) => ({
			...c,
			name: c.name.trim(),
		}));

		if (trimmed.some((c) => !c.name)) {
			setError("Vui lòng nhập tên cho tất cả các cột.");

			return;
		}

		const names = trimmed.map((c) => c.name);

		if (new Set(names).size !== names.length) {
			setError("Tên cột bị trùng nhau.");

			return;
		}

		setLoading(true);

		try {
			const rows = await invoke<Record<string, unknown>[]>(
				"generate_fake_data",
				{
					args: {
						db_type: dbType,

						columns: trimmed.map((c) => ({
							name: c.name,
							kind: c.kind,
						})),

						record_count: recordCount,
					},
				},
			);

			setResults(rows);
		} catch (e) {
			setError(typeof e === "string" ? e : "Sinh dữ liệu thất bại.");
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="fdg" style={styles.root}>
			<style>{cssVars}</style>

			{/* MODE */}

			<div style={styles.section}>
				<div style={styles.label}>Nguồn schema</div>

				<div
					style={{
						display: "flex",
						gap: 8,
					}}
				>
					<button
						type="button"
						onClick={() => {
							setMode("manual");
							setResults(null);
						}}
						style={
							mode === "manual"
								? styles.primaryButton
								: styles.chipButton
						}
					>
						Tự khai báo
					</button>

					<button
						type="button"
						onClick={() => {
							setMode("database");
							setResults(null);
						}}
						style={
							mode === "database"
								? styles.primaryButton
								: styles.chipButton
						}
					>
						Kết nối Database
					</button>
				</div>
			</div>

			{/* ========================== */}
			{/* MANUAL MODE */}
			{/* ========================== */}

			{mode === "manual" && (
				<>
					<div style={styles.section}>
						<div style={styles.label}>Mẫu dựng sẵn</div>

						<div
							style={{
								display: "flex",
								gap: 8,
								flexWrap: "wrap",
							}}
						>
							{PRESETS.map((p) => (
								<button
									key={p.label}
									type="button"
									style={styles.chipButton}
									onClick={() => applyPreset(p)}
								>
									{p.label}
								</button>
							))}
						</div>
					</div>

					{/* Database type */}

					<div style={styles.section}>
						<div style={styles.label}>Loại database</div>

						<select
							value={dbType}
							onChange={(e) =>
								handleDbChange(e.target.value as DbType)
							}
							style={styles.select}
						>
							{DB_TYPES.map((db) => (
								<option key={db} value={db}>
									{db}
								</option>
							))}
						</select>
					</div>

					{/* Columns */}
					<ManualColumnsSection
						columns={columns}
						setColumns={setColumns}
						dbType={dbType}
						dbGroup={dbGroup}
						semanticGroup={semanticGroup}
						autoDetect={autoDetect}
						setAutoDetect={setAutoDetect}
					/>
				</>
			)}

			{/* ========================== */}
			{/* DATABASE MODE */}
			{/* ========================== */}

			{mode === "database" && (
				<div style={styles.section}>
					<DatabaseConnectionPanel
						connection={connection}
						onConnectionChange={setConnection}
						onSchemaLoaded={setDatabaseSchema}
					/>
				</div>
			)}

			{/* RECORD COUNT */}

			<div
				style={{
					...styles.section,
					display: "flex",
					gap: 16,
					alignItems: "flex-end",
					flexWrap: "wrap",
				}}
			>
				<div>
					<div style={styles.label}>Số bản ghi</div>

					<input
						type="number"
						min={1}
						max={1_000_000}
						value={recordCount}
						onChange={(e) =>
							setRecordCount(parseInt(e.target.value, 10) || 0)
						}
						style={{
							...styles.input,
							width: 140,
						}}
					/>
				</div>

				<button
					type="button"
					onClick={handleGenerate}
					disabled={
						loading || (mode === "database" && !databaseSchema)
					}
					style={styles.primaryButton}
				>
					{loading ? "Đang sinh dữ liệu…" : "Generate"}
				</button>
			</div>

			{error && <div style={styles.error}>{error}</div>}

			{/* ========================== */}
			{/* GENERATED RESULTS */}
			{/* ========================== */}

			{results && results.length > 0 && (
				<ResultsTable
					results={results}
					schema={mode === "database" ? databaseSchema : null}
				/>
			)}

			{results && results.length === 0 && !loading && (
				<div style={styles.section}>
					<div
						style={{
							color: "#fbbf24",
						}}
					>
						Generator không trả về bản ghi nào.
					</div>
				</div>
			)}
		</div>
	);
}

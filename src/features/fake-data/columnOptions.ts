import type { DbType } from "./types";

export type ColumnOption = { label: string; kind: string };

// Kiểu dữ liệu SQL đặc trưng của mỗi DB -> map sang "kind" chung để Rust sinh giá trị
const SQL_TYPE_OPTIONS: Record<DbType, ColumnOption[]> = {
	Oracle: [
		{ label: "VARCHAR2", kind: "string" },
		{ label: "CHAR", kind: "string" },
		{ label: "NUMBER", kind: "int" },
		{ label: "FLOAT", kind: "float" },
		{ label: "DATE", kind: "date" },
		{ label: "TIMESTAMP", kind: "datetime" },
		{ label: "CLOB", kind: "text" },
	],
	MySQL: [
		{ label: "VARCHAR", kind: "string" },
		{ label: "INT", kind: "int" },
		{ label: "FLOAT", kind: "float" },
		{ label: "BOOLEAN", kind: "boolean" },
		{ label: "DATE", kind: "date" },
		{ label: "DATETIME", kind: "datetime" },
		{ label: "TEXT", kind: "text" },
	],
	PostgreSQL: [
		{ label: "VARCHAR", kind: "string" },
		{ label: "INTEGER", kind: "int" },
		{ label: "NUMERIC", kind: "float" },
		{ label: "BOOLEAN", kind: "boolean" },
		{ label: "DATE", kind: "date" },
		{ label: "TIMESTAMP", kind: "datetime" },
		{ label: "UUID", kind: "uuid" },
		{ label: "TEXT", kind: "text" },
	],
	"SQL Server": [
		{ label: "NVARCHAR", kind: "string" },
		{ label: "INT", kind: "int" },
		{ label: "FLOAT", kind: "float" },
		{ label: "BIT", kind: "boolean" },
		{ label: "DATE", kind: "date" },
		{ label: "DATETIME2", kind: "datetime" },
		{ label: "UNIQUEIDENTIFIER", kind: "uuid" },
	],
	SQLite: [
		{ label: "TEXT", kind: "string" },
		{ label: "INTEGER", kind: "int" },
		{ label: "REAL", kind: "float" },
		{ label: "NUMERIC", kind: "float" },
		{ label: "BLOB", kind: "text" },
	],
};

// Các kiểu "ngữ nghĩa" dùng chung cho mọi DB — sinh dữ liệu hợp lý hơn kiểu SQL thô
const SEMANTIC_OPTIONS: ColumnOption[] = [
	{ label: "ID tự tăng", kind: "sequence" },
	{ label: "Tuổi (1-90)", kind: "age" },
	{ label: "Giá tiền", kind: "price" },
	{ label: "Họ tên", kind: "name" },
	{ label: "Email", kind: "email" },
	{ label: "Username", kind: "username" },
	{ label: "Số điện thoại", kind: "phone" },
	{ label: "Địa chỉ đầy đủ", kind: "full_address" },
	{ label: "Thành phố", kind: "city" },
	{ label: "Quốc gia", kind: "country" },
	{ label: "UUID", kind: "uuid" },
	{ label: "Đoạn văn ngắn", kind: "text" },
	{ label: "Từ ngẫu nhiên", kind: "word" },
];

export function optionsForDb(db: DbType): {
	dbGroup: ColumnOption[];
	semanticGroup: ColumnOption[];
} {
	return { dbGroup: SQL_TYPE_OPTIONS[db], semanticGroup: SEMANTIC_OPTIONS };
}

// ---------- Preset dựng sẵn ----------

export type Preset = { label: string; columns: { name: string; kind: string }[] };

export const PRESETS: Preset[] = [
	{
		label: "Người dùng",
		columns: [
			{ name: "id", kind: "sequence" },
			{ name: "full_name", kind: "name" },
			{ name: "email", kind: "email" },
			{ name: "age", kind: "age" },
			{ name: "address", kind: "full_address" },
		],
	},
	{
		label: "Sản phẩm",
		columns: [
			{ name: "id", kind: "sequence" },
			{ name: "product_name", kind: "word" },
			{ name: "price", kind: "price" },
			{ name: "in_stock", kind: "boolean" },
		],
	},
	{
		label: "Đơn hàng",
		columns: [
			{ name: "id", kind: "sequence" },
			{ name: "customer_name", kind: "name" },
			{ name: "amount", kind: "price" },
			{ name: "created_at", kind: "datetime" },
		],
	},
];

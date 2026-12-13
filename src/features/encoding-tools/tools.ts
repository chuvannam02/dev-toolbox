import { Binary, Braces, Code2, FileJson, Link2 } from "lucide-react";

export type Tool =
	| "base64"
	| "url"
	| "html"
	| "json"
	| "hex"
	| "hash"
	| "uuid"
	| "timestamp";

export type HashType = "SHA-256" | "MD5";
export type TimestampUnit = "seconds" | "milliseconds";

export const regular: Record<
	Exclude<Tool, "hash" | "uuid" | "timestamp">,
	{
		label: string;
		description: string;
		icon: React.ElementType;
	}
> = {
	base64: {
		label: "Base64",
		description: "Encode / decode Base64",
		icon: Binary,
	},
	url: {
		label: "URL",
		description: "Encode URL parameters",
		icon: Link2,
	},
	html: {
		label: "HTML",
		description: "Escape HTML entities",
		icon: Code2,
	},
	json: {
		label: "JSON",
		description: "Format / minify JSON",
		icon: FileJson,
	},
	hex: {
		label: "Hex",
		description: "Text ↔ hexadecimal",
		icon: Braces,
	},
};

export const regularTools = Object.entries(regular) as [
	keyof typeof regular,
	(typeof regular)[keyof typeof regular],
][];

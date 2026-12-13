export const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const htmlEncode = (value: string) =>
	value.replace(
		/[&<>"']/g,
		(char) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#39;",
			})[char] ?? char,
	);

export const htmlDecode = (value: string) => {
	const element = document.createElement("textarea");
	element.innerHTML = value;

	return element.value;
};

export const base64Encode = (value: string) =>
	btoa(String.fromCharCode(...encoder.encode(value)));

export const base64Decode = (value: string) =>
	decoder.decode(Uint8Array.from(atob(value), (char) => char.charCodeAt(0)));

export const hexEncode = (value: string) =>
	[...encoder.encode(value)]
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");

export const hexDecode = (value: string) => {
	const hex = value.replace(/\s/g, "");

	if (!/^[\da-f]*$/i.test(hex) || hex.length % 2 !== 0) {
		throw new Error("Hex không hợp lệ");
	}

	return decoder.decode(
		Uint8Array.from(hex.match(/.{2}/g) ?? [], (value) =>
			parseInt(value, 16),
		),
	);
};

export const localIso = (date: Date) => date.toLocaleString("sv-SE").replace(" ", "T");

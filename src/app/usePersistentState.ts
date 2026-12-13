import { useEffect, useState } from "react";

/** useState whose value is saved to localStorage as JSON. */
export function usePersistentState<T>(key: string, fallback: T) {
	const [value, setValue] = useState<T>(() => {
		try {
			const saved = localStorage.getItem(key);
			return saved === null ? fallback : (JSON.parse(saved) as T);
		} catch {
			return fallback;
		}
	});
	useEffect(() => {
		localStorage.setItem(key, JSON.stringify(value));
	}, [key, value]);
	return [value, setValue] as const;
}

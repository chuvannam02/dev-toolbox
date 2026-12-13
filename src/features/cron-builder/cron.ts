export type CronMode = "unix" | "seconds";

export type CronPreviewResponse = {
	valid: boolean;
	expression: string;
	nextRuns: string[];
	error: string | null;
};

export type CronField = {
	label: string;
	description: string;
};

export const UNIX_FIELDS: CronField[] = [
	{
		label: "Minute",
		description: "0-59",
	},
	{
		label: "Hour",
		description: "0-23",
	},
	{
		label: "Day",
		description: "1-31",
	},
	{
		label: "Month",
		description: "1-12",
	},
	{
		label: "Weekday",
		description: "0-7",
	},
];

export const SECONDS_FIELDS: CronField[] = [
	{
		label: "Second",
		description: "0-59",
	},
	...UNIX_FIELDS,
];

export type Preset = {
	label: string;
	unix: string;
};

export const PRESETS: Preset[] = [
	{
		label: "Every minute",
		unix: "* * * * *",
	},
	{
		label: "Every 5 minutes",
		unix: "*/5 * * * *",
	},
	{
		label: "Every 15 minutes",
		unix: "*/15 * * * *",
	},
	{
		label: "Hourly",
		unix: "0 * * * *",
	},
	{
		label: "Daily 09:00",
		unix: "0 9 * * *",
	},
	{
		label: "Weekdays 09:00",
		unix: "0 9 * * 1-5",
	},
	{
		label: "Midnight",
		unix: "0 0 * * *",
	},
	{
		label: "Monthly",
		unix: "0 9 1 * *",
	},
];

export const defaultExpression = (
	mode: CronMode,
): string => {
	if (mode === "seconds") {
		return "0 */5 * * * *";
	}

	return "*/5 * * * *";
};

export const presetExpression = (
	preset: Preset,
	mode: CronMode,
): string => {
	if (mode === "seconds") {
		return `0 ${preset.unix}`;
	}

	return preset.unix;
};

export const describeCron = (
	expression: string,
	mode: CronMode,
): string => {
	let value = expression
		.trim()
		.replace(/\s+/g, " ");

	// bỏ second = 0 để reuse description
	if (
		mode === "seconds" &&
		value.startsWith("0 ")
	) {
		value = value.substring(2);
	}

	switch (value) {
		case "* * * * *":
			return "Run every minute";

		case "*/5 * * * *":
			return "Run every 5 minutes";

		case "*/15 * * * *":
			return "Run every 15 minutes";

		case "0 * * * *":
			return "Run every hour";

		case "0 9 * * *":
			return "Run every day at 09:00";

		case "0 9 * * 1-5":
			return "Run Monday through Friday at 09:00";

		case "0 0 * * *":
			return "Run every day at midnight";

		case "0 9 1 * *":
			return "Run at 09:00 on the first day of every month";

		default:
			return "Custom cron schedule";
	}
};

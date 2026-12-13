import { invoke } from "@tauri-apps/api/core";
import { Clock3, RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	type CronMode,
	type CronPreviewResponse,
	PRESETS,
	SECONDS_FIELDS,
	UNIX_FIELDS,
	defaultExpression,
	presetExpression,
} from "./cron";
import CronSyntax from "./CronSyntax";
import ExpressionCard from "./ExpressionCard";
import NextExecutions from "./NextExecutions";

const CronBuilder = (): React.JSX.Element => {
	const [mode, setMode] =
		useState<CronMode>("unix");

	const [expression, setExpression] =
		useState<string>(
			defaultExpression("unix"),
		);

	const [preview, setPreview] =
		useState<CronPreviewResponse | null>(
			null,
		);

	const [loading, setLoading] =
		useState(false);

	const [copied, setCopied] =
		useState(false);

	const fields =
		mode === "unix"
			? UNIX_FIELDS
			: SECONDS_FIELDS;

	const expressionParts = useMemo(
		() =>
			expression
				.trim()
				.split(/\s+/)
				.filter(Boolean),
		[expression],
	);

	/*
	 * Debounce validation để user đang gõ cron
	 * không invoke Rust liên tục.
	 */
	useEffect(() => {
		const timer =
			window.setTimeout(async () => {
				await validateCron();
			}, 300);

		return () =>
			window.clearTimeout(timer);
	}, [expression, mode]);

	const validateCron =
		async (): Promise<void> => {
			setLoading(true);

			try {
				const result =
					await invoke<CronPreviewResponse>(
						"preview_cron",
						{
							expression,
							mode,
							count: 8,
						},
					);

				setPreview(result);
			} catch (error) {
				setPreview({
					valid: false,
					expression,
					nextRuns: [],
					error: String(error),
				});
			} finally {
				setLoading(false);
			}
		};

	const changeMode = (
		nextMode: CronMode,
	): void => {
		if (nextMode === mode) {
			return;
		}

		/*
		 * 5 fields -> 6 fields
		 */
		if (nextMode === "seconds") {
			setExpression(
				`0 ${expression}`,
			);
		} else {
			/*
			 * 6 fields -> 5 fields
			 */
			const currentParts =
				expression
					.trim()
					.split(/\s+/);

			if (
				currentParts.length === 6
			) {
				setExpression(
					currentParts
						.slice(1)
						.join(" "),
				);
			} else {
				setExpression(
					defaultExpression(
						nextMode,
					),
				);
			}
		}

		setMode(nextMode);
	};

	const updateField = (
		index: number,
		value: string,
	): void => {
		const expected =
			fields.length;

		const parts =
			expression
				.trim()
				.split(/\s+/)
				.filter(Boolean);

		/*
		 * Nếu raw expression đang thiếu field,
		 * bổ sung * để field editor vẫn thao tác được.
		 */
		while (
			parts.length < expected
		) {
			parts.push("*");
		}

		parts[index] =
			value || "*";

		setExpression(
			parts
				.slice(0, expected)
				.join(" "),
		);
	};

	const copyCron =
		async (): Promise<void> => {
			await navigator.clipboard.writeText(
				expression,
			);

			setCopied(true);

			window.setTimeout(
				() =>
					setCopied(false),
				1200,
			);
		};

	const reset = (): void => {
		setExpression(
			defaultExpression(mode),
		);
	};

	return (
		<div
			className="
				mx-auto
				flex
				w-full
				max-w-7xl
				flex-col
				gap-6
				p-6
			"
		>
			{/* Header */}

			<div
				className="
					flex
					flex-col
					gap-4
					md:flex-row
					md:items-center
					md:justify-between
				"
			>
				<div>
					<div
						className="
							flex
							items-center
							gap-2
						"
					>
						<Clock3
							className="h-6 w-6"
						/>

						<h1
							className="
								text-2xl
								font-semibold
								tracking-tight
							"
						>
							Cron Builder
						</h1>
					</div>

					<p
						className="
							mt-1
							text-sm
							text-muted-foreground
						"
					>
						Build, validate and preview cron schedules.
					</p>
				</div>

				<div
					className="
						flex
						items-center
						gap-2
					"
				>
					{loading ? (
						<Badge variant="secondary">
							Checking...
						</Badge>
					) : preview?.valid ? (
						<Badge>
							Valid cron
						</Badge>
					) : (
						<Badge variant="destructive">
							Invalid
						</Badge>
					)}

					<Button
						variant="outline"
						onClick={reset}
					>
						<RefreshCcw
							className="
								mr-2
								h-4
								w-4
							"
						/>

						Reset
					</Button>
				</div>
			</div>

			<div
				className="
					grid
					gap-6
					xl:grid-cols-[1fr_420px]
				"
			>
				{/* LEFT */}

				<div
					className="
						flex
						flex-col
						gap-6
					"
				>
					{/* MODE */}

					<Card>
						<CardHeader>
							<CardTitle>
								Cron format
							</CardTitle>

							<CardDescription>
								Choose the cron syntax you want to build.
							</CardDescription>
						</CardHeader>

						<CardContent>
							<Select
								value={mode}
								onValueChange={(
									value,
								) =>
									changeMode(
										value as CronMode,
									)
								}
							>
								<SelectTrigger
									className="
										w-full
										md:w-[340px]
									"
								>
									<SelectValue />
								</SelectTrigger>

								<SelectContent>
									<SelectItem
										value="unix"
									>
										Unix / Linux
										— 5 fields
									</SelectItem>

									<SelectItem
										value="seconds"
									>
										Cron with
										seconds —
										6 fields
									</SelectItem>
								</SelectContent>
							</Select>
						</CardContent>
					</Card>

					{/* PRESETS */}

					<Card>
						<CardHeader>
							<CardTitle>
								Quick presets
							</CardTitle>

							<CardDescription>
								Common schedules for development and DevOps.
							</CardDescription>
						</CardHeader>

						<CardContent
							className="
								flex
								flex-wrap
								gap-2
							"
						>
							{PRESETS.map(
								(preset) => (
									<Button
										key={
											preset.label
										}
										variant="outline"
										size="sm"
										onClick={() =>
											setExpression(
												presetExpression(
													preset,
													mode,
												),
											)
										}
									>
										{
											preset.label
										}
									</Button>
								),
							)}
						</CardContent>
					</Card>

					{/* FIELD BUILDER */}

					<Card>
						<CardHeader>
							<CardTitle>
								Schedule
							</CardTitle>

							<CardDescription>
								Edit individual cron fields.
							</CardDescription>
						</CardHeader>

						<CardContent>
							<div
								className="
									grid
									gap-4
									sm:grid-cols-2
									lg:grid-cols-3
									xl:grid-cols-5
								"
							>
								{fields.map(
									(
										field,
										index,
									) => (
										<div
											key={
												field.label
											}
											className="
												space-y-2
											"
										>
											<Label>
												{
													field.label
												}
											</Label>

											<Input
												className="
													font-mono
												"
												value={
													expressionParts[
														index
													] ??
													""
												}
												onChange={(
													event,
												) =>
													updateField(
														index,
														event
															.target
															.value,
													)
												}
											/>

											<p
												className="
													text-xs
													text-muted-foreground
												"
											>
												{
													field.description
												}
											</p>
										</div>
									),
								)}
							</div>
						</CardContent>
					</Card>

					{/* RAW CRON */}

					<ExpressionCard
						expression={expression}
						mode={mode}
						preview={preview}
						copied={copied}
						onExpressionChange={setExpression}
						onCopy={copyCron}
					/>
				</div>

				{/* RIGHT */}

				<NextExecutions preview={preview} />
			</div>

			{/* CHEATSHEET */}

			<CronSyntax />
		</div>
	);
};

export default CronBuilder;

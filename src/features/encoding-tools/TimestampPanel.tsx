import { ArrowLeftRight, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { TimestampUnit } from "./tools";

export default function TimestampPanel({
	stamp,
	unit,
	time,
	input,
	onStampChange,
	onUnitChange,
	onInputChange,
	onTimestampToDate,
	onDateToTimestamp,
}: {
	stamp: string;
	unit: TimestampUnit;
	time: {
		utc: string;
		local: string;
	} | null;
	input: string;
	onStampChange: (value: string) => void;
	onUnitChange: (value: TimestampUnit) => void;
	onInputChange: (value: string) => void;
	onTimestampToDate: () => void;
	onDateToTimestamp: () => void;
}) {
	return (
		<>
			<CardHeader className="border-b">
				<div className="flex items-center gap-2">
					<Clock3 className="size-5" />

					<CardTitle>Timestamp Converter</CardTitle>
				</div>

				<CardDescription>
					Chuyển đổi Unix Timestamp ↔ Date.
				</CardDescription>
			</CardHeader>

			<CardContent className="space-y-6 p-5 md:p-6">
				<div className="space-y-2">
					<Label>Timestamp</Label>

					<Input
						value={stamp}
						onChange={(event) => onStampChange(event.target.value)}
						className="font-mono"
					/>
				</div>

				<div className="space-y-3">
					<Label>Unit</Label>

					<RadioGroup
						value={unit}
						onValueChange={(value) =>
							onUnitChange(value as TimestampUnit)
						}
						className="flex flex-wrap gap-5"
					>
						<div className="flex items-center gap-2">
							<RadioGroupItem value="seconds" id="seconds" />

							<Label htmlFor="seconds" className="font-normal">
								Seconds
							</Label>
						</div>

						<div className="flex items-center gap-2">
							<RadioGroupItem
								value="milliseconds"
								id="milliseconds"
							/>

							<Label
								htmlFor="milliseconds"
								className="font-normal"
							>
								Milliseconds
							</Label>
						</div>
					</RadioGroup>
				</div>

				<Button onClick={onTimestampToDate}>
					<Clock3 className="size-4" />
					Timestamp → Date
				</Button>

				{time && (
					<div className="grid gap-3 rounded-lg border bg-muted/30 p-4">
						<DateResult label="UTC" value={time.utc} />

						<Separator />

						<DateResult label="Local" value={time.local} />
					</div>
				)}

				<Separator />

				<div className="space-y-2">
					<Label>Date</Label>

					<Input
						value={input}
						onChange={(event) => onInputChange(event.target.value)}
						placeholder="2026-09-19T10:30:00+07:00"
						className="font-mono"
					/>

					<p className="text-xs text-muted-foreground">
						Ví dụ: 2026-09-19T10:30:00+07:00
					</p>
				</div>

				<Button variant="outline" onClick={onDateToTimestamp}>
					<ArrowLeftRight className="size-4" />
					Date → Timestamp
				</Button>
			</CardContent>
		</>
	);
}

function DateResult({ label, value }: { label: string; value: string }) {
	return (
		<div className="grid gap-1">
			<span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
				{label}
			</span>

			<code className="break-all text-sm">{value}</code>
		</div>
	);
}

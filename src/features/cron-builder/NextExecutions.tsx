import { CalendarClock } from "lucide-react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { CronPreviewResponse } from "./cron";

interface NextExecutionsProps {
	preview: CronPreviewResponse | null;
}

export default function NextExecutions({ preview }: NextExecutionsProps) {
	return (
		<Card
			className="
				h-fit
				xl:sticky
				xl:top-6
			"
		>
			<CardHeader>
				<div
					className="
						flex
						items-center
						gap-2
					"
				>
					<CalendarClock
						className="
							h-5
							w-5
						"
					/>

					<CardTitle>
						Next executions
					</CardTitle>
				</div>

				<CardDescription>
					Calculated by Rust using your local timezone.
				</CardDescription>
			</CardHeader>

			<CardContent>
				{preview?.valid &&
				preview.nextRuns
					.length >
					0 ? (
					<div>
						{preview.nextRuns.map(
							(
								run,
								index,
							) => (
								<div
									key={`${run}-${index}`}
								>
									<div
										className="
											flex
											items-center
											gap-3
											py-3
										"
									>
										<div
											className="
												flex
												h-7
												w-7
												items-center
												justify-center
												rounded-full
												bg-muted
												text-xs
												font-semibold
											"
										>
											{index +
												1}
										</div>

										<code
											className="
												text-sm
											"
										>
											{
												run
											}
										</code>
									</div>

									{index <
										preview
											.nextRuns
											.length -
											1 && (
										<Separator />
									)}
								</div>
							),
						)}
					</div>
				) : (
					<div
						className="
							rounded-lg
							border
							border-dashed
							p-8
							text-center
							text-sm
							text-muted-foreground
						"
					>
						Enter a valid
						cron expression
						to see upcoming
						executions.
					</div>
				)}
			</CardContent>
		</Card>
	);
}

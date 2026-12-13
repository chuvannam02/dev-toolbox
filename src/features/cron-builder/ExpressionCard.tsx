import { Check, Copy, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { type CronMode, type CronPreviewResponse, describeCron } from "./cron";

interface ExpressionCardProps {
	expression: string;
	mode: CronMode;
	preview: CronPreviewResponse | null;
	copied: boolean;
	onExpressionChange: (expression: string) => void;
	onCopy: () => void;
}

export default function ExpressionCard({
	expression,
	mode,
	preview,
	copied,
	onExpressionChange,
	onCopy,
}: ExpressionCardProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>
					Cron expression
				</CardTitle>

				<CardDescription>
					You can edit the expression directly.
				</CardDescription>
			</CardHeader>

			<CardContent
				className="
					space-y-4
				"
			>
				<div
					className="
						flex
						gap-2
					"
				>
					<Input
						value={
							expression
						}
						onChange={(event) =>
							onExpressionChange(event.target.value)
						}
						className="
							h-12
							font-mono
							text-base
						"
					/>

					<Button
						variant="outline"
						size="icon"
						className="
							h-12
							w-12
							shrink-0
						"
						onClick={onCopy}
					>
						{copied ? (
							<Check
								className="
									h-4
									w-4
								"
							/>
						) : (
							<Copy
								className="
									h-4
									w-4
								"
							/>
						)}
					</Button>
				</div>

				<div
					className="
						rounded-lg
						border
						bg-muted/40
						p-4
					"
				>
					<div
						className="
							flex
							gap-3
						"
					>
						<Terminal
							className="
								mt-0.5
								h-4
								w-4
							"
						/>

						<div>
							<p
								className="
									font-medium
								"
							>
								{describeCron(
									expression,
									mode,
								)}
							</p>

							<p
								className="
									mt-1
									text-xs
									text-muted-foreground
								"
							>
								{mode ===
								"unix"
									? "minute · hour · day · month · weekday"
									: "second · minute · hour · day · month · weekday"}
							</p>
						</div>
					</div>
				</div>

				{preview &&
					!preview.valid && (
						<div
							className="
								rounded-md
								border
								border-destructive/40
								bg-destructive/5
								p-3
								text-sm
								text-destructive
							"
						>
							{
								preview.error
							}
						</div>
					)}
			</CardContent>
		</Card>
	);
}

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type SyntaxItemProps = {
	code: string;
	text: string;
};

const SyntaxItem = ({
	code,
	text,
}: SyntaxItemProps) => (
	<div
		className="
			rounded-md
			bg-muted/50
			p-3
		"
	>
		<code className="font-semibold">
			{code}
		</code>

		<p
			className="
				mt-1
				text-sm
				text-muted-foreground
			"
		>
			{text}
		</p>
	</div>
);

export default function CronSyntax() {
	return (
		<Card>
			<CardHeader>
				<CardTitle>
					Cron syntax
				</CardTitle>
			</CardHeader>

			<CardContent
				className="
					grid
					gap-3
					md:grid-cols-4
				"
			>
				<SyntaxItem
					code="*"
					text="Any value"
				/>

				<SyntaxItem
					code="*/5"
					text="Every 5 units"
				/>

				<SyntaxItem
					code="1-5"
					text="Range"
				/>

				<SyntaxItem
					code="1,3,5"
					text="Specific values"
				/>
			</CardContent>
		</Card>
	);
}

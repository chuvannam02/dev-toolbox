import {
	ArrowLeftRight,
	Check,
	Clipboard,
	Code2,
	Sparkles,
	Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export default function RegularTool({
	title,
	description,
	input,
	output,
	copied,
	onInputChange,
	onEncode,
	onDecode,
	onSwap,
	onCopy,
	onClear,
}: {
	title: string;
	description: string;
	input: string;
	output: string;
	copied: boolean;
	onInputChange: (value: string) => void;
	onEncode: () => void;
	onDecode: () => void;
	onSwap: () => void;
	onCopy: () => void;
	onClear: () => void;
}) {
	return (
		<div className="flex flex-col">
			<CardHeader className="border-b">
				<CardTitle>{title} Encoder / Decoder</CardTitle>

				<CardDescription>{description}</CardDescription>
			</CardHeader>

			<CardContent className="space-y-5 p-5 md:p-6">
				<div className="space-y-2">
					<div className="flex items-center justify-between">
						<Label>Input</Label>

						<span className="text-xs text-muted-foreground">
							{input.length} chars
						</span>
					</div>

					<Textarea
						value={input}
						onChange={(event) => onInputChange(event.target.value)}
						placeholder="Nhập dữ liệu..."
						className="min-h-40 resize-y font-mono text-sm"
					/>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button onClick={onEncode}>
						<Sparkles className="size-4" />
						Encode
					</Button>

					<Button variant="secondary" onClick={onDecode}>
						<Code2 className="size-4" />
						Decode
					</Button>

					<Button variant="outline" onClick={onSwap}>
						<ArrowLeftRight className="size-4" />
						Swap
					</Button>

					<Button
						variant="ghost"
						className="ml-auto"
						onClick={onClear}
					>
						<Trash2 className="size-4" />
						Clear
					</Button>
				</div>

				<div className="space-y-2">
					<div className="flex items-center justify-between">
						<Label>Output</Label>

						<Button
							variant="ghost"
							size="sm"
							disabled={!output}
							onClick={onCopy}
						>
							{copied ? (
								<Check className="size-4" />
							) : (
								<Clipboard className="size-4" />
							)}

							{copied ? "Copied" : "Copy"}
						</Button>
					</div>

					<div className="min-h-40 rounded-md border bg-muted/30 p-4">
						<pre className="whitespace-pre-wrap break-all font-mono text-sm">
							{output || (
								<span className="font-sans text-muted-foreground">
									Kết quả sẽ xuất hiện ở đây.
								</span>
							)}
						</pre>
					</div>
				</div>
			</CardContent>
		</div>
	);
}

import { Clipboard, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { HashType } from "./tools";

export default function HashPanel({
	hash,
	input,
	output,
	onInputChange,
	onGenerate,
	onCopy,
}: {
	hash: HashType;
	input: string;
	output: string;
	onInputChange: (value: string) => void;
	onGenerate: () => void;
	onCopy: () => void;
}) {
	return (
		<>
			<CardHeader className="border-b">
				<div className="flex items-center gap-2">
					<Hash className="size-5" />

					<CardTitle>{hash}</CardTitle>
				</div>

				<CardDescription>
					Tạo hash một chiều từ chuỗi đầu vào.
				</CardDescription>
			</CardHeader>

			<CardContent className="space-y-6 p-5 md:p-6">
				<div className="space-y-2">
					<Label>Input</Label>

					<Textarea
						value={input}
						onChange={(event) => onInputChange(event.target.value)}
						placeholder="Nhập text cần hash..."
						className="min-h-40 font-mono"
					/>
				</div>

				<Button onClick={onGenerate}>
					<Hash className="size-4" />
					Generate {hash}
				</Button>

				<div className="space-y-2">
					<div className="flex items-center justify-between">
						<Label>Hash</Label>

						<Button
							variant="ghost"
							size="sm"
							onClick={onCopy}
							disabled={!output}
						>
							<Clipboard className="size-4" />
							Copy
						</Button>
					</div>

					<div className="min-h-32 rounded-md border bg-muted/30 p-4">
						<code className="break-all text-sm">
							{output || "Kết quả hash sẽ xuất hiện ở đây."}
						</code>
					</div>
				</div>
			</CardContent>
		</>
	);
}

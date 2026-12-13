import { Clipboard, Fingerprint, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

export default function UuidPanel({
	count,
	uuids,
	onCountChange,
	onGenerate,
}: {
	count: number;
	uuids: string[];
	onCountChange: (value: number) => void;
	onGenerate: () => void;
}) {
	const copyAll = async () => {
		await navigator.clipboard.writeText(uuids.join("\n"));
	};

	return (
		<>
			<CardHeader className="border-b">
				<div className="flex items-center gap-2">
					<Fingerprint className="size-5" />

					<CardTitle>UUID Generator</CardTitle>
				</div>

				<CardDescription>
					Tạo UUID v4 sử dụng Web Crypto API.
				</CardDescription>
			</CardHeader>

			<CardContent className="space-y-6 p-5 md:p-6">
				<div className="grid gap-4 sm:grid-cols-2">
					<div className="space-y-2">
						<Label>Version</Label>

						<Select defaultValue="v4">
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>

							<SelectContent>
								<SelectItem value="v4">UUID v4</SelectItem>
							</SelectContent>
						</Select>
					</div>

					<div className="space-y-2">
						<Label>Count</Label>

						<Input
							type="number"
							min={1}
							max={100}
							value={count}
							onChange={(event) =>
								onCountChange(Number(event.target.value))
							}
						/>
					</div>
				</div>

				<Button onClick={onGenerate}>
					<Sparkles className="size-4" />
					Generate UUID
				</Button>

				<div className="rounded-lg border">
					<div className="flex items-center justify-between border-b px-4 py-3">
						<span className="text-sm font-medium">
							Generated UUIDs
						</span>

						<Badge variant="secondary">{uuids.length}</Badge>
					</div>

					<ScrollArea className="h-[300px]">
						<div className="space-y-1 p-2">
							{uuids.length === 0 ? (
								<div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
									Chưa có UUID.
								</div>
							) : (
								uuids.map((uuid, index) => (
									<div
										key={uuid}
										className="group flex items-center gap-3 rounded-md px-3 py-2 hover:bg-muted"
									>
										<span className="w-6 text-xs text-muted-foreground">
											{index + 1}
										</span>

										<code className="min-w-0 flex-1 truncate text-sm">
											{uuid}
										</code>

										<Button
											variant="ghost"
											size="icon"
											className="size-8 opacity-0 transition-opacity group-hover:opacity-100"
											onClick={() =>
												void navigator.clipboard.writeText(
													uuid,
												)
											}
										>
											<Clipboard className="size-4" />
										</Button>
									</div>
								))
							)}
						</div>
					</ScrollArea>
				</div>

				<Button
					variant="outline"
					disabled={!uuids.length}
					onClick={() => void copyAll()}
				>
					<Clipboard className="size-4" />
					Copy all
				</Button>
			</CardContent>
		</>
	);
}

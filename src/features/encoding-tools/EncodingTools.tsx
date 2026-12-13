import { useState } from "react";
import { Clock3, Code2, Fingerprint, Hash, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
	base64Decode,
	base64Encode,
	encoder,
	hexDecode,
	hexEncode,
	htmlDecode,
	htmlEncode,
	localIso,
} from "./codecs";
import {
	regular,
	regularTools,
	type HashType,
	type TimestampUnit,
	type Tool,
} from "./tools";
import HashPanel from "./HashPanel";
import RegularTool from "./RegularTool";
import SidebarButton from "./SidebarButton";
import TimestampPanel from "./TimestampPanel";
import UuidPanel from "./UuidPanel";

export default function EncodingTools() {
	const [tool, setTool] = useState<Tool>("base64");

	const [input, setInput] = useState("Hello Tauri");
	const [output, setOutput] = useState("");

	const [hash, setHash] = useState<HashType>("SHA-256");

	const [count, setCount] = useState(10);
	const [uuids, setUuids] = useState<string[]>([]);

	const [stamp, setStamp] = useState(String(Date.now()));

	const [unit, setUnit] = useState<TimestampUnit>("milliseconds");

	const [time, setTime] = useState<{
		utc: string;
		local: string;
	} | null>(null);

	const [copied, setCopied] = useState(false);

	const isRegular = tool in regular;

	const currentRegularTool = isRegular
		? regular[tool as keyof typeof regular]
		: null;

	const selectTool = (value: Tool) => {
		setTool(value);
		setOutput("");
		setCopied(false);
	};

	const run = (decode = false) => {
		try {
			let value = "";

			if (tool === "base64") {
				value = decode ? base64Decode(input) : base64Encode(input);
			}

			if (tool === "url") {
				value = decode
					? decodeURIComponent(input)
					: encodeURIComponent(input);
			}

			if (tool === "html") {
				value = decode ? htmlDecode(input) : htmlEncode(input);
			}

			if (tool === "hex") {
				value = decode ? hexDecode(input) : hexEncode(input);
			}

			if (tool === "json") {
				const json = JSON.parse(input);

				value = decode
					? JSON.stringify(json)
					: JSON.stringify(json, null, 2);
			}

			setOutput(value);
		} catch {
			setOutput("Dữ liệu không hợp lệ.");
		}
	};

	const makeHash = async () => {
		if (hash === "MD5") {
			setOutput(
				"MD5 không được Web Crypto hỗ trợ. Với Tauri có thể xử lý MD5 ở Rust backend.",
			);

			return;
		}

		const digest = await crypto.subtle.digest(
			"SHA-256",
			encoder.encode(input),
		);

		const bytes = new Uint8Array(digest);

		setOutput(
			[...bytes]
				.map((byte) => byte.toString(16).padStart(2, "0"))
				.join(""),
		);
	};

	const convertTime = () => {
		const value = Number(stamp) * (unit === "seconds" ? 1000 : 1);

		const date = new Date(value);

		if (Number.isNaN(date.getTime())) {
			setTime(null);
			return;
		}

		setTime({
			utc: date.toISOString(),
			local: localIso(date),
		});
	};

	const copyOutput = async () => {
		if (!output) return;

		await navigator.clipboard.writeText(output);

		setCopied(true);

		window.setTimeout(() => {
			setCopied(false);
		}, 1500);
	};

	return (
		<section className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
			{/* Header */}
			<div className="flex items-start justify-between gap-4">
				<div className="flex items-start gap-3">
					<div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
						<RefreshCw className="size-5" />
					</div>

					<div>
						<h1 className="text-2xl font-semibold tracking-tight">
							Encode / Decode
						</h1>

						<p className="mt-1 text-sm text-muted-foreground">
							Công cụ xử lý chuỗi và dữ liệu dành cho developer.
						</p>
					</div>
				</div>

				<Badge variant="secondary" className="hidden sm:inline-flex">
					<TerminalIcon />
					Tauri Toolbox
				</Badge>
			</div>

			<Card className="overflow-hidden">
				<div className="grid min-h-[650px] md:grid-cols-[240px_1fr]">
					{/* Sidebar */}
					<aside className="border-b bg-muted/30 md:border-b-0 md:border-r">
						<ScrollArea className="h-auto md:h-[650px]">
							<div className="p-3">
								<p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
									Encoding
								</p>

								<div className="space-y-1">
									{regularTools.map(([id, item]) => {
										const Icon = item.icon;

										return (
											<button
												key={id}
												onClick={() => selectTool(id)}
												className={cn(
													"flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
													"hover:bg-accent hover:text-accent-foreground",
													tool === id &&
														"bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
												)}
											>
												<Icon className="size-4 shrink-0" />

												<div className="min-w-0 flex-1">
													<div className="text-sm font-medium">
														{item.label}
													</div>

													<div
														className={cn(
															"truncate text-xs",
															tool === id
																? "text-primary-foreground/70"
																: "text-muted-foreground",
														)}
													>
														{item.description}
													</div>
												</div>
											</button>
										);
									})}
								</div>

								<Separator className="my-4" />

								<p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
									Hash
								</p>

								<div className="space-y-1">
									{(["SHA-256", "MD5"] as HashType[]).map(
										(value) => (
											<button
												key={value}
												onClick={() => {
													selectTool("hash");
													setHash(value);
												}}
												className={cn(
													"flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
													"hover:bg-accent hover:text-accent-foreground",
													tool === "hash" &&
														hash === value &&
														"bg-primary text-primary-foreground",
												)}
											>
												<Hash className="size-4" />

												{value}
											</button>
										),
									)}
								</div>

								<Separator className="my-4" />

								<p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
									Utilities
								</p>

								<div className="space-y-1">
									<SidebarButton
										active={tool === "uuid"}
										icon={Fingerprint}
										label="UUID"
										description="Generate UUID v4"
										onClick={() => selectTool("uuid")}
									/>

									<SidebarButton
										active={tool === "timestamp"}
										icon={Clock3}
										label="Timestamp"
										description="Timestamp ↔ Date"
										onClick={() => selectTool("timestamp")}
									/>
								</div>
							</div>
						</ScrollArea>
					</aside>

					{/* Main workspace */}
					<div className="min-w-0">
						{isRegular && currentRegularTool && (
							<RegularTool
								title={currentRegularTool.label}
								description={currentRegularTool.description}
								input={input}
								output={output}
								copied={copied}
								onInputChange={setInput}
								onEncode={() => run(false)}
								onDecode={() => run(true)}
								onSwap={() => {
									setInput(output);
									setOutput(input);
								}}
								onCopy={copyOutput}
								onClear={() => {
									setInput("");
									setOutput("");
								}}
							/>
						)}

						{tool === "hash" && (
							<HashPanel
								hash={hash}
								input={input}
								output={output}
								onInputChange={setInput}
								onGenerate={() => void makeHash()}
								onCopy={copyOutput}
							/>
						)}

						{tool === "uuid" && (
							<UuidPanel
								count={count}
								uuids={uuids}
								onCountChange={setCount}
								onGenerate={() => {
									setUuids(
										Array.from(
											{
												length: Math.max(
													1,
													Math.min(100, count),
												),
											},
											() => crypto.randomUUID(),
										),
									);
								}}
							/>
						)}

						{tool === "timestamp" && (
							<TimestampPanel
								stamp={stamp}
								unit={unit}
								time={time}
								input={input}
								onStampChange={setStamp}
								onUnitChange={setUnit}
								onInputChange={setInput}
								onTimestampToDate={convertTime}
								onDateToTimestamp={() => {
									const date = new Date(input);

									if (Number.isNaN(date.getTime())) {
										return;
									}

									setStamp(
										String(
											unit === "seconds"
												? Math.floor(
														date.getTime() / 1000,
													)
												: date.getTime(),
										),
									);
								}}
							/>
						)}
					</div>
				</div>
			</Card>
		</section>
	);
}

function TerminalIcon() {
	return <Code2 className="mr-1 size-3.5" />;
}

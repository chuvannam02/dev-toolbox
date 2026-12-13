import { Radio, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

import type { DockerConsole } from "./useDockerConsole";

export default function LogToolbar({ docker }: { docker: DockerConsole }) {
	const {
		containers,
		selectedContainer,
		setSelectedContainer,
		tailCount,
		setTailCount,
		grepTerm,
		setGrepTerm,
		isRealtime,
		setIsRealtime,
		loadingContainers,
		loadingLogs,
		loadContainers,
		fetchLogs,
	} = docker;

	return (
		<Card className="shrink-0">
			<CardContent className="flex flex-wrap items-center gap-3 p-4">
				<Button
					variant="outline"
					onClick={loadContainers}
					disabled={loadingContainers}
				>
					<RefreshCw
						className={[
							"mr-2 h-4 w-4",
							loadingContainers ? "animate-spin" : "",
						].join(" ")}
					/>
					Refresh
				</Button>

				<Select
					value={selectedContainer}
					onValueChange={(value) => {
						if (value) {
							setSelectedContainer(value);
						}

						setIsRealtime(false);
					}}
				>
					<SelectTrigger className="min-w-[260px] flex-1">
						<SelectValue placeholder="Select Docker container" />
					</SelectTrigger>

					<SelectContent>
						{containers.map((container) => (
							<SelectItem
								key={container.id}
								value={container.id}
							>
								{container.status.includes("Up")
									? "🟢"
									: "🔴"}{" "}
								{container.name} · {container.image}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<Select
					value={tailCount}
					onValueChange={(value) => {
						if (value !== null) {
							setTailCount(value);
						}
					}}
				>
					<SelectTrigger className="w-[120px]">
						<SelectValue />
					</SelectTrigger>

					<SelectContent>
						<SelectItem value="50">50 lines</SelectItem>
						<SelectItem value="200">200 lines</SelectItem>
						<SelectItem value="500">500 lines</SelectItem>
						<SelectItem value="all">All</SelectItem>
					</SelectContent>
				</Select>

				<div className="relative w-52">
					<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

					<Input
						className="pl-9"
						placeholder="Filter logs..."
						value={grepTerm}
						onChange={(e) => setGrepTerm(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								fetchLogs();
							}
						}}
					/>
				</div>

				<Button
					onClick={() => fetchLogs()}
					disabled={!selectedContainer || loadingLogs}
				>
					View Logs
				</Button>

				<div className="ml-auto flex items-center gap-2">
					<Switch
						checked={isRealtime}
						onCheckedChange={setIsRealtime}
						disabled={!selectedContainer}
					/>

					<Radio
						className={[
							"h-4 w-4",
							isRealtime
								? "animate-pulse text-red-500"
								: "text-muted-foreground",
						].join(" ")}
					/>

					<span className="text-sm">Live</span>
				</div>
			</CardContent>
		</Card>
	);
}

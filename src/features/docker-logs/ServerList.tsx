import { Laptop, Plus, Server, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import type { DockerServerProfile } from "./types";

interface ServerListProps {
	profiles: DockerServerProfile[];
	selectedProfileId: string;
	isRemote: boolean;
	onSelectLocal: () => void;
	onSelectProfile: (profileId: string) => void;
	onNewServer: () => void;
}

export default function ServerList({
	profiles,
	selectedProfileId,
	isRemote,
	onSelectLocal,
	onSelectProfile,
	onNewServer,
}: ServerListProps) {
	return (
		<Card className="flex min-h-0 flex-col overflow-hidden">
			<CardHeader className="border-b pb-4">
				<div className="flex items-center justify-between">
					<CardTitle className="text-base">
						Docker Servers
					</CardTitle>

					<Button
						size="icon"
						variant="outline"
						onClick={onNewServer}
						title="Add server"
					>
						<Plus className="h-4 w-4" />
					</Button>
				</div>
			</CardHeader>

			<CardContent className="min-h-0 flex-1 overflow-y-auto p-2">
				{/* LOCAL */}

				<button
					type="button"
					onClick={onSelectLocal}
					className={[
						"mb-2 flex w-full items-center gap-3 rounded-md border p-3 text-left transition",
						!isRemote
							? "border-primary bg-primary/10"
							: "border-transparent hover:bg-muted",
					].join(" ")}
				>
					<div className="rounded-md bg-muted p-2">
						<Laptop className="h-4 w-4" />
					</div>

					<div className="min-w-0">
						<div className="text-sm font-medium">
							Local Machine
						</div>

						<div className="text-xs text-muted-foreground">
							Local Docker Engine
						</div>
					</div>
				</button>

				<div className="my-3 border-t" />

				<div className="mb-2 px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
					Remote Servers
				</div>

				{profiles.length === 0 && (
					<div className="px-3 py-6 text-center text-sm text-muted-foreground">
						<Server className="mx-auto mb-2 h-6 w-6 opacity-50" />
						No remote servers yet.
					</div>
				)}

				<div className="space-y-1">
					{profiles.map((profile) => {
						const active =
							isRemote && selectedProfileId === profile.id;

						return (
							<button
								key={profile.id}
								type="button"
								onClick={() => onSelectProfile(profile.id)}
								className={[
									"flex w-full items-start gap-3 rounded-md border p-3 text-left transition",
									active
										? "border-primary bg-primary/10"
										: "border-transparent hover:bg-muted",
								].join(" ")}
							>
								<div className="rounded-md bg-muted p-2">
									<Server className="h-4 w-4" />
								</div>

								<div className="min-w-0 flex-1">
									<div className="truncate text-sm font-medium">
										{profile.name}
									</div>

									<div className="truncate text-xs text-muted-foreground">
										{profile.user}@{profile.host}:
										{profile.port}
									</div>

									<div className="mt-1 flex items-center gap-1 text-xs">
										{profile.keyPath ? (
											<>
												<ShieldCheck className="h-3 w-3 text-green-500" />
												<span className="text-green-500">
													Key configured
												</span>
											</>
										) : (
											<span className="text-amber-500">
												No key
											</span>
										)}
									</div>
								</div>
							</button>
						);
					})}
				</div>
			</CardContent>
		</Card>
	);
}

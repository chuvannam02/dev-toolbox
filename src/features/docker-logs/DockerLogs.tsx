import { Editor } from "@monaco-editor/react";
import { useState } from "react";
import { Container, Laptop, Server } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import LogToolbar from "./LogToolbar";
import ServerForm from "./ServerForm";
import ServerList from "./ServerList";
import { useDockerConsole } from "./useDockerConsole";
import { useServerConnection } from "./useServerConnection";

export default function DockerLogs() {
	// Khung log cũng dùng để hiện trạng thái và lỗi kết nối.
	const [output, setOutput] = useState("");
	const server = useServerConnection(setOutput);
	const docker = useDockerConsole(server, setOutput);

	const handleSelectLocal = () => {
		server.selectLocal();
		docker.reset();
	};

	const handleSelectProfile = (profileId: string) => {
		server.selectProfile(profileId);
		docker.reset();
	};

	const handleNewServer = () => {
		server.newServer();
		docker.reset();
	};

	const handleDelete = () => {
		if (server.deleteProfile()) {
			docker.reset();
		}
	};

	const handleModeChange = (value: string) => {
		if (value === "local") {
			handleSelectLocal();
		} else if (server.profiles.length === 0) {
			handleNewServer();
		} else if (server.selectedProfileId) {
			server.showRemote();
		} else {
			handleSelectProfile(server.profiles[0].id);
		}
	};

	return (
		<div className="grid h-full min-h-0 grid-cols-[280px_minmax(0,1fr)] gap-4 p-4">
			<ServerList
				profiles={server.profiles}
				selectedProfileId={server.selectedProfileId}
				isRemote={server.isRemote}
				onSelectLocal={handleSelectLocal}
				onSelectProfile={handleSelectProfile}
				onNewServer={handleNewServer}
			/>

			<div className="flex min-h-0 flex-col gap-4 overflow-hidden">
				<Card className="shrink-0">
					<CardHeader className="pb-4">
						<div className="flex items-center justify-between gap-4">
							<CardTitle className="flex items-center gap-2">
								<Container className="h-5 w-5" />
								Docker Console
							</CardTitle>

							<Tabs
								value={server.isRemote ? "remote" : "local"}
								onValueChange={handleModeChange}
							>
								<TabsList>
									<TabsTrigger
										value="local"
										className="gap-2"
									>
										<Laptop className="h-4 w-4" />
										Local
									</TabsTrigger>

									<TabsTrigger
										value="remote"
										className="gap-2"
									>
										<Server className="h-4 w-4" />
										Remote
									</TabsTrigger>
								</TabsList>
							</Tabs>
						</div>
					</CardHeader>

					{server.isRemote && (
						<ServerForm server={server} onDelete={handleDelete} />
					)}
				</Card>

				<LogToolbar docker={docker} />

				<div className="min-h-0 flex-1 overflow-hidden rounded-lg border">
					<Editor
						height="100%"
						theme="vs-dark"
						language="shell"
						value={output}
						options={{
							readOnly: true,
							wordWrap: "on",

							minimap: {
								enabled: false,
							},

							fontSize: 13,

							scrollBeyondLastLine: false,

							automaticLayout: true,
						}}
					/>
				</div>
			</div>
		</div>
	);
}

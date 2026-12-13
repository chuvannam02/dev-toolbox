import { useEffect, useState } from "react";

import type { DockerContainer } from "./types";
import type { ServerConnection } from "./useServerConnection";

const LIVE_INTERVAL_MS = 3000;

export type DockerConsole = ReturnType<typeof useDockerConsole>;

/** Danh sách container và log của server đang chọn. */
export function useDockerConsole(
	server: ServerConnection,
	showMessage: (message: string) => void,
) {
	const [containers, setContainers] = useState<DockerContainer[]>([]);
	const [selectedContainer, setSelectedContainer] = useState("");
	const [tailCount, setTailCount] = useState("200");
	const [grepTerm, setGrepTerm] = useState("");
	const [isRealtime, setIsRealtime] = useState(false);
	const [loadingContainers, setLoadingContainers] = useState(false);
	const [loadingLogs, setLoadingLogs] = useState(false);

	/** Gọi khi đổi server: container và log cũ không còn đúng nữa. */
	function reset() {
		setContainers([]);
		setSelectedContainer("");
		setIsRealtime(false);
		showMessage("");
	}

	async function loadContainers() {
		const configError = server.getConfigError();

		if (configError) {
			showMessage(configError);
			return;
		}

		try {
			setLoadingContainers(true);

			showMessage(
				server.isRemote
					? `🔄 Connecting to ${server.form.user}@${server.form.host}...`
					: "🔄 Reading local Docker containers...",
			);

			const data = await server.invokeOnServer<DockerContainer[]>(
				"get_docker_containers",
			);

			setContainers(data);
			showMessage(`✅ Found ${data.length} Docker container(s).`);
		} catch (error) {
			setContainers([]);
			showMessage(`❌ Không lấy được container:\n${String(error)}`);
		} finally {
			setLoadingContainers(false);
		}
	}

	async function fetchLogs() {
		if (!selectedContainer) {
			return;
		}

		const configError = server.getConfigError();

		if (configError) {
			showMessage(configError);
			return;
		}

		try {
			setLoadingLogs(true);

			const logs = await server.invokeOnServer<string>(
				"get_docker_logs",
				{
					containerId: selectedContainer,
					tail: tailCount,
					grep: grepTerm,
				},
			);

			showMessage(logs || "--- Không có log phù hợp ---");
		} catch (error) {
			showMessage(`❌ Không lấy được Docker logs:\n${String(error)}`);
		} finally {
			setLoadingLogs(false);
		}
	}

	/*
	 * Polling hiện tại.
	 *
	 * Sau này có thể thay bằng:
	 * docker logs -f + Tauri Event.
	 */
	useEffect(() => {
		if (!isRealtime || !selectedContainer) {
			return;
		}

		void fetchLogs();
		const timer = window.setInterval(fetchLogs, LIVE_INTERVAL_MS);

		return () => window.clearInterval(timer);
	}, [isRealtime, selectedContainer, tailCount, grepTerm]);

	return {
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
		reset,
	};
}

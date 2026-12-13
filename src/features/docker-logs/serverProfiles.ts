import type { DockerServerProfile } from "./types";

const STORAGE_KEY = "dev-toolbox:docker-server-profiles:v1";

export function readProfiles(): DockerServerProfile[] {
	try {
		const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
		return Array.isArray(data) ? data : [];
	} catch {
		return [];
	}
}

export function writeProfiles(profiles: DockerServerProfile[]) {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
}

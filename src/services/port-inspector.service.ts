import { invoke } from "@tauri-apps/api/core";

export interface SshEndpoint {
	host: string;
	port: number;
}
export interface InspectorSsh {
	endpoint: SshEndpoint;
	user: string;
	authType: "password" | "key";
	password?: string;
	keyPath?: string;
	passphrase?: string;
	useSudo: boolean;
	sudoPassword?: string;
}
export interface PortProcess {
	protocol: "tcp" | "udp";
	address: string;
	port: number;
	state: string;
	pid: number | null;
	processName: string | null;
	executable: string | null;
}
export interface InspectionReport {
	entries: PortProcess[];
	durationMs: number;
	warnings: string[];
}
export interface HostIdentity {
	fingerprint: string;
	trusted: boolean;
	changed: boolean;
}
export interface GeneratedKey {
	keyPath: string;
	publicKey: string;
}

export const portInspectorService = {
	scan: (ssh: InspectorSsh | null, port: number | null, protocol: string) =>
		invoke<InspectionReport>("inspect_ports", { ssh, port, protocol }),
	probe: (endpoint: SshEndpoint) =>
		invoke<HostIdentity>("inspector_ssh_host", { endpoint }),
	trust: (endpoint: SshEndpoint, fingerprint: string) =>
		invoke<void>("inspector_trust_host", { endpoint, fingerprint }),
	generateKey: () => invoke<GeneratedKey>("inspector_generate_key"),
	installKey: (ssh: InspectorSsh, publicKey: string, keyPath: string) =>
		invoke<void>("inspector_install_key", { ssh, publicKey, keyPath }),
};

import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useState } from "react";

import { readProfiles, writeProfiles } from "./serverProfiles";
import type {
	AuthType,
	DockerServerProfile,
	InstallKeyResult,
	SshConfig,
} from "./types";

type ServerForm = {
	name: string;
	host: string;
	user: string;
	port: string;
	authType: AuthType;
	keyPath: string;
	useSudo: boolean;
};

/** Server mới thường bootstrap bằng password. */
const NEW_SERVER: ServerForm = {
	name: "",
	host: "",
	user: "root",
	port: "22",
	authType: "password",
	keyPath: "",
	useSudo: false,
};

export type ServerConnection = ReturnType<typeof useServerConnection>;

/**
 * Server đang chọn, danh sách profile đã lưu và cách kết nối SSH.
 * Password chỉ nằm trong memory và bị xóa mỗi khi đổi server.
 */
export function useServerConnection(showMessage: (message: string) => void) {
	const [profiles, setProfiles] =
		useState<DockerServerProfile[]>(readProfiles);
	const [selectedProfileId, setSelectedProfileId] = useState("");
	const [isRemote, setIsRemote] = useState(false);
	const [form, setForm] = useState<ServerForm>({
		...NEW_SERVER,
		authType: "key",
	});
	const [sshPassword, setSshPassword] = useState("");
	const [sudoPassword, setSudoPassword] = useState("");
	const [installingKey, setInstallingKey] = useState(false);

	const port = Number.parseInt(form.port, 10) || 22;

	function updateForm(patch: Partial<ServerForm>) {
		setForm((current) => ({ ...current, ...patch }));
	}

	function persistProfiles(nextProfiles: DockerServerProfile[]) {
		setProfiles(nextProfiles);
		writeProfiles(nextProfiles);
	}

	function clearPasswords() {
		setSshPassword("");
		setSudoPassword("");
	}

	function selectLocal() {
		setIsRemote(false);
		clearPasswords();
	}

	/** Quay lại server đang chọn dở, giữ nguyên form. */
	function showRemote() {
		setIsRemote(true);
	}

	function selectProfile(profileId: string) {
		const profile = profiles.find((item) => item.id === profileId);

		if (!profile) {
			return;
		}

		setIsRemote(true);
		setSelectedProfileId(profile.id);
		setForm({
			name: profile.name,
			host: profile.host,
			user: profile.user,
			port: String(profile.port),
			authType: profile.authType,
			keyPath: profile.keyPath,
			useSudo: profile.useSudo,
		});
		clearPasswords();
	}

	function newServer() {
		setIsRemote(true);
		setSelectedProfileId("");
		setForm(NEW_SERVER);
		clearPasswords();
	}

	function saveProfile(
		overrides?: Pick<DockerServerProfile, "authType" | "keyPath">,
	) {
		const host = form.host.trim();
		const user = form.user.trim();

		if (!host) {
			showMessage("❌ Host không được để trống.");
			return;
		}

		if (!user) {
			showMessage("❌ SSH user không được để trống.");
			return;
		}

		const profile: DockerServerProfile = {
			id: selectedProfileId || crypto.randomUUID(),
			name: form.name.trim() || host,
			host,
			user,
			port,
			authType: form.authType,
			keyPath: form.keyPath,
			useSudo: form.useSudo,
			...overrides,
		};

		const exists = profiles.some((item) => item.id === profile.id);

		persistProfiles(
			exists
				? profiles.map((item) =>
						item.id === profile.id ? profile : item,
					)
				: [...profiles, profile],
		);

		setSelectedProfileId(profile.id);
		updateForm({ name: profile.name });
		showMessage(`✅ Đã lưu profile "${profile.name}".`);
	}

	/** Trả về false nếu không có gì để xóa hoặc người dùng hủy. */
	function deleteProfile(): boolean {
		const profile = profiles.find((item) => item.id === selectedProfileId);

		if (!profile) {
			return false;
		}

		const confirmed = window.confirm(
			`Xóa server "${profile.name}" khỏi danh sách?\n\nSSH key trên máy sẽ không bị xóa.`,
		);

		if (!confirmed) {
			return false;
		}

		persistProfiles(profiles.filter((item) => item.id !== profile.id));
		newServer();
		return true;
	}

	async function browseKey() {
		const selected = await open({
			multiple: false,
			directory: false,

			filters: [
				{
					name: "SSH Private Key",
					extensions: ["pem", "key", "ppk", "*"],
				},
			],
		});

		if (selected && typeof selected === "string") {
			updateForm({ keyPath: selected, authType: "key" });
		}
	}

	async function installKey() {
		if (!form.host.trim()) {
			showMessage("❌ Vui lòng nhập Host.");
			return;
		}

		if (!form.user.trim()) {
			showMessage("❌ Vui lòng nhập SSH User.");
			return;
		}

		if (!sshPassword) {
			showMessage("❌ Vui lòng nhập SSH Password.");
			return;
		}

		try {
			setInstallingKey(true);
			showMessage("🔐 Đang kết nối và cài SSH key...");

			const result = await invoke<InstallKeyResult>("install_ssh_key", {
				host: form.host.trim(),
				user: form.user.trim(),
				port,
				password: sshPassword,
			});

			// Password đã hoàn thành nhiệm vụ.
			setSshPassword("");

			// Từ đây server dùng key, nên lưu luôn vào profile.
			const keyAuth = {
				authType: "key",
				keyPath: result.keyPath,
			} as const;
			updateForm(keyAuth);
			saveProfile(keyAuth);

			showMessage(
				[
					`✅ ${result.message}`,
					"",
					`Private key:`,
					result.keyPath,
					"",
					"Server đã chuyển sang SSH Key Authentication.",
				].join("\n"),
			);
		} catch (error) {
			showMessage(`❌ Không cài được SSH key:\n${String(error)}`);
		} finally {
			setInstallingKey(false);
		}
	}

	function getSshConfig(): SshConfig {
		return {
			enabled: isRemote,
			host: form.host.trim(),
			user: form.user.trim(),
			port,
			authType: form.authType,
			keyPath:
				form.authType === "key" ? form.keyPath || undefined : undefined,
			password:
				form.authType === "password"
					? sshPassword || undefined
					: undefined,
			useSudo: form.useSudo,
			sudoPassword: form.useSudo ? sudoPassword || undefined : undefined,
		};
	}

	/** Lỗi đầu tiên khiến chưa thể kết nối, hoặc null nếu đã đủ thông tin. */
	function getConfigError(): string | null {
		if (!isRemote) return null;
		if (!form.host.trim()) return "❌ Chưa nhập SSH Host.";
		if (!form.user.trim()) return "❌ Chưa nhập SSH User.";
		if (form.authType === "key" && !form.keyPath)
			return "❌ Chưa chọn SSH private key.";
		if (form.authType === "password" && !sshPassword)
			return "❌ Chưa nhập SSH password.";
		return null;
	}

	/** Gọi command Docker trên server đang chọn, hỏi sudo password nếu cần. */
	async function invokeOnServer<T>(
		command: string,
		args: Record<string, unknown> = {},
	): Promise<T> {
		const ssh = getSshConfig();

		try {
			return await invoke<T>(command, { ...args, ssh });
		} catch (error) {
			if (String(error) !== "SUDO_REQUIRED" || form.useSudo) {
				throw error;
			}

			const password = window.prompt(
				"Server yêu cầu quyền sudo để chạy Docker.\nNhập sudo password:",
			);

			if (!password) {
				throw new Error(
					"Docker yêu cầu quyền sudo nhưng chưa nhập password.",
				);
			}

			updateForm({ useSudo: true });
			setSudoPassword(password);

			return await invoke<T>(command, {
				...args,
				ssh: { ...ssh, useSudo: true, sudoPassword: password },
			});
		}
	}

	return {
		profiles,
		selectedProfileId,
		isRemote,
		form,
		updateForm,
		sshPassword,
		setSshPassword,
		sudoPassword,
		setSudoPassword,
		installingKey,
		selectLocal,
		showRemote,
		selectProfile,
		newServer,
		saveProfile,
		deleteProfile,
		browseKey,
		installKey,
		getConfigError,
		invokeOnServer,
	};
}

import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";

import type { Credential, VaultProps } from "./types";
import VaultItem from "./VaultItem";

const EMPTY_FORM = { name: "", username: "", password: "" };

const Vault: React.FC<VaultProps> = ({
	credentials,
	searchQuery,
	onSearchQueryChange,
	onCredentialsChanged,
}): React.JSX.Element => {
	const [form, setForm] = useState(EMPTY_FORM);
	const [editing, setEditing] = useState<Credential | null>(null);
	const [error, setError] = useState<string | null>(null);

	const showError = (error: unknown) => setError(String(error));

	const updateForm = (patch: Partial<typeof EMPTY_FORM>) =>
		setForm((current) => ({ ...current, ...patch }));

	const closeForm = () => {
		setForm(EMPTY_FORM);
		setEditing(null);
		setError(null);
	};

	const startEditing = (credential: Credential) => {
		setEditing(credential);
		setForm({
			name: credential.name,
			username: credential.username,
			password: "",
		});
		setError(null);
	};

	async function handleSubmit(event: React.FormEvent) {
		event.preventDefault();
		try {
			if (editing) {
				await invoke("update_credential", {
					id: editing.id,
					name: form.name,
					username: form.username,
					password: form.password || null,
				});
			} else {
				await invoke("save_credential", form);
			}
			closeForm();
			await onCredentialsChanged();
		} catch (error) {
			showError(error);
		}
	}

	async function handleDelete(credential: Credential) {
		if (
			!window.confirm(
				`Xóa "${credential.name}" (${credential.username}) khỏi Vault?\n\nMật khẩu sẽ bị xóa hẳn khỏi máy này.`,
			)
		)
			return;
		try {
			await invoke("delete_credential", { id: credential.id });
			if (editing?.id === credential.id) closeForm();
			setError(null);
			await onCredentialsChanged();
		} catch (error) {
			showError(error);
		}
	}

	return (
		<div className="vault-view">
			<h2>
				{editing
					? `Sửa "${editing.name}"`
					: "Thêm Server / Password mới"}
			</h2>
			<p>
				Mật khẩu sẽ được mã hóa bởi Windows DPAPI (Hệ điều hành quản
				lý).
			</p>
			<form onSubmit={handleSubmit} className="vault-form">
				<input
					value={form.name}
					onChange={(e) => updateForm({ name: e.target.value })}
					placeholder="Tên Server (vd: Prod DB)"
					required
				/>
				<input
					value={form.username}
					onChange={(e) => updateForm({ username: e.target.value })}
					placeholder="Tài khoản"
					required
				/>
				<input
					type="password"
					autoComplete="new-password"
					value={form.password}
					onChange={(e) => updateForm({ password: e.target.value })}
					placeholder={
						editing
							? "Mật khẩu mới (để trống để giữ nguyên)"
							: "Mật khẩu"
					}
					required={!editing}
				/>
				<button type="submit" className="btn-primary">
					{editing ? "Lưu thay đổi" : "Lưu bảo mật"}
				</button>
				{editing && (
					<button type="button" onClick={closeForm}>
						Hủy
					</button>
				)}
			</form>
			{error && (
				<div role="alert" className="mt-4 text-sm text-destructive">
					{error}
				</div>
			)}
			<section style={{ marginTop: "20px" }}>
				<input
					type="search"
					placeholder="🔍 Tìm Server, Tài khoản..."
					value={searchQuery}
					onChange={(event) => onSearchQueryChange(event.target.value)}
				/>
				<ul className="cred-list">
					{credentials.map((credential) => (
						<VaultItem
							key={credential.id}
							credential={credential}
							onEdit={() => startEditing(credential)}
							onDelete={() => void handleDelete(credential)}
							onError={showError}
						/>
					))}
				</ul>
			</section>
		</div>
	);
};

export default Vault;

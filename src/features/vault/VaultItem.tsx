import { invoke } from "@tauri-apps/api/core";
import { Check, Copy, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Credential } from "./types";

interface VaultItemProps {
	credential: Credential;
	onEdit: () => void;
	onDelete: () => void;
	onError: (error: unknown) => void;
}

export default function VaultItem({
	credential,
	onEdit,
	onDelete,
	onError,
}: VaultItemProps) {
	// Chỉ có giá trị trong lúc người dùng đang xem mật khẩu.
	const [password, setPassword] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);

	const fetchPassword = () =>
		invoke<string>("get_credential_password", { id: credential.id });

	const togglePassword = async () => {
		if (password !== null) {
			setPassword(null);
			return;
		}
		try {
			setPassword(await fetchPassword());
		} catch (error) {
			onError(error);
		}
	};

	const copyPassword = async () => {
		try {
			await navigator.clipboard.writeText(await fetchPassword());
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1500);
		} catch (error) {
			onError(error);
		}
	};

	const actions = [
		{
			label: password === null ? "Xem mật khẩu" : "Ẩn mật khẩu",
			icon: password === null ? Eye : EyeOff,
			onClick: togglePassword,
		},
		{
			label: copied ? "Đã copy" : "Copy mật khẩu",
			icon: copied ? Check : Copy,
			onClick: copyPassword,
		},
		{
			label: "Sửa",
			icon: Pencil,
			onClick: () => {
				setPassword(null);
				onEdit();
			},
		},
		{ label: "Xóa", icon: Trash2, onClick: onDelete },
	];

	return (
		<li>
			<div className="flex items-center gap-1">
				<div className="flex min-w-0 flex-1 flex-col gap-1">
					<strong className="truncate">{credential.name}</strong>
					<span className="truncate">{credential.username}</span>
				</div>
				{actions.map(({ label, icon: Icon, onClick }) => (
					<Button
						key={label}
						variant="ghost"
						size="icon"
						title={label}
						aria-label={`${label}: ${credential.name}`}
						onClick={onClick}
					>
						<Icon size={16} />
					</Button>
				))}
			</div>
			{password !== null && (
				<code className="break-all select-all">{password}</code>
			)}
		</li>
	);
}

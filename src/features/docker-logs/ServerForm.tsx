import {
	FolderOpen,
	KeyRound,
	Save,
	ShieldCheck,
	Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import type { AuthType } from "./types";
import type { ServerConnection } from "./useServerConnection";

interface ServerFormProps {
	server: ServerConnection;
	onDelete: () => void;
}

export default function ServerForm({ server, onDelete }: ServerFormProps) {
	const {
		form,
		updateForm,
		sshPassword,
		setSshPassword,
		sudoPassword,
		setSudoPassword,
		installingKey,
	} = server;

	return (
		<CardContent className="space-y-5">
			{/* PROFILE HEADER */}

			<div className="flex gap-2">
				<div className="flex-1 space-y-2">
					<Label>Server Name</Label>

					<Input
						placeholder="Production API 01"
						value={form.name}
						onChange={(e) =>
							updateForm({ name: e.target.value })
						}
					/>
				</div>

				<div className="flex items-end gap-2">
					<Button
						onClick={() => server.saveProfile()}
					>
						<Save className="mr-2 h-4 w-4" />
						Save
					</Button>

					{server.selectedProfileId && (
						<Button
							variant="destructive"
							size="icon"
							onClick={onDelete}
						>
							<Trash2 className="h-4 w-4" />
						</Button>
					)}
				</div>
			</div>

			{/* HOST */}

			<div className="grid grid-cols-12 gap-4">
				<div className="col-span-6 space-y-2">
					<Label>Host / IP</Label>

					<Input
						placeholder="10.254.60.101"
						value={form.host}
						onChange={(e) =>
							updateForm({ host: e.target.value })
						}
					/>
				</div>

				<div className="col-span-4 space-y-2">
					<Label>User</Label>

					<Input
						placeholder="oracle"
						value={form.user}
						onChange={(e) =>
							updateForm({ user: e.target.value })
						}
					/>
				</div>

				<div className="col-span-2 space-y-2">
					<Label>Port</Label>

					<Input
						value={form.port}
						onChange={(e) =>
							updateForm({ port: e.target.value })
						}
					/>
				</div>
			</div>

			{/* AUTH */}

			<div className="space-y-3">
				<Label>Authentication</Label>

				<RadioGroup
					value={form.authType}
					onValueChange={(value) =>
						updateForm({ authType: value as AuthType })
					}
					className="flex gap-8"
				>
					<div className="flex items-center gap-2">
						<RadioGroupItem
							value="key"
							id="ssh-key"
						/>

						<Label
							htmlFor="ssh-key"
							className="cursor-pointer"
						>
							SSH Key
						</Label>
					</div>

					<div className="flex items-center gap-2">
						<RadioGroupItem
							value="password"
							id="ssh-password"
						/>

						<Label
							htmlFor="ssh-password"
							className="cursor-pointer"
						>
							Password → Install Key
						</Label>
					</div>
				</RadioGroup>
			</div>

			{/* KEY */}

			{form.authType === "key" && (
				<div className="space-y-2">
					<Label>Private Key</Label>

					<div className="flex gap-2">
						<Input
							readOnly
							value={form.keyPath}
							placeholder="id_ed25519 / .pem"
						/>

						<Button
							variant="outline"
							onClick={server.browseKey}
						>
							<FolderOpen className="mr-2 h-4 w-4" />
							Browse
						</Button>
					</div>
				</div>
			)}

			{/* PASSWORD BOOTSTRAP */}

			{form.authType === "password" && (
				<div className="rounded-md border p-4">
					<div className="mb-3 space-y-1">
						<div className="flex items-center gap-2 font-medium">
							<KeyRound className="h-4 w-4" />
							Bootstrap SSH Key
						</div>

						<p className="text-xs text-muted-foreground">
							Password chỉ được dùng cho lần kết
							nối này và không được lưu.
						</p>
					</div>

					<div className="flex gap-2">
						<Input
							type="password"
							autoComplete="off"
							value={sshPassword}
							onChange={(e) =>
								setSshPassword(e.target.value)
							}
							placeholder="SSH password"
						/>

						<Button
							onClick={server.installKey}
							disabled={
								installingKey || !sshPassword
							}
						>
							<KeyRound className="mr-2 h-4 w-4" />

							{installingKey
								? "Installing..."
								: "Install Key"}
						</Button>
					</div>
				</div>
			)}

			{/* KEY STATUS */}

			{form.keyPath && (
				<div className="flex items-start gap-3 rounded-md border bg-muted/40 p-3">
					<ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />

					<div className="min-w-0">
						<div className="text-sm font-medium">
							SSH key configured
						</div>

						<div
							className="truncate text-xs text-muted-foreground"
							title={form.keyPath}
						>
							{form.keyPath}
						</div>
					</div>
				</div>
			)}

			{/* SUDO */}

			<div className="border-t pt-4">
				<div className="flex items-center gap-3">
					<Switch
						checked={form.useSudo}
						onCheckedChange={(value) => {
							updateForm({ useSudo: value });

							if (!value) {
								setSudoPassword("");
							}
						}}
					/>

					<div>
						<Label>Run Docker with sudo</Label>

						<p className="text-xs text-muted-foreground">
							Chỉ dùng nếu remote user không có
							quyền truy cập Docker.
						</p>
					</div>
				</div>

				{form.useSudo && (
					<div className="mt-3 max-w-md">
						<Input
							type="password"
							autoComplete="off"
							value={sudoPassword}
							onChange={(e) =>
								setSudoPassword(e.target.value)
							}
							placeholder="Sudo password — not saved"
						/>
					</div>
				)}
			</div>
		</CardContent>
	);
}

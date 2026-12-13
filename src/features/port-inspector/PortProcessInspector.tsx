import { useRef, useState, type ReactNode } from "react";
import PortProcessResults from "./PortProcessResults";
import { open } from "@tauri-apps/plugin-dialog";
import {
	Copy,
	FolderOpen,
	KeyRound,
	Laptop,
	Loader2,
	Network,
	RefreshCw,
	Save,
	Server,
	ShieldCheck,
	Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	portInspectorService as service,
	type GeneratedKey,
	type HostIdentity,
	type InspectionReport,
	type InspectorSsh,
} from "./port-inspector.service";

type Profile = {
	id: string;
	name: string;
	host: string;
	port: string;
	user: string;
	authType: "password" | "key";
	keyPath: string;
	useSudo: boolean;
};
const STORAGE_KEY = "dev-toolbox:port-inspector:profiles:v1";
const EMPTY: Profile = {
	id: "",
	name: "",
	host: "",
	port: "22",
	user: "",
	authType: "password",
	keyPath: "",
	useSudo: false,
};
const SELECT_CLASS =
	"h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50";

function readProfiles(): Profile[] {
	try {
		const saved: unknown = JSON.parse(
			localStorage.getItem(STORAGE_KEY) ?? "[]",
		);
		if (!Array.isArray(saved)) return [];
		return saved
			.filter(
				(item): item is Profile =>
					item &&
					typeof item.id === "string" &&
					typeof item.name === "string" &&
					typeof item.host === "string" &&
					typeof item.port === "string" &&
					typeof item.user === "string" &&
					typeof item.keyPath === "string" &&
					typeof item.useSudo === "boolean" &&
					["key", "password"].includes(item.authType),
			)
			.map(
				({
					id,
					name,
					host,
					port,
					user,
					authType,
					keyPath,
					useSudo,
				}) => ({
					id,
					name,
					host,
					port,
					user,
					authType,
					keyPath,
					useSudo,
				}),
			);
	} catch {
		return [];
	}
}
function Field({ title, children }: { title: string; children: ReactNode }) {
	return (
		<label className="grid gap-1.5 text-sm font-medium">
			{title}
			{children}
		</label>
	);
}
function validPort(value: string) {
	return (
		/^\d+$/.test(value.trim()) &&
		Number(value) >= 1 &&
		Number(value) <= 65535
	);
}

export default function PortProcessInspector() {
	const [mode, setMode] = useState<"local" | "ssh">("local");
	const [profiles, setProfiles] = useState(readProfiles);
	const [form, setForm] = useState<Profile>({ ...EMPTY });
	const [password, setPassword] = useState("");
	const [passphrase, setPassphrase] = useState("");
	const [sudoPassword, setSudoPassword] = useState("");
	const [identity, setIdentity] = useState<HostIdentity | null>(null);
	const [generated, setGenerated] = useState<GeneratedKey | null>(null);
	const [port, setPort] = useState("8080");
	const [protocol, setProtocol] = useState("all");
	const [report, setReport] = useState<InspectionReport | null>(null);
	const [source, setSource] = useState("");
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState<string | null>(null);
	const working = useRef(false);

	async function perform(name: string, task: () => Promise<void>) {
		if (working.current) return;
		working.current = true;
		setBusy(name);
		setError("");
		setMessage("");
		try {
			await task();
		} catch (error) {
			setError(error instanceof Error ? error.message : String(error));
		} finally {
			working.current = false;
			setBusy(null);
		}
	}
	function update(patch: Partial<Profile>) {
		setForm((previous) => ({ ...previous, ...patch }));
		setReport(null);
		setError("");
		setMessage("");
		if (
			patch.host !== undefined ||
			patch.port !== undefined ||
			patch.user !== undefined
		) {
			setIdentity(null);
			setPassword("");
			setPassphrase("");
			setSudoPassword("");
		}
		if (patch.authType !== undefined) {
			setPassword("");
			setPassphrase("");
		}
		if (patch.keyPath !== undefined) setGenerated(null);
	}
	function selectProfile(id: string) {
		setForm({
			...(profiles.find((profile) => profile.id === id) ?? EMPTY),
		});
		setPassword("");
		setPassphrase("");
		setSudoPassword("");
		setIdentity(null);
		setGenerated(null);
		setReport(null);
		setError("");
		setMessage("");
	}
	function endpoint() {
		if (!form.host.trim() || !validPort(form.port))
			throw new Error("Nhập SSH host và port hợp lệ (1–65535).");
		return { host: form.host.trim(), port: Number(form.port) };
	}
	function connection(): InspectorSsh {
		if (!form.user.trim()) throw new Error("Nhập SSH username.");
		if (form.authType === "password" && !password)
			throw new Error("Nhập SSH password.");
		if (form.authType === "key" && !form.keyPath.trim())
			throw new Error("Chọn private key.");
		return {
			endpoint: endpoint(),
			user: form.user.trim(),
			authType: form.authType,
			password,
			keyPath: form.keyPath.trim(),
			passphrase,
			useSudo: form.useSudo,
			sudoPassword,
		};
	}
	async function checkTrusted() {
		const host = await service.probe(endpoint());
		setIdentity(host);
		if (!host.trusted) {
			setMessage(
				"Đối chiếu fingerprint với quản trị server rồi bấm Tin cậy fingerprint trước khi đăng nhập.",
			);
			return false;
		}
		return true;
	}
	function saveProfile() {
		void perform("save", async () => {
			endpoint();
			if (!form.user.trim())
				throw new Error("Nhập SSH username trước khi lưu.");
			const profile: Profile = {
				...form,
				id: form.id || crypto.randomUUID(),
				name:
					form.name.trim() ||
					`${form.user.trim()}@${form.host.trim()}`,
				host: form.host.trim(),
				user: form.user.trim(),
				port: form.port.trim(),
				keyPath: form.keyPath.trim(),
			};
			const next = [
				...profiles.filter((item) => item.id !== profile.id),
				profile,
			];
			localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
			setProfiles(next);
			setForm(profile);
			setMessage("Đã lưu hồ sơ. Mật khẩu và passphrase không được lưu.");
		});
	}
	function scan() {
		void perform("scan", async () => {
			setReport(null);
			if (port.trim() && !validPort(port))
				throw new Error(
					"Port cần là số nguyên từ 1 đến 65535, hoặc để trống để xem tất cả.",
				);
			const ssh = mode === "ssh" ? connection() : null;
			if (ssh && !(await checkTrusted())) return;
			const result = await service.scan(
				ssh,
				port.trim() ? Number(port) : null,
				protocol,
			);
			setReport(result);
			setSource(
				ssh
					? `${ssh.user}@${ssh.endpoint.host}:${ssh.endpoint.port}`
					: "Máy cá nhân",
			);
		});
	}

	return (
		<div className="space-y-6 p-6">
			<div className="flex items-start gap-3">
				<Network className="mt-1 size-7 shrink-0" />
				<div>
					<h1 className="text-2xl font-semibold">
						Port / Process Inspector
					</h1>
					<p className="mt-1 text-sm text-muted-foreground">
						Tìm cổng đang sử dụng → PID → tiến trình → executable
						trên máy cá nhân hoặc server Linux.
					</p>
				</div>
			</div>
			<Tabs
				value={mode}
				onValueChange={(value) => {
					if (working.current) return;
					setMode(value as "local" | "ssh");
					setReport(null);
					setError("");
					setMessage("");
					setPassword("");
					setPassphrase("");
					setSudoPassword("");
				}}
			>
				<TabsList>
					<TabsTrigger value="local" disabled={!!busy}>
						<Laptop className="mr-2 size-4" />
						Máy cá nhân
					</TabsTrigger>
					<TabsTrigger value="ssh" disabled={!!busy}>
						<Server className="mr-2 size-4" />
						Server qua SSH
					</TabsTrigger>
				</TabsList>
			</Tabs>

			{mode === "ssh" && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-base">
							<Server className="size-4" />
							Kết nối server Linux
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<fieldset
							disabled={!!busy}
							className="space-y-4 disabled:opacity-70"
						>
							<div className="flex flex-wrap items-end gap-2">
								<div className="min-w-48 flex-1">
									<Field title="Hồ sơ server">
										<select
											className={SELECT_CLASS}
											value={form.id}
											onChange={(e) =>
												selectProfile(e.target.value)
											}
										>
											<option value="">
												Kết nối mới
											</option>
											{profiles.map((profile) => (
												<option
													key={profile.id}
													value={profile.id}
												>
													{profile.name}
												</option>
											))}
										</select>
									</Field>
								</div>
								<Button
									variant="outline"
									onClick={() => selectProfile("")}
								>
									Tạo mới
								</Button>
								<Button variant="outline" onClick={saveProfile}>
									<Save className="mr-2 size-4" />
									Lưu hồ sơ
								</Button>
								<Button
									variant="outline"
									disabled={!form.id}
									aria-label="Xóa hồ sơ server"
									onClick={() =>
										void perform("delete", async () => {
											const next = profiles.filter(
												(profile) =>
													profile.id !== form.id,
											);
											localStorage.setItem(
												STORAGE_KEY,
												JSON.stringify(next),
											);
											setProfiles(next);
											selectProfile("");
										})
									}
								>
									<Trash2 className="size-4" />
								</Button>
							</div>
							<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
								<Field title="Tên hồ sơ">
									<Input
										value={form.name}
										onBlur={() => {
											if (form.name !== form.name.trim())
												update({
													name: form.name.trim(),
												});
										}}
										placeholder="Staging API"
										onChange={(e) =>
											update({ name: e.target.value })
										}
									/>
								</Field>
								<Field title="SSH host">
									<Input
										value={form.host}
										onBlur={() => {
											if (form.host !== form.host.trim())
												update({
													host: form.host.trim(),
												});
										}}
										placeholder="192.168.1.10"
										onChange={(e) =>
											update({ host: e.target.value })
										}
										autoComplete="off"
									/>
								</Field>
								<Field title="SSH port">
									<Input
										value={form.port}
										type="number"
										min={1}
										max={65535}
										step={1}
										onChange={(e) =>
											update({ port: e.target.value })
										}
									/>
								</Field>
								<Field title="Username">
									<Input
										value={form.user}
										onBlur={() => {
											if (form.user !== form.user.trim())
												update({
													user: form.user.trim(),
												});
										}}
										placeholder="deploy"
										onChange={(e) =>
											update({ user: e.target.value })
										}
										autoComplete="off"
									/>
								</Field>
							</div>
							<div className="grid items-end gap-4 md:grid-cols-2">
								<Field title="Xác thực">
									<select
										className={SELECT_CLASS}
										value={form.authType}
										onChange={(e) =>
											update({
												authType: e.target
													.value as Profile["authType"],
											})
										}
									>
										<option value="password">
											Mật khẩu
										</option>
										<option value="key">
											SSH private key
										</option>
									</select>
								</Field>
								{form.authType === "password" ? (
									<Field title="SSH password">
										<Input
											type="password"
											value={password}
											onChange={(e) =>
												setPassword(e.target.value)
											}
											autoComplete="new-password"
										/>
									</Field>
								) : (
									<Field title="Key passphrase (nếu có)">
										<Input
											type="password"
											value={passphrase}
											onChange={(e) =>
												setPassphrase(e.target.value)
											}
											autoComplete="new-password"
										/>
									</Field>
								)}
							</div>
							{form.authType === "key" && (
								<Field title="Private key trên máy cá nhân">
									<div className="flex gap-2">
										<Input
											value={form.keyPath}
											onBlur={() => {
												if (
													form.keyPath !==
													form.keyPath.trim()
												)
													update({
														keyPath:
															form.keyPath.trim(),
													});
											}}
											onChange={(e) =>
												update({
													keyPath: e.target.value,
												})
											}
											placeholder="Đường dẫn private key"
										/>
										<Button
											variant="outline"
											aria-label="Chọn private key"
											onClick={() =>
												void perform(
													"browse",
													async () => {
														const path = await open(
															{
																multiple: false,
																directory: false,
																title: "Chọn SSH private key",
															},
														);
														if (
															typeof path ===
															"string"
														)
															update({
																keyPath: path,
															});
													},
												)
											}
										>
											<FolderOpen className="size-4" />
										</Button>
									</div>
								</Field>
							)}
							<div className="flex flex-wrap items-center gap-3">
								<label className="flex items-center gap-2 text-sm">
									<input
										type="checkbox"
										checked={form.useSudo}
										onChange={(e) => {
											update({
												useSudo: e.target.checked,
											});
											setSudoPassword("");
										}}
									/>
									Dùng sudo để đọc thông tin tiến trình
								</label>
								{form.useSudo && (
									<Input
										className="max-w-xs"
										type="password"
										aria-label="Sudo password"
										placeholder="Sudo password (trống nếu NOPASSWD)"
										value={sudoPassword}
										onChange={(e) =>
											setSudoPassword(e.target.value)
										}
										autoComplete="new-password"
									/>
								)}
							</div>
							<div className="flex flex-wrap gap-2">
								<Button
									variant="outline"
									onClick={() =>
										void perform("probe", async () => {
											await checkTrusted();
										})
									}
								>
									<ShieldCheck className="mr-2 size-4" />
									Kiểm tra SSH server
								</Button>
								<Button
									variant="outline"
									onClick={() =>
										void perform("generate", async () => {
											const key =
												await service.generateKey();
											setGenerated(key);
											setMessage(
												"Đã tạo key mới trên máy cá nhân. Cài public key lên server hoặc sao chép để tự cấu hình.",
											);
										})
									}
								>
									<KeyRound className="mr-2 size-4" />
									Tạo SSH key mới
								</Button>
							</div>
						</fieldset>
						{identity && (
							<div className="space-y-2 rounded-md border p-3 text-sm">
								<div className="flex items-center gap-2">
									<Badge
										variant={
											identity.trusted
												? "default"
												: "secondary"
										}
									>
										{identity.trusted
											? "Đã tin cậy"
											: identity.changed
												? "Fingerprint đã thay đổi"
												: "Server mới"}
									</Badge>
									<span>
										{form.host}:{form.port}
									</span>
								</div>
								<code className="block break-all">
									{identity.fingerprint}
								</code>
								{!identity.trusted && (
									<>
										<p className="text-muted-foreground">
											{identity.changed
												? "Khóa server khác với lần kết nối trước. "
												: ""}
											Đối chiếu fingerprint qua quản trị
											server trước khi tin cậy.
										</p>
										<Button
											variant="outline"
											disabled={!!busy}
											onClick={() =>
												void perform(
													"trust",
													async () => {
														await service.trust(
															endpoint(),
															identity.fingerprint,
														);
														setIdentity({
															...identity,
															trusted: true,
															changed: false,
														});
														setMessage(
															"Đã lưu fingerprint. Bạn có thể kiểm tra cổng.",
														);
													},
												)
											}
										>
											Tin cậy fingerprint này
										</Button>
									</>
								)}
							</div>
						)}
						{generated && (
							<div className="space-y-3 rounded-md border p-3 text-sm">
								<p className="font-medium">
									SSH key mới · RSA 4096 / PEM
								</p>
								<p className="break-all text-muted-foreground">
									Private key: {generated.keyPath}
								</p>
								<p className="text-muted-foreground">
									Key mới không có passphrase. Có thể chọn key
									đã mã hóa của bạn ở chế độ SSH private key.
								</p>
								<textarea
									readOnly
									aria-label="Public key đã tạo"
									className="min-h-24 w-full rounded border bg-background p-2 font-mono text-xs"
									value={generated.publicKey}
								/>
								<div className="flex flex-wrap gap-2">
									<Button
										variant="outline"
										disabled={!!busy}
										onClick={() =>
											void perform("copy", async () => {
												await navigator.clipboard.writeText(
													generated.publicKey,
												);
												setMessage(
													"Đã sao chép public key.",
												);
											})
										}
									>
										<Copy className="mr-2 size-4" />
										Copy public key
									</Button>
									<Button
										variant="outline"
										disabled={!!busy}
										onClick={() => {
											setForm((previous) => ({
												...previous,
												authType: "key",
												keyPath: generated.keyPath,
											}));
											setPassword("");
											setPassphrase("");
											setReport(null);
										}}
									>
										Dùng key này
									</Button>
									<Button
										disabled={!!busy}
										onClick={() =>
											void perform(
												"install",
												async () => {
													const ssh = connection();
													if (!(await checkTrusted()))
														return;
													await service.installKey(
														ssh,
														generated.publicKey,
														generated.keyPath,
													);
													setForm((previous) => ({
														...previous,
														authType: "key",
														keyPath:
															generated.keyPath,
													}));
													setPassword("");
													setPassphrase("");
													setMessage(
														"Đã cài public key và kiểm tra đăng nhập bằng key thành công. Lưu hồ sơ để dùng key cho lần sau.",
													);
												},
											)
										}
									>
										Cài public key lên tài khoản SSH
									</Button>
								</div>
							</div>
						)}
					</CardContent>
				</Card>
			)}

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Kiểm tra cổng</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3">
					<form
						className="flex flex-wrap items-end gap-3"
						onSubmit={(e) => {
							e.preventDefault();
							scan();
						}}
					>
						<div className="w-44">
							<Field title="Port (trống = tất cả)">
								<Input
									disabled={!!busy}
									type="number"
									min={1}
									max={65535}
									step={1}
									value={port}
									placeholder="8080"
									onChange={(e) => {
										setPort(e.target.value);
										setReport(null);
									}}
								/>
							</Field>
						</div>
						<div className="w-36">
							<Field title="Protocol">
								<select
									disabled={!!busy}
									className={SELECT_CLASS}
									value={protocol}
									onChange={(e) => {
										setProtocol(e.target.value);
										setReport(null);
									}}
								>
									<option value="all">TCP + UDP</option>
									<option value="tcp">TCP</option>
									<option value="udp">UDP</option>
								</select>
							</Field>
						</div>
						<Button type="submit" disabled={!!busy}>
							{busy ? (
								<Loader2 className="mr-2 size-4 animate-spin" />
							) : (
								<RefreshCw className="mr-2 size-4" />
							)}
							{busy ? "Đang xử lý…" : "Kiểm tra / Refresh"}
						</Button>
						<Button
							type="button"
							variant="outline"
							disabled={!!busy}
							onClick={() => {
								setPort("");
								setReport(null);
							}}
						>
							Chọn tất cả cổng
						</Button>
					</form>
					<p className="text-sm text-muted-foreground">
						TCP: cổng đang LISTEN. UDP: cổng đã bind. Thao tác kiểm
						tra không dừng hoặc thay đổi tiến trình.
					</p>
				</CardContent>
			</Card>
			{error && (
				<div
					role="alert"
					className="whitespace-pre-wrap rounded-md border border-destructive/40 p-3 text-sm text-destructive"
				>
					{error}
				</div>
			)}
			{message && (
				<div role="status" className="rounded-md border p-3 text-sm">
					{message}
				</div>
			)}
			<PortProcessResults
				report={report}
				source={source}
				loading={busy === "scan"}
			/>
		</div>
	);
}

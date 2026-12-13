import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
	ChevronFirst,
	ChevronLast,
	ChevronLeft,
	ChevronRight,
	Copy,
	Loader2,
	Search,
	SearchX,
	X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
	InspectionReport,
	PortProcess,
} from "./port-inspector.service";

const ROW_HEIGHT = 48;
const HEADER_HEIGHT = 40;
const OVERSCAN = 6;
const PAGE_SIZES = [25, 50, 100, 250, 500, "all"] as const;
type PageSize = (typeof PAGE_SIZES)[number];
const SELECT_CLASS =
	"h-9 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-50";
const number = new Intl.NumberFormat("vi-VN");

function VirtualPortTable({
	rows,
	offset,
	total,
	loading,
	hasReport,
	hasFilter,
	onClear,
}: {
	rows: PortProcess[];
	offset: number;
	total: number;
	loading: boolean;
	hasReport: boolean;
	hasFilter: boolean;
	onClear: () => void;
}) {
	const viewport = useRef<HTMLDivElement>(null);
	const [scrollTop, setScrollTop] = useState(0);
	const [height, setHeight] = useState(400);
	const [copyStatus, setCopyStatus] = useState("");
	useLayoutEffect(() => {
		viewport.current?.scrollTo({ top: 0 });
		setScrollTop(0);
	}, [rows]);
	useEffect(() => {
		const element = viewport.current;
		if (!element) return;
		const observer = new ResizeObserver(() =>
			setHeight(element.clientHeight),
		);
		observer.observe(element);
		setHeight(element.clientHeight);
		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		if (!copyStatus) return;
		const timer = window.setTimeout(() => setCopyStatus(""), 2500);
		return () => window.clearTimeout(timer);
	}, [copyStatus]);
	const start = Math.min(
		rows.length,
		Math.max(
			0,
			Math.floor((scrollTop - HEADER_HEIGHT) / ROW_HEIGHT) - OVERSCAN,
		),
	);
	const end = Math.min(
		rows.length,
		Math.max(
			start,
			Math.ceil((scrollTop + height - HEADER_HEIGHT) / ROW_HEIGHT) +
				OVERSCAN,
		),
	);
	const visible = rows.slice(start, end);
	async function copyPath(path: string) {
		try {
			await navigator.clipboard.writeText(path);
			setCopyStatus("Đã sao chép đường dẫn executable.");
		} catch {
			setCopyStatus(
				"Không sao chép được. Bạn có thể chọn và copy đường dẫn trực tiếp.",
			);
		}
	}
	return (
		<div className="space-y-2">
			<div
				ref={viewport}
				tabIndex={0}
				role="region"
				aria-label="Bảng cổng và tiến trình, cuộn để xem thêm"
				aria-busy={loading}
				className="relative isolate overflow-auto rounded-lg border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
				style={{
					height: "clamp(240px, 50vh, 560px)",
					scrollbarGutter: "stable",
				}}
				onScroll={(event) =>
					setScrollTop(event.currentTarget.scrollTop)
				}
			>
				<table
					className="w-full min-w-[960px] table-fixed border-separate border-spacing-0 text-left text-sm"
					aria-rowcount={total + 1}
				>
					<caption className="sr-only">
						Các cổng TCP đang lắng nghe và UDP đã bind. Header cố
						định; cuộn để xem thêm các dòng.
					</caption>
					<colgroup>
						<col style={{ width: 80 }} />
						<col style={{ width: 90 }} />
						<col style={{ width: 170 }} />
						<col style={{ width: 90 }} />
						<col style={{ width: 170 }} />
						<col />
					</colgroup>
					<thead>
						<tr style={{ height: HEADER_HEIGHT }}>
							{[
								"Port",
								"Protocol",
								"Địa chỉ bind",
								"PID",
								"Tiến trình",
								"Executable",
							].map((heading, index) => (
								<th
									key={heading}
									scope="col"
									className={`sticky top-0 border-b bg-muted px-3 font-medium whitespace-nowrap ${index === 0 ? "left-0 z-30 border-r" : "z-20"}`}
									style={{ height: HEADER_HEIGHT }}
								>
									{heading}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows.length === 0 ? (
							<tr>
								<td
									colSpan={6}
									className="h-56 px-6 text-center"
								>
									<div className="flex flex-col items-center gap-3 text-muted-foreground">
										{loading ? (
											<Loader2 className="size-7 animate-spin" />
										) : (
											<SearchX className="size-7" />
										)}
										<p>
											{loading
												? "Đang lấy thông tin cổng và tiến trình…"
												: !hasReport
													? "Chọn máy cần kiểm tra rồi bấm Kiểm tra / Refresh."
													: hasFilter
														? "Không có kết quả khớp bộ lọc."
														: "Không tìm thấy cổng phù hợp tại thời điểm kiểm tra."}
										</p>
										{hasFilter && hasReport && !loading && (
											<Button
												variant="outline"
												size="sm"
												onClick={onClear}
											>
												Xóa bộ lọc
											</Button>
										)}
									</div>
								</td>
							</tr>
						) : (
							<>
								{start > 0 && (
									<tr aria-hidden="true">
										<td
											colSpan={6}
											className="p-0"
											style={{
												height: start * ROW_HEIGHT,
												border: 0,
											}}
										/>
									</tr>
								)}
								{visible.map((row, index) => (
									<tr
										key={`${row.protocol}-${row.address}-${row.port}-${row.pid}-${start + index}`}
										aria-rowindex={
											offset + start + index + 2
										}
										className="group hover:bg-muted/40"
									>
										<td className="sticky left-0 z-10 h-12 border-r border-b bg-card p-0 group-hover:bg-muted">
											<div className="flex h-[47px] items-center px-3 font-mono font-semibold">
												{row.port}
											</div>
										</td>
										<td className="h-12 border-b p-0">
											<div className="flex h-[47px] items-center px-3">
												<Badge
													variant={
														row.protocol === "tcp"
															? "secondary"
															: "outline"
													}
												>
													{row.protocol.toUpperCase()}
												</Badge>
											</div>
										</td>
										<td className="h-12 border-b p-0">
											<div
												title={row.address}
												className="h-[47px] truncate px-3 font-mono text-xs leading-[47px]"
											>
												{row.address}
											</div>
										</td>
										<td className="h-12 border-b p-0">
											<div className="h-[47px] px-3 font-mono leading-[47px]">
												{row.pid ?? "—"}
											</div>
										</td>
										<td className="h-12 border-b p-0">
											<div
												title={
													row.processName ??
													"Không đủ quyền hoặc tiến trình đã kết thúc"
												}
												className="h-[47px] truncate px-3 leading-[47px]"
											>
												{row.processName || (
													<span className="text-muted-foreground">
														Không đọc được
													</span>
												)}
											</div>
										</td>
										<td className="h-12 border-b p-0">
											<div className="flex h-[47px] items-center gap-2 px-3">
												<span
													title={
														row.executable ??
														"Không đủ quyền hoặc tiến trình đã kết thúc"
													}
													className={`min-w-0 flex-1 truncate font-mono text-xs select-text ${!row.executable ? "text-muted-foreground" : ""}`}
												>
													{row.executable ||
														"Không đọc được"}
												</span>
												{row.executable && (
													<Button
														variant="ghost"
														size="icon"
														className="size-7 shrink-0"
														aria-label={`Sao chép đường dẫn PID ${row.pid ?? "không xác định"}, cổng ${row.port}`}
														title="Sao chép đường dẫn đầy đủ"
														onClick={() =>
															void copyPath(
																row.executable!,
															)
														}
													>
														<Copy className="size-3.5" />
													</Button>
												)}
											</div>
										</td>
									</tr>
								))}
								{end < rows.length && (
									<tr aria-hidden="true">
										<td
											colSpan={6}
											className="p-0"
											style={{
												height:
													(rows.length - end) *
													ROW_HEIGHT,
												border: 0,
											}}
										/>
									</tr>
								)}
							</>
						)}
					</tbody>
				</table>
			</div>
			<p role="status" className="min-h-5 text-xs text-muted-foreground">
				{copyStatus ||
					"Cuộn để xem thêm · Di chuột lên nội dung bị rút gọn để xem đầy đủ · Port luôn được giữ ở bên trái"}
			</p>
		</div>
	);
}

export default function PortProcessResults({
	report,
	source,
	loading,
}: {
	report: InspectionReport | null;
	source: string;
	loading: boolean;
}) {
	const [search, setSearch] = useState("");
	const [query, setQuery] = useState("");
	const [pageSize, setPageSize] = useState<PageSize>(50);
	const [page, setPage] = useState(0);
	const [pageInput, setPageInput] = useState("1");
	const normalizedSearch = search.trim().toLocaleLowerCase();
	const filtering = normalizedSearch !== query;
	useEffect(() => {
		const timer = window.setTimeout(() => setQuery(normalizedSearch), 300);
		return () => window.clearTimeout(timer);
	}, [normalizedSearch]);
	useEffect(() => {
		setPage(0);
	}, [report, query, pageSize]);
	const filtered = useMemo(() => {
		const terms = query.split(/\s+/).filter(Boolean);
		return (report?.entries ?? []).filter((row) => {
			if (terms.length === 0) return true;
			const text = [
				row.address,
				row.port,
				row.pid,
				row.processName,
				row.executable,
				row.protocol,
				row.state,
			]
				.join(" ")
				.toLocaleLowerCase();
			return terms.every((term) => text.includes(term));
		});
	}, [report, query]);
	const totals = useMemo(() => {
		const entries = report?.entries ?? [];
		return {
			tcp: entries.filter((row) => row.protocol === "tcp").length,
			udp: entries.filter((row) => row.protocol === "udp").length,
			processes: new Set(
				entries.map((row) => row.pid).filter((pid) => pid !== null),
			).size,
		};
	}, [report]);
	const size = pageSize === "all" ? Math.max(1, filtered.length) : pageSize;
	const pageCount = Math.max(1, Math.ceil(filtered.length / size));
	const currentPage = Math.min(page, pageCount - 1);
	const offset = currentPage * size;
	const pageRows = useMemo(
		() => filtered.slice(offset, offset + size),
		[filtered, offset, size],
	);
	useEffect(() => {
		setPageInput(String(currentPage + 1));
	}, [currentPage, pageCount]);
	function clearSearch() {
		setSearch("");
		setQuery("");
		setPage(0);
	}
	function goToPage() {
		const value = Number(pageInput.trim());
		if (!Number.isInteger(value) || value < 1) {
			setPageInput(String(currentPage + 1));
			return;
		}
		const next = Math.min(value, pageCount) - 1;
		setPage(next);
		setPageInput(String(next + 1));
	}
	return (
		<Card>
			<CardHeader className="gap-4">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div>
						<CardTitle className="text-base">
							Cổng & tiến trình
						</CardTitle>
						<p className="mt-1 text-xs text-muted-foreground">
							{report
								? `${source} · Hoàn tất trong ${number.format(report.durationMs)} ms`
								: "Kết quả kiểm tra sẽ xuất hiện tại đây"}
						</p>
					</div>
					{report && (
						<div className="flex flex-wrap gap-2">
							<Badge variant="secondary">
								TCP {number.format(totals.tcp)}
							</Badge>
							<Badge variant="outline">
								UDP {number.format(totals.udp)}
							</Badge>
							<Badge variant="outline">
								{number.format(totals.processes)} tiến trình
							</Badge>
						</div>
					)}
				</div>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="relative min-w-52 flex-1 sm:max-w-md">
						<Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
						<Input
							type="search"
							className="pr-9 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
							aria-label="Lọc kết quả"
							aria-describedby="port-search-help"
							placeholder="Tìm port, PID, tiến trình, đường dẫn…"
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							onBlur={() => setSearch((value) => value.trim())}
						/>
						{search && (
							<Button
								variant="ghost"
								size="icon"
								className="absolute top-1 right-1 size-7"
								aria-label="Xóa tìm kiếm"
								onClick={clearSearch}
							>
								<X className="size-3.5" />
							</Button>
						)}
					</div>
					<label className="flex items-center gap-2 text-sm text-muted-foreground">
						Số dòng / trang
						<select
							aria-label="Số dòng mỗi trang"
							className={SELECT_CLASS}
							value={pageSize}
							onChange={(event) =>
								setPageSize(
									event.target.value === "all"
										? "all"
										: (Number(
												event.target.value,
											) as PageSize),
								)
							}
						>
							{PAGE_SIZES.map((value) => (
								<option key={value} value={value}>
									{value === "all" ? "Tất cả" : value}
								</option>
							))}
						</select>
					</label>
				</div>
				<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
					<p id="port-search-help">
						Tìm không phân biệt hoa/thường · Có thể kết hợp nhiều
						từ, ví dụ: java 8080
					</p>
					<span
						role="status"
						className="inline-flex min-h-4 items-center gap-1.5"
					>
						{filtering ? (
							<>
								<Loader2 className="size-3 animate-spin" />
								Đang lọc…
							</>
						) : (
							`${number.format(filtered.length)} / ${number.format(report?.entries.length ?? 0)} kết quả`
						)}
					</span>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{report?.warnings.map((warning) => (
					<p
						key={warning}
						className="rounded-md bg-muted p-3 text-sm text-muted-foreground"
					>
						{warning}
					</p>
				))}
				<VirtualPortTable
					rows={pageRows}
					offset={offset}
					total={filtered.length}
					loading={loading}
					hasReport={!!report}
					hasFilter={!!query}
					onClear={clearSearch}
				/>
				<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
					<p className="text-muted-foreground">
						Hiển thị{" "}
						<span className="font-medium text-foreground">
							{filtered.length ? number.format(offset + 1) : 0}–
							{number.format(
								Math.min(offset + size, filtered.length),
							)}
						</span>{" "}
						/ {number.format(filtered.length)} kết quả
					</p>
					<div className="flex flex-wrap items-center gap-2">
						<form
							className="flex items-center gap-2"
							onSubmit={(event) => {
								event.preventDefault();
								goToPage();
							}}
							noValidate
						>
							<label
								htmlFor="port-result-page"
								className="text-muted-foreground"
							>
								Trang
							</label>
							<Input
								id="port-result-page"
								aria-label="Đi đến trang"
								type="number"
								min={1}
								max={pageCount}
								step={1}
								className="w-20 text-center"
								disabled={!filtered.length || loading}
								value={pageInput}
								onChange={(event) =>
									setPageInput(event.target.value)
								}
								onBlur={goToPage}
								onKeyDown={(event) => {
									if (event.key === "Escape") {
										event.preventDefault();
										setPageInput(String(currentPage + 1));
									}
								}}
							/>
							<span className="mr-1 text-muted-foreground">
								/ {number.format(pageCount)}
							</span>
						</form>
						<Button
							variant="outline"
							size="icon"
							aria-label="Trang đầu"
							disabled={currentPage === 0 || loading}
							onClick={() => setPage(0)}
						>
							<ChevronFirst className="size-4" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							aria-label="Trang trước"
							disabled={currentPage === 0 || loading}
							onClick={() =>
								setPage((previous) =>
									Math.max(
										0,
										Math.min(previous, pageCount - 1) - 1,
									),
								)
							}
						>
							<ChevronLeft className="size-4" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							aria-label="Trang sau"
							disabled={currentPage + 1 >= pageCount || loading}
							onClick={() =>
								setPage((previous) =>
									Math.min(pageCount - 1, previous + 1),
								)
							}
						>
							<ChevronRight className="size-4" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							aria-label="Trang cuối"
							disabled={currentPage + 1 >= pageCount || loading}
							onClick={() => setPage(pageCount - 1)}
						>
							<ChevronLast className="size-4" />
						</Button>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}

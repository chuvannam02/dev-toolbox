import { useState, type DragEvent, type ReactElement, type ReactNode } from "react";
import {
	ChevronDown,
	GripVertical,
	Moon,
	PanelLeftClose,
	PanelLeftOpen,
	Pin,
	PinOff,
	Star,
	Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getTool, SETTINGS_TOOL, TOOL_GROUPS, type AppTab } from "./toolRegistry";
import { usePersistentState } from "./usePersistentState";

const TAB_DRAG_TYPE = "application/dev-toolbox-tab";

interface SidebarProps {
	activeTab: AppTab;
	onSelectTab: (tab: AppTab) => void;
	darkMode: boolean;
	onToggleDarkMode: () => void;
	/** Extra content below the footer, e.g. the Vault search. */
	children?: ReactNode;
}

function WithTooltip({ text, children }: { text: string; children: ReactElement }) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>{children}</TooltipTrigger>
			<TooltipContent side="right">{text}</TooltipContent>
		</Tooltip>
	);
}

function startFavoriteDrag(event: DragEvent<HTMLElement>, tab: AppTab) {
	event.dataTransfer.effectAllowed = "copyMove";
	event.dataTransfer.clearData();
	event.dataTransfer.setData(TAB_DRAG_TYPE, tab);
	event.dataTransfer.setData("text/plain", tab);
}

export default function Sidebar({
	activeTab,
	onSelectTab,
	darkMode,
	onToggleDarkMode,
	children,
}: SidebarProps) {
	const [favoriteTabs, setFavoriteTabs] = usePersistentState<AppTab[]>(
		"dev-toolbox:favorites",
		[],
	);
	const [collapsedGroups, setCollapsedGroups] = usePersistentState<string[]>(
		"dev-toolbox:collapsed-groups",
		[],
	);
	const [sidebarCollapsed, setSidebarCollapsed] = usePersistentState(
		"dev-toolbox:sidebar-collapsed",
		false,
	);
	const [isFavoriteDropActive, setIsFavoriteDropActive] = useState(false);

	const navButtonClass = (id: AppTab) =>
		`nav-btn ${activeTab === id ? "active" : ""}`;
	const themeLabel = darkMode
		? "Chuyển sang giao diện sáng"
		: "Chuyển sang giao diện tối";
	const collapseLabel = sidebarCollapsed ? "Mở rộng menu" : "Thu gọn menu";

	const toggleFavorite = (tab: AppTab) => {
		setFavoriteTabs((current) =>
			current.includes(tab)
				? current.filter((item) => item !== tab)
				: [...current, tab],
		);
	};
	const toggleGroup = (groupId: string) => {
		setCollapsedGroups((current) =>
			current.includes(groupId)
				? current.filter((item) => item !== groupId)
				: [...current, groupId],
		);
	};
	const allowFavoriteDrop = (event: DragEvent<HTMLElement>) => {
		event.preventDefault();
		event.stopPropagation();
		event.dataTransfer.dropEffect = "copy";
		setIsFavoriteDropActive(true);
	};
	const addFavoriteFromDrop = (event: DragEvent<HTMLElement>) => {
		event.preventDefault();
		event.stopPropagation();
		setIsFavoriteDropActive(false);
		const tab = getTool(
			event.dataTransfer.getData(TAB_DRAG_TYPE) ||
				event.dataTransfer.getData("text/plain"),
		)?.id;
		if (tab) {
			setFavoriteTabs((current) =>
				current.includes(tab) ? current : [...current, tab],
			);
		}
	};
	const endFavoriteDrag = () => setIsFavoriteDropActive(false);

	const renderFavorite = (id: AppTab) => {
		const item = getTool(id);
		if (!item) return null;
		const Icon = item.icon;
		return (
			<div className="nav-item-row" key={id}>
				<WithTooltip text={item.label}>
					<button
						className={navButtonClass(id)}
						onClick={() => onSelectTab(id)}
					>
						<Icon size={16} />
						<span>{item.label}</span>
					</button>
				</WithTooltip>
				<WithTooltip text="Bỏ khỏi Yêu thích">
					<Button
						variant="ghost"
						size="icon"
						className="pin-btn"
						onClick={() => toggleFavorite(id)}
						aria-label={`Bỏ ghim ${item.label}`}
					>
						<PinOff size={14} />
					</Button>
				</WithTooltip>
			</div>
		);
	};

	const renderGroup = (group: (typeof TOOL_GROUPS)[number]) => {
		const isCollapsed = collapsedGroups.includes(group.id);
		// The narrow sidebar has no group headings, so it always shows every tool.
		const isHidden = isCollapsed && !sidebarCollapsed;
		return (
			<section className="nav-group" key={group.id}>
				<button
					className="nav-group-toggle"
					onClick={() => toggleGroup(group.id)}
					aria-expanded={!isHidden}
					aria-controls={`nav-group-${group.id}`}
					type="button"
				>
					<span>{group.label}</span>
					<ChevronDown
						size={16}
						className={isCollapsed ? "caret collapsed" : "caret"}
					/>
				</button>
				<div
					id={`nav-group-${group.id}`}
					className={`nav-group-content ${isHidden ? "is-collapsed" : ""}`}
					inert={isHidden}
					aria-hidden={isHidden}
				>
					<div className="nav-group-items">
						{group.tools.map(({ id, label, icon: Icon }) => {
							const isFavorite = favoriteTabs.includes(id);
							return (
								<div className="nav-item-row" key={id}>
									<WithTooltip text="Kéo vào Yêu thích">
										<span
											className="drag-handle"
											draggable
											role="button"
											tabIndex={0}
											aria-label={`Kéo ${label} vào Yêu thích`}
											onDragStart={(event) =>
												startFavoriteDrag(event, id)
											}
											onDragEnd={endFavoriteDrag}
										>
											<GripVertical size={14} />
										</span>
									</WithTooltip>
									<WithTooltip text={label}>
										<button
											draggable
											className={navButtonClass(id)}
											onDragStart={(event) =>
												startFavoriteDrag(event, id)
											}
											onDragEnd={endFavoriteDrag}
											onClick={() => onSelectTab(id)}
										>
											<Icon size={16} />
											<span>{label}</span>
										</button>
									</WithTooltip>
									<WithTooltip
										text={
											isFavorite
												? "Bỏ khỏi Yêu thích"
												: "Ghim lên Yêu thích"
										}
									>
										<Button
											variant="ghost"
											size="icon"
											className="pin-btn"
											onClick={() => toggleFavorite(id)}
											aria-label={`${isFavorite ? "Bỏ ghim" : "Ghim"} ${label}`}
										>
											<Pin
												size={14}
												fill={isFavorite ? "currentColor" : "none"}
											/>
										</Button>
									</WithTooltip>
								</div>
							);
						})}
					</div>
				</div>
			</section>
		);
	};

	return (
		<aside className={`sidebar ${sidebarCollapsed ? "is-collapsed" : ""}`}>
			<div className="sidebar-header">
				<h3 className="sidebar-title">Dev Toolbox</h3>
				<Button
					variant="ghost"
					size="icon"
					className="theme-toggle"
					onClick={onToggleDarkMode}
					title={themeLabel}
					aria-label={themeLabel}
				>
					{darkMode ? <Sun size={17} /> : <Moon size={17} />}
				</Button>
			</div>
			<nav className="sidebar-navigation" aria-label="Chức năng">
				<section
					className={`favorites-dropzone ${isFavoriteDropActive ? "drag-active" : ""}`}
					onDragEnterCapture={allowFavoriteDrop}
					onDragOverCapture={allowFavoriteDrop}
					onDragLeave={(event) => {
						if (!event.currentTarget.contains(event.relatedTarget as Node)) {
							setIsFavoriteDropActive(false);
						}
					}}
					onDropCapture={addFavoriteFromDrop}
				>
					<div className="nav-group-heading">
						<Star size={14} fill="currentColor" /> Yêu thích
					</div>
					{favoriteTabs.length ? (
						favoriteTabs.map(renderFavorite)
					) : (
						<p className="favorites-hint">Kéo một chức năng vào đây</p>
					)}
					<div className="favorites-drop-message">
						<GripVertical size={16} /> Kéo và thả chức năng vào vùng này
					</div>
				</section>
				{TOOL_GROUPS.map(renderGroup)}
			</nav>
			<div className="sidebar-footer">
				<WithTooltip text={SETTINGS_TOOL.label}>
					<button
						className={navButtonClass(SETTINGS_TOOL.id)}
						onClick={() => onSelectTab(SETTINGS_TOOL.id)}
					>
						<SETTINGS_TOOL.icon size={16} />
						<span>{SETTINGS_TOOL.label}</span>
					</button>
				</WithTooltip>
				<WithTooltip text={collapseLabel}>
					<button
						className="nav-btn sidebar-collapse-toggle"
						onClick={() => setSidebarCollapsed((current) => !current)}
						aria-label={collapseLabel}
					>
						{sidebarCollapsed ? (
							<PanelLeftOpen size={17} />
						) : (
							<PanelLeftClose size={17} />
						)}
						<span>Thu gọn</span>
					</button>
				</WithTooltip>
			</div>
			{children}
		</aside>
	);
}

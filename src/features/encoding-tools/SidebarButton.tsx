import { cn } from "@/lib/utils";

export default function SidebarButton({
	active,
	icon: Icon,
	label,
	description,
	onClick,
}: {
	active: boolean;
	icon: React.ElementType;
	label: string;
	description: string;
	onClick: () => void;
}) {
	return (
		<button
			onClick={onClick}
			className={cn(
				"flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
				"hover:bg-accent hover:text-accent-foreground",
				active &&
					"bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
			)}
		>
			<Icon className="size-4 shrink-0" />

			<div className="min-w-0">
				<div className="text-sm font-medium">{label}</div>

				<div
					className={cn(
						"truncate text-xs",
						active
							? "text-primary-foreground/70"
							: "text-muted-foreground",
					)}
				>
					{description}
				</div>
			</div>
		</button>
	);
}

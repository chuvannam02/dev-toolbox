import { lazy, type ComponentType } from "react";
import {
	BookOpen,
	Bot,
	Boxes,
	Braces,
	CalendarDays,
	Clock3,
	Code2,
	FileDiff,
	FileSpreadsheet,
	FolderKanban,
	KeyRound,
	Rocket,
	Settings,
	TerminalSquare,
	WandSparkles,
} from "lucide-react";

type ToolIcon = ComponentType<{ size?: number }>;

interface Tool<Id extends string = string> {
	/** Saved in localStorage as a favorite, so do not rename existing ids. */
	id: Id;
	label: string;
	icon: ToolIcon;
	/** null: App.tsx renders this tool itself because it needs props. */
	component: ComponentType | null;
}

const tool = <const Id extends string>(
	id: Id,
	label: string,
	icon: ToolIcon,
	component: ComponentType | null,
): Tool<Id> => ({ id, label, icon, component });

const ToolPlaceholder = lazy(() => import("@/components/ToolPlaceholder"));

/** A tool that has a place in the menu but is not implemented yet. */
const placeholder = <const Id extends string>(
	id: Id,
	label: string,
	icon: ToolIcon,
) => tool(id, label, icon, () => <ToolPlaceholder title={label} />);

// Listed in two groups.
const jwtInspector = tool(
	"jwtInspector",
	"JWT Inspector",
	KeyRound,
	lazy(() => import("@/features/jwt-inspector/JwtInspector")),
);

/**
 * Every tool in the sidebar, in display order. To add a tool, create
 * `src/features/<name>/` and add one entry here.
 */
export const TOOL_GROUPS = [
	{
		id: "workspace",
		label: "Workspace",
		tools: [
			tool(
				"workspace",
				"Workspace Launcher",
				FolderKanban,
				lazy(() => import("@/features/workspace/Workspace")),
			),
			tool(
				"notebook",
				"Notebook",
				BookOpen,
				lazy(() => import("@/features/notebook/Notebook")),
			),
		],
	},
	{
		id: "development",
		label: "Development",
		tools: [
			placeholder("apiClient", "API Client", Code2),
			placeholder("websocketSse", "WebSocket / SSE", Code2),
			jwtInspector,
			tool(
				"formatter",
				"Smart Formatter",
				Braces,
				lazy(() => import("@/features/smart-formatter/SmartFormatter")),
			),
			tool(
				"diff",
				"Compare Files",
				FileDiff,
				lazy(() => import("@/features/compare-files/CompareFiles")),
			),
			tool(
				"fakeDataGenerator",
				"Fake Data Generator",
				Code2,
				lazy(() => import("@/features/fake-data/FakeDataGenerator")),
			),
			tool(
				"commands",
				"Encoding Tools",
				Code2,
				lazy(() => import("@/features/encoding-tools/EncodingTools")),
			),
		],
	},
	{
		id: "devops",
		label: "DevOps",
		tools: [
			tool(
				"docker",
				"Docker",
				Boxes,
				lazy(() => import("@/features/docker-logs/DockerLogs")),
			),
			placeholder("kubernetes", "Kubernetes", Boxes),
			tool(
				"ansible",
				"Ansible",
				Bot,
				lazy(() => import("@/features/ansible/AnsibleAutomation")),
			),
			tool(
				"jenkins",
				"Jenkins",
				Rocket,
				lazy(() => import("@/features/jenkins/JenkinsController")),
			),
			tool(
				"networkToolbox",
				"Network Toolbox",
				TerminalSquare,
				lazy(() => import("@/features/network-toolbox/NetworkToolbox")),
			),
			tool(
				"cronBuilder",
				"Cron Builder",
				Clock3,
				lazy(() => import("@/features/cron-builder/CronBuilder")),
			),
			placeholder("tlsChecker", "TLS Checker", KeyRound),
		],
	},
	{
		id: "data",
		label: "Data",
		tools: [
			placeholder("database", "Database", FileSpreadsheet),
			placeholder("redis", "Redis", Code2),
			placeholder("kafka", "Kafka", Code2),
			tool(
				"excel",
				"JSON / CSV / Excel",
				FileSpreadsheet,
				lazy(() => import("@/features/json-to-excel/JsonToExcel")),
			),
		],
	},
	{
		id: "debugging",
		label: "Debugging",
		tools: [
			placeholder("logAnalyzer", "Log Analyzer", TerminalSquare),
			placeholder("springBootInspector", "Spring Boot Inspector", Bot),
			tool(
				"portProcessInspector",
				"Port / Process Inspector",
				TerminalSquare,
				lazy(
					() => import("@/features/port-inspector/PortProcessInspector"),
				),
			),
			placeholder("environmentDiff", "Environment Diff", FileDiff),
		],
	},
	{
		id: "security",
		label: "Security",
		tools: [
			tool("vault", "Secure Vault", KeyRound, null),
			placeholder("secretScanner", "Secret Scanner", KeyRound),
			jwtInspector,
			placeholder("hashGenerator", "Hash Generator", Braces),
		],
	},
	{
		id: "quick-tools",
		label: "Quick Tools",
		tools: [
			tool(
				"cheatsheet",
				"Quick Start / CLI",
				TerminalSquare,
				lazy(() => import("@/features/cheatsheet/Cheatsheet")),
			),
			tool(
				"timeConverter",
				"Time Converter",
				Clock3,
				lazy(() => import("@/features/time-converter/TimeConverter")),
			),
			tool(
				"writer",
				"Bilingual Writer",
				WandSparkles,
				lazy(() => import("@/features/bilingual-writer/BilingualWriter")),
			),
			tool(
				"nginx",
				"Nginx Studio",
				Braces,
				lazy(() => import("@/features/nginx/NginxStudioPage")),
			),
		],
	},
	{
		id: "productivity",
		label: "Productivity",
		tools: [
			tool(
				"jiraWorklog",
				"Jira Worklog",
				CalendarDays,
				lazy(() => import("@/features/jira/JiraWorklog")),
			),
		],
	},
];

/** Shown in the sidebar footer instead of a group. */
export const SETTINGS_TOOL = tool(
	"settings",
	"Cài đặt hệ thống",
	Settings,
	lazy(() => import("@/features/system-settings/SystemSettings")),
);

export type AppTab =
	| (typeof TOOL_GROUPS)[number]["tools"][number]["id"]
	| typeof SETTINGS_TOOL.id;

const toolsById = new Map<string, Tool<AppTab>>(
	[...TOOL_GROUPS.flatMap((group): Tool<AppTab>[] => group.tools), SETTINGS_TOOL].map(
		(item) => [item.id, item],
	),
);

/** Returns undefined for ids that no longer exist, e.g. in old favorites. */
export const getTool = (id: string) => toolsById.get(id);

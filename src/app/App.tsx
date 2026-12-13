import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Credential } from "@/features/vault/types";
import Sidebar from "./Sidebar";
import { getTool, type AppTab } from "./toolRegistry";
import { usePersistentState } from "./usePersistentState";

const Vault = lazy(() => import("@/features/vault/Vault"));

function App() {
	const [activeTab, setActiveTab] = useState<AppTab>("workspace");
	const [credentials, setCredentials] = useState<Credential[]>([]);
	const [searchVault, setSearchVault] = useState("");
	const [darkMode, setDarkMode] = usePersistentState("darkMode", false);

	async function loadCredentials() {
		try {
			setCredentials(await invoke<Credential[]>("get_credentials"));
		} catch (error) {
			console.error("Unable to load credentials:", error);
		}
	}
	const filteredCredentials = useMemo(() => {
		const query = searchVault.trim().toLowerCase();
		return query
			? credentials.filter(
					(credential) =>
						credential.name.toLowerCase().includes(query) ||
						credential.username.toLowerCase().includes(query),
				)
			: credentials;
	}, [credentials, searchVault]);
	useEffect(() => {
		if (activeTab === "vault") void loadCredentials();
	}, [activeTab]);
	useEffect(() => {
		document.documentElement.classList.toggle("dark", darkMode);
	}, [darkMode]);

	const renderActiveTab = () => {
		if (activeTab === "vault")
			return (
				<Vault
					credentials={filteredCredentials}
					searchQuery={searchVault}
					onSearchQueryChange={setSearchVault}
					onCredentialsChanged={loadCredentials}
				/>
			);
		const Component = getTool(activeTab)?.component;
		return Component ? <Component /> : null;
	};

	return (
		<TooltipProvider>
			<div className="workbench">
				<Sidebar
					activeTab={activeTab}
					onSelectTab={setActiveTab}
					darkMode={darkMode}
					onToggleDarkMode={() => setDarkMode((current) => !current)}
				>
					{activeTab === "vault" && (
						<div className="vault-search">
							<input
								type="text"
								placeholder="Tìm server, tài khoản..."
								value={searchVault}
								onChange={(e) => setSearchVault(e.target.value)}
							/>
							<ul className="cred-list">
								{filteredCredentials.map((c) => (
									<li key={c.id}>
										<strong>{c.name}</strong>
										<span>{c.username}</span>
									</li>
								))}
							</ul>
						</div>
					)}
				</Sidebar>
				<main className="main-panel">
					<Suspense
						fallback={<div className="loading">Loading...</div>}
					>
						{renderActiveTab()}
					</Suspense>
				</main>
			</div>
		</TooltipProvider>
	);
}
export default App;

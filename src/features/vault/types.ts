/** Public credential metadata. Keep secrets out of this UI-facing type. */
export interface Credential {
	id: number;
	name: string;
	username: string;
}

/** Data and callbacks required by the Vault view. */
export interface VaultProps {
	credentials: Credential[];
	searchQuery: string;
	onSearchQueryChange: (query: string) => void;
	onCredentialsChanged: () => Promise<void>;
}

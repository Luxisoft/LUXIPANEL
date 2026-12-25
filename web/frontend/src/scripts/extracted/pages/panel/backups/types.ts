// Backups page — shared types for the folder browser + source selectors.
// Leaf module (no cross-submodule imports).

export type DbSelection = { engine: "mysql" | "postgresql"; name: string };

// A source selector instance exposes hooks the shared dialogs call back into.
export interface SourcesController {
  addFolder(path: string): void;
  folders(): readonly string[];
  /** Re-reads the database list when it is on screen. */
  refresh(): void;
  /** False when the selection cannot be backed up; the reason is shown in place. */
  validate(): boolean;
  hydrate(value: { fullServer?: boolean; includeDatabases?: boolean; databaseSelections?: DbSelection[] | null; includeMail?: boolean; includePanelConfig?: boolean; includePaths?: string[] | null }): void;
  collect(): Record<string, unknown>;
  /** Forgets databases and folders of the previous server. */
  reset(): void;
}

/**
 * Thrown by Supabase repository adapters that are scaffolded but not yet
 * migrated (Phase 4 Step 1). Factories must not select these adapters until
 * the matching NEXT_PUBLIC_SUPABASE_PERSISTENCE_* flag is enabled.
 */
export class PersistenceNotImplementedError extends Error {
  readonly domain: string;

  constructor(domain: string, operation?: string) {
    const suffix = operation ? `.${operation}` : "";
    super(
      `Supabase persistence for "${domain}"${suffix} is not implemented yet. Keep the mock repository (persistence flag false).`
    );
    this.name = "PersistenceNotImplementedError";
    this.domain = domain;
  }
}

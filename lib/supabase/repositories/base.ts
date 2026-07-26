import {
  createSupabaseClient,
  type AppSupabaseClient,
} from "@/lib/supabase/client";
import { PersistenceNotImplementedError } from "@/lib/supabase/errors";

/**
 * Shared helpers for Phase 4 Supabase repository adapters.
 * Domain repositories extend this once migrated; Step 1 only scaffolds.
 */
export abstract class SupabaseRepositoryBase {
  protected readonly domain: string;

  constructor(domain: string) {
    this.domain = domain;
  }

  protected client(): AppSupabaseClient {
    return createSupabaseClient();
  }

  protected notImplemented(operation: string): never {
    throw new PersistenceNotImplementedError(this.domain, operation);
  }
}

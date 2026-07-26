import { isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Phase 4 persistence domains.
 * Each domain is migrated in a later step; flags stay false until then.
 */
export type PersistenceDomain = "vehicles" | "maintenance" | "drivers";

const DOMAIN_ENV_KEYS: Record<PersistenceDomain, string> = {
  vehicles: "NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES",
  maintenance: "NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE",
  drivers: "NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS",
};

function envFlagEnabled(name: string): boolean {
  const value = process.env[name]?.trim().toLowerCase();
  return value === "true" || value === "1" || value === "yes";
}

/**
 * True only when Supabase env is configured AND the domain flag is enabled.
 * Default (unset / false) keeps the mock/in-memory repository.
 */
export function shouldUseSupabasePersistence(
  domain: PersistenceDomain
): boolean {
  if (!isSupabaseConfigured()) return false;
  return envFlagEnabled(DOMAIN_ENV_KEYS[domain]);
}

export function getPersistenceDomainEnvKey(
  domain: PersistenceDomain
): string {
  return DOMAIN_ENV_KEYS[domain];
}

/** Snapshot of Step 1 defaults — all domains remain on mock stores. */
export function getPersistenceStatus(): Record<
  PersistenceDomain,
  { configured: boolean; enabled: boolean; usingSupabase: boolean }
> {
  const configured = isSupabaseConfigured();
  return {
    vehicles: {
      configured,
      enabled: envFlagEnabled(DOMAIN_ENV_KEYS.vehicles),
      usingSupabase: shouldUseSupabasePersistence("vehicles"),
    },
    maintenance: {
      configured,
      enabled: envFlagEnabled(DOMAIN_ENV_KEYS.maintenance),
      usingSupabase: shouldUseSupabasePersistence("maintenance"),
    },
    drivers: {
      configured,
      enabled: envFlagEnabled(DOMAIN_ENV_KEYS.drivers),
      usingSupabase: shouldUseSupabasePersistence("drivers"),
    },
  };
}

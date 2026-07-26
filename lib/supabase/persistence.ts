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

/**
 * Read persistence flags via static process.env.NEXT_PUBLIC_* references.
 * Next.js only inlines literal env keys into the client bundle — dynamic
 * process.env[name] stays undefined in the browser and forced the mock path.
 */
function persistenceFlagValue(domain: PersistenceDomain): string | undefined {
  switch (domain) {
    case "vehicles":
      return process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES;
    case "maintenance":
      return process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE;
    case "drivers":
      return process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS;
  }
}

function envFlagEnabled(domain: PersistenceDomain): boolean {
  const value = persistenceFlagValue(domain)?.trim().toLowerCase();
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
  return envFlagEnabled(domain);
}

export function getPersistenceDomainEnvKey(
  domain: PersistenceDomain
): string {
  return DOMAIN_ENV_KEYS[domain];
}

/** Snapshot of persistence flags / repository selection. */
export function getPersistenceStatus(): Record<
  PersistenceDomain,
  { configured: boolean; enabled: boolean; usingSupabase: boolean }
> {
  const configured = isSupabaseConfigured();
  return {
    vehicles: {
      configured,
      enabled: envFlagEnabled("vehicles"),
      usingSupabase: shouldUseSupabasePersistence("vehicles"),
    },
    maintenance: {
      configured,
      enabled: envFlagEnabled("maintenance"),
      usingSupabase: shouldUseSupabasePersistence("maintenance"),
    },
    drivers: {
      configured,
      enabled: envFlagEnabled("drivers"),
      usingSupabase: shouldUseSupabasePersistence("drivers"),
    },
  };
}

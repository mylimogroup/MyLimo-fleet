import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import {
  __resetSupabaseClientCacheForTests,
  createSupabaseClient,
  getSupabaseConfig,
  isSupabaseConfigured,
} from "./client.ts";
import { PersistenceNotImplementedError } from "./errors.ts";
import {
  getPersistenceStatus,
  shouldUseSupabasePersistence,
} from "./persistence.ts";
import { SupabaseVehicleRepository } from "./repositories/vehicles.ts";
import { SupabaseDriverRepository } from "./repositories/drivers.ts";
import { SupabaseMaintenanceRepository } from "./repositories/maintenance.ts";
import { getVehicleRepository } from "../vehicles/service.ts";
import { getDriverRepository } from "../drivers/service.ts";
import { getMaintenanceRepository } from "../maintenance/service.ts";
import { MockVehicleRepository } from "../vehicles/service.ts";
import { MockDriverRepository } from "../drivers/service.ts";
import { MockMaintenanceRepository } from "../maintenance/service.ts";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES",
  "NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE",
  "NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS",
];

describe("Phase 4 Step 1 — Supabase persistence foundation", () => {
  /** @type {Record<string, string | undefined>} */
  let previousEnv;

  beforeEach(() => {
    previousEnv = {};
    for (const key of ENV_KEYS) {
      previousEnv[key] = process.env[key];
      delete process.env[key];
    }
    __resetSupabaseClientCacheForTests();
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    __resetSupabaseClientCacheForTests();
  });

  it("treats missing env as not configured", () => {
    assert.equal(getSupabaseConfig(), null);
    assert.equal(isSupabaseConfigured(), false);
  });

  it("ignores placeholder .env.example values", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL =
      "https://YOUR_PROJECT_REF.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
    assert.equal(isSupabaseConfigured(), false);
  });

  it("detects real-looking env as configured", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJhbGciOi.test";
    assert.equal(isSupabaseConfigured(), true);
    const client = createSupabaseClient();
    assert.ok(client);
  });

  it("keeps all domain persistence flags off by default (mock path)", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJhbGciOi.test";

    assert.equal(shouldUseSupabasePersistence("vehicles"), false);
    assert.equal(shouldUseSupabasePersistence("maintenance"), false);
    assert.equal(shouldUseSupabasePersistence("drivers"), false);

    const status = getPersistenceStatus();
    assert.equal(status.vehicles.usingSupabase, false);
    assert.equal(status.maintenance.usingSupabase, false);
    assert.equal(status.drivers.usingSupabase, false);
  });

  it("factories return mock repositories while domain flags are false", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJhbGciOi.test";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES = "false";

    assert.ok(getVehicleRepository() instanceof MockVehicleRepository);
    assert.ok(getDriverRepository() instanceof MockDriverRepository);
    assert.ok(getMaintenanceRepository() instanceof MockMaintenanceRepository);
  });

  it("requires both configured env and domain flag to select Supabase adapter", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJhbGciOi.test";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES = "true";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE = "true";

    assert.equal(shouldUseSupabasePersistence("vehicles"), true);
    assert.equal(shouldUseSupabasePersistence("maintenance"), true);
    assert.ok(getVehicleRepository() instanceof SupabaseVehicleRepository);
    assert.ok(
      getMaintenanceRepository() instanceof SupabaseMaintenanceRepository
    );
    // Drivers remain mock until that domain is migrated.
    assert.ok(getDriverRepository() instanceof MockDriverRepository);
  });

  it("unmigrated domain adapters still throw PersistenceNotImplementedError", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJhbGciOi.test";

    // Vehicles (Step 2) and maintenance (Step 3) are implemented — drivers remain stubs.
    await assert.rejects(
      () => new SupabaseDriverRepository().list(),
      (err) => err instanceof PersistenceNotImplementedError
    );
    assert.ok(new SupabaseVehicleRepository());
    assert.ok(new SupabaseMaintenanceRepository());
  });

  it("foundation SQL migration covers operational_status, vat_rate, deadlines", async () => {
    const { readFile } = await import("node:fs/promises");
    const { fileURLToPath } = await import("node:url");
    const { dirname, join } = await import("node:path");
    const here = dirname(fileURLToPath(import.meta.url));
    const sql = await readFile(
      join(here, "../../supabase/migrations/20260726120000_phase4_foundation.sql"),
      "utf8"
    );
    assert.match(sql, /operational_status/);
    assert.match(sql, /vat_rate/);
    assert.match(sql, /vehicle_deadlines/);
    assert.match(sql, /generated_deadline_ids/);
    assert.match(sql, /source_maintenance_id/);
    assert.match(sql, /source_document_id/);
  });
});

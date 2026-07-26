import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  __resetSupabaseClientCacheForTests,
  isSupabaseConfigured,
} from "./client.ts";
import {
  maintenanceToRow,
  mapMaintenanceRow,
  mapRecurrence,
  mapTireDetails,
} from "./mappers/maintenance.ts";
import { toNumber } from "./mappers/vehicles.ts";
import { shouldUseSupabasePersistence } from "./persistence.ts";
import {
  getMaintenanceKPIs,
  getMaintenanceRepository,
  MockMaintenanceRepository,
} from "../maintenance/service.ts";
import { createEmptyMaintenanceForm } from "../maintenance/repository.ts";
import {
  getVehicleRepository,
  MockVehicleRepository,
} from "../vehicles/service.ts";
import { createEmptyVehicleForm } from "../vehicles/repository.ts";
import { isMaintenanceDerivedDeadline } from "../vehicles/deadlines.ts";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES",
  "NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE",
  "NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS",
];

/** Load .env.local into process.env without logging secret values. */
function loadEnvLocalQuietly() {
  try {
    const text = readFileSync(join(process.cwd(), ".env.local"), "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // Optional in CI / machines without local secrets.
  }
}

describe("Phase 4 Step 3 — maintenance mappers", () => {
  it("coerces numeric strings used by maintenance cost fields", () => {
    assert.equal(toNumber("85.50"), 85.5);
    assert.equal(toNumber(null), null);
  });

  it("round-trips maintenance row shapes including jsonb fields", () => {
    const now = new Date().toISOString();
    const record = {
      id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      vehicleId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      category: "oil_change",
      status: "completed",
      description: "Oil + filter",
      workshop: "MyLimo Workshop",
      completedDate: "2026-07-01",
      mileage: 12000,
      labourCost: 80,
      totalCost: 150.5,
      notes: "QA",
      invoicePdfUrl: null,
      invoicePdfName: null,
      tireDetails: {
        tireType: "summer",
        brand: "Michelin",
        model: "Pilot",
        size: "245/40R19",
        installationDate: "2026-07-01",
        installationMileage: 12000,
      },
      recurrence: {
        enabled: true,
        repeatEveryKm: 15000,
        repeatEveryMonths: 12,
      },
      generatedDeadlineIds: ["cccccccc-cccc-cccc-cccc-cccccccccccc"],
      createdAt: now,
      updatedAt: now,
    };

    const row = maintenanceToRow(record);
    assert.equal(row.vehicle_id, record.vehicleId);
    assert.equal(row.labour_cost, 80);
    assert.equal(row.total_cost, 150.5);
    assert.deepEqual(row.generated_deadline_ids, record.generatedDeadlineIds);

    const mapped = mapMaintenanceRow({
      ...row,
      labour_cost: "80.00",
      total_cost: "150.50",
      tire_details: {
        tireType: "summer",
        brand: "Michelin",
        model: "Pilot",
        size: "245/40R19",
        installationDate: "2026-07-01",
        installationMileage: "12000",
      },
      recurrence: {
        enabled: true,
        repeatEveryKm: "15000",
        repeatEveryMonths: "12",
      },
    });
    assert.equal(mapped.labourCost, 80);
    assert.equal(mapped.totalCost, 150.5);
    assert.equal(mapped.tireDetails?.installationMileage, 12000);
    assert.equal(mapped.recurrence?.repeatEveryKm, 15000);
    assert.equal(mapTireDetails(null), null);
    assert.equal(mapRecurrence({ enabled: false }), null);
  });
});

describe("Phase 4 Step 3 — maintenance persistence flag fallback", () => {
  /** @type {Record<string, string | undefined>} */
  let previousEnv;

  before(() => {
    previousEnv = {};
    for (const key of ENV_KEYS) {
      previousEnv[key] = process.env[key];
    }
  });

  after(() => {
    for (const key of ENV_KEYS) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    __resetSupabaseClientCacheForTests();
  });

  it("uses mock repository when MAINTENANCE persistence flag is false", () => {
    loadEnvLocalQuietly();
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES = "false";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE = "false";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS = "false";
    __resetSupabaseClientCacheForTests();

    assert.equal(shouldUseSupabasePersistence("maintenance"), false);
    assert.ok(getMaintenanceRepository() instanceof MockMaintenanceRepository);
    assert.ok(getVehicleRepository() instanceof MockVehicleRepository);
  });
});

describe("Phase 4 Step 3 — Supabase maintenance integration", () => {
  /** @type {Record<string, string | undefined>} */
  let previousEnv;
  let integrationEnabled = false;

  before(() => {
    previousEnv = {};
    for (const key of ENV_KEYS) {
      previousEnv[key] = process.env[key];
    }
    loadEnvLocalQuietly();
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES = "true";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE = "true";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS = "false";
    __resetSupabaseClientCacheForTests();
    integrationEnabled =
      isSupabaseConfigured() &&
      shouldUseSupabasePersistence("vehicles") &&
      shouldUseSupabasePersistence("maintenance");
  });

  after(() => {
    for (const key of ENV_KEYS) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    __resetSupabaseClientCacheForTests();
  });

  it("create/read/update/delete + deadline sync + KPI hydrate round-trip", async (t) => {
    if (!integrationEnabled) {
      t.skip(
        "Supabase not configured or vehicles+maintenance persistence unavailable — set local env flags to run live round-trip"
      );
      return;
    }

    const vehicleRepo = getVehicleRepository();
    const maintenanceRepo = getMaintenanceRepository();
    const plate = `QA-P4S3-${Date.now().toString(36).toUpperCase()}`;

    let vehicle;
    try {
      vehicle = await vehicleRepo.create({
        ...createEmptyVehicleForm(),
        licensePlate: plate,
        brand: "Mercedes-Benz",
        model: "S-Class",
        version: "Phase4S3",
        year: 2024,
        currentMileage: 20000,
        operationalStatus: "available",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/permission denied/i.test(message)) {
        t.skip(
          "Supabase anon role cannot write tables yet — apply Step 2 grants SQL, then re-run"
        );
        return;
      }
      throw error;
    }

    let created;
    try {
      // Before list hydrate, KPIs must not report seed mock monthly costs.
      const kpisBefore = getMaintenanceKPIs();
      assert.equal(kpisBefore.monthlyMaintenanceCosts, 0);

      created = await maintenanceRepo.create({
        ...createEmptyMaintenanceForm(),
        vehicleId: vehicle.id,
        category: "oil_change",
        status: "completed",
        description: "Phase 4 Step 3 QA oil change",
        workshop: "QA Workshop",
        completedDate: new Date().toISOString().slice(0, 10),
        mileage: 20500,
        labourCost: 90,
        totalCost: 180,
        notes: "integration",
        recurrence: {
          enabled: true,
          repeatEveryKm: 15000,
          repeatEveryMonths: 12,
        },
        tireRotationReminder: { enabled: false, intervalKm: 10000 },
      });

      assert.ok(created.id);
      assert.equal(created.vehicleId, vehicle.id);
      assert.equal(created.totalCost, 180);
      assert.ok(created.generatedDeadlineIds.length >= 1);

      const fetched = await maintenanceRepo.getById(created.id);
      assert.ok(fetched);
      assert.equal(fetched.description, "Phase 4 Step 3 QA oil change");
      assert.deepEqual(
        fetched.generatedDeadlineIds,
        created.generatedDeadlineIds
      );

      const byVehicle = await maintenanceRepo.listByVehicle(vehicle.id);
      assert.ok(byVehicle.some((r) => r.id === created.id));

      const listed = await maintenanceRepo.list();
      assert.ok(listed.some((item) => item.id === created.id));

      const kpisAfterList = getMaintenanceKPIs();
      assert.ok(kpisAfterList.monthlyMaintenanceCosts >= 180);

      const reloadedVehicle = await vehicleRepo.getById(vehicle.id);
      assert.ok(reloadedVehicle);
      assert.equal(reloadedVehicle.currentMileage, 20500);
      const linked = reloadedVehicle.deadlines.filter(
        (d) => d.sourceMaintenanceId === created.id
      );
      assert.ok(linked.length >= 1);
      assert.ok(linked.every((d) => isMaintenanceDerivedDeadline(d)));

      const updated = await maintenanceRepo.update(created.id, {
        description: "Phase 4 Step 3 QA oil change (updated)",
        workshop: "QA Workshop 2",
        totalCost: 200,
      });
      assert.equal(updated.description, "Phase 4 Step 3 QA oil change (updated)");
      assert.equal(updated.totalCost, 200);
      assert.ok(updated.generatedDeadlineIds.length >= 1);
    } finally {
      if (created) {
        await maintenanceRepo.delete(created.id);
        const gone = await maintenanceRepo.getById(created.id);
        assert.equal(gone, null);
      }
      await vehicleRepo.delete(vehicle.id);
      const vehicleGone = await vehicleRepo.getById(vehicle.id);
      assert.equal(vehicleGone, null);
    }
  });
});

describe("Phase 4 Step 3 — FK restore migration file", () => {
  it("includes orphan cleanup and source_maintenance_id FK restore", () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        "supabase/migrations/20260726150000_phase4_step3_restore_maintenance_deadline_fk.sql"
      ),
      "utf8"
    );
    assert.match(sql, /source_maintenance_id/);
    assert.match(sql, /vehicle_deadlines_source_maintenance_id_fkey/);
    assert.match(sql, /maintenance_records/);
    assert.match(sql, /on delete set null/i);
  });
});

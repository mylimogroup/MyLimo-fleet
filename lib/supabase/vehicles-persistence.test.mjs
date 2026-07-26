import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  __resetSupabaseClientCacheForTests,
  isSupabaseConfigured,
} from "./client.ts";
import {
  costToRow,
  deadlineToRow,
  documentToRow,
  mapCostRow,
  mapDeadlineRow,
  mapDocumentRow,
  mapVehicleAggregate,
  toNumber,
  vehicleToRow,
} from "./mappers/vehicles.ts";
import { shouldUseSupabasePersistence } from "./persistence.ts";
import { getVehicleRepository, MockVehicleRepository } from "../vehicles/service.ts";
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

describe("Phase 4 Step 2 — vehicle mappers", () => {
  it("coerces numeric strings from Postgres numeric columns", () => {
    assert.equal(toNumber("12.50"), 12.5);
    assert.equal(toNumber(null), null);
    assert.equal(toNumber(""), null);
  });

  it("round-trips vehicle / document / cost / deadline row shapes", () => {
    const now = new Date().toISOString();
    const vehicle = {
      id: "11111111-1111-1111-1111-111111111111",
      licensePlate: "QA-MAP-1",
      brand: "Mercedes-Benz",
      model: "S-Class",
      version: "Test",
      year: 2024,
      firstRegistrationDate: "2024-01-01",
      vin: "VINTEST",
      currentMileage: 1000,
      lastMileageUpdateDate: "2024-06-01",
      notes: "",
      purchaseDate: null,
      purchasePrice: 1000,
      operationalStatus: "available",
      createdAt: now,
      updatedAt: now,
    };
    const row = vehicleToRow(vehicle);
    assert.equal(row.license_plate, "QA-MAP-1");
    assert.equal(row.operational_status, "available");
    assert.equal(row.purchase_price, 1000);

    const doc = mapDocumentRow({
      id: "22222222-2222-2222-2222-222222222222",
      vehicle_id: vehicle.id,
      category: "insurance",
      document_number: "POL-1",
      issue_date: "2024-01-01",
      expiration_date: "2025-01-01",
      issuer: "Insurer",
      cost: "250.00",
      notes: "",
      pdf_url: null,
      pdf_name: null,
      file_storage_key: null,
      created_at: now,
      updated_at: now,
    });
    assert.equal(doc.cost, 250);
    assert.equal(documentToRow(vehicle.id, doc).vehicle_id, vehicle.id);

    const cost = mapCostRow({
      id: "33333333-3333-3333-3333-333333333333",
      vehicle_id: vehicle.id,
      date: "2024-05-01",
      category: "fuel",
      description: "Fuel",
      supplier: "Eni",
      net_amount: "100",
      vat_amount: "22",
      vat_rate: "22",
      total_amount: "122",
      mileage: 1200,
      notes: "",
      invoice_pdf_url: null,
      invoice_pdf_name: null,
      created_at: now,
      updated_at: now,
    });
    assert.equal(cost.vatRate, 22);
    assert.equal(cost.totalAmount, 122);
    assert.equal(costToRow(vehicle.id, cost).vat_rate, 22);

    const deadline = mapDeadlineRow({
      id: "44444444-4444-4444-4444-444444444444",
      vehicle_id: vehicle.id,
      category: "oil_change",
      label: "Cambio olio",
      due_date: "2025-01-01",
      target_mileage: 15000,
      notes: "",
      source_maintenance_id: "55555555-5555-5555-5555-555555555555",
      source_document_id: null,
      created_at: now,
      updated_at: now,
    });
    assert.equal(isMaintenanceDerivedDeadline(deadline), true);
    assert.equal(deadlineToRow(vehicle.id, deadline).source_maintenance_id, deadline.sourceMaintenanceId);

    const aggregate = mapVehicleAggregate({
      ...row,
      id: vehicle.id,
      vehicle_documents: [],
      vehicle_costs: [],
      vehicle_deadlines: [],
      vehicle_history: [],
    });
    assert.equal(aggregate.licensePlate, "QA-MAP-1");
    assert.equal(aggregate.operationalStatus, "available");
  });
});

describe("Phase 4 Step 2 — vehicles persistence flag fallback", () => {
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

  it("uses mock repository when VEHICLES persistence flag is false", () => {
    loadEnvLocalQuietly();
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES = "false";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE = "false";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS = "false";
    __resetSupabaseClientCacheForTests();

    assert.equal(shouldUseSupabasePersistence("vehicles"), false);
    assert.ok(getVehicleRepository() instanceof MockVehicleRepository);
  });
});

describe("Phase 4 Step 2 — Supabase vehicles integration", () => {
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
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE = "false";
    process.env.NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS = "false";
    __resetSupabaseClientCacheForTests();
    integrationEnabled =
      isSupabaseConfigured() && shouldUseSupabasePersistence("vehicles");
  });

  after(async () => {
    for (const key of ENV_KEYS) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    __resetSupabaseClientCacheForTests();
  });

  it("create/read/update/delete + mileage/docs/costs/deadlines round-trip", async (t) => {
    if (!integrationEnabled) {
      t.skip(
        "Supabase not configured or vehicles persistence unavailable — apply Step 2 SQL and set local env to run live round-trip"
      );
      return;
    }

    const repo = getVehicleRepository();
    const plate = `QA-P4S2-${Date.now().toString(36).toUpperCase()}`;

    let created;
    try {
      created = await repo.create({
        ...createEmptyVehicleForm(),
        licensePlate: plate,
        brand: "Mercedes-Benz",
        model: "E-Class",
        version: "Phase4",
        year: 2024,
        currentMileage: 10000,
        operationalStatus: "available",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/permission denied/i.test(message)) {
        t.skip(
          "Supabase anon role cannot write tables yet — run supabase/migrations/20260726130000_phase4_step2_deadline_fk_relax.sql (grants + FK relax), then re-run"
        );
        return;
      }
      throw error;
    }

    assert.ok(created.id);
    assert.equal(created.licensePlate, plate);

    try {
      const fetched = await repo.getById(created.id);
      assert.ok(fetched);
      assert.equal(fetched.licensePlate, plate);
      assert.equal(fetched.operationalStatus, "available");

      const updated = await repo.update(created.id, {
        ...createEmptyVehicleForm(),
        licensePlate: plate,
        brand: "Mercedes-Benz",
        model: "E-Class",
        version: "Phase4-Updated",
        year: 2024,
        currentMileage: 10000,
        operationalStatus: "in_service",
      });
      assert.equal(updated.operationalStatus, "in_service");
      assert.equal(updated.version, "Phase4-Updated");

      const milaged = await repo.updateMileage(created.id, 12500);
      assert.equal(milaged.currentMileage, 12500);
      assert.ok(milaged.history.some((h) => h.type === "mileage_update"));

      const now = new Date().toISOString();
      const docId = crypto.randomUUID();
      const withDoc = await repo.updateDocuments(created.id, [
        {
          id: docId,
          category: "insurance",
          documentNumber: "POL-QA",
          issueDate: "2024-01-01",
          expirationDate: "2026-01-01",
          issuer: "Generali",
          cost: 500,
          notes: "QA",
          pdfUrl: null,
          pdfName: null,
          fileStorageKey: null,
          createdAt: now,
          updatedAt: now,
        },
      ]);
      assert.equal(withDoc.documents.length, 1);
      assert.equal(withDoc.documents[0].documentNumber, "POL-QA");

      const withCost = await repo.addCost(created.id, {
        vehicleId: created.id,
        date: "2024-07-01",
        category: "fuel",
        description: "Diesel QA",
        supplier: "Eni",
        netAmount: 100,
        vatRate: 22,
        mileage: 12500,
        notes: "",
        invoicePdfUrl: null,
        invoicePdfName: null,
      });
      assert.equal(withCost.costs.length, 1);
      assert.equal(withCost.costs[0].vatRate, 22);
      assert.equal(withCost.costs[0].totalAmount, 122);

      const withDeadline = await repo.addDeadline(created.id, {
        vehicleId: created.id,
        category: "custom",
        triggerType: "date",
        dueDate: "2026-12-01",
        targetMileage: "",
        notes: "Manual QA deadline",
      });
      assert.equal(withDeadline.deadlines.length, 1);
      assert.equal(withDeadline.deadlines[0].sourceMaintenanceId, null);
      assert.equal(withDeadline.deadlines[0].sourceDocumentId, null);

      await assert.rejects(
        () =>
          repo.addDeadline(created.id, {
            vehicleId: created.id,
            category: "insurance",
            triggerType: "date",
            dueDate: "2026-12-01",
            targetMileage: "",
            notes: "",
          }),
        /Compliance deadlines/
      );

      // Reload / re-fetch persistence
      const reloaded = await repo.getById(created.id);
      assert.ok(reloaded);
      assert.equal(reloaded.currentMileage, 12500);
      assert.equal(reloaded.documents.length, 1);
      assert.equal(reloaded.costs[0].vatRate, 22);
      assert.equal(reloaded.deadlines.length, 1);
      assert.equal(reloaded.operationalStatus, "in_service");

      const listed = await repo.list({ search: plate });
      assert.equal(listed.length, 1);
      assert.equal(listed[0].id, created.id);
    } finally {
      await repo.delete(created.id);
      const gone = await repo.getById(created.id);
      assert.equal(gone, null);
    }
  });
});

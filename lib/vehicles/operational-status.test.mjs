import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_VEHICLE_OPERATIONAL_STATUS,
  VEHICLE_OPERATIONAL_STATUS_BADGE_VARIANTS,
  VEHICLE_OPERATIONAL_STATUS_LABELS,
  VEHICLE_OPERATIONAL_STATUSES,
  getVehicleOperationalStatusBadgeVariant,
  getVehicleOperationalStatusLabel,
  isVehicleOperationalStatus,
  resolveVehicleOperationalStatus,
} from "./operational-status.ts";
import {
  createEmptyVehicleForm,
  formDataToVehicle,
  vehicleToFormData,
  vehicleToListItem,
} from "./repository.ts";
import { getVehicleStore, getVehicleRepository } from "./service.ts";
import { computeAllDeadlines } from "./deadlines.ts";
import { getMaintenanceRepository } from "../maintenance/service.ts";
import { createEmptyMaintenanceForm } from "../maintenance/repository.ts";
import { MAINTENANCE_STATUS_LABELS } from "../maintenance/constants.ts";

describe("vehicle operational status domain (Phase 3 Step 1–2)", () => {
  it("exposes one canonical set of Italian labels", () => {
    assert.deepEqual(VEHICLE_OPERATIONAL_STATUS_LABELS, {
      available: "Disponibile",
      in_service: "In servizio",
      in_maintenance: "In manutenzione",
      out_of_service: "Fermo",
      unavailable: "Non disponibile",
    });
    assert.equal(VEHICLE_OPERATIONAL_STATUSES.length, 5);
    for (const row of VEHICLE_OPERATIONAL_STATUSES) {
      assert.equal(
        getVehicleOperationalStatusLabel(row.value),
        row.label
      );
      assert.equal(
        row.badgeVariant,
        VEHICLE_OPERATIONAL_STATUS_BADGE_VARIANTS[row.value]
      );
      assert.equal(
        getVehicleOperationalStatusBadgeVariant(row.value),
        row.badgeVariant
      );
    }
  });

  it("keeps presentation metadata on the canonical status list (no UI-local enum)", () => {
    const values = VEHICLE_OPERATIONAL_STATUSES.map((row) => row.value).sort();
    assert.deepEqual(values, [
      "available",
      "in_maintenance",
      "in_service",
      "out_of_service",
      "unavailable",
    ].sort());
    assert.equal(
      getVehicleOperationalStatusBadgeVariant("available"),
      "success"
    );
    assert.equal(
      getVehicleOperationalStatusBadgeVariant("in_service"),
      "info"
    );
    assert.equal(
      getVehicleOperationalStatusBadgeVariant("in_maintenance"),
      "warning"
    );
    assert.equal(
      getVehicleOperationalStatusBadgeVariant("out_of_service"),
      "danger"
    );
    assert.equal(
      getVehicleOperationalStatusBadgeVariant("unavailable"),
      "default"
    );
  });

  it("uses a typed union distinct from MaintenanceStatus / DriverStatus", () => {
    for (const value of Object.keys(VEHICLE_OPERATIONAL_STATUS_LABELS)) {
      assert.equal(isVehicleOperationalStatus(value), true);
      assert.equal(
        Object.prototype.hasOwnProperty.call(MAINTENANCE_STATUS_LABELS, value),
        false,
        "operational status must not collide with maintenance status keys"
      );
    }
    assert.equal(isVehicleOperationalStatus("completed"), false);
    assert.equal(isVehicleOperationalStatus("cancelled"), false);
    assert.equal(isVehicleOperationalStatus("active"), false);
    assert.equal(isVehicleOperationalStatus("on_duty"), false);
    assert.equal(isVehicleOperationalStatus("overdue"), false);
    assert.equal(isVehicleOperationalStatus("valid"), false);
  });

  it("defaults new vehicles to available (safe default)", () => {
    assert.equal(DEFAULT_VEHICLE_OPERATIONAL_STATUS, "available");
    const empty = createEmptyVehicleForm();
    assert.equal(empty.operationalStatus, "available");
    const created = formDataToVehicle({
      ...empty,
      licensePlate: "TEST-001",
      brand: "Test",
      model: "Car",
    });
    assert.equal(created.operationalStatus, "available");
  });

  it("seed vehicles all have an explicit valid operationalStatus", () => {
    const vehicles = getVehicleStore();
    assert.ok(vehicles.length >= 8);
    for (const vehicle of vehicles) {
      assert.equal(
        isVehicleOperationalStatus(vehicle.operationalStatus),
        true,
        `${vehicle.id} missing/invalid operationalStatus`
      );
      assert.equal(
        vehicle.operationalStatus,
        "available",
        `${vehicle.id} seed must default to available without authoritative ops state`
      );
      const item = vehicleToListItem(vehicle);
      assert.equal(item.operationalStatus, vehicle.operationalStatus);
    }
  });

  it("persists manual status changes through form ↔ record mapping", () => {
    const base = formDataToVehicle({
      ...createEmptyVehicleForm(),
      licensePlate: "OPS-001",
      brand: "Mercedes-Benz",
      model: "E-Class",
      operationalStatus: "in_service",
    });
    assert.equal(base.operationalStatus, "in_service");

    const form = vehicleToFormData(base);
    assert.equal(form.operationalStatus, "in_service");

    const updated = formDataToVehicle(
      { ...form, operationalStatus: "out_of_service" },
      base.id,
      base
    );
    assert.equal(updated.operationalStatus, "out_of_service");
    assert.equal(updated.licensePlate, "OPS-001");
  });

  it("falls back to available for invalid values (never invents from urgency)", () => {
    assert.equal(resolveVehicleOperationalStatus("overdue"), "available");
    assert.equal(resolveVehicleOperationalStatus("completed"), "available");
    assert.equal(resolveVehicleOperationalStatus(null), "available");
    assert.equal(
      resolveVehicleOperationalStatus("in_maintenance"),
      "in_maintenance"
    );
  });

  it("does not auto-change operationalStatus when maintenance is created", async () => {
    const vehicleId = "v-001";
    const before = getVehicleStore().find((v) => v.id === vehicleId);
    assert.ok(before);
    assert.equal(before.operationalStatus, "available");

    // Seed already has non-normal maintenance concerns possible; force a create.
    const record = await getMaintenanceRepository().create({
      ...createEmptyMaintenanceForm(),
      vehicleId,
      category: "brakes",
      description: "Ops status independence test",
      workshop: "Test",
      completedDate: "2026-07-20",
      mileage: before.currentMileage,
      recurrence: {
        enabled: true,
        repeatEveryKm: 20000,
        repeatEveryMonths: null,
      },
    });

    const after = getVehicleStore().find((v) => v.id === vehicleId);
    assert.ok(after);
    assert.equal(
      after.operationalStatus,
      "available",
      "maintenance create must not mutate operational status"
    );

    await getMaintenanceRepository().delete(record.id);
  });

  it("keeps operationalStatus when deadlines are urgent/overdue", () => {
    const vehicles = getVehicleStore();
    const withNonNormal = vehicles.find((v) =>
      computeAllDeadlines(v).some((d) => d.urgency !== "normal")
    );
    assert.ok(
      withNonNormal,
      "expected at least one seed vehicle with non-normal deadline"
    );
    assert.equal(withNonNormal.operationalStatus, "available");
  });

  it("repository update of master data preserves operationalStatus when omitted from patch intent via form round-trip", async () => {
    const repo = getVehicleRepository();
    const vehicle = await repo.getById("v-003");
    assert.ok(vehicle);
    assert.equal(vehicle.operationalStatus, "available");

    await repo.update(vehicle.id, {
      notes: "Phase 3 Step 1 ops status preserve test",
    });

    const after = await repo.getById(vehicle.id);
    assert.ok(after);
    assert.equal(after.operationalStatus, "available");
    assert.equal(after.notes, "Phase 3 Step 1 ops status preserve test");

    // Restore note to keep seed tidy for later suites in same process.
    await repo.update(vehicle.id, { notes: vehicle.notes });
  });

  it("create/edit form flow persists operationalStatus end-to-end", async () => {
    const repo = getVehicleRepository();
    const created = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "OPS-UI-1",
      brand: "Mercedes-Benz",
      model: "V-Class",
      operationalStatus: "in_maintenance",
    });
    assert.equal(created.operationalStatus, "in_maintenance");
    assert.equal(
      getVehicleOperationalStatusLabel(created.operationalStatus),
      "In manutenzione"
    );

    const edited = await repo.update(created.id, {
      ...vehicleToFormData(created),
      operationalStatus: "out_of_service",
      notes: "manual status edit",
    });
    assert.equal(edited.operationalStatus, "out_of_service");
    assert.equal(
      getVehicleOperationalStatusLabel(edited.operationalStatus),
      "Fermo"
    );

    const reloaded = await repo.getById(created.id);
    assert.ok(reloaded);
    assert.equal(reloaded.operationalStatus, "out_of_service");
    assert.equal(vehicleToListItem(reloaded).operationalStatus, "out_of_service");

    await repo.delete(created.id);
  });

  it("existing persisted status survives unrelated edit round-trip", async () => {
    const repo = getVehicleRepository();
    const vehicle = await repo.getById("v-004");
    assert.ok(vehicle);

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "in_service",
    });
    const withStatus = await repo.getById(vehicle.id);
    assert.ok(withStatus);
    assert.equal(withStatus.operationalStatus, "in_service");

    await repo.update(vehicle.id, {
      ...vehicleToFormData(withStatus),
      notes: "status must survive",
    });
    const after = await repo.getById(vehicle.id);
    assert.ok(after);
    assert.equal(after.operationalStatus, "in_service");

    // Restore seed defaults for shared process suites.
    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "available",
      notes: vehicle.notes,
    });
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { maintenanceRecords } from "./data.ts";
import { recordToFormData, recordToListItem } from "./repository.ts";
import {
  getRecurrenceTriggerType,
  isMaintenanceManagedDeadlineCategory,
  resolveOpenMaintenanceDeadline,
} from "./domain.ts";
import {
  buildDeadlinesFromMaintenance,
  computeAdministrativeDeadlines,
  getDeadlineSourceKind,
  isDocumentDrivenDeadlineCategory,
  maintenanceCategoryToDeadlineCategory,
} from "../vehicles/deadlines.ts";
import { getVehicleStore } from "../vehicles/service.ts";
import { synchronizeMaintenanceDeadlines } from "./sync.ts";

describe("Phase 2 seed consistency (Step 8)", () => {
  it("every seeded maintenance record loads with a resolvable vehicle", () => {
    const vehicles = getVehicleStore();
    assert.ok(maintenanceRecords.length > 0);

    for (const record of maintenanceRecords) {
      const vehicle = vehicles.find((v) => v.id === record.vehicleId);
      assert.ok(vehicle, `missing vehicle ${record.vehicleId} for ${record.id}`);
      assert.ok(["completed", "cancelled"].includes(record.status));
      assert.ok(Array.isArray(record.generatedDeadlineIds));
      assert.ok(Number.isFinite(record.totalCost));
      assert.ok(Number.isFinite(record.mileage));
      assert.match(record.completedDate, /^\d{4}-\d{2}-\d{2}$/);

      const item = recordToListItem(record);
      assert.equal(item.vehicleId, record.vehicleId);
      assert.notEqual(item.licensePlate, "—");
    }
  });

  it("recurring seed records have generatedDeadlineIds that resolve to real linked deadlines", () => {
    const vehicles = getVehicleStore();

    for (const record of maintenanceRecords) {
      const trigger = getRecurrenceTriggerType(record.recurrence);
      const vehicle = vehicles.find((v) => v.id === record.vehicleId);
      assert.ok(vehicle);

      if (trigger === "none") {
        assert.deepEqual(
          record.generatedDeadlineIds,
          [],
          `${record.id} non-recurring must not declare generated deadlines`
        );
        const open = resolveOpenMaintenanceDeadline(vehicle, record);
        assert.equal(open, null);
        continue;
      }

      assert.ok(
        record.generatedDeadlineIds.length > 0,
        `${record.id} recurring must declare generatedDeadlineIds`
      );

      const open = resolveOpenMaintenanceDeadline(vehicle, record);
      assert.ok(open, `${record.id} must resolve an open deadline`);
      assert.ok(record.generatedDeadlineIds.includes(open.id));
      assert.equal(open.sourceMaintenanceId, record.id);
      assert.equal(open.sourceDocumentId, null);
      assert.equal(isMaintenanceManagedDeadlineCategory(open.category), true);
      assert.equal(getDeadlineSourceKind(open), "maintenance");
      assert.equal(isDocumentDrivenDeadlineCategory(open.category), false);
    }
  });

  it("seed linked deadlines match recurrence shape produced by buildDeadlinesFromMaintenance", () => {
    const vehicles = getVehicleStore();

    for (const record of maintenanceRecords) {
      const trigger = getRecurrenceTriggerType(record.recurrence);
      if (trigger === "none") continue;

      const vehicle = vehicles.find((v) => v.id === record.vehicleId);
      assert.ok(vehicle);
      const form = recordToFormData(record);
      const expected = buildDeadlinesFromMaintenance(form, record.id);
      assert.equal(
        expected.length,
        1,
        `${record.id} should build exactly one recurrence deadline`
      );

      const open = resolveOpenMaintenanceDeadline(vehicle, record);
      assert.ok(open);
      assert.equal(
        open.category,
        expected[0].category,
        `${record.id} category mismatch`
      );
      assert.equal(
        open.dueDate,
        expected[0].dueDate,
        `${record.id} dueDate mismatch`
      );
      assert.equal(
        open.targetMileage,
        expected[0].targetMileage,
        `${record.id} targetMileage mismatch`
      );
      assert.equal(
        maintenanceCategoryToDeadlineCategory(record.category),
        open.category
      );

      if (trigger === "mileage") {
        assert.equal(open.dueDate, null);
        assert.ok(open.targetMileage !== null);
      } else if (trigger === "date") {
        assert.ok(open.dueDate);
        assert.equal(open.targetMileage, null);
      } else if (trigger === "both") {
        assert.ok(open.dueDate);
        assert.ok(open.targetMileage !== null);
      }
    }
  });

  it("does not create duplicate maintenance-derived deadlines for the same seed record", () => {
    const vehicles = getVehicleStore();

    for (const record of maintenanceRecords) {
      const vehicle = vehicles.find((v) => v.id === record.vehicleId);
      assert.ok(vehicle);
      const linked = vehicle.deadlines.filter(
        (d) =>
          d.sourceMaintenanceId === record.id ||
          record.generatedDeadlineIds.includes(d.id)
      );
      assert.ok(
        linked.length <= 1,
        `${record.id} has duplicate linked deadlines: ${linked.map((d) => d.id).join(",")}`
      );
    }

    for (const vehicle of vehicles) {
      const byCategory = new Map();
      for (const deadline of vehicle.deadlines) {
        if (!isMaintenanceManagedDeadlineCategory(deadline.category)) continue;
        if (deadline.sourceDocumentId) continue;
        const key = `${deadline.category}:${deadline.sourceMaintenanceId ?? "manual"}`;
        const count = byCategory.get(key) ?? 0;
        byCategory.set(key, count + 1);
        assert.equal(
          count,
          0,
          `${vehicle.id} duplicate deadline key ${key}`
        );
      }
    }
  });

  it("re-synchronizing seed recurrence does not invent extra deadlines", () => {
    const vehicles = getVehicleStore();

    for (const record of maintenanceRecords) {
      if (getRecurrenceTriggerType(record.recurrence) === "none") continue;
      const vehicle = vehicles.find((v) => v.id === record.vehicleId);
      assert.ok(vehicle);
      const form = recordToFormData(record);
      const beforeCount = vehicle.deadlines.filter(
        (d) => d.sourceMaintenanceId === record.id
      ).length;

      const once = synchronizeMaintenanceDeadlines(
        vehicle.deadlines,
        record,
        form
      );
      const twice = synchronizeMaintenanceDeadlines(
        once.deadlines,
        { ...record, generatedDeadlineIds: once.generatedDeadlineIds },
        form
      );

      assert.deepEqual(twice.generatedDeadlineIds, once.generatedDeadlineIds);
      assert.equal(
        twice.deadlines.filter((d) => d.sourceMaintenanceId === record.id)
          .length,
        Math.max(beforeCount, 1)
      );
      assert.equal(twice.generatedDeadlineIds.length, 1);
      assert.equal(twice.generatedDeadlineIds[0], record.generatedDeadlineIds[0]);
    }
  });

  it("document/compliance deadlines remain document-owned and untouched by seed maintenance links", () => {
    for (const vehicle of getVehicleStore()) {
      const admin = computeAdministrativeDeadlines(vehicle);
      for (const row of admin) {
        assert.equal(getDeadlineSourceKind(row), "document");
        assert.ok(row.sourceDocumentId);
        assert.equal(row.sourceMaintenanceId, null);
        assert.equal(isDocumentDrivenDeadlineCategory(row.category), true);
      }

      for (const deadline of vehicle.deadlines) {
        assert.equal(
          isDocumentDrivenDeadlineCategory(deadline.category),
          false,
          `${vehicle.id}/${deadline.id} must not store Phase 1 compliance categories`
        );
        if (deadline.sourceMaintenanceId) {
          assert.equal(deadline.sourceDocumentId, null);
        }
      }
    }
  });

  it("preserves full maintenance history count and known seed ids", () => {
    const ids = maintenanceRecords.map((r) => r.id).sort();
    assert.deepEqual(ids, [
      "m-001",
      "m-002",
      "m-004",
      "m-006",
      "m-008",
      "m-010",
      "m-012",
      "m-016",
      "m-017",
    ]);
    assert.equal(maintenanceRecords.length, 9);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { maintenanceRecords } from "./data.ts";
import {
  assertMaintenanceDeadlineCategoryAllowed,
  findOpenDeadlineForCategory,
  getRecurrenceTriggerType,
  isMaintenanceManagedDeadlineCategory,
  resolveNextDueFromDeadline,
  resolveOpenMaintenanceDeadline,
} from "./domain.ts";
import { MAINTENANCE_CATEGORIES } from "./constants.ts";
import {
  createEmptyMaintenanceForm,
  formDataToRecord,
  recordToFormData,
  recordToListItem,
} from "./repository.ts";
import {
  buildDeadlinesFromMaintenance,
  isDocumentDrivenDeadlineCategory,
  maintenanceCategoryToDeadlineCategory,
} from "../vehicles/deadlines.ts";
import { getVehicleStore } from "../vehicles/service.ts";

describe("maintenance domain foundation", () => {
  it("exposes Italian labels for Phase 2 core categories", () => {
    const byValue = Object.fromEntries(
      MAINTENANCE_CATEGORIES.map((c) => [c.value, c.label])
    );
    assert.equal(byValue.scheduled_service, "Tagliando");
    assert.equal(byValue.oil_change, "Cambio olio");
    assert.equal(
      byValue.automatic_transmission_service,
      "Tagliando cambio automatico"
    );
    assert.equal(byValue.tire_rotation, "Inversione pneumatici");
    assert.equal(byValue.tire_replacement, "Sostituzione pneumatici");
    assert.equal(byValue.brakes, "Freni");
    assert.equal(byValue.mechanical_repair, "Riparazione");
    assert.equal(byValue.other, "Altro");
  });

  it("classifies recurrence as date, mileage, or both", () => {
    assert.equal(getRecurrenceTriggerType(null), "none");
    assert.equal(
      getRecurrenceTriggerType({
        enabled: true,
        repeatEveryKm: 15000,
        repeatEveryMonths: null,
      }),
      "mileage"
    );
    assert.equal(
      getRecurrenceTriggerType({
        enabled: true,
        repeatEveryKm: null,
        repeatEveryMonths: 12,
      }),
      "date"
    );
    assert.equal(
      getRecurrenceTriggerType({
        enabled: true,
        repeatEveryKm: 15000,
        repeatEveryMonths: 12,
      }),
      "both"
    );
  });

  it("never treats Phase 1 compliance categories as maintenance-managed", () => {
    for (const category of [
      "insurance",
      "road_tax",
      "vehicle_inspection",
      "ncc_license",
    ]) {
      assert.equal(isDocumentDrivenDeadlineCategory(category), true);
      assert.equal(isMaintenanceManagedDeadlineCategory(category), false);
      assert.throws(() => assertMaintenanceDeadlineCategoryAllowed(category));
    }
    assert.equal(isMaintenanceManagedDeadlineCategory("oil_change"), true);
  });

  it("maps maintenance categories without colliding with document compliance", () => {
    assert.equal(
      maintenanceCategoryToDeadlineCategory("oil_change"),
      "oil_change"
    );
    assert.equal(
      maintenanceCategoryToDeadlineCategory("scheduled_service"),
      "scheduled_service"
    );
    assert.equal(maintenanceCategoryToDeadlineCategory("other"), "custom");
  });

  it("seed records include status and sync identifiers", () => {
    assert.ok(maintenanceRecords.length > 0);
    for (const record of maintenanceRecords) {
      assert.equal(record.status, "completed");
      assert.ok(Array.isArray(record.generatedDeadlineIds));
    }
    const linked = maintenanceRecords.find((r) => r.id === "m-001");
    assert.deepEqual(linked?.generatedDeadlineIds, ["dl-001"]);
  });

  it("resolves next due from vehicle deadline via generatedDeadlineIds", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);
    const record = maintenanceRecords.find((r) => r.id === "m-001");
    assert.ok(record);
    const open = resolveOpenMaintenanceDeadline(vehicle, record);
    assert.ok(open);
    assert.equal(open.id, "dl-001");
    assert.equal(open.sourceMaintenanceId, "m-001");
    assert.equal(open.sourceDocumentId, null);
    const next = resolveNextDueFromDeadline(open);
    assert.equal(next.openDeadlineId, "dl-001");
    assert.equal(next.nextDueMileage, open.targetMileage);
    assert.equal(next.triggerType, "mileage");
  });

  it("list items expose next due from live store", () => {
    const record = maintenanceRecords.find((r) => r.id === "m-001");
    assert.ok(record);
    const item = recordToListItem(record);
    assert.equal(item.status, "completed");
    assert.equal(item.openDeadlineId, "dl-001");
    assert.equal(item.nextDueMileage, 60200);
    assert.equal(item.triggerType, "mileage");
  });

  it("form ↔ record round-trip preserves status and recurrence", () => {
    const empty = createEmptyMaintenanceForm();
    assert.equal(empty.status, "completed");
    const record = formDataToRecord({
      ...empty,
      vehicleId: "v-001",
      description: "Test",
      workshop: "Test shop",
      mileage: 50000,
      recurrence: {
        enabled: true,
        repeatEveryKm: 10000,
        repeatEveryMonths: 6,
      },
    });
    assert.equal(record.status, "completed");
    assert.equal(getRecurrenceTriggerType(record.recurrence), "both");
    const back = recordToFormData(record);
    assert.equal(back.status, "completed");
    assert.equal(back.recurrence.enabled, true);
  });

  it("buildDeadlinesFromMaintenance supports date, mileage, and both", () => {
    const base = {
      ...createEmptyMaintenanceForm(),
      vehicleId: "v-001",
      category: "oil_change",
      description: "Oil",
      workshop: "Shop",
      completedDate: "2026-07-01",
      mileage: 50000,
    };

    const mileageOnly = buildDeadlinesFromMaintenance(
      {
        ...base,
        recurrence: {
          enabled: true,
          repeatEveryKm: 15000,
          repeatEveryMonths: null,
        },
      },
      "rec-m"
    );
    assert.equal(mileageOnly.length, 1);
    assert.equal(mileageOnly[0].dueDate, null);
    assert.equal(mileageOnly[0].targetMileage, 65000);
    assert.equal(mileageOnly[0].sourceDocumentId, null);
    assert.equal(mileageOnly[0].sourceMaintenanceId, "rec-m");

    const dateOnly = buildDeadlinesFromMaintenance(
      {
        ...base,
        recurrence: {
          enabled: true,
          repeatEveryKm: null,
          repeatEveryMonths: 12,
        },
      },
      "rec-d"
    );
    assert.equal(dateOnly.length, 1);
    assert.equal(dateOnly[0].dueDate, "2027-07-01");
    assert.equal(dateOnly[0].targetMileage, null);

    const both = buildDeadlinesFromMaintenance(
      {
        ...base,
        recurrence: {
          enabled: true,
          repeatEveryKm: 10000,
          repeatEveryMonths: 6,
        },
      },
      "rec-b"
    );
    assert.equal(both.length, 1);
    assert.equal(both[0].dueDate, "2027-01-01");
    assert.equal(both[0].targetMileage, 60000);
  });

  it("cancelled status does not create follow-up deadlines", () => {
    const deadlines = buildDeadlinesFromMaintenance(
      {
        ...createEmptyMaintenanceForm(),
        vehicleId: "v-001",
        status: "cancelled",
        description: "Void",
        workshop: "Shop",
        mileage: 50000,
        recurrence: {
          enabled: true,
          repeatEveryKm: 10000,
          repeatEveryMonths: null,
        },
      },
      "rec-x"
    );
    assert.equal(deadlines.length, 0);
  });

  it("findOpenDeadlineForCategory ignores document-derived deadlines", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);
    assert.equal(findOpenDeadlineForCategory(vehicle, "ncc_license"), null);
    assert.equal(findOpenDeadlineForCategory(vehicle, "insurance"), null);
    const oil = findOpenDeadlineForCategory(vehicle, "oil_change");
    assert.ok(oil);
    assert.equal(oil.id, "dl-001");
  });
});

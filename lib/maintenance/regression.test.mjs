import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEmptyMaintenanceForm } from "./repository.ts";
import { MockMaintenanceRepository, getMaintenanceKPIs } from "./service.ts";
import {
  getMaintenanceDeadlineDisplayLabel,
  getMaintenanceStatusLabel,
} from "./display.ts";
import {
  computeMaintenanceAlerts,
  isMaintenanceConcernDeadline,
} from "./alerts.ts";
import {
  computeAdministrativeDeadlines,
  computeAllDeadlines,
  getDeadlineSourceKind,
} from "../vehicles/deadlines.ts";
import { getVehicleStore } from "../vehicles/service.ts";
import { MAINTENANCE_CATEGORIES } from "./constants.ts";

function docSnapshot(vehicleId) {
  const vehicle = getVehicleStore().find((v) => v.id === vehicleId);
  assert.ok(vehicle);
  return computeAdministrativeDeadlines(vehicle)
    .map((d) => ({
      id: d.id,
      category: d.category,
      dueDate: d.dueDate,
      sourceDocumentId: d.sourceDocumentId,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function form(overrides = {}) {
  return {
    ...createEmptyMaintenanceForm(),
    vehicleId: "v-001",
    category: "brakes",
    description: "Regression maintenance",
    workshop: "Officina Test",
    completedDate: "2026-07-01",
    mileage: 50500,
    labourCost: 100,
    totalCost: 250,
    status: "completed",
    recurrence: {
      enabled: false,
      repeatEveryKm: null,
      repeatEveryMonths: null,
    },
    ...overrides,
  };
}

describe("Phase 2 Steps 1–6 regression suite (Step 8)", () => {
  it("create / edit / delete maintenance without recurrence leaves no deadline", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = docSnapshot("v-001");
    const beforeDeadlineIds = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.map((d) => d.id)
      .sort();

    const created = await repo.create(form());
    assert.equal(created.status, "completed");
    assert.deepEqual(created.generatedDeadlineIds, []);
    assert.equal(created.totalCost, 250);

    const updated = await repo.update(created.id, {
      description: "Updated regression",
      totalCost: 300,
    });
    assert.equal(updated.description, "Updated regression");
    assert.equal(updated.totalCost, 300);
    assert.deepEqual(updated.generatedDeadlineIds, []);

    await repo.delete(created.id);
    assert.equal(await repo.getById(created.id), null);
    assert.deepEqual(
      getVehicleStore()
        .find((v) => v.id === "v-001")
        .deadlines.map((d) => d.id)
        .sort(),
      beforeDeadlineIds
    );
    assert.deepEqual(docSnapshot("v-001"), beforeDocs);
  });

  it("recurrence none / date / mileage / date+mileage synchronize correctly", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = docSnapshot("v-001");

    const none = await repo.create(form({ category: "mechanical_repair" }));
    assert.deepEqual(none.generatedDeadlineIds, []);

    const dateOnly = await repo.create(
      form({
        category: "battery",
        description: "Date recurrence",
        recurrence: {
          enabled: true,
          repeatEveryKm: null,
          repeatEveryMonths: 12,
        },
      })
    );
    assert.equal(dateOnly.generatedDeadlineIds.length, 1);
    let deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === dateOnly.generatedDeadlineIds[0]);
    assert.equal(deadline.dueDate, "2027-07-01");
    assert.equal(deadline.targetMileage, null);

    const mileageOnly = await repo.create(
      form({
        category: "brakes",
        description: "Mileage recurrence",
        mileage: 51000,
        recurrence: {
          enabled: true,
          repeatEveryKm: 15000,
          repeatEveryMonths: null,
        },
      })
    );
    assert.equal(mileageOnly.generatedDeadlineIds.length, 1);
    deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === mileageOnly.generatedDeadlineIds[0]);
    assert.equal(deadline.dueDate, null);
    assert.equal(deadline.targetMileage, 66000);

    const both = await repo.create(
      form({
        category: "scheduled_service",
        description: "Both recurrence",
        mileage: 52000,
        recurrence: {
          enabled: true,
          repeatEveryKm: 10000,
          repeatEveryMonths: 6,
        },
      })
    );
    assert.equal(both.generatedDeadlineIds.length, 1);
    const bothId = both.generatedDeadlineIds[0];
    deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === bothId);
    assert.equal(deadline.dueDate, "2027-01-01");
    assert.equal(deadline.targetMileage, 62000);

    const edited = await repo.update(both.id, {
      mileage: 53000,
      recurrence: {
        enabled: true,
        repeatEveryKm: 12000,
        repeatEveryMonths: 6,
      },
    });
    assert.deepEqual(edited.generatedDeadlineIds, [bothId]);
    deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === bothId);
    assert.equal(deadline.targetMileage, 65000);
    assert.equal(deadline.dueDate, "2027-01-01");

    await repo.delete(both.id);
    assert.equal(
      getVehicleStore()
        .find((v) => v.id === "v-001")
        .deadlines.some((d) => d.id === bothId),
      false
    );

    await repo.delete(mileageOnly.id);
    await repo.delete(dateOnly.id);
    await repo.delete(none.id);
    assert.deepEqual(docSnapshot("v-001"), beforeDocs);
  });

  it("Italian labels and status remain the UX source of truth", () => {
    const byValue = Object.fromEntries(
      MAINTENANCE_CATEGORIES.map((c) => [c.value, c.label])
    );
    assert.equal(byValue.oil_change, "Cambio olio");
    assert.equal(byValue.scheduled_service, "Tagliando");
    assert.equal(byValue.brakes, "Freni");
    assert.equal(getMaintenanceStatusLabel("completed"), "Completata");
    assert.equal(getMaintenanceStatusLabel("cancelled"), "Annullata");
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "scheduled_service",
        label: "Scheduled Service",
      }),
      "Tagliando"
    );
  });

  it("maintenance ownership and alert/KPI filtering exclude document compliance", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);

    for (const row of computeAdministrativeDeadlines(vehicle)) {
      assert.equal(getDeadlineSourceKind(row), "document");
      assert.equal(isMaintenanceConcernDeadline(row), false);
    }

    for (const row of computeAllDeadlines(vehicle).filter(
      (d) => getDeadlineSourceKind(d) === "maintenance"
    )) {
      assert.equal(isMaintenanceConcernDeadline(row), true);
      assert.ok(row.sourceMaintenanceId);
    }

    const alerts = computeMaintenanceAlerts(getVehicleStore());
    for (const alert of alerts) {
      assert.equal(alert.type, "maintenance");
      assert.equal(alert.label.includes("Assicurazione"), false);
      assert.equal(alert.label.includes("Bollo"), false);
      assert.equal(alert.label.includes("Revisione"), false);
      assert.equal(alert.label.includes("Autorizzazione NCC"), false);
    }

    const kpis = getMaintenanceKPIs();
    const maintOverdue = getVehicleStore()
      .flatMap((v) => computeAllDeadlines(v))
      .filter(
        (d) => d.urgency === "overdue" && isMaintenanceConcernDeadline(d)
      ).length;
    assert.equal(kpis.overdueDeadlines, maintOverdue);
  });

  it("document compliance behavior remains unchanged after maintenance CRUD", async () => {
    const repo = new MockMaintenanceRepository();
    const before = docSnapshot("v-001");

    const created = await repo.create(
      form({
        category: "brakes",
        recurrence: {
          enabled: true,
          repeatEveryKm: 20000,
          repeatEveryMonths: null,
        },
      })
    );
    assert.deepEqual(docSnapshot("v-001"), before);

    await repo.update(created.id, {
      recurrence: {
        enabled: true,
        repeatEveryKm: null,
        repeatEveryMonths: 12,
      },
    });
    assert.deepEqual(docSnapshot("v-001"), before);

    await repo.delete(created.id);
    assert.deepEqual(docSnapshot("v-001"), before);

    const admin = computeAdministrativeDeadlines(
      getVehicleStore().find((v) => v.id === "v-001")
    );
    assert.ok(admin.some((d) => d.category === "insurance"));
    assert.ok(admin.some((d) => d.category === "road_tax"));
    assert.ok(admin.some((d) => d.category === "vehicle_inspection"));
    assert.ok(admin.some((d) => d.category === "ncc_license"));
  });
});

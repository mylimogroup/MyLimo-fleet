import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeMaintenanceAlerts,
  computeVehicleAlerts,
  getAlertsForVehicle,
  getMaintenanceAlertsForVehicle,
  isMaintenanceConcernDeadline,
} from "./alerts.ts";
import { getMaintenanceKPIs } from "./service.ts";
import {
  computeAdministrativeDeadlines,
  computeAllDeadlines,
  getDeadlineSourceKind,
} from "../vehicles/deadlines.ts";
import { getVehicleStore } from "../vehicles/service.ts";

describe("maintenance alerts & KPI separation (Step 6)", () => {
  it("excludes document-derived deadlines from maintenance concern filter", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);

    const admin = computeAdministrativeDeadlines(vehicle);
    assert.ok(admin.length > 0);
    for (const row of admin) {
      assert.equal(getDeadlineSourceKind(row), "document");
      assert.equal(isMaintenanceConcernDeadline(row), false);
    }

    const maintenanceRows = computeAllDeadlines(vehicle).filter(
      (d) => getDeadlineSourceKind(d) === "maintenance"
    );
    assert.ok(maintenanceRows.length > 0);
    for (const row of maintenanceRows) {
      assert.equal(isMaintenanceConcernDeadline(row), true);
    }
  });

  it("maintenance alerts never include Assicurazione/Bollo/Revisione/NCC", () => {
    const alerts = computeMaintenanceAlerts(getVehicleStore());
    const forbidden = [
      "Assicurazione",
      "Bollo",
      "Revisione",
      "Autorizzazione NCC",
    ];
    for (const alert of alerts) {
      assert.equal(alert.type, "maintenance");
      for (const label of forbidden) {
        assert.equal(
          alert.label.includes(label),
          false,
          `unexpected document alert label: ${alert.label}`
        );
      }
    }

    // Seed has maintenance deadlines that can surface as alerts when urgent.
    const v001 = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(v001);
    const vehicleMaintAlerts = getMaintenanceAlertsForVehicle(v001);
    for (const alert of vehicleMaintAlerts) {
      assert.notEqual(alert.type, "insurance");
      assert.notEqual(alert.type, "road_tax");
      assert.notEqual(alert.type, "vehicle_inspection");
      assert.notEqual(alert.type, "ncc_license");
    }
  });

  it("vehicle-level alerts still include document compliance", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);

    const combined = getAlertsForVehicle(vehicle);
    const docTypes = combined.filter((a) =>
      ["insurance", "road_tax", "vehicle_inspection", "ncc_license"].includes(
        a.type
      )
    );
    // v-001 has compliance docs; at least some should be non-normal urgency in seed,
    // or admin deadlines exist in computeAllDeadlines regardless.
    const adminNonNormal = computeAdministrativeDeadlines(vehicle).filter(
      (d) => d.urgency !== "normal"
    );
    if (adminNonNormal.length > 0) {
      assert.ok(docTypes.length > 0);
      const labels = docTypes.map((a) => a.label);
      assert.ok(
        labels.some((l) =>
          ["Assicurazione", "Bollo", "Revisione", "Autorizzazione NCC"].includes(
            l
          )
        )
      );
    }

    const allVehicle = computeVehicleAlerts([vehicle]);
    assert.ok(allVehicle.length >= getMaintenanceAlertsForVehicle(vehicle).length);
  });

  it("maintenance KPIs ignore document overdue/urgent counts", () => {
    const vehicles = getVehicleStore();
    const allOverdue = vehicles
      .flatMap((v) => computeAllDeadlines(v))
      .filter((d) => d.urgency === "overdue").length;
    const docOverdue = vehicles
      .flatMap((v) => computeAllDeadlines(v))
      .filter(
        (d) =>
          d.urgency === "overdue" && getDeadlineSourceKind(d) === "document"
      ).length;
    const maintOverdue = vehicles
      .flatMap((v) => computeAllDeadlines(v))
      .filter(
        (d) =>
          d.urgency === "overdue" && isMaintenanceConcernDeadline(d)
      ).length;

    const kpis = getMaintenanceKPIs();
    assert.equal(kpis.overdueDeadlines, maintOverdue);
    assert.ok(kpis.overdueDeadlines <= allOverdue);
    if (docOverdue > 0) {
      assert.ok(kpis.overdueDeadlines < allOverdue);
    }

    // Vehicles requiring attention: only those with maintenance concerns urgent/overdue.
    let expectedVehicles = 0;
    for (const vehicle of vehicles) {
      const has = computeAllDeadlines(vehicle)
        .filter(isMaintenanceConcernDeadline)
        .some((d) => d.urgency === "overdue" || d.urgency === "urgent");
      if (has) expectedVehicles += 1;
    }
    assert.equal(kpis.vehiclesRequiringAttention, expectedVehicles);
  });

  it("maintenance-generated categories remain eligible for maintenance alerts/KPIs", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);
    const oilOrTires = computeAllDeadlines(vehicle).filter(
      (d) =>
        (d.category === "oil_change" || d.category === "tire_rotation") &&
        isMaintenanceConcernDeadline(d)
    );
    assert.ok(oilOrTires.length > 0);
  });
});

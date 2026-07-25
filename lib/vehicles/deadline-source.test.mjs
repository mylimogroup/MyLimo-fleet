import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canCompleteDeadlineAsMaintenance,
  computeAllDeadlines,
  computeAdministrativeDeadlines,
  createMaintenanceFormFromDeadline,
  getDeadlineSourceKind,
  isDocumentDerivedDeadline,
  isMaintenanceDerivedDeadline,
  isManualDeadline,
} from "./deadlines.ts";
import { getVehicleDocumentDeepLink } from "./documents.ts";
import { getVehicleStore } from "./service.ts";
import { getMaintenanceDeadlineDisplayLabel } from "../maintenance/display.ts";
import { getVehicleMaintenanceDeepLink } from "../maintenance/utils.ts";
import { getMaintenanceRepository } from "../maintenance/service.ts";

describe("deadline source classification (Step 5)", () => {
  it("classifies document / maintenance / manual using existing source fields", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);

    const admin = computeAdministrativeDeadlines(vehicle);
    assert.ok(admin.length > 0);
    for (const row of admin) {
      assert.equal(getDeadlineSourceKind(row), "document");
      assert.equal(isDocumentDerivedDeadline(row), true);
      assert.equal(row.isEditable, false);
      assert.equal(canCompleteDeadlineAsMaintenance(row), false);
    }

    const all = computeAllDeadlines(vehicle);
    const maintenanceRows = all.filter(
      (d) => getDeadlineSourceKind(d) === "maintenance"
    );
    assert.ok(maintenanceRows.length > 0);
    for (const row of maintenanceRows) {
      assert.equal(isMaintenanceDerivedDeadline(row), true);
      assert.equal(row.isEditable, false);
      assert.equal(canCompleteDeadlineAsMaintenance(row), true);
      assert.ok(row.sourceMaintenanceId);
    }

    const manualLike = all.filter((d) => getDeadlineSourceKind(d) === "manual");
    for (const row of manualLike) {
      assert.equal(isManualDeadline(row), true);
      assert.equal(row.isEditable, true);
      assert.equal(row.sourceMaintenanceId, null);
      assert.equal(row.sourceDocumentId, null);
    }
  });

  it("displays Italian maintenance labels without migrating stored English text", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);
    const oil = computeAllDeadlines(vehicle).find(
      (d) => d.category === "oil_change"
    );
    const tires = computeAllDeadlines(vehicle).find(
      (d) => d.category === "tire_rotation"
    );
    assert.ok(oil);
    assert.ok(tires);
    // Seed may still store English labels.
    assert.equal(getMaintenanceDeadlineDisplayLabel(oil), "Cambio olio");
    assert.equal(
      getMaintenanceDeadlineDisplayLabel(tires),
      "Inversione pneumatici"
    );
  });

  it("keeps document labels Italian and document-owned", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);
    const admin = computeAdministrativeDeadlines(vehicle);
    const labels = admin.map((d) => d.label);
    assert.ok(labels.includes("Assicurazione"));
    assert.ok(labels.includes("Bollo"));
    assert.ok(labels.includes("Revisione"));
    assert.ok(labels.includes("Autorizzazione NCC"));
    for (const row of admin) {
      assert.ok(row.sourceDocumentId);
      assert.match(
        getVehicleDocumentDeepLink(vehicle.id, row.sourceDocumentId),
        /tab=documents/
      );
      assert.match(
        getVehicleDocumentDeepLink(vehicle.id, row.sourceDocumentId),
        /documentId=/
      );
    }
  });

  it("builds maintenance deep links with optional record id", () => {
    assert.equal(
      getVehicleMaintenanceDeepLink("v-001"),
      "/vehicles/v-001?tab=maintenance"
    );
    assert.equal(
      getVehicleMaintenanceDeepLink("v-001", "m-001"),
      "/vehicles/v-001?tab=maintenance&maintenanceId=m-001"
    );
  });

  it("rejects direct update/delete of maintenance-derived deadlines", async () => {
    const { getVehicleRepository } = await import("./service.ts");
    const repo = getVehicleRepository();
    const vehicle = await repo.getById("v-001");
    assert.ok(vehicle);
    const linked = vehicle.deadlines.find((d) =>
      Boolean(d.sourceMaintenanceId)
    );
    assert.ok(
      linked,
      "expected at least one seed maintenance-linked deadline on v-001"
    );

    await assert.rejects(
      () =>
        repo.updateDeadline("v-001", linked.id, {
          vehicleId: "v-001",
          category: linked.category,
          triggerType: "mileage",
          dueDate: null,
          targetMileage: 999999,
          notes: "bypass",
        }),
      /Maintenance-derived/
    );

    await assert.rejects(
      () => repo.deleteDeadline("v-001", linked.id),
      /Maintenance-derived/
    );
  });

  it("complete-from-deadline goes through maintenance create + sync, not direct delete", async () => {
    const vehicleBefore = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicleBefore);
    const docSnapshot = computeAdministrativeDeadlines(vehicleBefore).map(
      (d) => ({
        id: d.id,
        category: d.category,
        dueDate: d.dueDate,
        sourceDocumentId: d.sourceDocumentId,
      })
    );

    const openOil = computeAllDeadlines(vehicleBefore).find(
      (d) => d.category === "oil_change" && d.sourceMaintenanceId
    );
    assert.ok(openOil);

    const form = createMaintenanceFormFromDeadline(
      openOil,
      "v-001",
      vehicleBefore.currentMileage
    );
    assert.ok(form);
    assert.equal(form.category, "oil_change");
    assert.match(form.description, /Cambio olio/);

    const created = await getMaintenanceRepository().create(form);
    assert.ok(created.generatedDeadlineIds.length >= 1);

    const vehicleAfter = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicleAfter);
    const docsAfter = computeAdministrativeDeadlines(vehicleAfter).map((d) => ({
      id: d.id,
      category: d.category,
      dueDate: d.dueDate,
      sourceDocumentId: d.sourceDocumentId,
    }));
    assert.deepEqual(docsAfter, docSnapshot);

    // Cleanup via maintenance delete (Step 2 sync) — not direct deadline delete.
    await getMaintenanceRepository().delete(created.id);
  });
});

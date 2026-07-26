import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeFleetOperationalStatusCounts,
  getVehicleOperationalStatusLabel,
  VEHICLE_OPERATIONAL_STATUS_LABELS,
} from "./operational-status.ts";
import { getLiveFleetOperationalStatusCounts } from "../fleet-live-data.ts";
import { getLiveUpcomingDeadlines } from "../fleet-live-data.ts";
import { getMaintenanceDeadlineDisplayLabel } from "../maintenance/display.ts";
import { fleetStats } from "../fleet-data.ts";
import {
  createEmptyVehicleForm,
  vehicleToFormData,
} from "./repository.ts";
import { getVehicleRepository } from "./service.ts";

describe("Phase 3 Step 4 — dashboard status polish", () => {
  it("fleetStats no longer carries obsolete vehicle-status mock fields", () => {
    assert.ok(fleetStats.monthlyCosts);
    assert.equal("totalVehicles" in fleetStats, false);
    assert.equal("available" in fleetStats, false);
    assert.equal("inMaintenance" in fleetStats, false);
    assert.equal("inUse" in fleetStats, false);
    assert.equal("upcomingDeadlines" in fleetStats, false);
  });

  it("exposes Italian operational status labels for dashboard presentation", () => {
    assert.equal(getVehicleOperationalStatusLabel("available"), "Disponibile");
    assert.equal(getVehicleOperationalStatusLabel("in_service"), "In servizio");
    assert.equal(
      getVehicleOperationalStatusLabel("in_maintenance"),
      "In manutenzione"
    );
    assert.equal(getVehicleOperationalStatusLabel("out_of_service"), "Fermo");
    assert.equal(
      getVehicleOperationalStatusLabel("unavailable"),
      "Non disponibile"
    );
    assert.deepEqual(VEHICLE_OPERATIONAL_STATUS_LABELS, {
      available: "Disponibile",
      in_service: "In servizio",
      in_maintenance: "In manutenzione",
      out_of_service: "Fermo",
      unavailable: "Non disponibile",
    });
  });

  it("aggregates out_of_service + unavailable as notOperational", () => {
    const counts = computeFleetOperationalStatusCounts([
      { operationalStatus: "available" },
      { operationalStatus: "out_of_service" },
      { operationalStatus: "unavailable" },
      { operationalStatus: "in_service" },
    ]);
    assert.equal(counts.out_of_service, 1);
    assert.equal(counts.unavailable, 1);
    assert.equal(counts.notOperational, 2);
    assert.equal(counts.in_service, 1);
    assert.equal(counts.available, 1);
  });

  it("live dashboard counts refresh after mutation without mount cache", async () => {
    const repo = getVehicleRepository();
    const before = getLiveFleetOperationalStatusCounts();
    const vehicle = await repo.getById("v-001");
    assert.ok(vehicle);

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "in_maintenance",
    });
    const mid = getLiveFleetOperationalStatusCounts();
    assert.equal(mid.in_maintenance, before.in_maintenance + 1);
    assert.equal(mid.available, before.available - 1);

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "in_service",
    });
    const after = getLiveFleetOperationalStatusCounts();
    assert.equal(after.in_service, before.in_service + 1);
    assert.equal(after.in_maintenance, before.in_maintenance);

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "available",
    });
    assert.deepEqual(getLiveFleetOperationalStatusCounts(), before);
  });

  it("dashboard deadline display maps English seed labels to Italian", () => {
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "oil_change",
        label: "Oil Change",
      }),
      "Cambio olio"
    );
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "tire_rotation",
        label: "Tire Rotation",
      }),
      "Inversione pneumatici"
    );
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "scheduled_service",
        label: "Scheduled Service",
      }),
      "Tagliando"
    );

    // Live upcoming rows that are maintenance-derived should display Italian.
    const upcoming = getLiveUpcomingDeadlines();
    for (const row of upcoming) {
      if (
        ["oil_change", "tire_rotation", "scheduled_service", "brakes"].includes(
          row.category
        )
      ) {
        const label = getMaintenanceDeadlineDisplayLabel(row);
        assert.notEqual(label, "Oil Change");
        assert.notEqual(label, "Tire Rotation");
        assert.equal(
          /Oil Change|Tire Rotation|Scheduled Service/.test(label),
          false
        );
      }
    }
  });

  it("create vehicle with non-default status updates live KPI totals", async () => {
    const repo = getVehicleRepository();
    const before = getLiveFleetOperationalStatusCounts();
    const created = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "DASH-OPS-1",
      brand: "Mercedes-Benz",
      model: "E-Class",
      operationalStatus: "unavailable",
    });

    const after = getLiveFleetOperationalStatusCounts();
    assert.equal(after.total, before.total + 1);
    assert.equal(after.unavailable, before.unavailable + 1);
    assert.equal(after.notOperational, before.notOperational + 1);

    await repo.delete(created.id);
    assert.deepEqual(getLiveFleetOperationalStatusCounts(), before);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeFleetOperationalStatusCounts,
  matchesVehicleOperationalStatusFilter,
  VEHICLE_OPERATIONAL_STATUSES,
} from "./operational-status.ts";
import {
  createEmptyVehicleForm,
  vehicleToFormData,
  vehicleToListItem,
} from "./repository.ts";
import { getVehicleRepository, getVehicleStore } from "./service.ts";
import { getLiveFleetOperationalStatusCounts } from "../fleet-live-data.ts";

describe("Phase 3 Step 3 — status filter + live dashboard KPIs", () => {
  it("status filter returns only matching vehicles", async () => {
    const repo = getVehicleRepository();
    const created = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "FLT-INM-1",
      brand: "Mercedes-Benz",
      model: "S-Class",
      operationalStatus: "in_maintenance",
    });

    const filtered = await repo.list({
      operationalStatus: "in_maintenance",
    });
    assert.ok(filtered.every((v) => v.operationalStatus === "in_maintenance"));
    assert.ok(filtered.some((v) => v.id === created.id));

    const availableOnly = await repo.list({ operationalStatus: "available" });
    assert.ok(availableOnly.every((v) => v.operationalStatus === "available"));
    assert.equal(
      availableOnly.some((v) => v.id === created.id),
      false
    );

    await repo.delete(created.id);
  });

  it("status filter composes with search and brand filters", async () => {
    const repo = getVehicleRepository();
    const a = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "FLT-CMP-A",
      brand: "Mercedes-Benz",
      model: "E-Class",
      operationalStatus: "in_service",
    });
    const b = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "FLT-CMP-B",
      brand: "BMW",
      model: "7 Series",
      operationalStatus: "in_service",
    });
    const c = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "FLT-CMP-C",
      brand: "Mercedes-Benz",
      model: "V-Class",
      operationalStatus: "available",
    });

    const composed = await repo.list({
      brand: "Mercedes-Benz",
      search: "FLT-CMP",
      operationalStatus: "in_service",
    });
    assert.equal(composed.length, 1);
    assert.equal(composed[0].id, a.id);

    assert.equal(
      matchesVehicleOperationalStatusFilter("in_service", "all"),
      true
    );
    assert.equal(
      matchesVehicleOperationalStatusFilter("in_service", ""),
      true
    );

    await repo.delete(a.id);
    await repo.delete(b.id);
    await repo.delete(c.id);
  });

  it("Dashboard status counts derive from vehicle operationalStatus", () => {
    const store = getVehicleStore();
    const expected = computeFleetOperationalStatusCounts(store);
    const live = getLiveFleetOperationalStatusCounts();

    assert.deepEqual(live, expected);
    assert.equal(live.total, store.length);
    assert.equal(
      live.available +
        live.in_service +
        live.in_maintenance +
        live.out_of_service +
        live.unavailable,
      live.total
    );
    assert.equal(live.notOperational, live.out_of_service + live.unavailable);

    // Seed defaults: all available
    assert.equal(live.available, store.length);
    assert.equal(live.in_service, 0);
    assert.equal(live.in_maintenance, 0);
  });

  it("changing a vehicle status updates derived Dashboard counts", async () => {
    const repo = getVehicleRepository();
    const before = getLiveFleetOperationalStatusCounts();
    const vehicle = await repo.getById("v-002");
    assert.ok(vehicle);
    assert.equal(vehicle.operationalStatus, "available");

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "out_of_service",
    });

    const after = getLiveFleetOperationalStatusCounts();
    assert.equal(after.total, before.total);
    assert.equal(after.available, before.available - 1);
    assert.equal(after.out_of_service, before.out_of_service + 1);
    assert.equal(after.notOperational, before.notOperational + 1);

    // Mapping sanity: list item reflects same SSOT
    const listItem = vehicleToListItem(
      (await repo.getById(vehicle.id))
    );
    assert.equal(listItem.operationalStatus, "out_of_service");

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "available",
    });
    const restored = getLiveFleetOperationalStatusCounts();
    assert.deepEqual(restored, before);
  });

  it("filter options and KPI keys use the same canonical status values", () => {
    const values = VEHICLE_OPERATIONAL_STATUSES.map((s) => s.value).sort();
    assert.deepEqual(values, [
      "available",
      "in_maintenance",
      "in_service",
      "out_of_service",
      "unavailable",
    ].sort());

    const counts = computeFleetOperationalStatusCounts([
      { operationalStatus: "available" },
      { operationalStatus: "in_service" },
      { operationalStatus: "in_maintenance" },
      { operationalStatus: "out_of_service" },
      { operationalStatus: "unavailable" },
    ]);
    for (const value of values) {
      assert.equal(counts[value], 1);
    }
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeFleetOperationalStatusCounts } from "./operational-status.ts";
import { getLiveFleetOperationalStatusCounts } from "../fleet-live-data.ts";
import {
  createEmptyVehicleForm,
  vehicleToFormData,
} from "./repository.ts";
import {
  getVehicleRepository,
  getVehicleStoreVersion,
  subscribeVehicleStore,
} from "./service.ts";

describe("Phase 3 Step 5 — vehicle store reactivity", () => {
  it("notifies subscribers and bumps version on operationalStatus update", async () => {
    const repo = getVehicleRepository();
    const vehicle = await repo.getById("v-001");
    assert.ok(vehicle);

    let notifications = 0;
    const unsubscribe = subscribeVehicleStore(() => {
      notifications += 1;
    });
    const versionBefore = getVehicleStoreVersion();

    const beforeCounts = getLiveFleetOperationalStatusCounts();

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "in_maintenance",
    });

    assert.equal(getVehicleStoreVersion(), versionBefore + 1);
    assert.equal(notifications, 1);
    const midCounts = getLiveFleetOperationalStatusCounts();
    assert.equal(midCounts.in_maintenance, beforeCounts.in_maintenance + 1);
    assert.equal(midCounts.available, beforeCounts.available - 1);

    unsubscribe();
    const notificationsAfterUnsub = notifications;
    const versionAfterUnsub = getVehicleStoreVersion();

    await repo.update(vehicle.id, {
      ...vehicleToFormData(vehicle),
      operationalStatus: "available",
    });

    assert.equal(getVehicleStoreVersion(), versionAfterUnsub + 1);
    assert.equal(
      notifications,
      notificationsAfterUnsub,
      "unsubscribed listeners must not receive further commits"
    );
    assert.deepEqual(getLiveFleetOperationalStatusCounts(), beforeCounts);
  });

  it("notifies on create and delete so fleet KPI totals stay consistent", async () => {
    const repo = getVehicleRepository();
    const before = getLiveFleetOperationalStatusCounts();
    let notifications = 0;
    const unsubscribe = subscribeVehicleStore(() => {
      notifications += 1;
    });

    const created = await repo.create({
      ...createEmptyVehicleForm(),
      licensePlate: "QA-STEP5-1",
      brand: "Mercedes-Benz",
      model: "S-Class",
      version: "Test",
      year: 2024,
      operationalStatus: "out_of_service",
    });

    assert.ok(notifications >= 1);
    const afterCreate = getLiveFleetOperationalStatusCounts();
    assert.equal(afterCreate.total, before.total + 1);
    assert.equal(afterCreate.out_of_service, before.out_of_service + 1);

    const notificationsBeforeDelete = notifications;
    await repo.delete(created.id);
    assert.ok(notifications > notificationsBeforeDelete);
    assert.deepEqual(getLiveFleetOperationalStatusCounts(), before);

    unsubscribe();
  });

  it("filter option counts match computeFleetOperationalStatusCounts SSOT", async () => {
    const repo = getVehicleRepository();
    const list = await repo.list();
    const counts = computeFleetOperationalStatusCounts(list);
    const live = getLiveFleetOperationalStatusCounts();

    assert.deepEqual(counts, live);
    assert.equal(
      counts.available +
        counts.in_service +
        counts.in_maintenance +
        counts.out_of_service +
        counts.unavailable,
      counts.total
    );
  });
});

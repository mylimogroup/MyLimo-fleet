import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEmptyMaintenanceForm } from "./repository.ts";
import { MockMaintenanceRepository } from "./service.ts";
import {
  assignStableMaintenanceDeadlineIds,
  findDeadlinesLinkedToMaintenanceRecord,
  isDeadlineLinkedToMaintenanceRecord,
  isProtectedDocumentDeadline,
  removeDeadlinesForMaintenanceRecord,
  replaceMaintenanceGeneratedDeadlines,
  synchronizeMaintenanceDeadlines,
} from "./sync.ts";
import { getVehicleStore } from "../vehicles/service.ts";
import { computeAdministrativeDeadlines } from "../vehicles/deadlines.ts";
import { isDocumentDerivedDeadline } from "../vehicles/deadlines.ts";

function documentDeadlineSnapshot(vehicleId) {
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

function baseForm(overrides = {}) {
  return {
    ...createEmptyMaintenanceForm(),
    vehicleId: "v-001",
    category: "brakes",
    description: "Brake service sync test",
    workshop: "Test Workshop",
    completedDate: "2026-07-01",
    mileage: 51000,
    status: "completed",
    recurrence: {
      enabled: true,
      repeatEveryKm: 20000,
      repeatEveryMonths: null,
    },
    ...overrides,
  };
}

describe("maintenance ↔ deadline synchronization", () => {
  it("protects document-derived deadlines from link matching", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.ok(vehicle);
    const docDerived = computeAdministrativeDeadlines(vehicle).find(
      (d) => d.category === "ncc_license"
    );
    assert.ok(docDerived);
    assert.equal(isDocumentDerivedDeadline(docDerived), true);
    assert.equal(
      isDeadlineLinkedToMaintenanceRecord(docDerived, "m-anything", [
        docDerived.id,
      ]),
      false
    );
    assert.equal(isProtectedDocumentDeadline(docDerived), true);
  });

  it("create maintenance with next service creates linked deadline", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = documentDeadlineSnapshot("v-001");
    const beforeOil = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.filter((d) => d.category === "oil_change");

    const record = await repo.create(baseForm());
    assert.equal(record.generatedDeadlineIds.length, 1);

    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    const linked = findDeadlinesLinkedToMaintenanceRecord(
      vehicle.deadlines,
      record.id,
      record.generatedDeadlineIds
    );
    assert.equal(linked.length, 1);
    assert.equal(linked[0].id, record.generatedDeadlineIds[0]);
    assert.equal(linked[0].category, "brakes");
    assert.equal(linked[0].targetMileage, 71000);
    assert.equal(linked[0].dueDate, null);
    assert.equal(linked[0].sourceMaintenanceId, record.id);
    assert.equal(linked[0].sourceDocumentId, null);

    // Unrelated oil deadline preserved
    const afterOil = vehicle.deadlines.filter((d) => d.category === "oil_change");
    assert.deepEqual(
      afterOil.map((d) => d.id).sort(),
      beforeOil.map((d) => d.id).sort()
    );

    assert.deepEqual(documentDeadlineSnapshot("v-001"), beforeDocs);

    await repo.delete(record.id);
  });

  it("edit date updates the same deadline id", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = documentDeadlineSnapshot("v-001");
    const created = await repo.create(
      baseForm({
        recurrence: {
          enabled: true,
          repeatEveryKm: null,
          repeatEveryMonths: 12,
        },
      })
    );
    const deadlineId = created.generatedDeadlineIds[0];
    assert.ok(deadlineId);

    const updated = await repo.update(created.id, {
      recurrence: {
        enabled: true,
        repeatEveryKm: null,
        repeatEveryMonths: 6,
      },
      completedDate: "2026-08-01",
    });

    assert.deepEqual(updated.generatedDeadlineIds, [deadlineId]);
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    const deadline = vehicle.deadlines.find((d) => d.id === deadlineId);
    assert.ok(deadline);
    assert.equal(deadline.dueDate, "2027-02-01");
    assert.equal(deadline.targetMileage, null);
    assert.equal(
      vehicle.deadlines.filter((d) => d.sourceMaintenanceId === created.id)
        .length,
      1
    );
    assert.deepEqual(documentDeadlineSnapshot("v-001"), beforeDocs);

    await repo.delete(created.id);
  });

  it("edit mileage updates the same deadline id", async () => {
    const repo = new MockMaintenanceRepository();
    const created = await repo.create(baseForm());
    const deadlineId = created.generatedDeadlineIds[0];

    const updated = await repo.update(created.id, {
      mileage: 52000,
      recurrence: {
        enabled: true,
        repeatEveryKm: 10000,
        repeatEveryMonths: null,
      },
    });

    assert.deepEqual(updated.generatedDeadlineIds, [deadlineId]);
    const deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === deadlineId);
    assert.equal(deadline.targetMileage, 62000);
    assert.equal(deadline.dueDate, null);

    await repo.delete(created.id);
  });

  it("supports date ↔ mileage ↔ both trigger changes on the same deadline", async () => {
    const repo = new MockMaintenanceRepository();
    const created = await repo.create(
      baseForm({
        recurrence: {
          enabled: true,
          repeatEveryKm: null,
          repeatEveryMonths: 12,
        },
      })
    );
    const deadlineId = created.generatedDeadlineIds[0];

    await repo.update(created.id, {
      recurrence: {
        enabled: true,
        repeatEveryKm: 15000,
        repeatEveryMonths: null,
      },
    });
    let deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === deadlineId);
    assert.equal(deadline.dueDate, null);
    assert.equal(deadline.targetMileage, 66000);

    await repo.update(created.id, {
      recurrence: {
        enabled: true,
        repeatEveryKm: 10000,
        repeatEveryMonths: 6,
      },
      completedDate: "2026-07-01",
    });
    deadline = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.find((d) => d.id === deadlineId);
    assert.equal(deadline.dueDate, "2027-01-01");
    assert.equal(deadline.targetMileage, 61000);

    const linkedCount = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.filter((d) => d.sourceMaintenanceId === created.id).length;
    assert.equal(linkedCount, 1);

    await repo.delete(created.id);
  });

  it("removing next service removes the linked deadline", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = documentDeadlineSnapshot("v-001");
    const created = await repo.create(baseForm());
    const deadlineId = created.generatedDeadlineIds[0];

    const updated = await repo.update(created.id, {
      recurrence: {
        enabled: false,
        repeatEveryKm: null,
        repeatEveryMonths: null,
      },
    });
    assert.deepEqual(updated.generatedDeadlineIds, []);
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.equal(
      vehicle.deadlines.some((d) => d.id === deadlineId),
      false
    );
    assert.equal(
      vehicle.deadlines.some((d) => d.sourceMaintenanceId === created.id),
      false
    );
    assert.deepEqual(documentDeadlineSnapshot("v-001"), beforeDocs);

    await repo.delete(created.id);
  });

  it("delete maintenance removes linked deadline and preserves unrelated + documents", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = documentDeadlineSnapshot("v-001");
    const oilBefore = getVehicleStore()
      .find((v) => v.id === "v-001")
      .deadlines.filter((d) => d.category === "oil_change")
      .map((d) => d.id)
      .sort();

    const created = await repo.create(baseForm());
    const deadlineId = created.generatedDeadlineIds[0];

    await repo.delete(created.id);

    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    assert.equal(
      vehicle.deadlines.some((d) => d.id === deadlineId),
      false
    );
    assert.deepEqual(
      vehicle.deadlines
        .filter((d) => d.category === "oil_change")
        .map((d) => d.id)
        .sort(),
      oilBefore
    );
    assert.deepEqual(documentDeadlineSnapshot("v-001"), beforeDocs);
  });

  it("repeated synchronization does not create duplicates", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    const form = baseForm({
      category: "battery",
      recurrence: {
        enabled: true,
        repeatEveryKm: 50000,
        repeatEveryMonths: null,
      },
    });
    const record = {
      id: "sync-repeat-1",
      generatedDeadlineIds: [],
      status: "completed",
    };

    const first = synchronizeMaintenanceDeadlines(
      vehicle.deadlines,
      record,
      form
    );
    assert.equal(first.generatedDeadlineIds.length, 1);

    const second = synchronizeMaintenanceDeadlines(
      first.deadlines,
      { ...record, generatedDeadlineIds: first.generatedDeadlineIds },
      form
    );
    assert.deepEqual(second.generatedDeadlineIds, first.generatedDeadlineIds);
    assert.equal(
      second.deadlines.filter((d) => d.sourceMaintenanceId === record.id)
        .length,
      1
    );
    assert.equal(
      second.deadlines.filter((d) => d.category === "battery").length,
      1
    );
  });

  it("stable id assignment reuses previous deadline ids by category", () => {
    const previous = [
      {
        id: "keep-me",
        category: "brakes",
        label: "Freni",
        dueDate: null,
        targetMileage: 1,
        notes: "",
        sourceMaintenanceId: "r1",
        sourceDocumentId: null,
        createdAt: "2020-01-01T00:00:00Z",
        updatedAt: "2020-01-01T00:00:00Z",
      },
    ];
    const built = [
      {
        id: "new-id",
        category: "brakes",
        label: "Freni",
        dueDate: "2027-01-01",
        targetMileage: null,
        notes: "",
        sourceMaintenanceId: "r1",
        sourceDocumentId: null,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ];
    const stable = assignStableMaintenanceDeadlineIds(built, previous);
    assert.equal(stable[0].id, "keep-me");
    assert.equal(stable[0].createdAt, "2020-01-01T00:00:00Z");
    assert.equal(stable[0].dueDate, "2027-01-01");
  });

  it("replace helper never drops Assicurazione/Bollo/Revisione/NCC document deadlines", () => {
    const vehicle = getVehicleStore().find((v) => v.id === "v-001");
    const before = vehicle.deadlines.filter(
      (d) => d.sourceDocumentId || isProtectedDocumentDeadline(d)
    );
    // Also include computed admin from documents present as docs, not stored —
    // stored array should not contain insurance etc. after Phase 1.
    assert.equal(
      vehicle.deadlines.filter((d) =>
        ["insurance", "road_tax", "vehicle_inspection", "ncc_license"].includes(
          d.category
        )
      ).length,
      0
    );

    const next = replaceMaintenanceGeneratedDeadlines(
      vehicle.deadlines,
      "temp-record",
      [],
      [
        {
          id: "tmp-brakes",
          category: "brakes",
          label: "Freni",
          dueDate: null,
          targetMileage: 99999,
          notes: "",
          sourceMaintenanceId: "temp-record",
          sourceDocumentId: null,
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ]
    );

    // Document-derived computed deadlines still resolve from documents.
    const admin = computeAdministrativeDeadlines({
      ...vehicle,
      deadlines: next,
    });
    assert.equal(admin.length, 4);
    assert.ok(admin.every((d) => d.sourceDocumentId));
    assert.ok(admin.some((d) => d.category === "insurance"));
    assert.ok(admin.some((d) => d.category === "road_tax"));
    assert.ok(admin.some((d) => d.category === "vehicle_inspection"));
    assert.ok(admin.some((d) => d.category === "ncc_license"));

    // Oil maintenance deadline from seed still present if not replaced.
    assert.ok(next.some((d) => d.id === "dl-001"));
    assert.equal(before.length, 0);
  });

  it("removeDeadlinesForMaintenanceRecord only removes linked rows", () => {
    const existing = [
      {
        id: "doc-ish",
        category: "insurance",
        label: "Assicurazione",
        dueDate: "2026-01-01",
        targetMileage: null,
        notes: "",
        sourceMaintenanceId: null,
        sourceDocumentId: "vd-001",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "linked",
        category: "brakes",
        label: "Freni",
        dueDate: null,
        targetMileage: 1,
        notes: "",
        sourceMaintenanceId: "m-x",
        sourceDocumentId: null,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "other",
        category: "oil_change",
        label: "Cambio olio",
        dueDate: null,
        targetMileage: 2,
        notes: "",
        sourceMaintenanceId: "m-other",
        sourceDocumentId: null,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ];

    const next = removeDeadlinesForMaintenanceRecord(existing, "m-x", [
      "linked",
    ]);
    assert.deepEqual(
      next.map((d) => d.id).sort(),
      ["doc-ish", "other"].sort()
    );
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEmptyMaintenanceForm } from "./repository.ts";
import { MockMaintenanceRepository } from "./service.ts";
import {
  MaintenanceValidationError,
  assertValidMaintenanceForm,
  isValidMaintenanceCategory,
  isValidMaintenanceStatus,
  validateMaintenanceForm,
} from "./validation.ts";
import { getVehicleStore } from "../vehicles/service.ts";
import { computeAdministrativeDeadlines } from "../vehicles/deadlines.ts";

function validCompleted(overrides = {}) {
  return {
    ...createEmptyMaintenanceForm(),
    vehicleId: "v-001",
    category: "oil_change",
    status: "completed",
    description: "Cambio olio",
    workshop: "  Mercedes Milano  ",
    notes: "  note  ",
    completedDate: "2026-07-01",
    mileage: 50000,
    labourCost: 100,
    totalCost: 250,
    recurrence: {
      enabled: false,
      repeatEveryKm: null,
      repeatEveryMonths: null,
    },
    ...overrides,
  };
}

describe("maintenance validation", () => {
  it("accepts a valid completed record and trims optional text", () => {
    const sanitized = assertValidMaintenanceForm(validCompleted());
    assert.equal(sanitized.workshop, "Mercedes Milano");
    assert.equal(sanitized.notes, "note");
    assert.equal(validateMaintenanceForm(validCompleted()), null);
  });

  it("requires a known maintenance category", () => {
    assert.equal(isValidMaintenanceCategory("oil_change"), true);
    assert.equal(isValidMaintenanceCategory("not_a_type"), false);
    assert.match(
      validateMaintenanceForm(
        validCompleted({ category: "insurance" })
      ) ?? "",
      /Tipo di manutenzione/
    );
  });

  it("requires a valid performed date for completed records", () => {
    assert.match(
      validateMaintenanceForm(validCompleted({ completedDate: "" })) ?? "",
      /Data di esecuzione/
    );
    assert.match(
      validateMaintenanceForm(
        validCompleted({ completedDate: "01/07/2026" })
      ) ?? "",
      /Data di esecuzione/
    );
    assert.match(
      validateMaintenanceForm(
        validCompleted({ completedDate: "2026-13-40" })
      ) ?? "",
      /Data di esecuzione/
    );
  });

  it("requires non-negative integer service mileage", () => {
    assert.match(
      validateMaintenanceForm(validCompleted({ mileage: "" })) ?? "",
      /chilometraggio/
    );
    assert.match(
      validateMaintenanceForm(validCompleted({ mileage: -1 })) ?? "",
      /chilometraggio/
    );
    assert.match(
      validateMaintenanceForm(validCompleted({ mileage: 12.5 })) ?? "",
      /chilometraggio/
    );
    assert.match(
      validateMaintenanceForm(validCompleted({ mileage: Number.NaN })) ?? "",
      /chilometraggio/
    );
    assert.equal(
      validateMaintenanceForm(validCompleted({ mileage: 0 })),
      null
    );
  });

  it("allows service mileage above current odometer (existing bump behavior)", () => {
    const current = getVehicleStore().find((v) => v.id === "v-001")
      ?.currentMileage;
    assert.ok(typeof current === "number");
    assert.equal(
      validateMaintenanceForm(
        validCompleted({ mileage: current + 5000 }),
        { currentMileage: current }
      ),
      null
    );
  });

  it("validates date / mileage / both recurrence and allows none", () => {
    assert.equal(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: false,
            repeatEveryKm: null,
            repeatEveryMonths: null,
          },
        })
      ),
      null
    );

    assert.match(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: true,
            repeatEveryKm: null,
            repeatEveryMonths: null,
          },
        })
      ) ?? "",
      /intervallo/
    );

    assert.match(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: true,
            repeatEveryKm: null,
            repeatEveryMonths: 0,
          },
        })
      ) ?? "",
      /mesi/
    );

    assert.match(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: true,
            repeatEveryKm: 0,
            repeatEveryMonths: null,
          },
        })
      ) ?? "",
      /chilometri/
    );

    assert.equal(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: true,
            repeatEveryKm: 15000,
            repeatEveryMonths: null,
          },
        })
      ),
      null
    );

    assert.equal(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: true,
            repeatEveryKm: null,
            repeatEveryMonths: 12,
          },
        })
      ),
      null
    );

    assert.equal(
      validateMaintenanceForm(
        validCompleted({
          recurrence: {
            enabled: true,
            repeatEveryKm: 10000,
            repeatEveryMonths: 6,
          },
        })
      ),
      null
    );
  });

  it("rejects negative costs and accepts zero", () => {
    assert.match(
      validateMaintenanceForm(validCompleted({ labourCost: -1 })) ?? "",
      /manodopera/
    );
    assert.match(
      validateMaintenanceForm(validCompleted({ totalCost: -0.01 })) ?? "",
      /totale/
    );
    assert.equal(
      validateMaintenanceForm(
        validCompleted({ labourCost: 0, totalCost: 0 })
      ),
      null
    );
  });

  it("validates status and cancelled domain rules", () => {
    assert.equal(isValidMaintenanceStatus("completed"), true);
    assert.equal(isValidMaintenanceStatus("cancelled"), true);
    assert.equal(isValidMaintenanceStatus("planned"), false);

    assert.match(
      validateMaintenanceForm(
        validCompleted({ status: "planned" })
      ) ?? "",
      /Stato/
    );

    assert.match(
      validateMaintenanceForm(
        validCompleted({
          status: "cancelled",
          recurrence: {
            enabled: true,
            repeatEveryKm: 10000,
            repeatEveryMonths: null,
          },
        })
      ) ?? "",
      /annullata/
    );

    assert.equal(
      validateMaintenanceForm(
        validCompleted({
          status: "cancelled",
          recurrence: {
            enabled: false,
            repeatEveryKm: null,
            repeatEveryMonths: null,
          },
        })
      ),
      null
    );
  });

  it("repository create rejects invalid data without writing", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeCount = (await repo.list()).length;
    await assert.rejects(
      () =>
        repo.create(
          validCompleted({
            completedDate: "not-a-date",
          })
        ),
      (error) =>
        error instanceof MaintenanceValidationError &&
        /Data di esecuzione/.test(error.message)
    );
    assert.equal((await repo.list()).length, beforeCount);
  });

  it("removing recurrence on update clears linked deadline via Step 2 sync", async () => {
    const repo = new MockMaintenanceRepository();
    const beforeDocs = computeAdministrativeDeadlines(
      getVehicleStore().find((v) => v.id === "v-001")
    )
      .map((d) => `${d.category}:${d.dueDate}`)
      .sort();

    const created = await repo.create(
      validCompleted({
        category: "brakes",
        description: "Validation sync",
        recurrence: {
          enabled: true,
          repeatEveryKm: 20000,
          repeatEveryMonths: null,
        },
      })
    );
    assert.equal(created.generatedDeadlineIds.length, 1);
    const deadlineId = created.generatedDeadlineIds[0];

    const updated = await repo.update(created.id, {
      recurrence: {
        enabled: false,
        repeatEveryKm: null,
        repeatEveryMonths: null,
      },
    });
    assert.deepEqual(updated.generatedDeadlineIds, []);
    assert.equal(
      getVehicleStore()
        .find((v) => v.id === "v-001")
        .deadlines.some((d) => d.id === deadlineId),
      false
    );

    const afterDocs = computeAdministrativeDeadlines(
      getVehicleStore().find((v) => v.id === "v-001")
    )
      .map((d) => `${d.category}:${d.dueDate}`)
      .sort();
    assert.deepEqual(afterDocs, beforeDocs);

    await repo.delete(created.id);
  });

  it("cancelling a record clears linked deadline", async () => {
    const repo = new MockMaintenanceRepository();
    const created = await repo.create(
      validCompleted({
        category: "battery",
        description: "Cancel test",
        recurrence: {
          enabled: true,
          repeatEveryKm: 30000,
          repeatEveryMonths: null,
        },
      })
    );
    const deadlineId = created.generatedDeadlineIds[0];

    const updated = await repo.update(created.id, {
      status: "cancelled",
      recurrence: {
        enabled: false,
        repeatEveryKm: null,
        repeatEveryMonths: null,
      },
    });
    assert.equal(updated.status, "cancelled");
    assert.deepEqual(updated.generatedDeadlineIds, []);
    assert.equal(
      getVehicleStore()
        .find((v) => v.id === "v-001")
        .deadlines.some((d) => d.id === deadlineId),
      false
    );

    await repo.delete(created.id);
  });
});

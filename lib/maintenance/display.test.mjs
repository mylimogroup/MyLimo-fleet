import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatNextDueDisplay,
  getMaintenanceDeadlineDisplayLabel,
  getMaintenanceStatusLabel,
  maintenanceValidationField,
} from "./display.ts";
import { MAINTENANCE_CATEGORIES } from "./constants.ts";

describe("maintenance display helpers", () => {
  it("localizes maintenance deadline labels from category (not stored English text)", () => {
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "tire_rotation",
        label: "Tire Rotation",
      }),
      "Inversione pneumatici"
    );
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "oil_change",
        label: "Oil Change",
      }),
      "Cambio olio"
    );
    assert.equal(
      getMaintenanceDeadlineDisplayLabel({
        category: "custom",
        label: "Controllo personalizzato",
      }),
      "Controllo personalizzato"
    );

    const byValue = Object.fromEntries(
      MAINTENANCE_CATEGORIES.map((c) => [c.value, c.label])
    );
    assert.deepEqual(
      [
        byValue.scheduled_service,
        byValue.oil_change,
        byValue.automatic_transmission_service,
        byValue.tire_rotation,
        byValue.tire_replacement,
        byValue.brakes,
        byValue.battery,
        byValue.air_conditioning,
        byValue.mechanical_repair,
        byValue.bodywork,
        byValue.other,
      ],
      [
        "Tagliando",
        "Cambio olio",
        "Tagliando cambio automatico",
        "Inversione pneumatici",
        "Sostituzione pneumatici",
        "Freni",
        "Batteria",
        "Climatizzazione",
        "Riparazione",
        "Carrozzeria",
        "Altro",
      ]
    );

    for (const category of [
      "scheduled_service",
      "oil_change",
      "automatic_transmission_service",
      "tire_rotation",
      "tire_replacement",
      "brakes",
      "battery",
    ]) {
      assert.equal(
        getMaintenanceDeadlineDisplayLabel({
          category,
          label: "English Seed Label",
        }),
        byValue[category]
      );
    }
  });

  it("formats next due intelligently", () => {
    assert.equal(
      formatNextDueDisplay({
        nextDueDate: null,
        nextDueMileage: null,
        triggerType: "none",
      }),
      "Nessuna"
    );
    const dateOnly = formatNextDueDisplay({
      nextDueDate: "2026-12-01",
      nextDueMileage: null,
      triggerType: "date",
    });
    assert.notEqual(dateOnly, "Nessuna");
    assert.match(dateOnly, /2026/);

    assert.equal(
      formatNextDueDisplay({
        nextDueDate: null,
        nextDueMileage: 120000,
        triggerType: "mileage",
      }),
      "120.000 km"
    );

    const both = formatNextDueDisplay({
      nextDueDate: "2026-12-01",
      nextDueMileage: 120000,
      triggerType: "both",
    });
    assert.match(both, /2026/);
    assert.match(both, /120\.000 km/);
  });

  it("exposes Italian status labels", () => {
    assert.equal(getMaintenanceStatusLabel("completed"), "Completata");
    assert.equal(getMaintenanceStatusLabel("cancelled"), "Annullata");
  });

  it("maps validation messages to fields", () => {
    assert.equal(
      maintenanceValidationField("Seleziona un veicolo."),
      "vehicleId"
    );
    assert.equal(
      maintenanceValidationField("Il chilometraggio deve essere un numero intero maggiore o uguale a zero."),
      "mileage"
    );
    assert.equal(
      maintenanceValidationField(
        "L'intervallo in chilometri deve essere un numero intero maggiore di zero."
      ),
      "recurrence"
    );
  });
});

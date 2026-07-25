import type {
  MaintenanceCategory,
  MaintenanceFormData,
  MaintenanceStatus,
} from "@/lib/types";
import { MAINTENANCE_CATEGORIES } from "@/lib/maintenance/constants";
import { getRecurrenceTriggerType } from "@/lib/maintenance/domain";

const VALID_CATEGORIES = new Set(
  MAINTENANCE_CATEGORIES.map((category) => category.value)
);

const VALID_STATUSES = new Set<MaintenanceStatus>(["completed", "cancelled"]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class MaintenanceValidationError extends Error {
  readonly code = "MAINTENANCE_VALIDATION" as const;

  constructor(message: string) {
    super(message);
    this.name = "MaintenanceValidationError";
  }
}

export interface ValidateMaintenanceOptions {
  /** Current vehicle odometer when known (informational; bump-on-complete is allowed). */
  currentMileage?: number | null;
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

function addMonths(dateStr: string, months: number): string {
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + months);
  // Keep calendar-month semantics aligned with existing deadline helper.
  if (date.getUTCDate() < day) {
    date.setUTCDate(0);
  }
  return date.toISOString().slice(0, 10);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isPositiveInteger(value: unknown): value is number {
  return isNonNegativeInteger(value) && value > 0;
}

export function isValidMaintenanceCategory(
  value: unknown
): value is MaintenanceCategory {
  return (
    typeof value === "string" &&
    VALID_CATEGORIES.has(value as MaintenanceCategory)
  );
}

export function isValidMaintenanceStatus(
  value: unknown
): value is MaintenanceStatus {
  return (
    typeof value === "string" && VALID_STATUSES.has(value as MaintenanceStatus)
  );
}

/**
 * Sanitize optional text/cost fields after structural validation passes.
 * Does not coerce invalid dates/mileage/categories.
 */
export function sanitizeMaintenanceFormData(
  data: MaintenanceFormData
): MaintenanceFormData {
  const labourCost =
    data.labourCost === "" || data.labourCost === undefined
      ? ""
      : data.labourCost;
  const totalCost =
    data.totalCost === "" || data.totalCost === undefined
      ? ""
      : data.totalCost;

  return {
    ...data,
    description: data.description.trim(),
    workshop: data.workshop.trim(),
    notes: data.notes.trim(),
    labourCost,
    totalCost,
    recurrence: {
      ...data.recurrence,
      enabled: Boolean(data.recurrence?.enabled),
      repeatEveryKm: data.recurrence?.repeatEveryKm ?? null,
      repeatEveryMonths: data.recurrence?.repeatEveryMonths ?? null,
    },
    tireRotationReminder: {
      enabled: Boolean(data.tireRotationReminder?.enabled),
      intervalKm: data.tireRotationReminder?.intervalKm ?? 10000,
    },
  };
}

/**
 * Validate maintenance form data. Returns an Italian error message or null.
 * Rejects malformed values instead of silently normalizing them.
 */
export function validateMaintenanceForm(
  data: MaintenanceFormData,
  _options: ValidateMaintenanceOptions = {}
): string | null {
  if (!data.vehicleId || typeof data.vehicleId !== "string") {
    return "Seleziona un veicolo.";
  }

  if (!isValidMaintenanceCategory(data.category)) {
    return "Tipo di manutenzione non valido.";
  }

  if (!isValidMaintenanceStatus(data.status)) {
    return "Stato manutenzione non valido.";
  }

  // Cancelled: voided log — no future schedule; keep identity fields only.
  if (data.status === "cancelled") {
    if (data.recurrence?.enabled) {
      return "Una manutenzione annullata non può avere una prossima scadenza.";
    }
    if (data.tireRotationReminder?.enabled) {
      return "Una manutenzione annullata non può pianificare l'inversione pneumatici.";
    }
    if (data.completedDate) {
      if (typeof data.completedDate !== "string" || !isValidIsoDate(data.completedDate)) {
        return "Data di esecuzione non valida.";
      }
    }
    if (data.mileage !== "" && data.mileage !== undefined) {
      if (!isNonNegativeInteger(data.mileage)) {
        return "Il chilometraggio deve essere un numero intero maggiore o uguale a zero.";
      }
    }
    return validateOptionalCosts(data);
  }

  // Completed records require a full, valid performance snapshot.
  if (typeof data.description !== "string" || !data.description.trim()) {
    return "La descrizione è obbligatoria.";
  }

  if (typeof data.completedDate !== "string" || !isValidIsoDate(data.completedDate)) {
    return "Data di esecuzione non valida.";
  }

  if (data.mileage === "" || data.mileage === undefined || data.mileage === null) {
    return "Il chilometraggio a intervento è obbligatorio.";
  }
  if (!isNonNegativeInteger(data.mileage)) {
    return "Il chilometraggio deve essere un numero intero maggiore o uguale a zero.";
  }

  // Existing architecture allows service km > current odometer and bumps mileage.
  // We therefore do not reject mileage above currentMileage.

  const recurrenceError = validateRecurrence(data);
  if (recurrenceError) return recurrenceError;

  if (data.category === "tire_replacement" && data.tireRotationReminder?.enabled) {
    if (!isPositiveInteger(data.tireRotationReminder.intervalKm)) {
      return "Intervallo inversione pneumatici non valido.";
    }
    if (!data.tireDetails) {
      return "Dettagli pneumatici obbligatori per pianificare l'inversione.";
    }
    if (!isNonNegativeInteger(data.tireDetails.installationMileage)) {
      return "Chilometraggio installazione pneumatici non valido.";
    }
    if (
      typeof data.tireDetails.installationDate !== "string" ||
      !isValidIsoDate(data.tireDetails.installationDate)
    ) {
      return "Data installazione pneumatici non valida.";
    }
  }

  return validateOptionalCosts(data);
}

function validateOptionalCosts(data: MaintenanceFormData): string | null {
  if (data.labourCost !== "" && data.labourCost !== undefined) {
    if (!isNonNegativeFiniteNumber(data.labourCost)) {
      return "Il costo manodopera non può essere negativo.";
    }
  }
  if (data.totalCost !== "" && data.totalCost !== undefined) {
    if (!isNonNegativeFiniteNumber(data.totalCost)) {
      return "Il costo totale non può essere negativo.";
    }
  }
  return null;
}

function validateRecurrence(data: MaintenanceFormData): string | null {
  const recurrence = data.recurrence;
  if (!recurrence || !recurrence.enabled) {
    return null;
  }

  const trigger = getRecurrenceTriggerType(recurrence);
  if (trigger === "none") {
    return "Imposta un intervallo in mesi e/o chilometri per la prossima scadenza.";
  }

  const mileage =
    typeof data.mileage === "number" ? data.mileage : null;
  if (mileage === null) {
    return "Il chilometraggio a intervento è obbligatorio.";
  }

  if (trigger === "date" || trigger === "both") {
    if (!isPositiveInteger(recurrence.repeatEveryMonths)) {
      return "L'intervallo in mesi deve essere un numero intero maggiore di zero.";
    }
    const nextDueDate = addMonths(
      data.completedDate,
      recurrence.repeatEveryMonths
    );
    if (!(nextDueDate > data.completedDate)) {
      return "La prossima data di scadenza deve essere successiva alla data di esecuzione.";
    }
  } else if (
    recurrence.repeatEveryMonths !== null &&
    recurrence.repeatEveryMonths !== undefined
  ) {
    // Date not selected: months must be absent or we treat unexpected values as invalid.
    if (recurrence.repeatEveryMonths !== null) {
      // allow null only; if somehow 0 or negative, reject
      if (
        typeof recurrence.repeatEveryMonths === "number" &&
        recurrence.repeatEveryMonths <= 0
      ) {
        return "L'intervallo in mesi deve essere un numero intero maggiore di zero.";
      }
    }
  }

  if (trigger === "mileage" || trigger === "both") {
    if (!isPositiveInteger(recurrence.repeatEveryKm)) {
      return "L'intervallo in chilometri deve essere un numero intero maggiore di zero.";
    }
    const nextDueMileage = mileage + recurrence.repeatEveryKm;
    if (!(nextDueMileage > mileage)) {
      return "Il prossimo chilometraggio di scadenza deve essere maggiore del chilometraggio a intervento.";
    }
  } else if (
    recurrence.repeatEveryKm !== null &&
    typeof recurrence.repeatEveryKm === "number" &&
    recurrence.repeatEveryKm <= 0
  ) {
    return "L'intervallo in chilometri deve essere un numero intero maggiore di zero.";
  }

  return null;
}

export function assertValidMaintenanceForm(
  data: MaintenanceFormData,
  options?: ValidateMaintenanceOptions
): MaintenanceFormData {
  const error = validateMaintenanceForm(data, options);
  if (error) {
    throw new MaintenanceValidationError(error);
  }
  return sanitizeMaintenanceFormData(data);
}

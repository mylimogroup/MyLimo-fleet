import type {
  MaintenanceRecord,
  MaintenanceRecurrence,
  MaintenanceStatus,
  MaintenanceTriggerType,
  Vehicle,
  VehicleDeadline,
  VehicleDeadlineCategory,
} from "@/lib/types";
import {
  getDeadlineTriggerType,
  isDocumentDrivenDeadlineCategory,
  maintenanceCategoryToDeadlineCategory,
} from "@/lib/vehicles/deadlines";
import { MAINTENANCE_STATUS_LABELS } from "@/lib/maintenance/constants";

/**
 * Recurrence → trigger type used for next-due scheduling.
 * Supports date, mileage, or both (Phase 2 requirement).
 */
export function getRecurrenceTriggerType(
  recurrence: MaintenanceRecurrence | null | undefined
): MaintenanceTriggerType {
  if (!recurrence?.enabled) return "none";
  const hasKm =
    recurrence.repeatEveryKm !== null && recurrence.repeatEveryKm > 0;
  const hasMonths =
    recurrence.repeatEveryMonths !== null && recurrence.repeatEveryMonths > 0;
  if (hasKm && hasMonths) return "both";
  if (hasKm) return "mileage";
  if (hasMonths) return "date";
  return "none";
}

export function getMaintenanceStatusLabel(status: MaintenanceStatus): string {
  return MAINTENANCE_STATUS_LABELS[status];
}

/**
 * Deadline categories that may be created/updated by maintenance.
 * Document-driven compliance categories are never included.
 */
export function isMaintenanceManagedDeadlineCategory(
  category: VehicleDeadlineCategory
): boolean {
  return !isDocumentDrivenDeadlineCategory(category);
}

/**
 * Guard: maintenance must never write Phase 1 document-derived categories.
 */
export function assertMaintenanceDeadlineCategoryAllowed(
  category: VehicleDeadlineCategory
): void {
  if (isDocumentDrivenDeadlineCategory(category)) {
    throw new Error(
      `Maintenance cannot create or manage document-derived deadline category "${category}"`
    );
  }
}

/**
 * Maps a maintenance category to its deadline category and asserts it is
 * not a Phase 1 compliance category.
 */
export function maintenanceCategoryToManagedDeadlineCategory(
  category: MaintenanceRecord["category"]
): VehicleDeadlineCategory {
  const deadlineCategory = maintenanceCategoryToDeadlineCategory(category);
  assertMaintenanceDeadlineCategoryAllowed(deadlineCategory);
  return deadlineCategory;
}

/**
 * Resolve the open follow-up deadline for a maintenance record.
 * Prefers generatedDeadlineIds, then sourceMaintenanceId match.
 * Ignores document-derived deadlines (sourceDocumentId set).
 */
export function resolveOpenMaintenanceDeadline(
  vehicle: Vehicle | null | undefined,
  record: Pick<MaintenanceRecord, "id" | "generatedDeadlineIds" | "status">
): VehicleDeadline | null {
  if (!vehicle || record.status === "cancelled") return null;

  const byGeneratedId = vehicle.deadlines.find(
    (deadline) =>
      record.generatedDeadlineIds.includes(deadline.id) &&
      !deadline.sourceDocumentId &&
      isMaintenanceManagedDeadlineCategory(deadline.category)
  );
  if (byGeneratedId) return byGeneratedId;

  const bySource = vehicle.deadlines.find(
    (deadline) =>
      deadline.sourceMaintenanceId === record.id &&
      !deadline.sourceDocumentId &&
      isMaintenanceManagedDeadlineCategory(deadline.category)
  );
  return bySource ?? null;
}

export function resolveNextDueFromDeadline(deadline: VehicleDeadline | null): {
  openDeadlineId: string | null;
  nextDueDate: string | null;
  nextDueMileage: number | null;
  triggerType: MaintenanceTriggerType;
} {
  if (!deadline) {
    return {
      openDeadlineId: null,
      nextDueDate: null,
      nextDueMileage: null,
      triggerType: "none",
    };
  }

  return {
    openDeadlineId: deadline.id,
    nextDueDate: deadline.dueDate,
    nextDueMileage: deadline.targetMileage,
    triggerType: getDeadlineTriggerType(
      deadline.dueDate,
      deadline.targetMileage
    ),
  };
}

/**
 * One open maintenance deadline per managed category per vehicle.
 * Used by Step 2 sync; available here as the domain invariant.
 */
export function findOpenDeadlineForCategory(
  vehicle: Vehicle,
  category: VehicleDeadlineCategory
): VehicleDeadline | null {
  if (!isMaintenanceManagedDeadlineCategory(category)) return null;
  return (
    vehicle.deadlines.find(
      (deadline) =>
        deadline.category === category && !deadline.sourceDocumentId
    ) ?? null
  );
}

export function filterMaintenanceManagedDeadlines(
  deadlines: VehicleDeadline[]
): VehicleDeadline[] {
  return deadlines.filter(
    (deadline) =>
      isMaintenanceManagedDeadlineCategory(deadline.category) &&
      !deadline.sourceDocumentId
  );
}

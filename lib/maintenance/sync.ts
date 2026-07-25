import type {
  MaintenanceFormData,
  MaintenanceRecord,
  VehicleDeadline,
  VehicleDeadlineCategory,
} from "@/lib/types";
import {
  buildDeadlinesFromMaintenance,
  isDocumentDrivenDeadlineCategory,
} from "@/lib/vehicles/deadlines";
import { isMaintenanceManagedDeadlineCategory } from "@/lib/maintenance/domain";

/**
 * Phase 1 protection: document-derived deadlines must never be mutated
 * by maintenance synchronization.
 */
export function isProtectedDocumentDeadline(
  deadline: VehicleDeadline
): boolean {
  return (
    Boolean(deadline.sourceDocumentId) ||
    isDocumentDrivenDeadlineCategory(deadline.category)
  );
}

/**
 * Stable link: generatedDeadlineIds and/or sourceMaintenanceId.
 * Never matches document-derived rows.
 */
export function isDeadlineLinkedToMaintenanceRecord(
  deadline: VehicleDeadline,
  recordId: string,
  generatedDeadlineIds: string[] = []
): boolean {
  if (isProtectedDocumentDeadline(deadline)) return false;
  if (!isMaintenanceManagedDeadlineCategory(deadline.category)) return false;
  if (generatedDeadlineIds.includes(deadline.id)) return true;
  return deadline.sourceMaintenanceId === recordId;
}

export function findDeadlinesLinkedToMaintenanceRecord(
  deadlines: VehicleDeadline[],
  recordId: string,
  generatedDeadlineIds: string[] = []
): VehicleDeadline[] {
  return deadlines.filter((deadline) =>
    isDeadlineLinkedToMaintenanceRecord(
      deadline,
      recordId,
      generatedDeadlineIds
    )
  );
}

/**
 * Reuse previous deadline IDs by category so edits update the same rows
 * instead of creating duplicates.
 */
export function assignStableMaintenanceDeadlineIds(
  built: VehicleDeadline[],
  previousLinked: VehicleDeadline[]
): VehicleDeadline[] {
  const pool = [...previousLinked];
  return built.map((deadline) => {
    const index = pool.findIndex((prev) => prev.category === deadline.category);
    if (index === -1) return deadline;
    const [previous] = pool.splice(index, 1);
    return {
      ...deadline,
      id: previous.id,
      createdAt: previous.createdAt,
      sourceMaintenanceId: deadline.sourceMaintenanceId,
      sourceDocumentId: null,
    };
  });
}

/**
 * Replace linked + same-category open maintenance deadlines with `next`,
 * while always preserving document-derived deadlines.
 */
export function replaceMaintenanceGeneratedDeadlines(
  existing: VehicleDeadline[],
  recordId: string,
  previousGeneratedIds: string[],
  nextDeadlines: VehicleDeadline[]
): VehicleDeadline[] {
  for (const deadline of nextDeadlines) {
    if (isProtectedDocumentDeadline(deadline)) {
      throw new Error(
        `Maintenance sync refused protected deadline category "${deadline.category}"`
      );
    }
    if (deadline.sourceDocumentId) {
      throw new Error("Maintenance sync cannot set sourceDocumentId");
    }
  }

  const categoriesToReplace = new Set<VehicleDeadlineCategory>(
    nextDeadlines.map((deadline) => deadline.category)
  );

  const preserved = existing.filter((deadline) => {
    if (isProtectedDocumentDeadline(deadline)) return true;

    if (
      isDeadlineLinkedToMaintenanceRecord(
        deadline,
        recordId,
        previousGeneratedIds
      )
    ) {
      return false;
    }

    // One open maintenance deadline per category (no duplicates).
    if (
      categoriesToReplace.has(deadline.category) &&
      isMaintenanceManagedDeadlineCategory(deadline.category)
    ) {
      return false;
    }

    return true;
  });

  return [...nextDeadlines, ...preserved];
}

/**
 * Build the next deadline set for a maintenance record and merge into
 * the vehicle deadline list without duplicates or document collisions.
 */
export function synchronizeMaintenanceDeadlines(
  existing: VehicleDeadline[],
  record: Pick<MaintenanceRecord, "id" | "generatedDeadlineIds" | "status">,
  formData: MaintenanceFormData
): { deadlines: VehicleDeadline[]; generatedDeadlineIds: string[] } {
  const previousLinked = findDeadlinesLinkedToMaintenanceRecord(
    existing,
    record.id,
    record.generatedDeadlineIds
  );

  const built = buildDeadlinesFromMaintenance(formData, record.id);
  const nextDeadlines = assignStableMaintenanceDeadlineIds(
    built,
    previousLinked
  );

  const deadlines = replaceMaintenanceGeneratedDeadlines(
    existing,
    record.id,
    record.generatedDeadlineIds,
    nextDeadlines
  );

  return {
    deadlines,
    generatedDeadlineIds: nextDeadlines.map((deadline) => deadline.id),
  };
}

/**
 * Delete path: drop only deadlines linked to this maintenance record.
 */
export function removeDeadlinesForMaintenanceRecord(
  existing: VehicleDeadline[],
  recordId: string,
  generatedDeadlineIds: string[] = []
): VehicleDeadline[] {
  return existing.filter(
    (deadline) =>
      !isDeadlineLinkedToMaintenanceRecord(
        deadline,
        recordId,
        generatedDeadlineIds
      )
  );
}

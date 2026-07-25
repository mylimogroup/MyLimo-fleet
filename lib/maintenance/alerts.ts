import type { ComputedDeadline, MaintenanceAlert, Vehicle } from "@/lib/types";
import { getMaintenanceDeadlineDisplayLabel } from "@/lib/maintenance/display";
import {
  computeAllDeadlines,
  DEADLINE_CATEGORY_LABELS,
  getDeadlineSourceKind,
} from "@/lib/vehicles/deadlines";

/**
 * Step 6: deadlines that belong in maintenance alerts/KPIs.
 * Excludes document/compliance ownership (sourceDocumentId / document-driven).
 * Includes maintenance-derived and truly manual non-document deadlines.
 */
export function isMaintenanceConcernDeadline(
  deadline: Pick<
    ComputedDeadline,
    "sourceDocumentId" | "sourceMaintenanceId" | "category" | "isAdministrative"
  >
): boolean {
  return getDeadlineSourceKind(deadline) !== "document";
}

function alertTypeFromCategory(
  category: string
): MaintenanceAlert["type"] {
  if (category === "insurance") return "insurance";
  if (category === "road_tax") return "road_tax";
  if (category === "vehicle_inspection") return "vehicle_inspection";
  if (category === "ncc_license") return "ncc_license";
  return "maintenance";
}

function deadlineAlertLabel(deadline: ComputedDeadline): string {
  const source = getDeadlineSourceKind(deadline);
  if (source === "document") return deadline.label;
  return getMaintenanceDeadlineDisplayLabel(deadline);
}

function buildAlertMessage(deadline: ComputedDeadline): string {
  const label = deadlineAlertLabel(deadline);
  const parts: string[] = [];
  if (deadline.daysRemaining !== null) {
    if (deadline.daysRemaining <= 0) {
      parts.push("data scaduta");
    } else {
      parts.push(`${deadline.daysRemaining} giorni rimanenti`);
    }
  }
  if (deadline.remainingKm !== null) {
    if (deadline.remainingKm <= 0) {
      parts.push("chilometraggio raggiunto");
    } else {
      parts.push(
        `${deadline.remainingKm.toLocaleString("it-IT")} km rimanenti`
      );
    }
  }
  return parts.length > 0 ? `${label} — ${parts.join(", ")}` : label;
}

function toAlert(
  vehicle: Vehicle,
  deadline: ComputedDeadline
): MaintenanceAlert {
  const label = deadlineAlertLabel(deadline);
  return {
    vehicleId: vehicle.id,
    licensePlate: vehicle.licensePlate,
    type: alertTypeFromCategory(deadline.category),
    label,
    message: buildAlertMessage(deadline),
    urgency: deadline.urgency,
    dueDate: deadline.dueDate ?? undefined,
    targetMileage: deadline.targetMileage ?? undefined,
    daysRemaining: deadline.daysRemaining ?? undefined,
    remainingKm: deadline.remainingKm ?? undefined,
  };
}

function collectAlerts(
  vehicleList: Vehicle[],
  predicate: (deadline: ComputedDeadline) => boolean
): MaintenanceAlert[] {
  const alerts: MaintenanceAlert[] = [];

  for (const vehicle of vehicleList) {
    const deadlines = computeAllDeadlines(vehicle).filter(
      (d) => d.urgency !== "normal" && predicate(d)
    );

    for (const deadline of deadlines) {
      alerts.push(toAlert(vehicle, deadline));
    }
  }

  return alerts;
}

/**
 * Maintenance UI alerts: exclude Assicurazione/Bollo/Revisione/NCC
 * and any other document-owned deadline.
 */
export function computeMaintenanceAlerts(
  vehicleList: Vehicle[]
): MaintenanceAlert[] {
  return collectAlerts(vehicleList, isMaintenanceConcernDeadline);
}

/**
 * Vehicle / dashboard-facing alerts: includes document compliance
 * and maintenance concerns (unchanged combined behavior).
 */
export function computeVehicleAlerts(
  vehicleList: Vehicle[]
): MaintenanceAlert[] {
  return collectAlerts(vehicleList, () => true);
}

/** Combined vehicle-level alerts (documents + maintenance). */
export function getAlertsForVehicle(vehicle: Vehicle): MaintenanceAlert[] {
  return computeVehicleAlerts([vehicle]);
}

/** Maintenance-only alerts for a single vehicle. */
export function getMaintenanceAlertsForVehicle(
  vehicle: Vehicle
): MaintenanceAlert[] {
  return computeMaintenanceAlerts([vehicle]);
}

export { DEADLINE_CATEGORY_LABELS };

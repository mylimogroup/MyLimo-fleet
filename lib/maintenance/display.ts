import type {
  DeadlineUrgency,
  MaintenanceListItem,
  MaintenanceStatus,
  MaintenanceTriggerType,
  VehicleDeadlineCategory,
} from "@/lib/types";
import { getMaintenanceStatusLabel as domainStatusLabel } from "@/lib/maintenance/domain";
import {
  formatDate,
  formatMileage,
  getCategoryLabel,
} from "@/lib/maintenance/utils";
import { deadlineCategoryToMaintenanceCategory } from "@/lib/vehicles/deadlines";

export function getMaintenanceStatusLabel(status: MaintenanceStatus): string {
  return domainStatusLabel(status);
}

/** Map Step 3 validation messages to form fields for inline UX. */
export function maintenanceValidationField(
  message: string
):
  | "vehicleId"
  | "category"
  | "status"
  | "description"
  | "completedDate"
  | "mileage"
  | "labourCost"
  | "totalCost"
  | "recurrence"
  | "general" {
  const m = message.toLowerCase();
  if (m.includes("veicolo")) return "vehicleId";
  if (m.includes("tipo di manutenzione")) return "category";
  if (m.includes("stato")) return "status";
  if (m.includes("descrizione")) return "description";
  if (
    m.includes("data di esecuzione") ||
    m.includes("data valida") ||
    m.includes("prossima data")
  ) {
    return "completedDate";
  }
  if (
    m.includes("intervallo") ||
    m.includes("ricorrenza") ||
    m.includes("prossima scadenza") ||
    m.includes("prossimo chilometraggio") ||
    m.includes("imposta un intervallo") ||
    m.includes("inversione pneumatici")
  ) {
    return "recurrence";
  }
  if (m.includes("chilometraggio")) return "mileage";
  if (m.includes("manodopera")) return "labourCost";
  if (m.includes("costo")) return "totalCost";
  return "general";
}

export function getMaintenanceUrgencyLabel(urgency: DeadlineUrgency): string {
  if (urgency === "overdue") return "Scaduta";
  if (urgency === "urgent") return "Urgente";
  if (urgency === "approaching") return "In avvicinamento";
  return "OK";
}

export function maintenanceStatusBadgeVariant(
  status: MaintenanceStatus
): "success" | "default" | "warning" | "danger" {
  if (status === "completed") return "success";
  return "default";
}

/** Intelligent next-due display for list/table rows. */
export function formatNextDueDisplay(
  item: Pick<
    MaintenanceListItem,
    "nextDueDate" | "nextDueMileage" | "triggerType"
  >
): string {
  const hasDate = Boolean(item.nextDueDate);
  const hasMileage = item.nextDueMileage !== null;

  if (!hasDate && !hasMileage) return "Nessuna";

  const parts: string[] = [];
  if (hasDate && item.nextDueDate) {
    parts.push(formatDate(item.nextDueDate));
  }
  if (hasMileage && item.nextDueMileage !== null) {
    parts.push(formatMileage(item.nextDueMileage));
  }

  if (item.triggerType === "date" && hasDate) {
    return parts[0] ?? "Nessuna";
  }
  if (item.triggerType === "mileage" && hasMileage) {
    return parts[parts.length - 1] ?? "Nessuna";
  }
  if (parts.length === 0) return "Nessuna";
  return parts.join(" · ");
}

export function recurrenceTriggerLabel(
  trigger: MaintenanceTriggerType
): string {
  if (trigger === "date") return "Data";
  if (trigger === "mileage") return "Chilometraggio";
  if (trigger === "both") return "Data + chilometraggio";
  return "Nessuna";
}

/**
 * Display label for a maintenance deadline in the Maintenance UI.
 * Resolves from category via MAINTENANCE_CATEGORIES (single source of truth)
 * so seed/stored English labels still render in Italian. Does not mutate data.
 */
export function getMaintenanceDeadlineDisplayLabel(deadline: {
  category: VehicleDeadlineCategory;
  label: string;
}): string {
  // Keep free-text custom labels as stored.
  if (deadline.category === "custom") return deadline.label;

  const maintenanceCategory = deadlineCategoryToMaintenanceCategory(
    deadline.category
  );
  if (maintenanceCategory) {
    return getCategoryLabel(maintenanceCategory);
  }

  return deadline.label;
}

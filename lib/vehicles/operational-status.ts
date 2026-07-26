import type { VehicleOperationalStatus } from "@/lib/types";

export interface FleetOperationalStatusCounts {
  total: number;
  available: number;
  in_service: number;
  in_maintenance: number;
  out_of_service: number;
  unavailable: number;
  /** out_of_service + unavailable */
  notOperational: number;
}

export type VehicleOperationalStatusBadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info";

/**
 * Canonical Italian labels for vehicle operational status.
 * Import from here — do not hardcode status strings in UI.
 */
export const VEHICLE_OPERATIONAL_STATUS_LABELS: Record<
  VehicleOperationalStatus,
  string
> = {
  available: "Disponibile",
  in_service: "In servizio",
  in_maintenance: "In manutenzione",
  out_of_service: "Fermo",
  unavailable: "Non disponibile",
};

/**
 * Badge tone metadata for UI presentation.
 * Kept next to labels so components do not invent a second mapping.
 */
export const VEHICLE_OPERATIONAL_STATUS_BADGE_VARIANTS: Record<
  VehicleOperationalStatus,
  VehicleOperationalStatusBadgeVariant
> = {
  available: "success",
  in_service: "info",
  in_maintenance: "warning",
  out_of_service: "danger",
  unavailable: "default",
};

export const VEHICLE_OPERATIONAL_STATUSES: {
  value: VehicleOperationalStatus;
  label: string;
  badgeVariant: VehicleOperationalStatusBadgeVariant;
}[] = (
  Object.keys(VEHICLE_OPERATIONAL_STATUS_LABELS) as VehicleOperationalStatus[]
).map((value) => ({
  value,
  label: VEHICLE_OPERATIONAL_STATUS_LABELS[value],
  badgeVariant: VEHICLE_OPERATIONAL_STATUS_BADGE_VARIANTS[value],
}));

/** Safe default for new and seeded vehicles without authoritative ops state. */
export const DEFAULT_VEHICLE_OPERATIONAL_STATUS: VehicleOperationalStatus =
  "available";

export function isVehicleOperationalStatus(
  value: unknown
): value is VehicleOperationalStatus {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(
      VEHICLE_OPERATIONAL_STATUS_LABELS,
      value
    )
  );
}

export function getVehicleOperationalStatusLabel(
  status: VehicleOperationalStatus
): string {
  return VEHICLE_OPERATIONAL_STATUS_LABELS[status];
}

export function getVehicleOperationalStatusBadgeVariant(
  status: VehicleOperationalStatus
): VehicleOperationalStatusBadgeVariant {
  return VEHICLE_OPERATIONAL_STATUS_BADGE_VARIANTS[status];
}

/**
 * Resolve a status for persistence. Invalid / missing values fall back to
 * the safe default — never inferred from maintenance, deadlines, or docs.
 */
export function resolveVehicleOperationalStatus(
  value: unknown
): VehicleOperationalStatus {
  if (isVehicleOperationalStatus(value)) return value;
  return DEFAULT_VEHICLE_OPERATIONAL_STATUS;
}

/** True when no status filter is active (all statuses). */
export function isAllVehicleOperationalStatusFilter(
  filter: unknown
): boolean {
  return (
    filter === undefined ||
    filter === null ||
    filter === "" ||
    filter === "all"
  );
}

/**
 * List filter predicate against persisted operationalStatus.
 * Does not infer status from maintenance, deadlines, or documents.
 */
export function matchesVehicleOperationalStatusFilter(
  status: VehicleOperationalStatus,
  filter?: VehicleOperationalStatus | "all" | "" | null
): boolean {
  if (isAllVehicleOperationalStatusFilter(filter)) return true;
  return status === filter;
}

/**
 * Derive fleet operational KPIs from vehicle records (SSOT).
 */
export function computeFleetOperationalStatusCounts(
  vehicles: ReadonlyArray<{ operationalStatus: VehicleOperationalStatus }>
): FleetOperationalStatusCounts {
  const counts: FleetOperationalStatusCounts = {
    total: vehicles.length,
    available: 0,
    in_service: 0,
    in_maintenance: 0,
    out_of_service: 0,
    unavailable: 0,
    notOperational: 0,
  };

  for (const vehicle of vehicles) {
    const status = resolveVehicleOperationalStatus(vehicle.operationalStatus);
    counts[status] += 1;
  }

  counts.notOperational = counts.out_of_service + counts.unavailable;
  return counts;
}

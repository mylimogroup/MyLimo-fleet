import type { MaintenanceCategory, MaintenanceStatus } from "@/lib/types";

/**
 * NCC fleet maintenance categories (Italian labels).
 * Values stay stable English keys for code / deadlines mapping.
 */
export const MAINTENANCE_CATEGORIES: {
  value: MaintenanceCategory;
  label: string;
}[] = [
  { value: "scheduled_service", label: "Tagliando" },
  { value: "oil_change", label: "Cambio olio" },
  {
    value: "automatic_transmission_service",
    label: "Tagliando cambio automatico",
  },
  { value: "tire_rotation", label: "Inversione pneumatici" },
  { value: "tire_replacement", label: "Sostituzione pneumatici" },
  { value: "brakes", label: "Freni" },
  { value: "battery", label: "Batteria" },
  { value: "air_conditioning", label: "Climatizzazione" },
  { value: "mechanical_repair", label: "Riparazione" },
  { value: "bodywork", label: "Carrozzeria" },
  { value: "other", label: "Altro" },
];

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  completed: "Completata",
  cancelled: "Annullata",
};

export const TIRE_ROTATION_INTERVALS = [
  { value: 10000, label: "10.000 km" },
  { value: 12000, label: "12.000 km" },
  { value: 15000, label: "15.000 km" },
] as const;

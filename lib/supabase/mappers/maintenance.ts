import type {
  MaintenanceCategory,
  MaintenanceRecord,
  MaintenanceRecurrence,
  MaintenanceStatus,
  TireDetails,
  TireType,
} from "@/lib/types";
import type { Json, Tables, TablesInsert } from "@/lib/supabase/database.types";
import { toNumberRequired } from "@/lib/supabase/mappers/vehicles";

type MaintenanceRow = Tables<"maintenance_records">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function mapTireDetails(value: Json | null): TireDetails | null {
  if (!isRecord(value)) return null;
  const installationMileage = toNumberRequired(value.installationMileage, 0);
  return {
    tireType: String(value.tireType ?? "summer") as TireType,
    brand: String(value.brand ?? ""),
    model: String(value.model ?? ""),
    size: String(value.size ?? ""),
    installationDate: String(value.installationDate ?? ""),
    installationMileage,
  };
}

export function mapRecurrence(value: Json | null): MaintenanceRecurrence | null {
  if (!isRecord(value)) return null;
  const enabled = Boolean(value.enabled);
  if (!enabled) return null;
  const repeatEveryKm =
    value.repeatEveryKm === null || value.repeatEveryKm === undefined
      ? null
      : toNumberRequired(value.repeatEveryKm, 0);
  const repeatEveryMonths =
    value.repeatEveryMonths === null || value.repeatEveryMonths === undefined
      ? null
      : toNumberRequired(value.repeatEveryMonths, 0);
  return {
    enabled: true,
    repeatEveryKm,
    repeatEveryMonths,
  };
}

export function mapMaintenanceRow(row: MaintenanceRow): MaintenanceRecord {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    category: row.category as MaintenanceCategory,
    status: row.status as MaintenanceStatus,
    description: row.description,
    workshop: row.workshop,
    completedDate: row.completed_date,
    mileage: row.mileage,
    labourCost: toNumberRequired(row.labour_cost, 0),
    totalCost: toNumberRequired(row.total_cost, 0),
    notes: row.notes,
    invoicePdfUrl: row.invoice_pdf_url,
    invoicePdfName: row.invoice_pdf_name,
    tireDetails: mapTireDetails(row.tire_details),
    recurrence: mapRecurrence(row.recurrence),
    generatedDeadlineIds: row.generated_deadline_ids ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function maintenanceToRow(
  record: MaintenanceRecord
): TablesInsert<"maintenance_records"> {
  return {
    id: record.id,
    vehicle_id: record.vehicleId,
    category: record.category,
    status: record.status,
    description: record.description,
    workshop: record.workshop,
    completed_date: record.completedDate,
    mileage: record.mileage,
    labour_cost: record.labourCost,
    total_cost: record.totalCost,
    notes: record.notes,
    invoice_pdf_url: record.invoicePdfUrl,
    invoice_pdf_name: record.invoicePdfName,
    tire_details: (record.tireDetails as Json | null) ?? null,
    recurrence: (record.recurrence as Json | null) ?? null,
    generated_deadline_ids: record.generatedDeadlineIds,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

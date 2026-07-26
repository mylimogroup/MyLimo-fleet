import type {
  Vehicle,
  VehicleCostEntry,
  VehicleDeadline,
  VehicleDocument,
  VehicleHistoryEntry,
  VehicleOperationalStatus,
} from "@/lib/types";
import type { Tables, TablesInsert } from "@/lib/supabase/database.types";
import { resolveVehicleOperationalStatus } from "@/lib/vehicles/operational-status";

type VehicleRow = Tables<"vehicles">;
type DocumentRow = Tables<"vehicle_documents">;
type CostRow = Tables<"vehicle_costs">;
type DeadlineRow = Tables<"vehicle_deadlines">;
type HistoryRow = Tables<"vehicle_history">;

export type VehicleAggregateRow = VehicleRow & {
  vehicle_documents?: DocumentRow[] | null;
  vehicle_costs?: CostRow[] | null;
  vehicle_deadlines?: DeadlineRow[] | null;
  vehicle_history?: HistoryRow[] | null;
};

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toNumberRequired(value: unknown, fallback = 0): number {
  return toNumber(value) ?? fallback;
}

export function mapDocumentRow(row: DocumentRow): VehicleDocument {
  return {
    id: row.id,
    category: row.category as VehicleDocument["category"],
    documentNumber: row.document_number,
    issueDate: row.issue_date,
    expirationDate: row.expiration_date,
    issuer: row.issuer,
    cost: toNumber(row.cost),
    notes: row.notes,
    pdfUrl: row.pdf_url,
    pdfName: row.pdf_name,
    fileStorageKey: row.file_storage_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCostRow(row: CostRow): VehicleCostEntry {
  const vatRateRaw = toNumber(row.vat_rate);
  return {
    id: row.id,
    date: row.date,
    category: row.category as VehicleCostEntry["category"],
    description: row.description,
    supplier: row.supplier,
    netAmount: toNumber(row.net_amount),
    vatAmount: toNumber(row.vat_amount),
    vatRate:
      vatRateRaw === null
        ? null
        : (vatRateRaw as VehicleCostEntry["vatRate"]),
    totalAmount: toNumberRequired(row.total_amount),
    mileage: toNumber(row.mileage),
    notes: row.notes,
    invoicePdfUrl: row.invoice_pdf_url,
    invoicePdfName: row.invoice_pdf_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapDeadlineRow(row: DeadlineRow): VehicleDeadline {
  return {
    id: row.id,
    category: row.category as VehicleDeadline["category"],
    label: row.label,
    dueDate: row.due_date,
    targetMileage: toNumber(row.target_mileage),
    notes: row.notes,
    sourceMaintenanceId: row.source_maintenance_id,
    sourceDocumentId: row.source_document_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapHistoryRow(row: HistoryRow): VehicleHistoryEntry {
  return {
    id: row.id,
    type: row.type as VehicleHistoryEntry["type"],
    description: row.description,
    timestamp: row.timestamp,
  };
}

export function mapVehicleAggregate(row: VehicleAggregateRow): Vehicle {
  const documents = (row.vehicle_documents ?? []).map(mapDocumentRow);
  const costs = (row.vehicle_costs ?? []).map(mapCostRow);
  const deadlines = (row.vehicle_deadlines ?? []).map(mapDeadlineRow);
  const history = (row.vehicle_history ?? [])
    .map(mapHistoryRow)
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

  return {
    id: row.id,
    licensePlate: row.license_plate,
    brand: row.brand,
    model: row.model,
    version: row.version,
    year: row.year,
    firstRegistrationDate: row.first_registration_date,
    vin: row.vin,
    currentMileage: row.current_mileage,
    lastMileageUpdateDate: row.last_mileage_update_date,
    notes: row.notes,
    purchaseDate: row.purchase_date,
    purchasePrice: toNumber(row.purchase_price),
    operationalStatus: resolveVehicleOperationalStatus(
      row.operational_status
    ) as VehicleOperationalStatus,
    documents,
    costs,
    deadlines,
    history,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function vehicleToRow(
  vehicle: Pick<
    Vehicle,
    | "id"
    | "licensePlate"
    | "brand"
    | "model"
    | "version"
    | "year"
    | "firstRegistrationDate"
    | "vin"
    | "currentMileage"
    | "lastMileageUpdateDate"
    | "notes"
    | "purchaseDate"
    | "purchasePrice"
    | "operationalStatus"
    | "createdAt"
    | "updatedAt"
  >
): TablesInsert<"vehicles"> {
  return {
    id: vehicle.id,
    license_plate: vehicle.licensePlate,
    brand: vehicle.brand,
    model: vehicle.model,
    version: vehicle.version,
    year: vehicle.year,
    first_registration_date: vehicle.firstRegistrationDate,
    vin: vehicle.vin,
    current_mileage: vehicle.currentMileage,
    last_mileage_update_date: vehicle.lastMileageUpdateDate,
    notes: vehicle.notes,
    purchase_date: vehicle.purchaseDate,
    purchase_price: vehicle.purchasePrice,
    operational_status: vehicle.operationalStatus,
    created_at: vehicle.createdAt,
    updated_at: vehicle.updatedAt,
  };
}

export function documentToRow(
  vehicleId: string,
  doc: VehicleDocument
): TablesInsert<"vehicle_documents"> {
  return {
    id: doc.id,
    vehicle_id: vehicleId,
    category: doc.category,
    document_number: doc.documentNumber,
    issue_date: doc.issueDate,
    expiration_date: doc.expirationDate,
    issuer: doc.issuer,
    cost: doc.cost,
    notes: doc.notes,
    pdf_url: doc.pdfUrl,
    pdf_name: doc.pdfName,
    file_storage_key: doc.fileStorageKey,
    created_at: doc.createdAt,
    updated_at: doc.updatedAt,
  };
}

export function costToRow(
  vehicleId: string,
  cost: VehicleCostEntry
): TablesInsert<"vehicle_costs"> {
  return {
    id: cost.id,
    vehicle_id: vehicleId,
    date: cost.date,
    category: cost.category,
    description: cost.description,
    supplier: cost.supplier,
    net_amount: cost.netAmount,
    vat_amount: cost.vatAmount,
    vat_rate: cost.vatRate ?? null,
    total_amount: cost.totalAmount,
    mileage: cost.mileage,
    notes: cost.notes,
    invoice_pdf_url: cost.invoicePdfUrl,
    invoice_pdf_name: cost.invoicePdfName,
    created_at: cost.createdAt,
    updated_at: cost.updatedAt,
  };
}

export function deadlineToRow(
  vehicleId: string,
  deadline: VehicleDeadline
): TablesInsert<"vehicle_deadlines"> {
  return {
    id: deadline.id,
    vehicle_id: vehicleId,
    category: deadline.category,
    label: deadline.label,
    due_date: deadline.dueDate,
    target_mileage: deadline.targetMileage,
    notes: deadline.notes,
    source_maintenance_id: deadline.sourceMaintenanceId,
    source_document_id: deadline.sourceDocumentId,
    created_at: deadline.createdAt,
    updated_at: deadline.updatedAt,
  };
}

export function historyToRow(
  vehicleId: string,
  entry: VehicleHistoryEntry
): TablesInsert<"vehicle_history"> {
  return {
    id: entry.id,
    vehicle_id: vehicleId,
    type: entry.type,
    description: entry.description,
    timestamp: entry.timestamp,
  };
}

export const VEHICLE_AGGREGATE_SELECT = `
  *,
  vehicle_documents (*),
  vehicle_costs (*),
  vehicle_deadlines (*),
  vehicle_history (*)
`;

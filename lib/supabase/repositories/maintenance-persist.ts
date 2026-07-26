import type { MaintenanceRecord } from "@/lib/types";
import { createSupabaseClient } from "@/lib/supabase/client";
import {
  maintenanceToRow,
  mapMaintenanceRow,
} from "@/lib/supabase/mappers/maintenance";
import type { Json, Tables } from "@/lib/supabase/database.types";

type MaintenanceRow = Tables<"maintenance_records">;

function assertNoError(error: { message: string } | null, action: string): void {
  if (error) {
    throw new Error(`Supabase maintenance ${action} failed: ${error.message}`);
  }
}

export async function fetchAllMaintenanceRecords(): Promise<MaintenanceRecord[]> {
  const client = createSupabaseClient();
  const { data, error } = await client
    .from("maintenance_records")
    .select("*")
    .order("completed_date", { ascending: false });
  assertNoError(error, "list");
  return ((data as MaintenanceRow[] | null) ?? []).map(mapMaintenanceRow);
}

export async function fetchMaintenanceRecordsByVehicle(
  vehicleId: string
): Promise<MaintenanceRecord[]> {
  const client = createSupabaseClient();
  const { data, error } = await client
    .from("maintenance_records")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("completed_date", { ascending: false });
  assertNoError(error, "listByVehicle");
  return ((data as MaintenanceRow[] | null) ?? []).map(mapMaintenanceRow);
}

export async function fetchMaintenanceRecord(
  id: string
): Promise<MaintenanceRecord | null> {
  const client = createSupabaseClient();
  const { data, error } = await client
    .from("maintenance_records")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  assertNoError(error, "fetch");
  if (!data) return null;
  return mapMaintenanceRow(data as MaintenanceRow);
}

export async function insertMaintenanceRecord(
  record: MaintenanceRecord
): Promise<MaintenanceRecord> {
  const client = createSupabaseClient();
  const { error } = await client
    .from("maintenance_records")
    .insert(maintenanceToRow(record));
  assertNoError(error, "insert");

  const loaded = await fetchMaintenanceRecord(record.id);
  if (!loaded) {
    throw new Error(`Supabase maintenance insert failed: missing ${record.id}`);
  }
  return loaded;
}

export async function updateMaintenanceRecord(
  record: MaintenanceRecord
): Promise<MaintenanceRecord> {
  const client = createSupabaseClient();
  const { error } = await client
    .from("maintenance_records")
    .update({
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
      updated_at: record.updatedAt,
    })
    .eq("id", record.id);
  assertNoError(error, "update");

  const loaded = await fetchMaintenanceRecord(record.id);
  if (!loaded) {
    throw new Error(`Supabase maintenance update failed: missing ${record.id}`);
  }
  return loaded;
}

export async function deleteMaintenanceRecord(id: string): Promise<void> {
  const client = createSupabaseClient();
  const { error } = await client
    .from("maintenance_records")
    .delete()
    .eq("id", id);
  assertNoError(error, "delete");
}

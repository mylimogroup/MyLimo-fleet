import type { Vehicle, VehicleHistoryEntry } from "@/lib/types";
import { createSupabaseClient } from "@/lib/supabase/client";
import {
  costToRow,
  deadlineToRow,
  documentToRow,
  historyToRow,
  mapVehicleAggregate,
  vehicleToRow,
  VEHICLE_AGGREGATE_SELECT,
  type VehicleAggregateRow,
} from "@/lib/supabase/mappers/vehicles";

function assertNoError(error: { message: string } | null, action: string): void {
  if (error) {
    throw new Error(`Supabase vehicles ${action} failed: ${error.message}`);
  }
}

export async function fetchVehicleAggregate(
  vehicleId: string
): Promise<Vehicle | null> {
  const client = createSupabaseClient();
  const { data, error } = await client
    .from("vehicles")
    .select(VEHICLE_AGGREGATE_SELECT)
    .eq("id", vehicleId)
    .maybeSingle();
  assertNoError(error, "fetch");
  if (!data) return null;
  return mapVehicleAggregate(data as unknown as VehicleAggregateRow);
}

export async function fetchAllVehicleAggregates(): Promise<Vehicle[]> {
  const client = createSupabaseClient();
  const { data, error } = await client
    .from("vehicles")
    .select(VEHICLE_AGGREGATE_SELECT)
    .order("created_at", { ascending: false });
  assertNoError(error, "list");
  return (data as unknown as VehicleAggregateRow[] | null)?.map(
    mapVehicleAggregate
  ) ?? [];
}

export async function insertVehicleAggregate(vehicle: Vehicle): Promise<Vehicle> {
  const client = createSupabaseClient();
  const { error: vehicleError } = await client
    .from("vehicles")
    .insert(vehicleToRow(vehicle));
  assertNoError(vehicleError, "insert vehicle");

  if (vehicle.history.length > 0) {
    const { error: historyError } = await client
      .from("vehicle_history")
      .insert(vehicle.history.map((entry) => historyToRow(vehicle.id, entry)));
    assertNoError(historyError, "insert history");
  }

  const loaded = await fetchVehicleAggregate(vehicle.id);
  if (!loaded) {
    throw new Error(`Supabase vehicles insert failed: missing ${vehicle.id}`);
  }
  return loaded;
}

export async function updateVehicleMasterRow(vehicle: Vehicle): Promise<void> {
  const client = createSupabaseClient();
  const { error } = await client
    .from("vehicles")
    .update({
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
      updated_at: vehicle.updatedAt,
    })
    .eq("id", vehicle.id);
  assertNoError(error, "update vehicle");
}

export async function replaceVehicleDocuments(
  vehicleId: string,
  documents: Vehicle["documents"]
): Promise<void> {
  const client = createSupabaseClient();
  const keepIds = documents.map((doc) => doc.id);

  if (keepIds.length > 0) {
    const inList = `(${keepIds.map((id) => `"${id}"`).join(",")})`;
    const { error: delError } = await client
      .from("vehicle_documents")
      .delete()
      .eq("vehicle_id", vehicleId)
      .not("id", "in", inList);
    assertNoError(delError, "delete removed documents");
  } else {
    const { error: delError } = await client
      .from("vehicle_documents")
      .delete()
      .eq("vehicle_id", vehicleId);
    assertNoError(delError, "delete all documents");
  }

  if (documents.length === 0) return;
  const { error: upsertError } = await client
    .from("vehicle_documents")
    .upsert(documents.map((doc) => documentToRow(vehicleId, doc)));
  assertNoError(upsertError, "upsert documents");
}

export async function replaceVehicleCosts(
  vehicleId: string,
  costs: Vehicle["costs"]
): Promise<void> {
  const client = createSupabaseClient();
  const keepIds = costs.map((cost) => cost.id);

  if (keepIds.length > 0) {
    const inList = `(${keepIds.map((id) => `"${id}"`).join(",")})`;
    const { error: delError } = await client
      .from("vehicle_costs")
      .delete()
      .eq("vehicle_id", vehicleId)
      .not("id", "in", inList);
    assertNoError(delError, "delete removed costs");
  } else {
    const { error: delError } = await client
      .from("vehicle_costs")
      .delete()
      .eq("vehicle_id", vehicleId);
    assertNoError(delError, "delete all costs");
  }

  if (costs.length === 0) return;
  const { error: upsertError } = await client
    .from("vehicle_costs")
    .upsert(costs.map((cost) => costToRow(vehicleId, cost)));
  assertNoError(upsertError, "upsert costs");
}

export async function replaceVehicleDeadlines(
  vehicleId: string,
  deadlines: Vehicle["deadlines"]
): Promise<void> {
  const client = createSupabaseClient();
  const { error: delError } = await client
    .from("vehicle_deadlines")
    .delete()
    .eq("vehicle_id", vehicleId);
  assertNoError(delError, "delete deadlines");

  if (deadlines.length === 0) return;
  const { error: insError } = await client
    .from("vehicle_deadlines")
    .insert(deadlines.map((deadline) => deadlineToRow(vehicleId, deadline)));
  assertNoError(insError, "insert deadlines");
}

export async function insertHistoryEntries(
  vehicleId: string,
  entries: VehicleHistoryEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  const client = createSupabaseClient();
  const { error } = await client
    .from("vehicle_history")
    .insert(entries.map((entry) => historyToRow(vehicleId, entry)));
  assertNoError(error, "insert history");
}

export async function replaceVehicleHistory(
  vehicleId: string,
  history: VehicleHistoryEntry[]
): Promise<void> {
  const client = createSupabaseClient();
  const { error: delError } = await client
    .from("vehicle_history")
    .delete()
    .eq("vehicle_id", vehicleId);
  assertNoError(delError, "delete history");

  if (history.length === 0) return;
  const { error: insError } = await client
    .from("vehicle_history")
    .insert(history.map((entry) => historyToRow(vehicleId, entry)));
  assertNoError(insError, "insert history");
}

/**
 * Persist mileage/deadlines/history slice written by maintenance sync helpers
 * into the vehicles domain tables (vehicles flag only — not maintenance records).
 */
export async function persistVehicleNestedState(vehicle: Vehicle): Promise<void> {
  await updateVehicleMasterRow(vehicle);
  await replaceVehicleDeadlines(vehicle.id, vehicle.deadlines);
  await replaceVehicleHistory(vehicle.id, vehicle.history);
}

export async function deleteVehicleCascade(vehicleId: string): Promise<void> {
  const client = createSupabaseClient();
  const { error } = await client.from("vehicles").delete().eq("id", vehicleId);
  assertNoError(error, "delete vehicle");
}

import type {
  MaintenanceFormData,
  MaintenanceListItem,
  MaintenanceRecord,
} from "@/lib/types";
import {
  formDataToRecord,
  recordToFormData,
  recordToListItem,
  type MaintenanceRepository,
} from "@/lib/maintenance/repository";
import { assertValidMaintenanceForm } from "@/lib/maintenance/validation";
import { shouldUseSupabasePersistence } from "@/lib/supabase/persistence";
import { SupabaseRepositoryBase } from "@/lib/supabase/repositories/base";
import {
  deleteMaintenanceRecord,
  fetchAllMaintenanceRecords,
  fetchMaintenanceRecord,
  fetchMaintenanceRecordsByVehicle,
  insertMaintenanceRecord,
  updateMaintenanceRecord,
} from "@/lib/supabase/repositories/maintenance-persist";
import { persistVehicleNestedState } from "@/lib/supabase/repositories/vehicle-persist";
import {
  applyMaintenanceCompletion,
  applyMaintenanceDeadlineUpdate,
  getVehicleStore,
  removeMaintenanceLinkedDeadlines,
  upsertVehicleInStore,
} from "@/lib/vehicles/service";

export interface SupabaseMaintenanceRepositoryHooks {
  /** Replace local maintenance cache after a hydrate/list. */
  onHydrate?: (records: MaintenanceRecord[]) => void;
  /** Upsert one record into the local cache. */
  onUpsert?: (record: MaintenanceRecord) => void;
  /** Remove one record from the local cache. */
  onRemove?: (recordId: string) => void;
}

async function syncVehicleNestedStateIfPersisted(
  vehicleId: string
): Promise<void> {
  if (!shouldUseSupabasePersistence("vehicles")) return;
  const vehicle = getVehicleStore().find((v) => v.id === vehicleId);
  if (!vehicle) return;
  await persistVehicleNestedState(vehicle);
  upsertVehicleInStore(vehicle);
}

function resolveCurrentMileage(vehicleId: string): number | null {
  return getVehicleStore().find((v) => v.id === vehicleId)?.currentMileage ?? null;
}

/**
 * Phase 4 Step 3 — durable maintenance persistence.
 * Selected when NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE=true.
 *
 * Inserts the maintenance row before vehicle deadline sync so
 * source_maintenance_id FKs remain valid once restored.
 */
export class SupabaseMaintenanceRepository
  extends SupabaseRepositoryBase
  implements MaintenanceRepository
{
  private readonly hooks: SupabaseMaintenanceRepositoryHooks;

  constructor(hooks: SupabaseMaintenanceRepositoryHooks = {}) {
    super("maintenance");
    this.hooks = hooks;
  }

  private emitUpsert(record: MaintenanceRecord): MaintenanceRecord {
    this.hooks.onUpsert?.(record);
    return record;
  }

  async list(): Promise<MaintenanceListItem[]> {
    const records = await fetchAllMaintenanceRecords();
    this.hooks.onHydrate?.(records);
    return records.map(recordToListItem);
  }

  async listByVehicle(vehicleId: string): Promise<MaintenanceRecord[]> {
    const records = await fetchMaintenanceRecordsByVehicle(vehicleId);
    for (const record of records) {
      this.hooks.onUpsert?.(record);
    }
    return records;
  }

  async getById(id: string): Promise<MaintenanceRecord | null> {
    const record = await fetchMaintenanceRecord(id);
    if (record) this.hooks.onUpsert?.(record);
    return record;
  }

  async create(data: MaintenanceFormData): Promise<MaintenanceRecord> {
    const validated = assertValidMaintenanceForm(data, {
      currentMileage: resolveCurrentMileage(data.vehicleId),
    });
    const record = formDataToRecord(validated);

    // Persist the maintenance row first — deadlines reference this id.
    await insertMaintenanceRecord(record);

    const deadlineIds = applyMaintenanceCompletion(record, validated);
    record.generatedDeadlineIds = deadlineIds;
    record.updatedAt = new Date().toISOString();
    const saved = await updateMaintenanceRecord(record);

    await syncVehicleNestedStateIfPersisted(saved.vehicleId);
    return this.emitUpsert(saved);
  }

  async update(
    id: string,
    data: Partial<MaintenanceFormData>
  ): Promise<MaintenanceRecord> {
    const existing = await fetchMaintenanceRecord(id);
    if (!existing) throw new Error(`Maintenance record ${id} not found`);

    const formData = assertValidMaintenanceForm(
      { ...recordToFormData(existing), ...data },
      {
        currentMileage: resolveCurrentMileage(
          data.vehicleId ?? existing.vehicleId
        ),
      }
    );
    const merged = formDataToRecord(formData, id);
    merged.createdAt = existing.createdAt;
    merged.updatedAt = new Date().toISOString();
    merged.generatedDeadlineIds = existing.generatedDeadlineIds;

    if (existing.vehicleId !== merged.vehicleId) {
      removeMaintenanceLinkedDeadlines(existing);
      merged.generatedDeadlineIds = [];
      await syncVehicleNestedStateIfPersisted(existing.vehicleId);
    }

    // Keep the maintenance row present before rewriting source_maintenance_id links.
    await updateMaintenanceRecord(merged);

    const deadlineIds = applyMaintenanceDeadlineUpdate(merged, formData);
    merged.generatedDeadlineIds = deadlineIds;
    merged.updatedAt = new Date().toISOString();
    const saved = await updateMaintenanceRecord(merged);

    await syncVehicleNestedStateIfPersisted(saved.vehicleId);
    return this.emitUpsert(saved);
  }

  async delete(id: string): Promise<void> {
    const existing = await fetchMaintenanceRecord(id);
    if (existing) {
      removeMaintenanceLinkedDeadlines(existing);
      await syncVehicleNestedStateIfPersisted(existing.vehicleId);
    }
    await deleteMaintenanceRecord(id);
    this.hooks.onRemove?.(id);
  }
}

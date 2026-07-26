import type {
  MaintenanceFormData,
  MaintenanceListItem,
  MaintenanceRecord,
} from "@/lib/types";
import type { MaintenanceRepository } from "@/lib/maintenance/repository";
import { SupabaseRepositoryBase } from "@/lib/supabase/repositories/base";

/**
 * Phase 4 maintenance persistence adapter (not migrated yet).
 * Selected only when NEXT_PUBLIC_SUPABASE_PERSISTENCE_MAINTENANCE=true.
 */
export class SupabaseMaintenanceRepository
  extends SupabaseRepositoryBase
  implements MaintenanceRepository
{
  constructor() {
    super("maintenance");
  }

  async list(): Promise<MaintenanceListItem[]> {
    this.notImplemented("list");
  }

  async listByVehicle(_vehicleId: string): Promise<MaintenanceRecord[]> {
    this.notImplemented("listByVehicle");
  }

  async getById(): Promise<MaintenanceRecord | null> {
    this.notImplemented("getById");
  }

  async create(_data: MaintenanceFormData): Promise<MaintenanceRecord> {
    this.notImplemented("create");
  }

  async update(
    _id: string,
    _data: Partial<MaintenanceFormData>
  ): Promise<MaintenanceRecord> {
    this.notImplemented("update");
  }

  async delete(_id: string): Promise<void> {
    this.notImplemented("delete");
  }
}

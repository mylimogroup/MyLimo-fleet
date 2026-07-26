import type { Driver, DriverFormData, DriverListItem } from "@/lib/types";
import type { DriverRepository } from "@/lib/drivers/repository";
import { SupabaseRepositoryBase } from "@/lib/supabase/repositories/base";

/**
 * Phase 4 driver persistence adapter (not migrated yet).
 * Selected only when NEXT_PUBLIC_SUPABASE_PERSISTENCE_DRIVERS=true.
 */
export class SupabaseDriverRepository
  extends SupabaseRepositoryBase
  implements DriverRepository
{
  constructor() {
    super("drivers");
  }

  async list(): Promise<DriverListItem[]> {
    this.notImplemented("list");
  }

  async getById(): Promise<Driver | null> {
    this.notImplemented("getById");
  }

  async create(_data: DriverFormData): Promise<Driver> {
    this.notImplemented("create");
  }

  async update(
    _id: string,
    _data: Partial<DriverFormData>
  ): Promise<Driver> {
    this.notImplemented("update");
  }

  async delete(_id: string): Promise<void> {
    this.notImplemented("delete");
  }
}

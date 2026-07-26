import type {
  Vehicle,
  VehicleCostFormData,
  VehicleDeadlineFormData,
  VehicleFormData,
  VehicleListItem,
} from "@/lib/types";
import type { VehicleRepository } from "@/lib/vehicles/repository";
import { SupabaseRepositoryBase } from "@/lib/supabase/repositories/base";

/**
 * Phase 4 vehicle persistence adapter (not migrated yet).
 * Selected only when NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES=true.
 */
export class SupabaseVehicleRepository
  extends SupabaseRepositoryBase
  implements VehicleRepository
{
  constructor() {
    super("vehicles");
  }

  async list(): Promise<VehicleListItem[]> {
    this.notImplemented("list");
  }

  async getById(): Promise<Vehicle | null> {
    this.notImplemented("getById");
  }

  async create(_data: VehicleFormData): Promise<Vehicle> {
    this.notImplemented("create");
  }

  async update(
    _id: string,
    _data: Partial<VehicleFormData>
  ): Promise<Vehicle> {
    this.notImplemented("update");
  }

  async updateMileage(_id: string, _mileage: number): Promise<Vehicle> {
    this.notImplemented("updateMileage");
  }

  async updateDocuments(
    _id: string,
    _documents: Vehicle["documents"]
  ): Promise<Vehicle> {
    this.notImplemented("updateDocuments");
  }

  async updateCosts(
    _id: string,
    _costs: Vehicle["costs"]
  ): Promise<Vehicle> {
    this.notImplemented("updateCosts");
  }

  async addCost(
    _vehicleId: string,
    _data: VehicleCostFormData
  ): Promise<Vehicle> {
    this.notImplemented("addCost");
  }

  async updateCost(
    _vehicleId: string,
    _costId: string,
    _data: VehicleCostFormData
  ): Promise<Vehicle> {
    this.notImplemented("updateCost");
  }

  async deleteCost(_vehicleId: string, _costId: string): Promise<Vehicle> {
    this.notImplemented("deleteCost");
  }

  async addDeadline(
    _vehicleId: string,
    _data: VehicleDeadlineFormData
  ): Promise<Vehicle> {
    this.notImplemented("addDeadline");
  }

  async updateDeadline(
    _vehicleId: string,
    _deadlineId: string,
    _data: VehicleDeadlineFormData
  ): Promise<Vehicle> {
    this.notImplemented("updateDeadline");
  }

  async deleteDeadline(
    _vehicleId: string,
    _deadlineId: string
  ): Promise<Vehicle> {
    this.notImplemented("deleteDeadline");
  }

  async delete(_id: string): Promise<void> {
    this.notImplemented("delete");
  }
}

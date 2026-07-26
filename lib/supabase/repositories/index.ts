export { SupabaseRepositoryBase } from "@/lib/supabase/repositories/base";
export { SupabaseVehicleRepository } from "@/lib/supabase/repositories/vehicles";
export { SupabaseDriverRepository } from "@/lib/supabase/repositories/drivers";
export { SupabaseMaintenanceRepository } from "@/lib/supabase/repositories/maintenance";
export {
  fetchVehicleAggregate,
  persistVehicleNestedState,
} from "@/lib/supabase/repositories/vehicle-persist";
export {
  fetchAllMaintenanceRecords,
  fetchMaintenanceRecord,
} from "@/lib/supabase/repositories/maintenance-persist";

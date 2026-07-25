import { maintenanceRecords } from "@/lib/maintenance/data";
import {
  computeMaintenanceAlerts,
  isMaintenanceConcernDeadline,
} from "@/lib/maintenance/alerts";
import {
  formDataToRecord,
  recordToFormData,
  recordToListItem,
  type MaintenanceRepository,
} from "@/lib/maintenance/repository";
import type {
  MaintenanceAlert,
  MaintenanceFormData,
  MaintenanceKPIs,
  MaintenanceListItem,
  MaintenanceRecord,
} from "@/lib/types";
import { computeAllDeadlines } from "@/lib/vehicles/deadlines";
import { isCurrentMonth } from "@/lib/maintenance/utils";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getVehicleStore,
  applyMaintenanceCompletion,
  applyMaintenanceDeadlineUpdate,
  removeMaintenanceLinkedDeadlines,
} from "@/lib/vehicles/service";
import { assertValidMaintenanceForm } from "@/lib/maintenance/validation";

let recordStore = [...maintenanceRecords];

function resolveCurrentMileage(vehicleId: string): number | null {
  return getVehicleStore().find((v) => v.id === vehicleId)?.currentMileage ?? null;
}

/**
 * Maintenance KPIs count only non-document deadlines
 * (maintenance-derived + manual maintenance concerns).
 */
function computeKPIs(records: MaintenanceRecord[]): MaintenanceKPIs {
  const vehicles = getVehicleStore();
  const maintenanceDeadlines = vehicles.flatMap((v) =>
    computeAllDeadlines(v).filter(isMaintenanceConcernDeadline)
  );

  const vehicleIdsWithUrgent = new Set<string>();
  for (const vehicle of vehicles) {
    const deadlines = computeAllDeadlines(vehicle).filter(
      isMaintenanceConcernDeadline
    );
    if (
      deadlines.some((d) => d.urgency === "overdue" || d.urgency === "urgent")
    ) {
      vehicleIdsWithUrgent.add(vehicle.id);
    }
  }

  const upcomingMaintenance = maintenanceDeadlines.filter(
    (d) => d.urgency === "approaching" || d.urgency === "urgent"
  ).length;

  const overdueDeadlines = maintenanceDeadlines.filter(
    (d) => d.urgency === "overdue"
  ).length;

  const monthlyMaintenanceCosts = records
    .filter((r) => isCurrentMonth(r.completedDate))
    .reduce((sum, r) => sum + r.totalCost, 0);

  return {
    vehiclesRequiringAttention: vehicleIdsWithUrgent.size,
    upcomingMaintenance,
    overdueDeadlines,
    monthlyMaintenanceCosts,
  };
}

export class MockMaintenanceRepository implements MaintenanceRepository {
  async list(): Promise<MaintenanceListItem[]> {
    return recordStore.map(recordToListItem);
  }

  async listByVehicle(vehicleId: string): Promise<MaintenanceRecord[]> {
    return recordStore
      .filter((r) => r.vehicleId === vehicleId)
      .sort(
        (a, b) =>
          new Date(b.completedDate).getTime() -
          new Date(a.completedDate).getTime()
      );
  }

  async getById(id: string): Promise<MaintenanceRecord | null> {
    return recordStore.find((r) => r.id === id) ?? null;
  }

  async create(data: MaintenanceFormData): Promise<MaintenanceRecord> {
    const validated = assertValidMaintenanceForm(data, {
      currentMileage: resolveCurrentMileage(data.vehicleId),
    });
    const record = formDataToRecord(validated);
    const deadlineIds = applyMaintenanceCompletion(record, validated);
    record.generatedDeadlineIds = deadlineIds;
    recordStore = [record, ...recordStore];
    return record;
  }

  async update(
    id: string,
    data: Partial<MaintenanceFormData>
  ): Promise<MaintenanceRecord> {
    const index = recordStore.findIndex((r) => r.id === id);
    if (index === -1) throw new Error(`Maintenance record ${id} not found`);

    const existing = recordStore[index];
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

    // If the record moves vehicles, detach deadlines from the previous vehicle first.
    if (existing.vehicleId !== merged.vehicleId) {
      removeMaintenanceLinkedDeadlines(existing);
      merged.generatedDeadlineIds = [];
    }

    const deadlineIds = applyMaintenanceDeadlineUpdate(merged, formData);
    merged.generatedDeadlineIds = deadlineIds;
    recordStore[index] = merged;
    return merged;
  }

  async delete(id: string): Promise<void> {
    const existing = recordStore.find((r) => r.id === id);
    if (existing) {
      removeMaintenanceLinkedDeadlines(existing);
    }
    recordStore = recordStore.filter((r) => r.id !== id);
  }
}

export class SupabaseMaintenanceRepository implements MaintenanceRepository {
  async list(): Promise<MaintenanceListItem[]> {
    throw new Error("SupabaseMaintenanceRepository not yet implemented");
  }

  async listByVehicle(): Promise<MaintenanceRecord[]> {
    throw new Error("SupabaseMaintenanceRepository not yet implemented");
  }

  async getById(): Promise<MaintenanceRecord | null> {
    throw new Error("SupabaseMaintenanceRepository not yet implemented");
  }

  async create(): Promise<MaintenanceRecord> {
    throw new Error("SupabaseMaintenanceRepository not yet implemented");
  }

  async update(): Promise<MaintenanceRecord> {
    throw new Error("SupabaseMaintenanceRepository not yet implemented");
  }

  async delete(): Promise<void> {
    throw new Error("SupabaseMaintenanceRepository not yet implemented");
  }
}

export function getMaintenanceKPIs(): MaintenanceKPIs {
  return computeKPIs(recordStore);
}

export function getMaintenanceAlerts(): MaintenanceAlert[] {
  return computeMaintenanceAlerts(getVehicleStore());
}

export function getMaintenanceRepository():
  | MockMaintenanceRepository
  | SupabaseMaintenanceRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseMaintenanceRepository();
  }
  return new MockMaintenanceRepository();
}

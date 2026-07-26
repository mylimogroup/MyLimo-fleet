import { vehicles } from "@/lib/vehicles/data";
import {
  applyMileageUpdate,
  formDataToVehicle,
  vehicleToFormData,
  vehicleToListItem,
  type VehicleRepository,
} from "@/lib/vehicles/repository";
import { getDocumentCategoryLabel } from "@/lib/vehicles/documents";
import {
  formDataToDeadline,
  isDocumentDrivenDeadlineCategory,
  isMaintenanceDerivedDeadline,
  maintenanceHistoryType,
} from "@/lib/vehicles/deadlines";
import {
  removeDeadlinesForMaintenanceRecord,
  synchronizeMaintenanceDeadlines,
} from "@/lib/maintenance/sync";
import {
  addCostToList,
  deleteCostFromList,
  formDataToCostEntry,
  getCostCategoryLabel,
  updateCostInList,
} from "@/lib/vehicles/costs";
import { getCategoryLabel } from "@/lib/maintenance/utils";
import { matchesVehicleOperationalStatusFilter } from "@/lib/vehicles/operational-status";
import type {
  MaintenanceFormData,
  MaintenanceRecord,
  Vehicle,
  VehicleCostFormData,
  VehicleDeadlineFormData,
  VehicleFilters,
  VehicleFormData,
  VehicleListItem,
} from "@/lib/types";

let vehicleStore = [...vehicles];
let vehicleStoreVersion = 0;
const vehicleStoreListeners = new Set<() => void>();

export function getVehicleStore(): Vehicle[] {
  return vehicleStore;
}

/**
 * Subscribe to in-memory vehicle store commits (create / update / delete).
 * Used by Dashboard and Vehicles list for same-mount operational-status reactivity.
 */
export function subscribeVehicleStore(onStoreChange: () => void): () => void {
  vehicleStoreListeners.add(onStoreChange);
  return () => {
    vehicleStoreListeners.delete(onStoreChange);
  };
}

/** Monotonic version for useSyncExternalStore getSnapshot. */
export function getVehicleStoreVersion(): number {
  return vehicleStoreVersion;
}

function notifyVehicleStore(): void {
  vehicleStoreVersion += 1;
  for (const listener of vehicleStoreListeners) {
    listener();
  }
}

/**
 * CREATE / complete: write history, optionally bump mileage, sync deadlines.
 */
export function applyMaintenanceCompletion(
  record: MaintenanceRecord,
  formData: MaintenanceFormData
): string[] {
  const index = vehicleStore.findIndex((v) => v.id === record.vehicleId);
  if (index === -1) return [];

  const vehicle = vehicleStore[index];
  const { deadlines, generatedDeadlineIds } = synchronizeMaintenanceDeadlines(
    vehicle.deadlines,
    record,
    formData
  );

  const now = new Date().toISOString();
  const updatedMileage = Math.max(vehicle.currentMileage, record.mileage);

  vehicleStore[index] = {
    ...vehicle,
    currentMileage: updatedMileage,
    lastMileageUpdateDate:
      updatedMileage > vehicle.currentMileage
        ? record.completedDate
        : vehicle.lastMileageUpdateDate,
    deadlines,
    updatedAt: now,
    history: [
      {
        id: crypto.randomUUID(),
        type: maintenanceHistoryType(record.category),
        description: `${getCategoryLabel(record.category)} completed at ${record.mileage.toLocaleString("it-IT")} km — ${record.workshop}`,
        timestamp: now,
      },
      ...vehicle.history,
    ],
  };

  return generatedDeadlineIds;
}

/**
 * EDIT: update only maintenance-generated deadlines for this record.
 * Does not rewrite vehicle history or force mileage bumps.
 */
export function applyMaintenanceDeadlineUpdate(
  record: MaintenanceRecord,
  formData: MaintenanceFormData
): string[] {
  const index = vehicleStore.findIndex((v) => v.id === record.vehicleId);
  if (index === -1) return [];

  const vehicle = vehicleStore[index];
  const { deadlines, generatedDeadlineIds } = synchronizeMaintenanceDeadlines(
    vehicle.deadlines,
    {
      id: record.id,
      generatedDeadlineIds: record.generatedDeadlineIds,
      status: formData.status ?? record.status,
    },
    formData
  );

  vehicleStore[index] = {
    ...vehicle,
    deadlines,
    updatedAt: new Date().toISOString(),
  };

  return generatedDeadlineIds;
}

/**
 * DELETE: remove only deadlines linked to this maintenance record.
 */
export function removeMaintenanceLinkedDeadlines(
  record: Pick<MaintenanceRecord, "id" | "vehicleId" | "generatedDeadlineIds">
): void {
  const index = vehicleStore.findIndex((v) => v.id === record.vehicleId);
  if (index === -1) return;

  const vehicle = vehicleStore[index];
  vehicleStore[index] = {
    ...vehicle,
    deadlines: removeDeadlinesForMaintenanceRecord(
      vehicle.deadlines,
      record.id,
      record.generatedDeadlineIds
    ),
    updatedAt: new Date().toISOString(),
  };
}

function applyFilters(
  items: VehicleListItem[],
  filters?: VehicleFilters
): VehicleListItem[] {
  if (!filters) return items;

  return items.filter((item) => {
    if (filters.brand && item.brand !== filters.brand) return false;
    if (
      !matchesVehicleOperationalStatusFilter(
        item.operationalStatus,
        filters.operationalStatus
      )
    ) {
      return false;
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const haystack =
        `${item.licensePlate} ${item.brand} ${item.model} ${item.version}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export class MockVehicleRepository implements VehicleRepository {
  async list(filters?: VehicleFilters): Promise<VehicleListItem[]> {
    const items = vehicleStore.map(vehicleToListItem);
    return applyFilters(items, filters);
  }

  async getById(id: string): Promise<Vehicle | null> {
    return vehicleStore.find((v) => v.id === id) ?? null;
  }

  async create(data: VehicleFormData): Promise<Vehicle> {
    const vehicle = formDataToVehicle(data);
    vehicleStore = [vehicle, ...vehicleStore];
    notifyVehicleStore();
    return vehicle;
  }

  async update(id: string, data: Partial<VehicleFormData>): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === id);
    if (index === -1) throw new Error(`Vehicle ${id} not found`);

    const existing = vehicleStore[index];
    const merged = formDataToVehicle(
      { ...vehicleToFormData(existing), ...data },
      id,
      existing
    );
    merged.createdAt = existing.createdAt;
    merged.documents = existing.documents;
    merged.costs = existing.costs;
    merged.deadlines = existing.deadlines;
    merged.history = merged.history;
    merged.lastMileageUpdateDate = existing.lastMileageUpdateDate;

    vehicleStore[index] = merged;
    notifyVehicleStore();
    return merged;
  }

  async updateMileage(id: string, mileage: number): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === id);
    if (index === -1) throw new Error(`Vehicle ${id} not found`);

    const updated = applyMileageUpdate(vehicleStore[index], mileage);
    vehicleStore[index] = updated;
    return updated;
  }

  async updateDocuments(
    id: string,
    documents: Vehicle["documents"]
  ): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === id);
    if (index === -1) throw new Error(`Vehicle ${id} not found`);

    const existing = vehicleStore[index];
    const now = new Date().toISOString();
    const historyEntries: Vehicle["history"] = [];

    for (const doc of documents) {
      const prev = existing.documents.find((d) => d.id === doc.id);
      if (!prev) {
        historyEntries.push({
          id: crypto.randomUUID(),
          type: "document_added",
          description: `Document added: ${getDocumentCategoryLabel(doc.category)}`,
          timestamp: now,
        });
      } else if (
        prev.category !== doc.category ||
        prev.issueDate !== doc.issueDate ||
        prev.expirationDate !== doc.expirationDate ||
        prev.pdfUrl !== doc.pdfUrl
      ) {
        historyEntries.push({
          id: crypto.randomUUID(),
          type: "document_updated",
          description: `Document updated: ${getDocumentCategoryLabel(doc.category)}`,
          timestamp: now,
        });
      }
    }

    for (const doc of existing.documents) {
      if (!documents.some((d) => d.id === doc.id)) {
        historyEntries.push({
          id: crypto.randomUUID(),
          type: "document_deleted",
          description: `Document removed: ${getDocumentCategoryLabel(doc.category)}`,
          timestamp: now,
        });
      }
    }

    vehicleStore[index] = {
      ...existing,
      documents,
      updatedAt: now,
      history: [...historyEntries, ...existing.history],
    };
    return vehicleStore[index];
  }

  async updateCosts(id: string, costs: Vehicle["costs"]): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === id);
    if (index === -1) throw new Error(`Vehicle ${id} not found`);

    const now = new Date().toISOString();
    vehicleStore[index] = {
      ...vehicleStore[index],
      costs,
      updatedAt: now,
    };
    return vehicleStore[index];
  }

  async addCost(vehicleId: string, data: VehicleCostFormData): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === vehicleId);
    if (index === -1) throw new Error(`Vehicle ${vehicleId} not found`);

    const now = new Date().toISOString();
    const cost = formDataToCostEntry(data);
    const vehicle = vehicleStore[index];

    vehicleStore[index] = {
      ...vehicle,
      costs: addCostToList(vehicle.costs, data),
      updatedAt: now,
      history: [
        {
          id: crypto.randomUUID(),
          type: "cost_added",
          description: `Cost added: ${getCostCategoryLabel(cost.category)} — ${cost.description}`,
          timestamp: now,
        },
        ...vehicle.history,
      ],
    };
    return vehicleStore[index];
  }

  async updateCost(
    vehicleId: string,
    costId: string,
    data: VehicleCostFormData
  ): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === vehicleId);
    if (index === -1) throw new Error(`Vehicle ${vehicleId} not found`);

    const vehicle = vehicleStore[index];
    const existing = vehicle.costs.find((c) => c.id === costId);
    if (!existing) throw new Error(`Cost ${costId} not found`);

    const now = new Date().toISOString();

    vehicleStore[index] = {
      ...vehicle,
      costs: updateCostInList(vehicle.costs, costId, data),
      updatedAt: now,
    };
    return vehicleStore[index];
  }

  async deleteCost(vehicleId: string, costId: string): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === vehicleId);
    if (index === -1) throw new Error(`Vehicle ${vehicleId} not found`);

    const vehicle = vehicleStore[index];
    const removed = vehicle.costs.find((c) => c.id === costId);
    if (!removed) throw new Error(`Cost ${costId} not found`);

    const now = new Date().toISOString();
    vehicleStore[index] = {
      ...vehicle,
      costs: deleteCostFromList(vehicle.costs, costId),
      updatedAt: now,
    };
    return vehicleStore[index];
  }

  async addDeadline(
    vehicleId: string,
    data: VehicleDeadlineFormData
  ): Promise<Vehicle> {
    if (isDocumentDrivenDeadlineCategory(data.category)) {
      throw new Error(
        "Compliance deadlines are managed from vehicle documents and cannot be created manually"
      );
    }

    const index = vehicleStore.findIndex((v) => v.id === vehicleId);
    if (index === -1) throw new Error(`Vehicle ${vehicleId} not found`);

    const now = new Date().toISOString();
    const deadline = formDataToDeadline(data);
    const vehicle = vehicleStore[index];

    vehicleStore[index] = {
      ...vehicle,
      deadlines: [deadline, ...vehicle.deadlines],
      updatedAt: now,
      history: [
        {
          id: crypto.randomUUID(),
          type: "deadline",
          description: `Deadline added: ${deadline.label}`,
          timestamp: now,
        },
        ...vehicle.history,
      ],
    };
    return vehicleStore[index];
  }

  async updateDeadline(
    vehicleId: string,
    deadlineId: string,
    data: VehicleDeadlineFormData
  ): Promise<Vehicle> {
    if (isDocumentDrivenDeadlineCategory(data.category)) {
      throw new Error(
        "Compliance deadlines are managed from vehicle documents and cannot be edited as manual deadlines"
      );
    }

    const index = vehicleStore.findIndex((v) => v.id === vehicleId);
    if (index === -1) throw new Error(`Vehicle ${vehicleId} not found`);

    const vehicle = vehicleStore[index];
    const existing = vehicle.deadlines.find((d) => d.id === deadlineId);
    if (!existing) throw new Error(`Deadline ${deadlineId} not found`);

    if (isDocumentDrivenDeadlineCategory(existing.category)) {
      throw new Error(
        "Compliance deadlines are managed from vehicle documents and cannot be edited as manual deadlines"
      );
    }

    if (isMaintenanceDerivedDeadline(existing)) {
      throw new Error(
        "Maintenance-derived deadlines must be completed or edited through the maintenance record, not as manual deadlines"
      );
    }

    const now = new Date().toISOString();
    const updated = formDataToDeadline(data, deadlineId);
    updated.createdAt = existing.createdAt;
    updated.sourceMaintenanceId = existing.sourceMaintenanceId;
    updated.sourceDocumentId = existing.sourceDocumentId;
    updated.updatedAt = now;

    vehicleStore[index] = {
      ...vehicle,
      deadlines: vehicle.deadlines.map((d) =>
        d.id === deadlineId ? updated : d
      ),
      updatedAt: now,
      history: [
        {
          id: crypto.randomUUID(),
          type: "deadline",
          description: `Deadline updated: ${updated.label}`,
          timestamp: now,
        },
        ...vehicle.history,
      ],
    };
    return vehicleStore[index];
  }

  async deleteDeadline(
    vehicleId: string,
    deadlineId: string
  ): Promise<Vehicle> {
    const index = vehicleStore.findIndex((v) => v.id === vehicleId);
    if (index === -1) throw new Error(`Vehicle ${vehicleId} not found`);

    const vehicle = vehicleStore[index];
    const removed = vehicle.deadlines.find((d) => d.id === deadlineId);
    if (!removed) throw new Error(`Deadline ${deadlineId} not found`);

    if (
      isDocumentDrivenDeadlineCategory(removed.category) ||
      Boolean(removed.sourceDocumentId)
    ) {
      throw new Error(
        "Compliance deadlines are managed from vehicle documents and cannot be deleted as manual deadlines"
      );
    }

    if (isMaintenanceDerivedDeadline(removed)) {
      throw new Error(
        "Maintenance-derived deadlines must be removed by deleting or updating the linked maintenance record"
      );
    }

    const now = new Date().toISOString();
    vehicleStore[index] = {
      ...vehicle,
      deadlines: vehicle.deadlines.filter((d) => d.id !== deadlineId),
      updatedAt: now,
      history: [
        {
          id: crypto.randomUUID(),
          type: "deadline",
          description: `Deadline removed: ${removed.label}`,
          timestamp: now,
        },
        ...vehicle.history,
      ],
    };
    return vehicleStore[index];
  }

  async delete(id: string): Promise<void> {
    vehicleStore = vehicleStore.filter((v) => v.id !== id);
    notifyVehicleStore();
  }
}

export class SupabaseVehicleRepository implements VehicleRepository {
  async list(): Promise<VehicleListItem[]> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async getById(): Promise<Vehicle | null> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async create(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async update(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async updateMileage(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async updateDocuments(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async updateCosts(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async addCost(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async updateCost(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async deleteCost(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async addDeadline(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async updateDeadline(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async deleteDeadline(): Promise<Vehicle> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }

  async delete(): Promise<void> {
    throw new Error("SupabaseVehicleRepository not yet implemented");
  }
}

import { isSupabaseConfigured } from "@/lib/supabase/client";

export function getVehicleRepository(): VehicleRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseVehicleRepository();
  }
  return new MockVehicleRepository();
}

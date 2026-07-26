import type {
  Vehicle,
  VehicleCostFormData,
  VehicleDeadlineFormData,
  VehicleDocument,
  VehicleFilters,
  VehicleFormData,
  VehicleListItem,
} from "@/lib/types";
import {
  applyMileageUpdate,
  formDataToVehicle,
  vehicleToFormData,
  vehicleToListItem,
  type VehicleRepository,
} from "@/lib/vehicles/repository";
import {
  addCostToList,
  deleteCostFromList,
  formDataToCostEntry,
  getCostCategoryLabel,
  updateCostInList,
} from "@/lib/vehicles/costs";
import {
  formDataToDeadline,
  isDocumentDrivenDeadlineCategory,
  isMaintenanceDerivedDeadline,
} from "@/lib/vehicles/deadlines";
import { getDocumentCategoryLabel } from "@/lib/vehicles/documents";
import { matchesVehicleOperationalStatusFilter } from "@/lib/vehicles/operational-status";
import { SupabaseRepositoryBase } from "@/lib/supabase/repositories/base";
import {
  deleteVehicleCascade,
  fetchAllVehicleAggregates,
  fetchVehicleAggregate,
  insertHistoryEntries,
  insertVehicleAggregate,
  persistVehicleNestedState,
  replaceVehicleCosts,
  replaceVehicleDeadlines,
  replaceVehicleDocuments,
  updateVehicleMasterRow,
} from "@/lib/supabase/repositories/vehicle-persist";

export interface SupabaseVehicleRepositoryHooks {
  /** Replace local vehicleStore cache after a hydrate/list. */
  onHydrate?: (vehicles: Vehicle[]) => void;
  /** Upsert one vehicle into the local cache. */
  onUpsert?: (vehicle: Vehicle) => void;
  /** Remove one vehicle from the local cache. */
  onRemove?: (vehicleId: string) => void;
}

function applyListFilters(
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

/**
 * Phase 4 Step 2 — durable vehicles persistence.
 * Selected when NEXT_PUBLIC_SUPABASE_PERSISTENCE_VEHICLES=true.
 */
export class SupabaseVehicleRepository
  extends SupabaseRepositoryBase
  implements VehicleRepository
{
  private readonly hooks: SupabaseVehicleRepositoryHooks;

  constructor(hooks: SupabaseVehicleRepositoryHooks = {}) {
    super("vehicles");
    this.hooks = hooks;
  }

  private emitUpsert(vehicle: Vehicle): Vehicle {
    this.hooks.onUpsert?.(vehicle);
    return vehicle;
  }

  async list(filters?: VehicleFilters): Promise<VehicleListItem[]> {
    const vehicles = await fetchAllVehicleAggregates();
    this.hooks.onHydrate?.(vehicles);
    return applyListFilters(vehicles.map(vehicleToListItem), filters);
  }

  async getById(id: string): Promise<Vehicle | null> {
    const vehicle = await fetchVehicleAggregate(id);
    if (vehicle) this.hooks.onUpsert?.(vehicle);
    return vehicle;
  }

  async create(data: VehicleFormData): Promise<Vehicle> {
    const vehicle = formDataToVehicle(data);
    const saved = await insertVehicleAggregate(vehicle);
    return this.emitUpsert(saved);
  }

  async update(id: string, data: Partial<VehicleFormData>): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(id);
    if (!existing) throw new Error(`Vehicle ${id} not found`);

    const merged = formDataToVehicle(
      { ...vehicleToFormData(existing), ...data },
      id,
      existing
    );
    merged.createdAt = existing.createdAt;
    merged.documents = existing.documents;
    merged.costs = existing.costs;
    merged.deadlines = existing.deadlines;
    merged.lastMileageUpdateDate = existing.lastMileageUpdateDate;

    await updateVehicleMasterRow(merged);

    const newHistory = merged.history.filter(
      (entry) => !existing.history.some((prev) => prev.id === entry.id)
    );
    await insertHistoryEntries(id, newHistory);

    const saved = await fetchVehicleAggregate(id);
    if (!saved) throw new Error(`Vehicle ${id} not found after update`);
    return this.emitUpsert(saved);
  }

  async updateMileage(id: string, mileage: number): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(id);
    if (!existing) throw new Error(`Vehicle ${id} not found`);

    const updated = applyMileageUpdate(existing, mileage);
    await updateVehicleMasterRow(updated);
    const newHistory = updated.history.filter(
      (entry) => !existing.history.some((prev) => prev.id === entry.id)
    );
    await insertHistoryEntries(id, newHistory);

    const saved = await fetchVehicleAggregate(id);
    if (!saved) throw new Error(`Vehicle ${id} not found after mileage update`);
    return this.emitUpsert(saved);
  }

  async updateDocuments(
    id: string,
    documents: VehicleDocument[]
  ): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(id);
    if (!existing) throw new Error(`Vehicle ${id} not found`);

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

    const next: Vehicle = {
      ...existing,
      documents,
      updatedAt: now,
      history: [...historyEntries, ...existing.history],
    };

    await replaceVehicleDocuments(id, documents);
    await updateVehicleMasterRow(next);
    await insertHistoryEntries(id, historyEntries);

    const saved = await fetchVehicleAggregate(id);
    if (!saved) throw new Error(`Vehicle ${id} not found after documents update`);
    return this.emitUpsert(saved);
  }

  async updateCosts(id: string, costs: Vehicle["costs"]): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(id);
    if (!existing) throw new Error(`Vehicle ${id} not found`);

    const now = new Date().toISOString();
    const next: Vehicle = { ...existing, costs, updatedAt: now };
    await replaceVehicleCosts(id, costs);
    await updateVehicleMasterRow(next);

    const saved = await fetchVehicleAggregate(id);
    if (!saved) throw new Error(`Vehicle ${id} not found after costs update`);
    return this.emitUpsert(saved);
  }

  async addCost(vehicleId: string, data: VehicleCostFormData): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(vehicleId);
    if (!existing) throw new Error(`Vehicle ${vehicleId} not found`);

    const now = new Date().toISOString();
    const cost = formDataToCostEntry(data);
    const next: Vehicle = {
      ...existing,
      costs: addCostToList(existing.costs, data),
      updatedAt: now,
      history: [
        {
          id: crypto.randomUUID(),
          type: "cost_added",
          description: `Cost added: ${getCostCategoryLabel(cost.category)} — ${cost.description}`,
          timestamp: now,
        },
        ...existing.history,
      ],
    };

    await replaceVehicleCosts(vehicleId, next.costs);
    await updateVehicleMasterRow(next);
    await insertHistoryEntries(vehicleId, [next.history[0]]);

    const saved = await fetchVehicleAggregate(vehicleId);
    if (!saved) throw new Error(`Vehicle ${vehicleId} not found after addCost`);
    return this.emitUpsert(saved);
  }

  async updateCost(
    vehicleId: string,
    costId: string,
    data: VehicleCostFormData
  ): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(vehicleId);
    if (!existing) throw new Error(`Vehicle ${vehicleId} not found`);
    if (!existing.costs.some((c) => c.id === costId)) {
      throw new Error(`Cost ${costId} not found`);
    }

    const now = new Date().toISOString();
    const next: Vehicle = {
      ...existing,
      costs: updateCostInList(existing.costs, costId, data),
      updatedAt: now,
    };

    await replaceVehicleCosts(vehicleId, next.costs);
    await updateVehicleMasterRow(next);

    const saved = await fetchVehicleAggregate(vehicleId);
    if (!saved) throw new Error(`Vehicle ${vehicleId} not found after updateCost`);
    return this.emitUpsert(saved);
  }

  async deleteCost(vehicleId: string, costId: string): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(vehicleId);
    if (!existing) throw new Error(`Vehicle ${vehicleId} not found`);
    if (!existing.costs.some((c) => c.id === costId)) {
      throw new Error(`Cost ${costId} not found`);
    }

    const now = new Date().toISOString();
    const next: Vehicle = {
      ...existing,
      costs: deleteCostFromList(existing.costs, costId),
      updatedAt: now,
    };

    await replaceVehicleCosts(vehicleId, next.costs);
    await updateVehicleMasterRow(next);

    const saved = await fetchVehicleAggregate(vehicleId);
    if (!saved) throw new Error(`Vehicle ${vehicleId} not found after deleteCost`);
    return this.emitUpsert(saved);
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

    const existing = await fetchVehicleAggregate(vehicleId);
    if (!existing) throw new Error(`Vehicle ${vehicleId} not found`);

    const now = new Date().toISOString();
    const deadline = formDataToDeadline(data);
    const historyEntry = {
      id: crypto.randomUUID(),
      type: "deadline" as const,
      description: `Deadline added: ${deadline.label}`,
      timestamp: now,
    };
    const next: Vehicle = {
      ...existing,
      deadlines: [deadline, ...existing.deadlines],
      updatedAt: now,
      history: [historyEntry, ...existing.history],
    };

    await replaceVehicleDeadlines(vehicleId, next.deadlines);
    await updateVehicleMasterRow(next);
    await insertHistoryEntries(vehicleId, [historyEntry]);

    const saved = await fetchVehicleAggregate(vehicleId);
    if (!saved) throw new Error(`Vehicle ${vehicleId} not found after addDeadline`);
    return this.emitUpsert(saved);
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

    const existing = await fetchVehicleAggregate(vehicleId);
    if (!existing) throw new Error(`Vehicle ${vehicleId} not found`);

    const current = existing.deadlines.find((d) => d.id === deadlineId);
    if (!current) throw new Error(`Deadline ${deadlineId} not found`);

    if (isDocumentDrivenDeadlineCategory(current.category)) {
      throw new Error(
        "Compliance deadlines are managed from vehicle documents and cannot be edited as manual deadlines"
      );
    }

    if (isMaintenanceDerivedDeadline(current)) {
      throw new Error(
        "Maintenance-derived deadlines must be completed or edited through the maintenance record, not as manual deadlines"
      );
    }

    const now = new Date().toISOString();
    const updated = formDataToDeadline(data, deadlineId);
    updated.createdAt = current.createdAt;
    updated.sourceMaintenanceId = current.sourceMaintenanceId;
    updated.sourceDocumentId = current.sourceDocumentId;
    updated.updatedAt = now;

    const historyEntry = {
      id: crypto.randomUUID(),
      type: "deadline" as const,
      description: `Deadline updated: ${updated.label}`,
      timestamp: now,
    };

    const next: Vehicle = {
      ...existing,
      deadlines: existing.deadlines.map((d) =>
        d.id === deadlineId ? updated : d
      ),
      updatedAt: now,
      history: [historyEntry, ...existing.history],
    };

    await replaceVehicleDeadlines(vehicleId, next.deadlines);
    await updateVehicleMasterRow(next);
    await insertHistoryEntries(vehicleId, [historyEntry]);

    const saved = await fetchVehicleAggregate(vehicleId);
    if (!saved) {
      throw new Error(`Vehicle ${vehicleId} not found after updateDeadline`);
    }
    return this.emitUpsert(saved);
  }

  async deleteDeadline(
    vehicleId: string,
    deadlineId: string
  ): Promise<Vehicle> {
    const existing = await fetchVehicleAggregate(vehicleId);
    if (!existing) throw new Error(`Vehicle ${vehicleId} not found`);

    const removed = existing.deadlines.find((d) => d.id === deadlineId);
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
    const historyEntry = {
      id: crypto.randomUUID(),
      type: "deadline" as const,
      description: `Deadline removed: ${removed.label}`,
      timestamp: now,
    };
    const next: Vehicle = {
      ...existing,
      deadlines: existing.deadlines.filter((d) => d.id !== deadlineId),
      updatedAt: now,
      history: [historyEntry, ...existing.history],
    };

    await replaceVehicleDeadlines(vehicleId, next.deadlines);
    await updateVehicleMasterRow(next);
    await insertHistoryEntries(vehicleId, [historyEntry]);

    const saved = await fetchVehicleAggregate(vehicleId);
    if (!saved) {
      throw new Error(`Vehicle ${vehicleId} not found after deleteDeadline`);
    }
    return this.emitUpsert(saved);
  }

  async delete(id: string): Promise<void> {
    await deleteVehicleCascade(id);
    this.hooks.onRemove?.(id);
  }
}

/** Used by maintenance mock path when vehicles persistence is enabled. */
export { persistVehicleNestedState };

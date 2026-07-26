"use client";

import { useEffect, useMemo, useState } from "react";
import type { VehicleFormData, VehicleListItem } from "@/lib/types";
import { getVehicleRepository } from "@/lib/vehicles/service";
import {
  computeFleetOperationalStatusCounts,
  isVehicleOperationalStatus,
  matchesVehicleOperationalStatusFilter,
} from "@/lib/vehicles/operational-status";
import { useVehicleStoreVersion } from "@/lib/vehicles/use-vehicle-store";
import { VehicleModal } from "@/components/vehicles/vehicle-modal";
import { VehicleTable } from "@/components/vehicles/vehicle-table";
import { VehicleToolbar } from "@/components/vehicles/vehicle-toolbar";

export function VehicleListPage() {
  const repository = useMemo(() => getVehicleRepository(), []);
  const storeVersion = useVehicleStoreVersion();

  const [allVehicles, setAllVehicles] = useState<VehicleListItem[]>([]);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    repository.list().then((data) => {
      if (!cancelled) setAllVehicles(data);
    });
    return () => {
      cancelled = true;
    };
  }, [repository, storeVersion]);

  const statusCounts = useMemo(
    () => computeFleetOperationalStatusCounts(allVehicles),
    [allVehicles]
  );

  const vehicles = useMemo(() => {
    return allVehicles.filter((item) => {
      if (brandFilter && item.brand !== brandFilter) return false;
      if (
        !matchesVehicleOperationalStatusFilter(
          item.operationalStatus,
          isVehicleOperationalStatus(statusFilter) ? statusFilter : "all"
        )
      ) {
        return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const haystack =
          `${item.licensePlate} ${item.brand} ${item.model} ${item.version}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allVehicles, search, brandFilter, statusFilter]);

  const refreshVehicles = async () => {
    const data = await repository.list();
    setAllVehicles(data);
  };

  const handleSave = async (data: VehicleFormData) => {
    await repository.create(data);
    await refreshVehicles();
  };

  const handleDelete = async (id: string) => {
    await repository.delete(id);
    await refreshVehicles();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Vehicles</h2>
        <p className="mt-1 text-sm text-muted">
          Fleet registry — identification, documents, maintenance and costs
        </p>
      </div>

      <VehicleToolbar
        search={search}
        onSearchChange={setSearch}
        brandFilter={brandFilter}
        onBrandFilterChange={setBrandFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onAddVehicle={() => setModalOpen(true)}
        totalCount={allVehicles.length}
        filteredCount={vehicles.length}
        statusCounts={statusCounts}
      />

      <VehicleTable vehicles={vehicles} onDelete={handleDelete} />

      <VehicleModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        mode="create"
      />
    </div>
  );
}

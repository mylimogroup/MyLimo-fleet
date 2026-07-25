"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  MaintenanceCategory,
  MaintenanceFormData,
  MaintenanceKPIs,
  MaintenanceListItem,
  MaintenanceRecord,
} from "@/lib/types";
import {
  getMaintenanceRepository,
  getMaintenanceKPIs,
} from "@/lib/maintenance/service";
import {
  createEmptyMaintenanceForm,
  recordToFormData,
} from "@/lib/maintenance/repository";
import { MaintenanceDeleteModal } from "@/components/maintenance/maintenance-delete-modal";
import { MaintenanceKpiCards } from "@/components/maintenance/maintenance-kpi-cards";
import { MaintenanceModal } from "@/components/maintenance/maintenance-modal";
import { MaintenanceTable } from "@/components/maintenance/maintenance-table";
import { MaintenanceToolbar } from "@/components/maintenance/maintenance-toolbar";
import { MaintenanceViewModal } from "@/components/maintenance/maintenance-view-modal";

export function MaintenanceListPage() {
  const repository = useMemo(() => getMaintenanceRepository(), []);

  const [allRecords, setAllRecords] = useState<MaintenanceListItem[]>([]);
  const [kpis, setKpis] = useState<MaintenanceKPIs>({
    vehiclesRequiringAttention: 0,
    upcomingMaintenance: 0,
    overdueDeadlines: 0,
    monthlyMaintenanceCosts: 0,
  });

  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    MaintenanceCategory | "all"
  >("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<
    MaintenanceFormData | undefined
  >();
  const [viewingRecord, setViewingRecord] = useState<MaintenanceRecord | null>(
    null
  );
  const [deletingRecord, setDeletingRecord] =
    useState<MaintenanceRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    repository.list().then((data) => {
      if (!cancelled) {
        setAllRecords(data);
        setKpis(getMaintenanceKPIs());
      }
    });
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const refresh = async () => {
    const data = await repository.list();
    setAllRecords(data);
    setKpis(getMaintenanceKPIs());
  };

  const records = useMemo(() => {
    return allRecords.filter((record) => {
      if (brandFilter && record.vehicleBrand !== brandFilter) return false;
      if (categoryFilter !== "all" && record.category !== categoryFilter)
        return false;
      if (dateFrom && record.completedDate < dateFrom) return false;
      if (dateTo && record.completedDate > dateTo) return false;
      if (search) {
        const q = search.toLowerCase();
        const haystack =
          `${record.vehicleBrand} ${record.vehicleModel} ${record.licensePlate} ${record.workshop} ${record.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allRecords, search, brandFilter, categoryFilter, dateFrom, dateTo]);

  const handleAdd = () => {
    setEditingId(null);
    setEditFormData(undefined);
    setModalOpen(true);
  };

  const handleView = async (id: string) => {
    const record = await repository.getById(id);
    if (!record) return;
    setViewingRecord(record);
    setViewOpen(true);
  };

  const handleEdit = async (id: string) => {
    const record = await repository.getById(id);
    if (!record) return;
    setViewOpen(false);
    setViewingRecord(null);
    setEditingId(id);
    setEditFormData(recordToFormData(record));
    setModalOpen(true);
  };

  const handleDeleteRequest = async (id: string) => {
    const record = await repository.getById(id);
    if (!record) return;
    setDeletingRecord(record);
    setDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingRecord) return;
    await repository.delete(deletingRecord.id);
    setDeleteOpen(false);
    setDeletingRecord(null);
    await refresh();
  };

  const handleSave = async (data: MaintenanceFormData) => {
    if (editingId) {
      await repository.update(editingId, data);
    } else {
      await repository.create(data);
    }
    await refresh();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Manutenzione</h2>
        <p className="mt-1 text-sm text-muted">
          Storico interventi di officina e pianificazione scadenze
        </p>
      </div>

      <MaintenanceKpiCards kpis={kpis} />

      <MaintenanceToolbar
        search={search}
        onSearchChange={setSearch}
        brandFilter={brandFilter}
        onBrandFilterChange={setBrandFilter}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        onAddRecord={handleAdd}
        totalCount={allRecords.length}
        filteredCount={records.length}
      />

      <MaintenanceTable
        records={records}
        onView={handleView}
        onEdit={handleEdit}
        onDelete={handleDeleteRequest}
      />

      <MaintenanceModal
        key={editingId ?? "new"}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingId(null);
          setEditFormData(undefined);
        }}
        onSave={handleSave}
        initialData={editFormData ?? createEmptyMaintenanceForm()}
        mode={editingId ? "edit" : "create"}
      />

      <MaintenanceViewModal
        open={viewOpen}
        record={viewingRecord}
        onClose={() => {
          setViewOpen(false);
          setViewingRecord(null);
        }}
        onEdit={
          viewingRecord
            ? () => {
                void handleEdit(viewingRecord.id);
              }
            : undefined
        }
      />

      <MaintenanceDeleteModal
        open={deleteOpen}
        record={deletingRecord}
        onClose={() => {
          setDeleteOpen(false);
          setDeletingRecord(null);
        }}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  MaintenanceFormData,
  MaintenanceListItem,
  MaintenanceRecord,
  Vehicle,
} from "@/lib/types";
import { getMaintenanceRepository } from "@/lib/maintenance/service";
import {
  createEmptyMaintenanceForm,
  recordToFormData,
  recordToListItem,
} from "@/lib/maintenance/repository";
import {
  getMaintenanceDeadlineDisplayLabel,
  getMaintenanceUrgencyLabel,
} from "@/lib/maintenance/display";
import {
  computeAllDeadlines,
  urgencyBadgeVariant,
} from "@/lib/vehicles/deadlines";
import { formatDate, formatMileage } from "@/lib/vehicles/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MaintenanceDeleteModal } from "@/components/maintenance/maintenance-delete-modal";
import { MaintenanceModal } from "@/components/maintenance/maintenance-modal";
import { MaintenanceTable } from "@/components/maintenance/maintenance-table";
import { MaintenanceViewModal } from "@/components/maintenance/maintenance-view-modal";

interface MaintenanceTabProps {
  vehicleId: string;
  vehicle: Vehicle;
  refreshKey?: number;
  onVehicleRefresh?: () => void | Promise<void>;
  highlightedMaintenanceId?: string | null;
}

export function MaintenanceTab({
  vehicleId,
  vehicle,
  refreshKey = 0,
  onVehicleRefresh,
  highlightedMaintenanceId = null,
}: MaintenanceTabProps) {
  const repository = useMemo(() => getMaintenanceRepository(), []);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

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

  const load = async () => {
    const data = await repository.listByVehicle(vehicleId);
    setRecords(data);
    setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    repository.listByVehicle(vehicleId).then((data) => {
      if (!cancelled) {
        setRecords(data);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [vehicleId, refreshKey, repository]);

  const listItems: MaintenanceListItem[] = useMemo(
    () => records.map(recordToListItem),
    [records]
  );

  const upcomingDeadlines = computeAllDeadlines(vehicle).filter(
    (d) => !d.isAdministrative
  );

  const refresh = async () => {
    await load();
    await onVehicleRefresh?.();
  };

  const handleSave = async (data: MaintenanceFormData) => {
    if (editingId) {
      await repository.update(editingId, data);
    } else {
      await repository.create({ ...data, vehicleId });
    }
    await refresh();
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

  if (loading) {
    return <div className="h-32 animate-pulse rounded-xl bg-border" />;
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
            Prossime scadenze
          </h3>
          <Button
            size="sm"
            onClick={() => {
              setEditingId(null);
              setEditFormData(undefined);
              setModalOpen(true);
            }}
          >
            Aggiungi manutenzione
          </Button>
        </div>

        {upcomingDeadlines.length === 0 ? (
          <p className="rounded-xl border border-border bg-background/50 px-4 py-3 text-sm text-muted">
            Nessuna scadenza di manutenzione in arrivo per questo veicolo.
          </p>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">
              {upcomingDeadlines.map((deadline) => (
                <article
                  key={deadline.id}
                  className="rounded-xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">
                      {getMaintenanceDeadlineDisplayLabel(deadline)}
                    </p>
                    <Badge variant={urgencyBadgeVariant(deadline.urgency)}>
                      {getMaintenanceUrgencyLabel(deadline.urgency)}
                    </Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted">Data</dt>
                      <dd className="font-medium">
                        {deadline.dueDate
                          ? formatDate(deadline.dueDate)
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Km obiettivo</dt>
                      <dd className="font-medium tabular-nums">
                        {deadline.targetMileage !== null
                          ? formatMileage(deadline.targetMileage)
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>

            <div className="hidden overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-background/50">
                    {[
                      "Tipo",
                      "Data",
                      "Km obiettivo",
                      "Residuo",
                      "Stato",
                    ].map((col) => (
                      <th
                        key={col}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {upcomingDeadlines.map((deadline) => (
                    <tr key={deadline.id} className="hover:bg-background/40">
                      <td className="px-4 py-3 font-medium">
                        {getMaintenanceDeadlineDisplayLabel(deadline)}
                      </td>
                      <td className="px-4 py-3">
                        {deadline.dueDate
                          ? formatDate(deadline.dueDate)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {deadline.targetMileage !== null
                          ? formatMileage(deadline.targetMileage)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {deadline.remainingKm !== null &&
                          `${deadline.remainingKm.toLocaleString("it-IT")} km`}
                        {deadline.remainingKm !== null &&
                          deadline.daysRemaining !== null &&
                          " · "}
                        {deadline.daysRemaining !== null &&
                          `${deadline.daysRemaining}g`}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={urgencyBadgeVariant(deadline.urgency)}
                        >
                          {getMaintenanceUrgencyLabel(deadline.urgency)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
          Storico manutenzioni
        </h3>

        <MaintenanceTable
          records={listItems}
          showVehicle={false}
          onView={handleView}
          onEdit={handleEdit}
          onDelete={handleDeleteRequest}
          highlightedMaintenanceId={highlightedMaintenanceId}
          emptyTitle="Nessuna manutenzione"
          emptyDescription="Gli interventi di officina completati appariranno qui"
          emptyAction={
            <Button
              size="sm"
              onClick={() => {
                setEditingId(null);
                setEditFormData(undefined);
                setModalOpen(true);
              }}
            >
              Aggiungi manutenzione
            </Button>
          }
        />
      </section>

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
        defaultVehicleId={vehicleId}
        lockVehicle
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

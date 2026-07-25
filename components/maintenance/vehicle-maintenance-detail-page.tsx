"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { formatMileage } from "@/lib/maintenance/utils";
import { getMaintenanceAlertsForVehicle } from "@/lib/maintenance/alerts";
import { getVehicleRepository } from "@/lib/vehicles/service";
import {
  computeAllDeadlines,
  urgencyBadgeVariant,
} from "@/lib/vehicles/deadlines";
import {
  formatDate,
  formatMileage as formatVehicleMileage,
} from "@/lib/vehicles/utils";
import { AlertBadges } from "@/components/ui/alert-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MaintenanceDeleteModal } from "@/components/maintenance/maintenance-delete-modal";
import { MaintenanceModal } from "@/components/maintenance/maintenance-modal";
import { MaintenanceTable } from "@/components/maintenance/maintenance-table";
import { MaintenanceViewModal } from "@/components/maintenance/maintenance-view-modal";

interface VehicleMaintenanceDetailPageProps {
  vehicleId: string;
}

export function VehicleMaintenanceDetailPage({
  vehicleId,
}: VehicleMaintenanceDetailPageProps) {
  const repository = useMemo(() => getMaintenanceRepository(), []);
  const vehicleRepo = useMemo(() => getVehicleRepository(), []);

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);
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

  const loading = loadedId !== vehicleId;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      vehicleRepo.getById(vehicleId),
      repository.listByVehicle(vehicleId),
    ]).then(([vehicleData, recordData]) => {
      if (!cancelled) {
        setVehicle(vehicleData);
        setRecords(recordData);
        setLoadedId(vehicleId);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [repository, vehicleRepo, vehicleId]);

  const alerts = useMemo(
    () => (vehicle ? getMaintenanceAlertsForVehicle(vehicle) : []),
    [vehicle]
  );

  const listItems: MaintenanceListItem[] = useMemo(
    () => records.map(recordToListItem),
    [records]
  );

  const upcomingDeadlines = vehicle
    ? computeAllDeadlines(vehicle).filter((d) => !d.isAdministrative)
    : [];

  const refresh = async () => {
    const [vehicleData, recordData] = await Promise.all([
      vehicleRepo.getById(vehicleId),
      repository.listByVehicle(vehicleId),
    ]);
    setVehicle(vehicleData);
    setRecords(recordData);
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

  if (!vehicle) {
    return (
      <div className="mx-auto max-w-7xl py-16 text-center">
        <p className="text-lg font-medium">Veicolo non trovato</p>
        <Link
          href="/maintenance"
          className="mt-4 inline-block text-sm text-primary hover:underline"
        >
          Torna a Manutenzione
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/maintenance"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
          />
        </svg>
        Torna a Manutenzione
      </Link>

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold tracking-tight">
              {vehicle.brand} {vehicle.model}
              {vehicle.version ? ` ${vehicle.version}` : ""}
            </h2>
            <Link
              href={`/vehicles/${vehicleId}`}
              className="text-sm text-primary hover:underline"
            >
              Vai al veicolo
            </Link>
          </div>
          <p className="mt-1 font-mono text-sm text-muted">
            {vehicle.licensePlate}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {formatMileage(vehicle.currentMileage)}
          </p>
          {alerts.length > 0 && (
            <div className="mt-3">
              <AlertBadges alerts={alerts} />
            </div>
          )}
        </div>
        <Button
          onClick={() => {
            setEditingId(null);
            setEditFormData(undefined);
            setModalOpen(true);
          }}
        >
          Aggiungi manutenzione
        </Button>
      </div>

      {loading ? (
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-border" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <section className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
              Prossime scadenze
            </h3>
            {upcomingDeadlines.length === 0 ? (
              <p className="rounded-xl border border-border bg-background/50 px-4 py-3 text-sm text-muted">
                Nessuna scadenza di manutenzione in arrivo.
              </p>
            ) : (
              <>
                {/* Mobile cards */}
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
                      <p className="mt-2 text-sm text-muted">
                        {[
                          deadline.dueDate
                            ? formatDate(deadline.dueDate)
                            : null,
                          deadline.targetMileage !== null
                            ? formatVehicleMileage(deadline.targetMileage)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </article>
                  ))}
                </div>
                {/* Desktop table */}
                <div className="hidden overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-background/50">
                        {["Tipo", "Scadenza", "Stato"].map((col) => (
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
                        <tr key={deadline.id}>
                          <td className="px-4 py-3 font-medium">
                            {getMaintenanceDeadlineDisplayLabel(deadline)}
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums">
                            {[
                              deadline.targetMileage !== null
                                ? formatVehicleMileage(deadline.targetMileage)
                                : null,
                              deadline.dueDate
                                ? formatDate(deadline.dueDate)
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "—"}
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
              emptyTitle="Nessuna manutenzione"
              emptyDescription="Registra il primo intervento di officina"
              emptyAction={
                <Button size="sm" onClick={() => setModalOpen(true)}>
                  Aggiungi manutenzione
                </Button>
              }
            />
          </section>
        </div>
      )}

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

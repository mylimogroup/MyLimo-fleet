"use client";

import Link from "next/link";
import type { ComputedDeadline, FleetDeadlineRow } from "@/lib/types";
import { getMaintenanceDeadlineDisplayLabel } from "@/lib/maintenance/display";
import { getVehicleMaintenanceDeepLink } from "@/lib/maintenance/utils";
import {
  canCompleteDeadlineAsMaintenance,
  formatRemaining,
  getDeadlineSourceKind,
  isDocumentDerivedDeadline,
} from "@/lib/vehicles/deadlines";
import { getVehicleDocumentDeepLink } from "@/lib/vehicles/documents";
import { formatDate, formatMileage } from "@/lib/vehicles/utils";
import { DeadlinePriorityBadge } from "@/components/deadlines/deadline-priority-badge";
import { EmptyState } from "@/components/ui/empty-state";

type DeadlineRow = ComputedDeadline | FleetDeadlineRow;

function isFleetRow(row: DeadlineRow): row is FleetDeadlineRow {
  return "vehicleId" in row;
}

interface DeadlineTableProps {
  rows: DeadlineRow[];
  showVehicle?: boolean;
  /** Required for vehicle-scoped tables so deep links resolve. */
  vehicleId?: string;
  onEdit?: (row: DeadlineRow) => void;
  onDelete?: (row: DeadlineRow) => void;
  onComplete?: (row: DeadlineRow) => void;
}

function resolveVehicleId(
  row: DeadlineRow,
  vehicleId?: string
): string | null {
  if (isFleetRow(row)) return row.vehicleId;
  return vehicleId ?? null;
}

function resolveDocumentHref(
  row: DeadlineRow,
  vehicleId?: string
): string | null {
  if (!row.sourceDocumentId) return null;
  const id = resolveVehicleId(row, vehicleId);
  if (!id) return null;
  return getVehicleDocumentDeepLink(id, row.sourceDocumentId);
}

function resolveMaintenanceHref(
  row: DeadlineRow,
  vehicleId?: string
): string | null {
  const id = resolveVehicleId(row, vehicleId);
  if (!id) return null;
  return getVehicleMaintenanceDeepLink(id, row.sourceMaintenanceId);
}

function deadlineTypeLabel(row: DeadlineRow): string {
  const source = getDeadlineSourceKind(row);
  if (source === "document") {
    // Document rows already carry Italian labels from getDocumentCategoryLabel.
    return row.label;
  }
  return getMaintenanceDeadlineDisplayLabel(row);
}

function triggerLabel(triggerType: DeadlineRow["triggerType"]): string {
  if (triggerType === "date") return "Data";
  if (triggerType === "mileage") return "Chilometraggio";
  return "Data + chilometraggio";
}

export function DeadlineTable({
  rows,
  showVehicle = true,
  vehicleId,
  onEdit,
  onDelete,
  onComplete,
}: DeadlineTableProps) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={
          <svg
            className="mx-auto h-12 w-12"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
          </svg>
        }
        title="Nessuna scadenza trovata"
        description="Modifica i filtri o aggiungi una nuova scadenza"
      />
    );
  }

  const showActions = Boolean(
    onEdit ||
      onDelete ||
      onComplete ||
      rows.some(
        (row) =>
          isDocumentDerivedDeadline(row) ||
          getDeadlineSourceKind(row) === "maintenance"
      )
  );

  const columns = [
    ...(showVehicle ? ["Veicolo", "Targa"] : []),
    "Tipo scadenza",
    "Criterio",
    "Data",
    "Km obiettivo",
    "Km attuali",
    "Residuo",
    "Priorità",
    ...(showActions ? ["Azioni"] : []),
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Mobile / tablet cards */}
      <div className="divide-y divide-border lg:hidden">
        {rows.map((row) => {
          const source = getDeadlineSourceKind(row);
          const documentHref = resolveDocumentHref(row, vehicleId);
          const maintenanceHref = resolveMaintenanceHref(row, vehicleId);
          const key = `${isFleetRow(row) ? row.vehicleId : "vehicle"}-${row.id}`;

          return (
            <article key={key} className="space-y-3 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">
                    {deadlineTypeLabel(row)}
                  </h3>
                  {showVehicle && isFleetRow(row) ? (
                    <p className="mt-1 text-sm text-muted">
                      <Link
                        href={`/vehicles/${row.vehicleId}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {row.vehicleBrand} {row.vehicleModel}
                      </Link>
                      <span className="mx-1.5 text-border">·</span>
                      <span className="font-mono">{row.licensePlate}</span>
                    </p>
                  ) : null}
                </div>
                <DeadlinePriorityBadge urgency={row.urgency} />
              </div>

              <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">Criterio</dt>
                  <dd className="font-medium">
                    {triggerLabel(row.triggerType)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Residuo</dt>
                  <dd className="font-medium tabular-nums">
                    {formatRemaining(row)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Data</dt>
                  <dd className="font-medium">
                    {row.dueDate ? formatDate(row.dueDate) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Km obiettivo</dt>
                  <dd className="font-medium tabular-nums">
                    {row.targetMileage !== null
                      ? formatMileage(row.targetMileage)
                      : "—"}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                {source === "document" && documentHref ? (
                  <Link
                    href={documentHref}
                    className="min-h-11 flex-1 rounded-lg px-3 py-2.5 text-center text-sm font-medium text-primary hover:bg-primary/10"
                  >
                    Vai al documento
                  </Link>
                ) : null}

                {source === "maintenance" ? (
                  <>
                    {onComplete && canCompleteDeadlineAsMaintenance(row) ? (
                      <button
                        type="button"
                        onClick={() => onComplete(row)}
                        className="min-h-11 flex-1 rounded-lg bg-primary/10 px-3 py-2.5 text-sm font-medium text-primary hover:bg-primary/20"
                      >
                        Completa manutenzione
                      </button>
                    ) : null}
                    {maintenanceHref ? (
                      <Link
                        href={maintenanceHref}
                        className="min-h-11 flex-1 rounded-lg px-3 py-2.5 text-center text-sm font-medium text-primary hover:bg-primary/10"
                      >
                        Vai alla manutenzione
                      </Link>
                    ) : null}
                  </>
                ) : null}

                {source === "manual" ? (
                  <>
                    {onComplete && canCompleteDeadlineAsMaintenance(row) ? (
                      <button
                        type="button"
                        onClick={() => onComplete(row)}
                        className="min-h-11 flex-1 rounded-lg bg-primary/10 px-3 py-2.5 text-sm font-medium text-primary hover:bg-primary/20"
                      >
                        Completa manutenzione
                      </button>
                    ) : null}
                    {row.isEditable && onEdit ? (
                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        className="min-h-11 flex-1 rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-background hover:text-foreground"
                      >
                        Modifica
                      </button>
                    ) : null}
                    {row.isEditable && onDelete ? (
                      <button
                        type="button"
                        onClick={() => onDelete(row)}
                        className="min-h-11 flex-1 rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-red-50 hover:text-red-600"
                      >
                        Elimina
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="border-b border-border bg-background/50">
              {columns.map((col) => (
                <th
                  key={col}
                  className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted ${
                    col === "Azioni" ? "text-right" : "text-left"
                  }`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => {
              const source = getDeadlineSourceKind(row);
              const documentHref = resolveDocumentHref(row, vehicleId);
              const maintenanceHref = resolveMaintenanceHref(row, vehicleId);

              return (
                <tr
                  key={`${isFleetRow(row) ? row.vehicleId : "vehicle"}-${row.id}`}
                  className="hover:bg-background/40"
                >
                  {showVehicle && isFleetRow(row) && (
                    <>
                      <td className="px-4 py-3">
                        <Link
                          href={`/vehicles/${row.vehicleId}`}
                          className="font-medium hover:text-primary"
                        >
                          {row.vehicleBrand} {row.vehicleModel}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {row.licensePlate}
                      </td>
                    </>
                  )}
                  <td className="px-4 py-3 font-medium">
                    {deadlineTypeLabel(row)}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {triggerLabel(row.triggerType)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.dueDate ? formatDate(row.dueDate) : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                    {row.targetMileage !== null
                      ? formatMileage(row.targetMileage)
                      : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                    {formatMileage(row.currentMileage)}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {formatRemaining(row)}
                  </td>
                  <td className="px-4 py-3">
                    <DeadlinePriorityBadge urgency={row.urgency} />
                  </td>
                  {showActions && (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {source === "document" && documentHref ? (
                          <Link
                            href={documentHref}
                            className="rounded-lg px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 hover:underline"
                          >
                            Vai al documento
                          </Link>
                        ) : null}

                        {source === "maintenance" ? (
                          <>
                            {onComplete &&
                              canCompleteDeadlineAsMaintenance(row) && (
                                <button
                                  type="button"
                                  onClick={() => onComplete(row)}
                                  className="rounded-lg bg-primary/10 px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                                >
                                  Completa manutenzione
                                </button>
                              )}
                            {maintenanceHref ? (
                              <Link
                                href={maintenanceHref}
                                className="rounded-lg px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 hover:underline"
                              >
                                Vai alla manutenzione
                              </Link>
                            ) : null}
                          </>
                        ) : null}

                        {source === "manual" ? (
                          <>
                            {onComplete &&
                              canCompleteDeadlineAsMaintenance(row) && (
                                <button
                                  type="button"
                                  onClick={() => onComplete(row)}
                                  className="rounded-lg bg-primary/10 px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                                >
                                  Completa manutenzione
                                </button>
                              )}
                            {row.isEditable && onEdit && (
                              <button
                                type="button"
                                onClick={() => onEdit(row)}
                                className="rounded-lg px-2 py-1.5 text-xs text-muted hover:text-foreground"
                              >
                                Modifica
                              </button>
                            )}
                            {row.isEditable && onDelete && (
                              <button
                                type="button"
                                onClick={() => onDelete(row)}
                                className="rounded-lg px-2 py-1.5 text-xs text-muted hover:text-red-600"
                              >
                                Elimina
                              </button>
                            )}
                          </>
                        ) : null}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

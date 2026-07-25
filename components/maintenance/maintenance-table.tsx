"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import type { MaintenanceListItem } from "@/lib/types";
import {
  formatCurrency,
  formatDate,
  formatMileage,
  getCategoryLabel,
} from "@/lib/maintenance/utils";
import {
  formatNextDueDisplay,
  getMaintenanceStatusLabel,
  maintenanceStatusBadgeVariant,
} from "@/lib/maintenance/display";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

interface MaintenanceTableProps {
  records: MaintenanceListItem[];
  onView?: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  /** Fleet list shows vehicle columns; vehicle-scoped views hide them. */
  showVehicle?: boolean;
  highlightedMaintenanceId?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

function RowActions({
  recordId,
  vehicleId,
  onView,
  onEdit,
  onDelete,
  showVehicleLink,
  touchFriendly = false,
}: {
  recordId: string;
  vehicleId: string;
  onView?: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  showVehicleLink: boolean;
  touchFriendly?: boolean;
}) {
  const buttonClass = touchFriendly
    ? "min-h-11 flex-1 rounded-lg px-3 py-2.5 text-sm font-medium"
    : "rounded-lg px-2 py-1.5 text-xs font-medium";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {onView ? (
        <button
          type="button"
          onClick={() => onView(recordId)}
          className={`${buttonClass} text-muted hover:bg-background hover:text-foreground`}
          aria-label="Visualizza manutenzione"
        >
          Visualizza
        </button>
      ) : showVehicleLink ? (
        <Link
          href={`/maintenance/${vehicleId}`}
          className={`${buttonClass} text-muted hover:bg-background hover:text-foreground`}
          aria-label="Visualizza storico veicolo"
        >
          Visualizza
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => onEdit(recordId)}
        className={`${buttonClass} text-muted hover:bg-background hover:text-foreground`}
        aria-label="Modifica manutenzione"
      >
        Modifica
      </button>
      <button
        type="button"
        onClick={() => onDelete(recordId)}
        className={`${buttonClass} text-muted hover:bg-red-50 hover:text-red-600`}
        aria-label="Elimina manutenzione"
      >
        Elimina
      </button>
    </div>
  );
}

function MobileField({
  label,
  value,
  valueClassName = "",
  children,
}: {
  label: string;
  value?: string;
  valueClassName?: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </dt>
      <dd className={`mt-1 text-sm ${valueClassName}`}>
        {children ?? value}
      </dd>
    </div>
  );
}

export function MaintenanceTable({
  records,
  onView,
  onEdit,
  onDelete,
  showVehicle = true,
  highlightedMaintenanceId = null,
  emptyTitle = "Nessuna manutenzione trovata",
  emptyDescription = "Prova a modificare ricerca o filtri",
  emptyAction,
}: MaintenanceTableProps) {
  useEffect(() => {
    if (!highlightedMaintenanceId) return;
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        `[data-maintenance-id="${CSS.escape(highlightedMaintenanceId)}"]`
      )
    );
    const visible =
      candidates.find((el) => el.getClientRects().length > 0) ?? candidates[0];
    visible?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedMaintenanceId, records]);

  if (records.length === 0) {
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
              d="M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 0 0 4.486-6.336l-3.276 3.277a3.004 3.004 0 0 1-2.25-2.25l3.276-3.276a4.5 4.5 0 0 0-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437 1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008Z"
            />
          </svg>
        }
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const columns = [
    ...(showVehicle ? ["Veicolo", "Targa"] : []),
    "Tipo",
    "Data intervento",
    "Km intervento",
    "Officina / Fornitore",
    "Costo",
    "Prossima scadenza",
    "Stato",
    "Azioni",
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Mobile / tablet — cards */}
      <div className="divide-y divide-border lg:hidden">
        {records.map((record) => {
          const isHighlighted = record.id === highlightedMaintenanceId;

          return (
            <article
              key={record.id}
              data-maintenance-id={record.id}
              className={`space-y-4 p-4 sm:p-5 ${
                isHighlighted
                  ? "bg-primary/5 ring-2 ring-inset ring-primary/40"
                  : ""
              }`}
            >
              {isHighlighted && (
                <p className="text-xs font-medium text-primary">
                  Manutenzione collegata alla scadenza
                </p>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-foreground">
                    {getCategoryLabel(record.category)}
                  </h3>
                  {showVehicle ? (
                    <p className="mt-1 text-sm text-muted">
                      <Link
                        href={`/maintenance/${record.vehicleId}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {record.vehicleBrand} {record.vehicleModel}
                      </Link>
                      <span className="mx-1.5 text-border">·</span>
                      <span className="font-mono">{record.licensePlate}</span>
                    </p>
                  ) : null}
                  <p className="mt-1 text-sm text-muted">
                    {formatDate(record.completedDate)}
                    <span className="mx-1.5 text-border">·</span>
                    <span className="tabular-nums">
                      {formatMileage(record.mileage)}
                    </span>
                  </p>
                </div>
                <Badge variant={maintenanceStatusBadgeVariant(record.status)}>
                  {getMaintenanceStatusLabel(record.status)}
                </Badge>
              </div>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <MobileField
                  label="Officina / Fornitore"
                  value={record.workshop || "—"}
                  valueClassName="font-medium"
                />
                <MobileField
                  label="Costo"
                  value={formatCurrency(record.totalCost)}
                  valueClassName="font-medium tabular-nums"
                />
                <MobileField
                  label="Prossima scadenza"
                  value={formatNextDueDisplay(record)}
                  valueClassName="font-medium"
                />
              </dl>

              <div className="border-t border-border pt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                  Azioni
                </p>
                <RowActions
                  recordId={record.id}
                  vehicleId={record.vehicleId}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  showVehicleLink={showVehicle && !onView}
                  touchFriendly
                />
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[920px] text-sm">
          <thead>
            <tr className="border-b border-border bg-background/50">
              {columns.map((col) => (
                <th
                  key={col}
                  className={`px-3 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted ${
                    col === "Azioni" ? "text-right" : "text-left"
                  } ${col === "Costo" ? "text-right" : ""}`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {records.map((record) => {
              const isHighlighted = record.id === highlightedMaintenanceId;

              return (
                <tr
                  key={record.id}
                  data-maintenance-id={record.id}
                  className={`group transition-colors hover:bg-background/40 ${
                    isHighlighted
                      ? "bg-primary/5 ring-2 ring-inset ring-primary/30"
                      : ""
                  }`}
                >
                  {showVehicle ? (
                    <>
                      <td className="px-3 py-3">
                        <Link
                          href={`/maintenance/${record.vehicleId}`}
                          className="text-sm font-medium hover:text-primary"
                        >
                          {record.vehicleBrand} {record.vehicleModel}
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-mono text-sm">
                        {record.licensePlate}
                      </td>
                    </>
                  ) : null}
                  <td className="px-3 py-3 whitespace-nowrap">
                    {getCategoryLabel(record.category)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {formatDate(record.completedDate)}
                  </td>
                  <td className="px-3 py-3 tabular-nums whitespace-nowrap">
                    {formatMileage(record.mileage)}
                  </td>
                  <td className="max-w-[160px] truncate px-3 py-3">
                    {record.workshop || "—"}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatCurrency(record.totalCost)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {formatNextDueDisplay(record)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <Badge
                      variant={maintenanceStatusBadgeVariant(record.status)}
                    >
                      {getMaintenanceStatusLabel(record.status)}
                    </Badge>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end">
                      <RowActions
                        recordId={record.id}
                        vehicleId={record.vehicleId}
                        onView={onView}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        showVehicleLink={showVehicle && !onView}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

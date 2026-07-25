"use client";

import type { MaintenanceRecord } from "@/lib/types";
import {
  formatCurrency,
  formatDate,
  formatMileage,
  getCategoryLabel,
} from "@/lib/maintenance/utils";
import {
  getMaintenanceStatusLabel,
  maintenanceStatusBadgeVariant,
  recurrenceTriggerLabel,
} from "@/lib/maintenance/display";
import { getRecurrenceTriggerType } from "@/lib/maintenance/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface MaintenanceViewModalProps {
  open: boolean;
  record: MaintenanceRecord | null;
  onClose: () => void;
  onEdit?: () => void;
}

export function MaintenanceViewModal({
  open,
  record,
  onClose,
  onEdit,
}: MaintenanceViewModalProps) {
  if (!record) {
    return (
      <Modal open={open} onClose={onClose} title="Dettaglio manutenzione" size="md">
        <p className="text-sm text-muted">Nessuna manutenzione selezionata.</p>
      </Modal>
    );
  }

  const trigger = getRecurrenceTriggerType(record.recurrence);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Dettaglio manutenzione"
      subtitle={getCategoryLabel(record.category)}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Chiudi
          </Button>
          {onEdit ? (
            <Button onClick={onEdit}>Modifica</Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={maintenanceStatusBadgeVariant(record.status)}>
            {getMaintenanceStatusLabel(record.status)}
          </Badge>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted">
              Data intervento
            </dt>
            <dd className="mt-1 font-medium">
              {formatDate(record.completedDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted">
              Km intervento
            </dt>
            <dd className="mt-1 font-medium tabular-nums">
              {formatMileage(record.mileage)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted">
              Officina / Fornitore
            </dt>
            <dd className="mt-1 font-medium">{record.workshop || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted">Costo</dt>
            <dd className="mt-1 font-medium tabular-nums">
              {formatCurrency(record.totalCost)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase tracking-wider text-muted">
              Descrizione
            </dt>
            <dd className="mt-1 font-medium">{record.description || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted">
              Ricorrenza
            </dt>
            <dd className="mt-1 font-medium">
              {recurrenceTriggerLabel(trigger)}
              {record.recurrence?.enabled && (
                <span className="mt-1 block text-muted">
                  {[
                    record.recurrence.repeatEveryMonths
                      ? `ogni ${record.recurrence.repeatEveryMonths} mesi`
                      : null,
                    record.recurrence.repeatEveryKm
                      ? `ogni ${record.recurrence.repeatEveryKm.toLocaleString("it-IT")} km`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </dd>
          </div>
          {record.notes ? (
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-muted">
                Note
              </dt>
              <dd className="mt-1 rounded-lg bg-background px-3 py-2 text-muted">
                {record.notes}
              </dd>
            </div>
          ) : null}
          {record.invoicePdfUrl ? (
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-muted">
                Fattura
              </dt>
              <dd className="mt-1">
                <a
                  href={record.invoicePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  {record.invoicePdfName ?? "Apri PDF"}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </Modal>
  );
}

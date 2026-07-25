"use client";

import { useState } from "react";
import type { MaintenanceRecord } from "@/lib/types";
import {
  getCategoryLabel,
  formatDate,
  formatMileage,
  formatCurrency,
} from "@/lib/maintenance/utils";
import { getMaintenanceStatusLabel } from "@/lib/maintenance/display";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface MaintenanceDeleteModalProps {
  open: boolean;
  record: MaintenanceRecord | null;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

export function MaintenanceDeleteModal({
  open,
  record,
  onClose,
  onConfirm,
}: MaintenanceDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Elimina manutenzione"
      subtitle="Questa azione non può essere annullata"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Annulla
          </Button>
          <Button
            variant="danger"
            onClick={handleConfirm}
            disabled={deleting || !record}
          >
            {deleting ? "Eliminazione…" : "Elimina"}
          </Button>
        </>
      }
    >
      {record ? (
        <div className="space-y-3 text-sm">
          <p className="text-muted">
            Confermi l&apos;eliminazione di questa manutenzione? La scadenza
            collegata generata da questo intervento verrà rimossa. Le scadenze
            documentali non saranno modificate.
          </p>
          <dl className="space-y-2 rounded-xl border border-border bg-background/50 p-4">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Tipo</dt>
              <dd className="font-medium">
                {getCategoryLabel(record.category)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Data intervento</dt>
              <dd className="font-medium">
                {formatDate(record.completedDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Km intervento</dt>
              <dd className="font-medium">
                {formatMileage(record.mileage)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Officina</dt>
              <dd className="font-medium">{record.workshop || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Costo</dt>
              <dd className="font-medium">
                {formatCurrency(record.totalCost)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Stato</dt>
              <dd className="font-medium">
                {getMaintenanceStatusLabel(record.status)}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </Modal>
  );
}

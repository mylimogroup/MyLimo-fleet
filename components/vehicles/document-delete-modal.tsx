"use client";

import type { VehicleDocument } from "@/lib/types";
import {
  getDocumentCategoryLabel,
  getDocumentStatusForDocument,
  getDocumentStatusLabel,
} from "@/lib/vehicles/documents";
import { formatDate } from "@/lib/vehicles/utils";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface DocumentDeleteModalProps {
  open: boolean;
  document: VehicleDocument | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function DocumentDeleteModal({
  open,
  document,
  onClose,
  onConfirm,
}: DocumentDeleteModalProps) {
  if (!document) return null;

  const status = getDocumentStatusForDocument(document);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Elimina documento"
      subtitle="Questa azione non può essere annullata"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annulla
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Elimina documento
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">
        Sei sicuro di voler eliminare questo documento del veicolo? Se il
        documento genera una scadenza di conformità, questa scomparirà
        automaticamente.
      </p>
      <dl className="mt-4 space-y-2 rounded-lg border border-border bg-background/50 px-4 py-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Tipo documento</dt>
          <dd className="font-medium">
            {getDocumentCategoryLabel(document.category)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Numero documento</dt>
          <dd className="max-w-[240px] truncate text-right font-medium">
            {document.documentNumber || "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Ente / Compagnia / Autorità</dt>
          <dd className="max-w-[240px] truncate text-right font-medium">
            {document.issuer || "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Data scadenza</dt>
          <dd className="font-medium">
            {document.expirationDate
              ? formatDate(document.expirationDate)
              : "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Stato</dt>
          <dd className="font-medium">{getDocumentStatusLabel(status)}</dd>
        </div>
      </dl>
    </Modal>
  );
}

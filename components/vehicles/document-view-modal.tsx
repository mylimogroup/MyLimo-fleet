"use client";

import type { VehicleDocument } from "@/lib/types";
import {
  documentStatusBadgeVariant,
  formatDocumentCost,
  getDocumentCategoryLabel,
  getDocumentStatusForDocument,
  getDocumentStatusLabel,
} from "@/lib/vehicles/documents";
import { formatDate } from "@/lib/vehicles/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface DocumentViewModalProps {
  open: boolean;
  onClose: () => void;
  document: VehicleDocument | null;
  onEdit?: () => void;
}

export function DocumentViewModal({
  open,
  onClose,
  document,
  onEdit,
}: DocumentViewModalProps) {
  if (!document) return null;

  const status = getDocumentStatusForDocument(document);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Dettaglio documento"
      subtitle={getDocumentCategoryLabel(document.category)}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Chiudi
          </Button>
          {onEdit && (
            <Button
              onClick={() => {
                onClose();
                onEdit();
              }}
            >
              Modifica
            </Button>
          )}
        </>
      }
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">Tipo documento</dt>
          <dd className="font-medium">
            {getDocumentCategoryLabel(document.category)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Stato</dt>
          <dd className="mt-0.5">
            <Badge variant={documentStatusBadgeVariant(status)}>
              {getDocumentStatusLabel(status)}
            </Badge>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Numero documento</dt>
          <dd className="font-medium">{document.documentNumber || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Ente / Compagnia / Autorità</dt>
          <dd className="font-medium">{document.issuer || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Data emissione</dt>
          <dd className="font-medium">
            {document.issueDate ? formatDate(document.issueDate) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Data scadenza</dt>
          <dd className="font-medium">
            {document.expirationDate
              ? formatDate(document.expirationDate)
              : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Costo</dt>
          <dd className="font-medium tabular-nums">
            {formatDocumentCost(document.cost)}
          </dd>
        </div>
        {document.notes ? (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Note</dt>
            <dd className="mt-1 rounded-lg bg-background px-3 py-2 text-muted">
              {document.notes}
            </dd>
          </div>
        ) : (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Note</dt>
            <dd className="font-medium">—</dd>
          </div>
        )}
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted">Allegato PDF</dt>
          <dd className="mt-1">
            {document.pdfUrl ? (
              <a
                href={document.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                {document.pdfName ?? "Apri PDF"}
              </a>
            ) : (
              <span className="text-muted">Nessun allegato</span>
            )}
          </dd>
        </div>
      </dl>
    </Modal>
  );
}

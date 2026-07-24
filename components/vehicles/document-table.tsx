"use client";

import { useEffect, type ReactNode } from "react";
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
import { EmptyState } from "@/components/ui/empty-state";

interface DocumentTableProps {
  documents: VehicleDocument[];
  onView: (document: VehicleDocument) => void;
  onEdit: (document: VehicleDocument) => void;
  onDelete: (document: VehicleDocument) => void;
  highlightedDocumentId?: string | null;
}

const ACTIONS_HEADER_CLASS =
  "sticky right-0 z-20 min-w-[200px] bg-background/95 px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted shadow-[-10px_0_12px_-10px_rgba(15,23,42,0.12)]";

const ACTIONS_CELL_CLASS =
  "sticky right-0 z-10 min-w-[200px] bg-card px-4 py-3 shadow-[-10px_0_12px_-10px_rgba(15,23,42,0.12)] group-hover:bg-background/40";

function DocumentRowActions({
  document,
  onView,
  onEdit,
  onDelete,
  className = "",
  touchFriendly = false,
}: {
  document: VehicleDocument;
  onView: (document: VehicleDocument) => void;
  onEdit: (document: VehicleDocument) => void;
  onDelete: (document: VehicleDocument) => void;
  className?: string;
  touchFriendly?: boolean;
}) {
  const buttonClass = touchFriendly
    ? "min-h-11 flex-1 rounded-lg px-3 py-2.5 text-sm font-medium"
    : "rounded-lg px-2 py-1.5 text-xs font-medium";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={() => onView(document)}
        className={`${buttonClass} text-muted hover:bg-background hover:text-foreground`}
        aria-label="Visualizza documento"
      >
        Visualizza
      </button>
      <button
        type="button"
        onClick={() => onEdit(document)}
        className={`${buttonClass} text-muted hover:bg-background hover:text-foreground`}
        aria-label="Modifica documento"
      >
        Modifica
      </button>
      <button
        type="button"
        onClick={() => onDelete(document)}
        className={`${buttonClass} text-muted hover:bg-red-50 hover:text-red-600`}
        aria-label="Elimina documento"
      >
        Elimina
      </button>
    </div>
  );
}

function MobileDocumentField({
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

export function DocumentTable({
  documents,
  onView,
  onEdit,
  onDelete,
  highlightedDocumentId = null,
}: DocumentTableProps) {
  useEffect(() => {
    if (!highlightedDocumentId) return;
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        `[data-document-id="${CSS.escape(highlightedDocumentId)}"]`
      )
    );
    const visible =
      candidates.find((el) => el.getClientRects().length > 0) ?? candidates[0];
    visible?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedDocumentId, documents]);

  if (documents.length === 0) {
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
              d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
          </svg>
        }
        title="Nessun documento"
        description="Aggiungi assicurazione, revisione, bollo o autorizzazione NCC"
      />
    );
  }

  const columns = [
    "Tipo documento",
    "Numero",
    "Ente / Compagnia",
    "Scadenza",
    "Stato",
    "Costo",
    "Azioni",
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Mobile / tablet primary UI — cards, not a scrolling table */}
      <div className="divide-y divide-border lg:hidden">
        {documents.map((document) => {
          const status = getDocumentStatusForDocument(document);
          const isHighlighted = document.id === highlightedDocumentId;

          return (
            <article
              key={document.id}
              data-document-id={document.id}
              className={`space-y-4 p-4 sm:p-5 ${
                isHighlighted
                  ? "bg-primary/5 ring-2 ring-inset ring-primary/40"
                  : ""
              }`}
            >
              {isHighlighted && (
                <p className="text-xs font-medium text-primary">
                  Documento collegato alla scadenza
                </p>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-foreground">
                    {getDocumentCategoryLabel(document.category)}
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    Scadenza:{" "}
                    <span className="font-medium text-foreground">
                      {document.expirationDate
                        ? formatDate(document.expirationDate)
                        : "—"}
                    </span>
                  </p>
                </div>
                <Badge variant={documentStatusBadgeVariant(status)}>
                  {getDocumentStatusLabel(status)}
                </Badge>
              </div>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {document.documentNumber ? (
                  <MobileDocumentField
                    label="Numero documento"
                    value={document.documentNumber}
                    valueClassName="font-medium break-all"
                  />
                ) : null}
                {document.issuer ? (
                  <MobileDocumentField
                    label="Ente / Compagnia"
                    value={document.issuer}
                    valueClassName="font-medium"
                  />
                ) : null}
                {document.cost !== null ? (
                  <MobileDocumentField
                    label="Costo"
                    value={formatDocumentCost(document.cost)}
                    valueClassName="font-medium tabular-nums"
                  />
                ) : null}
                {document.pdfUrl ? (
                  <MobileDocumentField label="Allegato PDF">
                    <a
                      href={document.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      {document.pdfName ?? "Apri PDF"}
                    </a>
                  </MobileDocumentField>
                ) : null}
              </dl>

              <div className="border-t border-border pt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                  Azioni
                </p>
                <DocumentRowActions
                  document={document}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  touchFriendly
                />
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
                  className={
                    col === "Azioni"
                      ? ACTIONS_HEADER_CLASS
                      : `px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted ${
                          col === "Costo" ? "text-right" : ""
                        }`
                  }
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {documents.map((document) => {
              const status = getDocumentStatusForDocument(document);
              const isHighlighted = document.id === highlightedDocumentId;

              return (
                <tr
                  key={document.id}
                  data-document-id={document.id}
                  className={`group hover:bg-background/40 ${
                    isHighlighted ? "bg-primary/5 ring-2 ring-inset ring-primary/30" : ""
                  }`}
                >
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    <div className="space-y-1">
                      <span>{getDocumentCategoryLabel(document.category)}</span>
                      {isHighlighted && (
                        <p className="text-xs font-medium text-primary">
                          Documento collegato alla scadenza
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="max-w-[140px] truncate px-4 py-3">
                    {document.documentNumber || "—"}
                  </td>
                  <td className="max-w-[160px] truncate px-4 py-3">
                    {document.issuer || "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {document.expirationDate
                      ? formatDate(document.expirationDate)
                      : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge variant={documentStatusBadgeVariant(status)}>
                      {getDocumentStatusLabel(status)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatDocumentCost(document.cost)}
                  </td>
                  <td className={ACTIONS_CELL_CLASS}>
                    <DocumentRowActions
                      document={document}
                      onView={onView}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      className="justify-end whitespace-nowrap"
                    />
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

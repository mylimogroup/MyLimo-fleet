"use client";

import { useState } from "react";
import type {
  Vehicle,
  VehicleDocument,
  VehicleDocumentFormData,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { DocumentDeleteModal } from "@/components/vehicles/document-delete-modal";
import { DocumentModal } from "@/components/vehicles/document-modal";
import { DocumentTable } from "@/components/vehicles/document-table";
import { DocumentViewModal } from "@/components/vehicles/document-view-modal";

interface DocumentsTabProps {
  vehicle: Vehicle;
  onUpdateDocuments: (documents: VehicleDocument[]) => void | Promise<void>;
  highlightedDocumentId?: string | null;
}

export function DocumentsTab({
  vehicle,
  onUpdateDocuments,
  highlightedDocumentId = null,
}: DocumentsTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<VehicleDocument | null>(null);
  const [viewingDoc, setViewingDoc] = useState<VehicleDocument | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<VehicleDocument | null>(null);

  const handleSave = async (data: VehicleDocumentFormData) => {
    const now = new Date().toISOString();
    const cost = data.cost === "" ? null : data.cost;
    const normalized = {
      ...data,
      cost,
    };

    const nextDocuments = editingDoc
      ? vehicle.documents.map((d) =>
          d.id === editingDoc.id
            ? { ...d, ...normalized, updatedAt: now }
            : d
        )
      : [
          ...vehicle.documents,
          {
            id: crypto.randomUUID(),
            ...normalized,
            createdAt: now,
            updatedAt: now,
          },
        ];

    // Persist first; leave editingDoc set until the modal onClose runs so the
    // DocumentModal key stays stable for the whole save (avoids remount races).
    await onUpdateDocuments(nextDocuments);
  };

  const handleView = (doc: VehicleDocument) => {
    setViewingDoc(doc);
    setViewOpen(true);
  };

  const handleEdit = (doc: VehicleDocument) => {
    setViewOpen(false);
    setViewingDoc(null);
    setEditingDoc(doc);
    setModalOpen(true);
  };

  const handleDeleteRequest = (doc: VehicleDocument) => {
    setDeletingDoc(doc);
    setDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingDoc) return;

    if (deletingDoc.pdfUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(deletingDoc.pdfUrl);
    }

    await onUpdateDocuments(
      vehicle.documents.filter((d) => d.id !== deletingDoc.id)
    );
    setDeleteOpen(false);
    setDeletingDoc(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            setEditingDoc(null);
            setModalOpen(true);
          }}
        >
          Aggiungi documento
        </Button>
      </div>

      <DocumentTable
        documents={vehicle.documents}
        onView={handleView}
        onEdit={handleEdit}
        onDelete={handleDeleteRequest}
        highlightedDocumentId={highlightedDocumentId}
      />

      <DocumentModal
        key={editingDoc?.id ?? "new"}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingDoc(null);
        }}
        onSave={handleSave}
        initialData={editingDoc ?? undefined}
        existingDocuments={vehicle.documents}
        mode={editingDoc ? "edit" : "create"}
      />

      <DocumentViewModal
        open={viewOpen}
        onClose={() => {
          setViewOpen(false);
          setViewingDoc(null);
        }}
        document={viewingDoc}
        onEdit={
          viewingDoc
            ? () => {
                handleEdit(viewingDoc);
              }
            : undefined
        }
      />

      <DocumentDeleteModal
        open={deleteOpen}
        document={deletingDoc}
        onClose={() => {
          setDeleteOpen(false);
          setDeletingDoc(null);
        }}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}

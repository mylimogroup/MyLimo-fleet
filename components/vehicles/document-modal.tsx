"use client";

import { useMemo, useState } from "react";
import type {
  VehicleDocument,
  VehicleDocumentFormData,
} from "@/lib/types";
import {
  getAvailableDocumentCategories,
  getDocumentCategoryLabel,
  requiresExpiry,
  validateVehicleDocumentForm,
  VEHICLE_DOCUMENT_CATEGORIES,
} from "@/lib/vehicles/documents";
import { parseMoneyField } from "@/lib/vehicles/money";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface DocumentModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: VehicleDocumentFormData) => void | Promise<void>;
  initialData?: VehicleDocument;
  existingDocuments?: VehicleDocument[];
  mode?: "create" | "edit";
}

function emptyForm(
  preferredCategory?: VehicleDocumentFormData["category"]
): VehicleDocumentFormData {
  return {
    category: preferredCategory ?? "insurance",
    documentNumber: "",
    issueDate: null,
    expirationDate: null,
    issuer: "",
    cost: "",
    notes: "",
    pdfUrl: null,
    pdfName: null,
    fileStorageKey: null,
  };
}

function toFormData(document: VehicleDocument): VehicleDocumentFormData {
  return {
    category: document.category,
    documentNumber: document.documentNumber,
    issueDate: document.issueDate,
    expirationDate: document.expirationDate,
    issuer: document.issuer,
    cost: document.cost ?? "",
    notes: document.notes,
    pdfUrl: document.pdfUrl,
    pdfName: document.pdfName,
    fileStorageKey: document.fileStorageKey,
  };
}

export function DocumentModal({
  open,
  onClose,
  onSave,
  initialData,
  existingDocuments = [],
  mode = "create",
}: DocumentModalProps) {
  const categoryOptions = useMemo(() => {
    const available = getAvailableDocumentCategories(
      existingDocuments,
      initialData?.id
    );

    if (
      initialData &&
      !available.some((option) => option.value === initialData.category)
    ) {
      const fallback = VEHICLE_DOCUMENT_CATEGORIES.find(
        (option) => option.value === initialData.category
      );
      return [
        {
          value: initialData.category,
          label:
            fallback?.label ?? getDocumentCategoryLabel(initialData.category),
          requiresExpiry: requiresExpiry(initialData.category),
        },
        ...available,
      ];
    }

    return available;
  }, [existingDocuments, initialData]);

  const [formData, setFormData] = useState<VehicleDocumentFormData>(() => {
    if (initialData) return toFormData(initialData);
    const firstAvailable = getAvailableDocumentCategories(existingDocuments)[0]
      ?.value;
    return emptyForm(firstAvailable);
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const expiryRequired = requiresExpiry(formData.category);
  const selectValue = categoryOptions.some(
    (option) => option.value === formData.category
  )
    ? formData.category
    : (categoryOptions[0]?.value ?? formData.category);

  const handleChange = (partial: Partial<VehicleDocumentFormData>) => {
    setError(null);
    setFormData((prev) => ({ ...prev, ...partial }));
  };

  const handleSave = async () => {
    const dataToSave: VehicleDocumentFormData = {
      ...formData,
      category: selectValue,
    };

    const validationError = validateVehicleDocumentForm(
      dataToSave,
      existingDocuments,
      initialData?.id
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    const cost = parseMoneyField(dataToSave.cost);
    setSaving(true);
    try {
      await onSave({
        ...dataToSave,
        cost: cost ?? "",
        documentNumber: dataToSave.documentNumber.trim(),
        issuer: dataToSave.issuer.trim(),
        notes: dataToSave.notes.trim(),
      });
      setFormData(emptyForm());
      setError(null);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setFormData(initialData ? toFormData(initialData) : emptyForm());
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={mode === "create" ? "Aggiungi documento" : "Modifica documento"}
      subtitle="Gestisci i documenti di conformità del veicolo"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Annulla
          </Button>
          <Button
            onClick={handleSave}
            disabled={categoryOptions.length === 0 || saving}
          >
            {mode === "create" ? "Aggiungi documento" : "Salva modifiche"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label="Tipo documento"
          value={selectValue}
          onChange={(e) =>
            handleChange({
              category: e.target.value as VehicleDocumentFormData["category"],
            })
          }
          options={categoryOptions.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
          disabled={categoryOptions.length === 0}
        />

        <Input
          label="Numero documento"
          value={formData.documentNumber}
          onChange={(e) => handleChange({ documentNumber: e.target.value })}
          placeholder="Es. polizza, ricevuta, autorizzazione…"
        />

        <Input
          label="Emittente / autorità / compagnia"
          value={formData.issuer}
          onChange={(e) => handleChange({ issuer: e.target.value })}
          placeholder="Es. Generali, Motorizzazione, Comune…"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Data di emissione"
            type="date"
            value={formData.issueDate ?? ""}
            onChange={(e) =>
              handleChange({ issueDate: e.target.value || null })
            }
          />
          <Input
            label={expiryRequired ? "Data di scadenza *" : "Data di scadenza"}
            type="date"
            value={formData.expirationDate ?? ""}
            onChange={(e) =>
              handleChange({ expirationDate: e.target.value || null })
            }
            required={expiryRequired}
          />
        </div>

        {!expiryRequired && (
          <p className="text-xs text-muted">
            La scadenza è facoltativa per Libretto, Leasing / Noleggio e Altro.
          </p>
        )}
        {expiryRequired && (
          <p className="text-xs text-muted">
            Scadenza obbligatoria per Assicurazione, Revisione, Bollo e
            Autorizzazione NCC.
          </p>
        )}

        <Input
          label="Costo (€)"
          type="number"
          min={0}
          step="0.01"
          value={formData.cost}
          onChange={(e) =>
            handleChange({
              cost: e.target.value === "" ? "" : Number(e.target.value),
            })
          }
          placeholder="0,00"
        />

        <Textarea
          label="Note"
          value={formData.notes}
          onChange={(e) => handleChange({ notes: e.target.value })}
          placeholder="Note aggiuntive…"
          className="min-h-[88px]"
        />

        <FileUpload
          label="Allegato PDF"
          accept=".pdf,application/pdf"
          onFilesSelected={(files) => {
            const file = files[0];
            if (file) {
              if (formData.pdfUrl?.startsWith("blob:")) {
                URL.revokeObjectURL(formData.pdfUrl);
              }
              handleChange({
                pdfUrl: URL.createObjectURL(file),
                pdfName: file.name,
              });
            }
          }}
          hint="Solo PDF — allegato temporaneo (si perde al ricaricamento)"
        />
        {formData.pdfName && (
          <div className="flex items-center justify-between gap-2 text-sm text-muted">
            <span>Allegato: {formData.pdfName}</span>
            <button
              type="button"
              className="text-red-600 hover:underline"
              onClick={() => {
                if (formData.pdfUrl?.startsWith("blob:")) {
                  URL.revokeObjectURL(formData.pdfUrl);
                }
                handleChange({ pdfUrl: null, pdfName: null });
              }}
            >
              Rimuovi
            </button>
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {categoryOptions.length === 0 && (
          <p className="text-sm text-muted">
            Tutti i documenti di conformità sono già presenti. Modifica un
            documento esistente.
          </p>
        )}
      </div>
    </Modal>
  );
}

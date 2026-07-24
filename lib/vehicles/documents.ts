import type {
  VehicleDocument,
  VehicleDocumentCategory,
  VehicleDocumentFormData,
  VehicleDocumentStatus,
} from "@/lib/types";
import { daysUntil } from "@/lib/vehicles/utils";

/** Days before expiry when status becomes "expiring_soon". */
export const DOCUMENT_EXPIRING_SOON_DAYS = 30;

/**
 * Compliance document types whose expiry feeds the Deadlines engine (Step 2+).
 * Insurance, Revisione, Bollo, Autorizzazione NCC.
 */
export const COMPLIANCE_DOCUMENT_CATEGORIES = [
  "insurance",
  "vehicle_inspection",
  "road_tax",
  "ncc_authorization",
] as const satisfies readonly VehicleDocumentCategory[];

export type ComplianceDocumentCategory =
  (typeof COMPLIANCE_DOCUMENT_CATEGORIES)[number];

/** Document types that may exist without an expiry date. */
export const OPTIONAL_EXPIRY_DOCUMENT_CATEGORIES = [
  "registration_certificate",
  "leasing_contract",
  "other",
] as const satisfies readonly VehicleDocumentCategory[];

export const VEHICLE_DOCUMENT_CATEGORIES: {
  value: VehicleDocumentCategory;
  label: string;
  requiresExpiry: boolean;
}[] = [
  { value: "insurance", label: "Assicurazione", requiresExpiry: true },
  { value: "vehicle_inspection", label: "Revisione", requiresExpiry: true },
  { value: "road_tax", label: "Bollo", requiresExpiry: true },
  {
    value: "ncc_authorization",
    label: "Autorizzazione NCC",
    requiresExpiry: true,
  },
  {
    value: "registration_certificate",
    label: "Libretto",
    requiresExpiry: false,
  },
  {
    value: "leasing_contract",
    label: "Leasing / Noleggio",
    requiresExpiry: false,
  },
  { value: "other", label: "Altro", requiresExpiry: false },
];

export const DOCUMENT_STATUS_LABELS: Record<VehicleDocumentStatus, string> = {
  valid: "Valido",
  expiring_soon: "In scadenza",
  expired: "Scaduto",
  no_expiry: "Nessuna scadenza",
};

export function isComplianceDocumentCategory(
  category: VehicleDocumentCategory
): category is ComplianceDocumentCategory {
  return (
    COMPLIANCE_DOCUMENT_CATEGORIES as readonly VehicleDocumentCategory[]
  ).includes(category);
}

export function requiresExpiry(category: VehicleDocumentCategory): boolean {
  return (
    VEHICLE_DOCUMENT_CATEGORIES.find((c) => c.value === category)
      ?.requiresExpiry ?? false
  );
}

export function getDocumentCategoryLabel(
  category: VehicleDocumentCategory
): string {
  return (
    VEHICLE_DOCUMENT_CATEGORIES.find((c) => c.value === category)?.label ??
    category
  );
}

export function getDocumentStatusLabel(status: VehicleDocumentStatus): string {
  return DOCUMENT_STATUS_LABELS[status];
}

/**
 * Single shared status helper for all document UIs and downstream consumers.
 * - no_expiry: no expiration date set
 * - expired: expiration date is today or in the past
 * - expiring_soon: within DOCUMENT_EXPIRING_SOON_DAYS
 * - valid: more than DOCUMENT_EXPIRING_SOON_DAYS remaining
 */
export function getDocumentStatus(
  expirationDate: string | null | undefined
): VehicleDocumentStatus {
  if (!expirationDate) return "no_expiry";

  const days = daysUntil(expirationDate);
  if (days <= 0) return "expired";
  if (days <= DOCUMENT_EXPIRING_SOON_DAYS) return "expiring_soon";
  return "valid";
}

export function getDocumentStatusForDocument(
  document: Pick<VehicleDocument, "expirationDate">
): VehicleDocumentStatus {
  return getDocumentStatus(document.expirationDate);
}

export function documentStatusBadgeVariant(
  status: VehicleDocumentStatus
): "success" | "warning" | "danger" | "default" {
  if (status === "valid") return "success";
  if (status === "expiring_soon") return "warning";
  if (status === "expired") return "danger";
  return "default";
}

export function formatDocumentCost(amount: number | null): string {
  if (amount === null) return "—";
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Stable deep link to a vehicle Documents tab, optionally focusing one document. */
export function getVehicleDocumentDeepLink(
  vehicleId: string,
  documentId?: string | null
): string {
  const params = new URLSearchParams({ tab: "documents" });
  if (documentId) {
    params.set("documentId", documentId);
  }
  return `/vehicles/${vehicleId}?${params.toString()}`;
}

/**
 * Compliance types (Assicurazione, Revisione, Bollo, Autorizzazione NCC)
 * may appear only once per vehicle.
 */
export function hasDuplicateComplianceDocument(
  documents: Array<Pick<VehicleDocument, "id" | "category">>,
  category: VehicleDocumentCategory,
  excludeDocumentId?: string
): boolean {
  if (!isComplianceDocumentCategory(category)) return false;
  return documents.some(
    (doc) =>
      doc.category === category &&
      (excludeDocumentId === undefined || doc.id !== excludeDocumentId)
  );
}

export function getAvailableDocumentCategories(
  documents: Array<Pick<VehicleDocument, "id" | "category">>,
  excludeDocumentId?: string
): typeof VEHICLE_DOCUMENT_CATEGORIES {
  return VEHICLE_DOCUMENT_CATEGORIES.filter((option) => {
    if (!isComplianceDocumentCategory(option.value)) return true;
    return !hasDuplicateComplianceDocument(
      documents,
      option.value,
      excludeDocumentId
    );
  });
}

export function validateVehicleDocumentForm(
  data: Pick<VehicleDocumentFormData, "category" | "expirationDate">,
  documents: Array<Pick<VehicleDocument, "id" | "category">>,
  excludeDocumentId?: string
): string | null {
  if (requiresExpiry(data.category) && !data.expirationDate) {
    return "La data di scadenza è obbligatoria per questo tipo di documento.";
  }

  if (
    hasDuplicateComplianceDocument(
      documents,
      data.category,
      excludeDocumentId
    )
  ) {
    return `Esiste già un documento "${getDocumentCategoryLabel(data.category)}" per questo veicolo. Modifica quello esistente.`;
  }

  return null;
}

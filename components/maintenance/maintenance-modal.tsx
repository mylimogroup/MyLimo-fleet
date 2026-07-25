"use client";

import { useEffect, useState } from "react";
import type {
  MaintenanceFormData,
  MaintenanceStatus,
  MaintenanceTriggerType,
  TireType,
} from "@/lib/types";
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_STATUS_LABELS,
  TIRE_ROTATION_INTERVALS,
} from "@/lib/maintenance/constants";
import { getRecurrenceTriggerType } from "@/lib/maintenance/domain";
import { maintenanceValidationField } from "@/lib/maintenance/display";
import { createEmptyMaintenanceForm } from "@/lib/maintenance/repository";
import {
  MaintenanceValidationError,
  validateMaintenanceForm,
} from "@/lib/maintenance/validation";
import { getVehicleRepository } from "@/lib/vehicles/service";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface MaintenanceModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: MaintenanceFormData) => void | Promise<void>;
  initialData?: MaintenanceFormData;
  mode?: "create" | "edit" | "complete";
  defaultVehicleId?: string;
  lockVehicle?: boolean;
  lockCategory?: boolean;
  completeLabel?: string;
}

function emptyTireDetails() {
  return {
    tireType: "all_season" as TireType,
    brand: "",
    model: "",
    size: "",
    installationDate: new Date().toISOString().split("T")[0],
    installationMileage: 0,
  };
}

function applyRecurrenceTrigger(
  current: MaintenanceFormData["recurrence"],
  trigger: MaintenanceTriggerType
): MaintenanceFormData["recurrence"] {
  if (trigger === "none") {
    return {
      enabled: false,
      repeatEveryKm: null,
      repeatEveryMonths: null,
    };
  }
  if (trigger === "date") {
    return {
      enabled: true,
      repeatEveryKm: null,
      repeatEveryMonths: current.repeatEveryMonths || 12,
    };
  }
  if (trigger === "mileage") {
    return {
      enabled: true,
      repeatEveryKm: current.repeatEveryKm || 15000,
      repeatEveryMonths: null,
    };
  }
  return {
    enabled: true,
    repeatEveryKm: current.repeatEveryKm || 15000,
    repeatEveryMonths: current.repeatEveryMonths || 12,
  };
}

export function MaintenanceModal({
  open,
  onClose,
  onSave,
  initialData,
  mode = "create",
  defaultVehicleId,
  lockVehicle = false,
  lockCategory = false,
  completeLabel,
}: MaintenanceModalProps) {
  const [formData, setFormData] = useState<MaintenanceFormData>(() => {
    const base = initialData ?? createEmptyMaintenanceForm();
    if (defaultVehicleId && !base.vehicleId) {
      return { ...base, vehicleId: defaultVehicleId };
    }
    return base;
  });
  const [vehicles, setVehicles] = useState<
    { value: string; label: string; mileage: number }[]
  >([]);
  const [customRotationKm, setCustomRotationKm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getVehicleRepository()
      .list()
      .then((list) => {
        setVehicles(
          list.map((v) => ({
            value: v.id,
            label: `${v.licensePlate} — ${v.brand} ${v.model}`,
            mileage: v.currentMileage,
          }))
        );
      });
  }, []);

  const handleChange = (partial: Partial<MaintenanceFormData>) => {
    setError(null);
    setFormData((prev) => ({ ...prev, ...partial }));
  };

  const selectedVehicle = vehicles.find((v) => v.value === formData.vehicleId);
  const isTireReplacement = formData.category === "tire_replacement";
  const recurrenceTrigger = getRecurrenceTriggerType(formData.recurrence);
  const field = error ? maintenanceValidationField(error) : null;

  const handleSave = async () => {
    if (saving) return;

    const validationError = validateMaintenanceForm(formData, {
      currentMileage: selectedVehicle?.mileage ?? null,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(formData);
      setFormData(createEmptyMaintenanceForm());
      setError(null);
      onClose();
    } catch (err) {
      const message =
        err instanceof MaintenanceValidationError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Impossibile salvare la manutenzione.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (saving) return;
    setFormData(initialData ?? createEmptyMaintenanceForm());
    setError(null);
    onClose();
  };

  const modalTitle =
    mode === "complete"
      ? completeLabel ?? "Completa manutenzione"
      : mode === "create"
        ? "Aggiungi manutenzione"
        : "Modifica manutenzione";
  const modalSubtitle =
    mode === "complete"
      ? "Registra l'intervento e pianifica la prossima scadenza se necessario"
      : "Registra un intervento di officina o manutenzione meccanica";

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Annulla
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving
              ? "Salvataggio…"
              : mode === "complete"
                ? "Completa e pianifica"
                : mode === "create"
                  ? "Salva manutenzione"
                  : "Salva modifiche"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Veicolo"
            value={formData.vehicleId}
            onChange={(e) => {
              const vehicle = vehicles.find((v) => v.value === e.target.value);
              handleChange({
                vehicleId: e.target.value,
                mileage: vehicle?.mileage ?? formData.mileage,
              });
            }}
            disabled={lockVehicle || saving}
            options={[
              { value: "", label: "Seleziona veicolo…" },
              ...vehicles.map((v) => ({ value: v.value, label: v.label })),
            ]}
            className="sm:col-span-2"
            error={field === "vehicleId" ? error ?? undefined : undefined}
          />
          <Select
            label="Tipo intervento"
            value={formData.category}
            onChange={(e) => {
              const category = e.target
                .value as MaintenanceFormData["category"];
              handleChange({
                category,
                tireDetails:
                  category === "tire_replacement"
                    ? formData.tireDetails ?? emptyTireDetails()
                    : null,
              });
            }}
            disabled={lockCategory || saving}
            options={MAINTENANCE_CATEGORIES.map((c) => ({
              value: c.value,
              label: c.label,
            }))}
            className="sm:col-span-2"
            error={field === "category" ? error ?? undefined : undefined}
          />
          <Input
            label="Data intervento"
            type="date"
            value={formData.completedDate}
            onChange={(e) => handleChange({ completedDate: e.target.value })}
            disabled={saving}
            error={field === "completedDate" ? error ?? undefined : undefined}
          />
          <div>
            <Input
              label="Chilometraggio"
              type="number"
              value={formData.mileage}
              onChange={(e) =>
                handleChange({
                  mileage: e.target.value ? Number(e.target.value) : "",
                })
              }
              min={0}
              disabled={saving}
              error={field === "mileage" ? error ?? undefined : undefined}
            />
            {selectedVehicle && (
              <p className="mt-1 text-xs text-muted">
                Attuale: {selectedVehicle.mileage.toLocaleString("it-IT")} km
              </p>
            )}
          </div>
          <Input
            label="Officina / Fornitore"
            value={formData.workshop}
            onChange={(e) => handleChange({ workshop: e.target.value })}
            disabled={saving}
          />
          <Select
            label="Stato"
            value={formData.status}
            onChange={(e) => {
              const status = e.target.value as MaintenanceStatus;
              if (status === "cancelled") {
                handleChange({
                  status,
                  recurrence: {
                    enabled: false,
                    repeatEveryKm: null,
                    repeatEveryMonths: null,
                  },
                  tireRotationReminder: {
                    enabled: false,
                    intervalKm: formData.tireRotationReminder.intervalKm,
                  },
                });
              } else {
                handleChange({ status });
              }
            }}
            disabled={saving}
            options={(
              Object.entries(MAINTENANCE_STATUS_LABELS) as [
                MaintenanceStatus,
                string,
              ][]
            ).map(([value, label]) => ({ value, label }))}
            error={field === "status" ? error ?? undefined : undefined}
          />
          <Input
            label="Descrizione"
            value={formData.description}
            onChange={(e) => handleChange({ description: e.target.value })}
            className="sm:col-span-2"
            required
            disabled={saving}
            error={field === "description" ? error ?? undefined : undefined}
          />
          <Input
            label="Costo (€)"
            type="number"
            value={formData.totalCost}
            onChange={(e) =>
              handleChange({
                totalCost: e.target.value ? Number(e.target.value) : "",
              })
            }
            min={0}
            step="0.01"
            disabled={saving}
            error={field === "totalCost" ? error ?? undefined : undefined}
          />
          <Input
            label="Di cui manodopera (€)"
            type="number"
            value={formData.labourCost}
            onChange={(e) =>
              handleChange({
                labourCost: e.target.value ? Number(e.target.value) : "",
              })
            }
            min={0}
            step="0.01"
            disabled={saving}
            error={field === "labourCost" ? error ?? undefined : undefined}
          />
        </div>

        {isTireReplacement && (
          <div className="space-y-4 rounded-xl border border-border bg-background/50 p-4">
            <p className="text-sm font-semibold">Dettagli pneumatici</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Tipo pneumatico"
                value={formData.tireDetails?.tireType ?? "all_season"}
                onChange={(e) =>
                  handleChange({
                    tireDetails: {
                      ...(formData.tireDetails ?? emptyTireDetails()),
                      tireType: e.target.value as TireType,
                    },
                  })
                }
                disabled={saving}
                options={[
                  { value: "summer", label: "Estivi" },
                  { value: "winter", label: "Invernali" },
                  { value: "all_season", label: "Quattro stagioni" },
                ]}
              />
              <Input
                label="Marca"
                value={formData.tireDetails?.brand ?? ""}
                onChange={(e) =>
                  handleChange({
                    tireDetails: {
                      ...(formData.tireDetails ?? emptyTireDetails()),
                      brand: e.target.value,
                    },
                  })
                }
                disabled={saving}
              />
              <Input
                label="Modello"
                value={formData.tireDetails?.model ?? ""}
                onChange={(e) =>
                  handleChange({
                    tireDetails: {
                      ...(formData.tireDetails ?? emptyTireDetails()),
                      model: e.target.value,
                    },
                  })
                }
                disabled={saving}
              />
              <Input
                label="Misura"
                value={formData.tireDetails?.size ?? ""}
                onChange={(e) =>
                  handleChange({
                    tireDetails: {
                      ...(formData.tireDetails ?? emptyTireDetails()),
                      size: e.target.value,
                    },
                  })
                }
                placeholder="es. 245/45 R19"
                disabled={saving}
              />
              <Input
                label="Data installazione"
                type="date"
                value={formData.tireDetails?.installationDate ?? ""}
                onChange={(e) =>
                  handleChange({
                    tireDetails: {
                      ...(formData.tireDetails ?? emptyTireDetails()),
                      installationDate: e.target.value,
                    },
                  })
                }
                disabled={saving}
              />
              <Input
                label="Km installazione"
                type="number"
                value={formData.tireDetails?.installationMileage ?? ""}
                onChange={(e) =>
                  handleChange({
                    tireDetails: {
                      ...(formData.tireDetails ?? emptyTireDetails()),
                      installationMileage: Number(e.target.value) || 0,
                    },
                    mileage: Number(e.target.value) || formData.mileage,
                  })
                }
                min={0}
                disabled={saving}
              />
            </div>

            {formData.status !== "cancelled" && (
              <div className="space-y-3 border-t border-border pt-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={formData.tireRotationReminder.enabled}
                    onChange={(e) =>
                      handleChange({
                        tireRotationReminder: {
                          ...formData.tireRotationReminder,
                          enabled: e.target.checked,
                        },
                      })
                    }
                    className="rounded border-border"
                    disabled={saving}
                  />
                  Pianifica inversione pneumatici?
                </label>
                {formData.tireRotationReminder.enabled && (
                  <div className="flex flex-wrap gap-2">
                    {TIRE_ROTATION_INTERVALS.map((interval) => (
                      <button
                        key={interval.value}
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setCustomRotationKm(false);
                          handleChange({
                            tireRotationReminder: {
                              enabled: true,
                              intervalKm: interval.value,
                            },
                          });
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                          !customRotationKm &&
                          formData.tireRotationReminder.intervalKm ===
                            interval.value
                            ? "border-accent bg-accent/10 font-medium"
                            : "border-border hover:border-accent/50"
                        }`}
                      >
                        {interval.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setCustomRotationKm(true)}
                      className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                        customRotationKm
                          ? "border-accent bg-accent/10 font-medium"
                          : "border-border hover:border-accent/50"
                      }`}
                    >
                      Personalizzato
                    </button>
                    {customRotationKm && (
                      <Input
                        type="number"
                        value={formData.tireRotationReminder.intervalKm}
                        onChange={(e) =>
                          handleChange({
                            tireRotationReminder: {
                              enabled: true,
                              intervalKm: Number(e.target.value) || 10000,
                            },
                          })
                        }
                        min={1000}
                        className="w-32"
                        aria-label="Intervallo inversione personalizzato"
                        disabled={saving}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {!isTireReplacement && formData.status !== "cancelled" && (
          <div className="space-y-4 rounded-xl border border-border bg-background/50 p-4">
            <Select
              label="Ricorrenza"
              value={recurrenceTrigger}
              onChange={(e) =>
                handleChange({
                  recurrence: applyRecurrenceTrigger(
                    formData.recurrence,
                    e.target.value as MaintenanceTriggerType
                  ),
                })
              }
              disabled={saving}
              options={[
                { value: "none", label: "Nessuna" },
                { value: "date", label: "Data" },
                { value: "mileage", label: "Chilometraggio" },
                { value: "both", label: "Data + chilometraggio" },
              ]}
              error={field === "recurrence" ? error ?? undefined : undefined}
            />
            {(recurrenceTrigger === "date" ||
              recurrenceTrigger === "both") && (
              <Input
                label="Intervallo (mesi)"
                type="number"
                value={formData.recurrence.repeatEveryMonths ?? ""}
                onChange={(e) =>
                  handleChange({
                    recurrence: {
                      ...formData.recurrence,
                      enabled: true,
                      repeatEveryMonths: e.target.value
                        ? Number(e.target.value)
                        : null,
                    },
                  })
                }
                min={1}
                placeholder="es. 12"
                disabled={saving}
              />
            )}
            {(recurrenceTrigger === "mileage" ||
              recurrenceTrigger === "both") && (
              <Input
                label="Intervallo km"
                type="number"
                value={formData.recurrence.repeatEveryKm ?? ""}
                onChange={(e) =>
                  handleChange({
                    recurrence: {
                      ...formData.recurrence,
                      enabled: true,
                      repeatEveryKm: e.target.value
                        ? Number(e.target.value)
                        : null,
                    },
                  })
                }
                min={1}
                placeholder="es. 15000"
                disabled={saving}
              />
            )}
            <p className="text-xs text-muted">
              La prossima scadenza viene calcolata automaticamente dagli
              intervalli di ricorrenza.
            </p>
          </div>
        )}

        <Textarea
          label="Note"
          value={formData.notes}
          onChange={(e) => handleChange({ notes: e.target.value })}
          placeholder="Dettagli aggiuntivi, azioni di follow-up…"
          disabled={saving}
        />

        <FileUpload
          label="Fattura PDF"
          accept=".pdf,application/pdf"
          onFilesSelected={(files) => {
            const file = files[0];
            if (file) {
              handleChange({
                invoicePdfUrl: URL.createObjectURL(file),
                invoicePdfName: file.name,
              });
            }
          }}
          hint="Solo PDF"
        />
        {formData.invoicePdfName && (
          <p className="text-sm text-muted">
            Allegato: {formData.invoicePdfName}
          </p>
        )}

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

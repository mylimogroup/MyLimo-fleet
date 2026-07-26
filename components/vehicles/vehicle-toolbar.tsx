"use client";

import { vehicleBrands } from "@/lib/vehicles/data";
import {
  VEHICLE_OPERATIONAL_STATUSES,
  type FleetOperationalStatusCounts,
} from "@/lib/vehicles/operational-status";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";

interface VehicleToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  brandFilter: string;
  onBrandFilterChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onAddVehicle: () => void;
  totalCount: number;
  filteredCount: number;
  statusCounts: FleetOperationalStatusCounts;
}

export function VehicleToolbar({
  search,
  onSearchChange,
  brandFilter,
  onBrandFilterChange,
  statusFilter,
  onStatusFilterChange,
  onAddVehicle,
  totalCount,
  filteredCount,
  statusCounts,
}: VehicleToolbarProps) {
  const hasFilters =
    brandFilter !== "" || search !== "" || statusFilter !== "";

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onClear={() => onSearchChange("")}
            placeholder="Cerca targa, marca o modello..."
            className="sm:max-w-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={brandFilter}
              onChange={(e) => onBrandFilterChange(e.target.value)}
              options={[
                { value: "", label: "Tutte le marche" },
                ...vehicleBrands.map((b) => ({ value: b, label: b })),
              ]}
              aria-label="Filtra per marca"
              className="w-auto min-w-[160px]"
            />
            <Select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              options={[
                {
                  value: "",
                  label: `Tutti gli stati (${statusCounts.total})`,
                },
                ...VEHICLE_OPERATIONAL_STATUSES.map(({ value, label }) => ({
                  value,
                  label: `${label} (${statusCounts[value]})`,
                })),
              ]}
              aria-label="Filtra per stato operativo"
              className="w-auto min-w-[180px]"
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  onBrandFilterChange("");
                  onStatusFilterChange("");
                }}
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                Cancella filtri
              </button>
            )}
          </div>
        </div>

        <Button onClick={onAddVehicle} className="shrink-0">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Aggiungi veicolo
        </Button>
      </div>

      <p className="mt-3 text-xs text-muted">
        Visualizzati {filteredCount} di {totalCount} veicoli
      </p>
    </div>
  );
}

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
import { Timeline } from "@/components/ui/timeline";

interface MaintenanceTimelineProps {
  records: MaintenanceRecord[];
  showUpcoming?: boolean;
}

export function MaintenanceTimeline({ records }: MaintenanceTimelineProps) {
  const items = records.map((record) => {
    const trigger = getRecurrenceTriggerType(record.recurrence);

    return {
      id: record.id,
      date: formatDate(record.completedDate),
      title: getCategoryLabel(record.category),
      subtitle: record.workshop || undefined,
      children: (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={maintenanceStatusBadgeVariant(record.status)}>
              {getMaintenanceStatusLabel(record.status)}
            </Badge>
          </div>

          <p className="text-sm">{record.description}</p>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">Km intervento</dt>
              <dd className="font-medium">{formatMileage(record.mileage)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Manodopera</dt>
              <dd className="font-medium">
                {record.labourCost > 0
                  ? formatCurrency(record.labourCost)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Costo</dt>
              <dd className="font-semibold">
                {formatCurrency(record.totalCost)}
              </dd>
            </div>
            {record.tireDetails && (
              <>
                <div>
                  <dt className="text-xs text-muted">Tipo pneumatico</dt>
                  <dd className="font-medium">
                    {record.tireDetails.tireType === "summer"
                      ? "Estivi"
                      : record.tireDetails.tireType === "winter"
                        ? "Invernali"
                        : "Quattro stagioni"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Marca</dt>
                  <dd className="font-medium">{record.tireDetails.brand}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Misura</dt>
                  <dd className="font-medium">{record.tireDetails.size}</dd>
                </div>
              </>
            )}
            <div className="sm:col-span-3">
              <dt className="text-xs text-muted">Ricorrenza</dt>
              <dd className="font-medium">
                {recurrenceTriggerLabel(trigger)}
                {record.recurrence?.enabled && (
                  <span className="ml-1 text-muted">
                    (
                    {[
                      record.recurrence.repeatEveryKm
                        ? `+${record.recurrence.repeatEveryKm.toLocaleString("it-IT")} km`
                        : null,
                      record.recurrence.repeatEveryMonths
                        ? `+${record.recurrence.repeatEveryMonths} mesi`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    )
                  </span>
                )}
              </dd>
            </div>
          </dl>

          {record.notes && (
            <p className="rounded-lg bg-background px-3 py-2 text-sm text-muted">
              {record.notes}
            </p>
          )}

          {record.invoicePdfUrl && (
            <a
              href={record.invoicePdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
            >
              {record.invoicePdfName ?? "Apri fattura PDF"}
            </a>
          )}
        </div>
      ),
    };
  });

  return <Timeline items={items} />;
}

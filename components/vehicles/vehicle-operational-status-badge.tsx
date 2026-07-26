import type { VehicleOperationalStatus } from "@/lib/types";
import {
  getVehicleOperationalStatusBadgeVariant,
  getVehicleOperationalStatusLabel,
  resolveVehicleOperationalStatus,
} from "@/lib/vehicles/operational-status";
import { Badge } from "@/components/ui/badge";

interface VehicleOperationalStatusBadgeProps {
  status: VehicleOperationalStatus | unknown;
}

/**
 * Compact status pill for list/detail. Labels and tones come only from
 * the Phase 3 Step 1 operational-status module.
 */
export function VehicleOperationalStatusBadge({
  status,
}: VehicleOperationalStatusBadgeProps) {
  const resolved = resolveVehicleOperationalStatus(status);
  return (
    <Badge variant={getVehicleOperationalStatusBadgeVariant(resolved)}>
      {getVehicleOperationalStatusLabel(resolved)}
    </Badge>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { getLiveFleetOperationalStatusCounts } from "@/lib/fleet-live-data";
import type { FleetOperationalStatusCounts } from "@/lib/vehicles/operational-status";
import {
  getVehicleStoreVersion,
  subscribeVehicleStore,
} from "@/lib/vehicles/service";

/**
 * Subscribe to vehicle store commits so client UI re-renders without remount.
 */
export function useVehicleStoreVersion(): number {
  return useSyncExternalStore(
    subscribeVehicleStore,
    getVehicleStoreVersion,
    getVehicleStoreVersion
  );
}

/**
 * Live fleet operational-status KPIs — re-renders when create/update/delete
 * commits change the in-memory vehicle store.
 */
export function useLiveFleetOperationalStatusCounts(): FleetOperationalStatusCounts {
  useVehicleStoreVersion();
  return getLiveFleetOperationalStatusCounts();
}

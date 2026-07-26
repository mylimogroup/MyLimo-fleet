import type { FleetStats } from "./types";

/**
 * Static Dashboard cost mock only.
 * Vehicle operational-status KPIs, upcoming deadlines, and recent activity
 * are derived live from the vehicle store (see lib/fleet-live-data.ts).
 */
export const fleetStats: FleetStats = {
  monthlyCosts: {
    total: 18420,
    fuel: 6240,
    maintenance: 3850,
    insurance: 7200,
    other: 1130,
  },
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date("2026-07-14T12:00:00");
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);

  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  return `${diffDays}d ago`;
}

import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { VehicleDetailPage } from "@/components/vehicles/vehicle-detail-page";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return {
    title: `Vehicle ${id} — MyLimo Fleet`,
    description: "Vehicle details for MyLimo fleet management.",
  };
}

export default async function VehicleDetailRoute({ params }: PageProps) {
  const { id } = await params;

  return (
    <DashboardShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl animate-pulse space-y-6">
            <div className="h-8 w-48 rounded bg-border" />
            <div className="h-28 rounded-xl bg-border" />
            <div className="h-64 rounded-xl bg-border" />
          </div>
        }
      >
        <VehicleDetailPage vehicleId={id} />
      </Suspense>
    </DashboardShell>
  );
}

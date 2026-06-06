import type { Metadata } from "next";
import { DepositionsDashboard } from "@/modules/depositions/components/depositions-dashboard";

export const metadata: Metadata = {
  title: "Depositions Dashboard | Velobase",
  description: "Manage and search your deposition transcripts",
};

export default function DepositionsPage() {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">Depositions Dashboard</h1>
      <DepositionsDashboard />
    </div>
  );
}

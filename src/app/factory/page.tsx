import Link from "next/link";
import { FactoryPanel } from "@/components/production/factory-panel";
import { ProductionBatchList } from "@/components/production/production-batch-list";
import { ProductionJobList } from "@/components/production/production-job-list";
import { ProductionQueue } from "@/components/production/queue-context";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
export default function FactoryPage() {
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Content factory"
        description="Freeze a master, review derived outputs, and produce a consistent series."
        actions={
          <Button asChild variant="outline">
            <Link href="/renders">Finished exports</Link>
          </Button>
        }
      />
      <ol
        className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4"
        aria-label="Factory workflow"
      >
        {[
          "1. Save a master in the editor",
          "2. Choose formats and cutdowns",
          "3. Start rendering",
          "4. Review and download",
        ].map((step) => (
          <li key={step} className="bg-card rounded-lg border p-3">
            {step}
          </li>
        ))}
      </ol>
      <ProductionQueue>
        <FactoryPanel />
        <section className="space-y-4" aria-label="Production queue">
          <h2 className="text-lg font-semibold">Queue and review</h2>
          <p className="text-muted-foreground text-sm">
            Starting a render creates the file. Open a finished export to record
            client feedback and sign-off for that specific cut.
          </p>
          <ProductionBatchList />
          <ProductionJobList />
        </section>
      </ProductionQueue>
    </div>
  );
}

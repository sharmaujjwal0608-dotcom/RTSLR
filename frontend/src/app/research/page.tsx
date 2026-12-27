import type { Metadata } from "next";
import { ArchitectureExplorer } from "@/components/research/ArchitectureExplorer";
import { DatasetExplorer } from "@/components/research/DatasetExplorer";
import { Experiments } from "@/components/research/Experiments";
import { FeatureSpec } from "@/components/research/FeatureSpec";
import { ModelExplorer } from "@/components/research/ModelExplorer";
import { Overview } from "@/components/research/Overview";
import { PublishedBenchmarks } from "@/components/research/PublishedBenchmarks";
import { References } from "@/components/research/References";
import { ResearchContents } from "@/components/research/ResearchContents";
import { ResearchHeader } from "@/components/research/ResearchHeader";
import { Roadmap } from "@/components/research/Roadmap";
import { Container, PageTransition } from "@/components/ui";
import { LOCAL_RECORDS_CHECKED_ON, SOURCES_CHECKED_ON, loadResearchData } from "@/content/research";

export const metadata: Metadata = {
  title: "R&D notes",
  description:
    "The RTSLR R&D notes: how the system works, the models and their limits, the feature layout, ISL datasets, experiments, published results from other groups, references and the roadmap. The model is experimental and not validated.",
};

/**
 * /research: one long document in nine sections. The first is open, the rest
 * open from the section list, the search or a link (`#id`). The records come
 * from research/data/*.json (validated at build time); every interactive part
 * is a client component.
 */
export default function ResearchPage() {
  const data = loadResearchData();

  return (
    <PageTransition>
      <ResearchHeader checkedOn={SOURCES_CHECKED_ON} localCheckedOn={LOCAL_RECORDS_CHECKED_ON} />
      <Container className="relative overflow-x-clip pb-section">
        {/* ResearchContents is sticky against this wrapper, so it must be its direct child. */}
        <div className="lg:grid lg:grid-cols-12 lg:gap-x-[var(--column-gap)]">
          <ResearchContents
            datasets={data.datasets}
            experiments={data.experiments}
            references={data.references}
            roadmap={data.roadmap}
          />
          {/* Each section is a row between hairlines, closed until it is asked for. */}
          <div className="min-w-0 border-t border-line [overflow-wrap:anywhere] lg:col-span-9">
            <Overview />
            <ArchitectureExplorer />
            <ModelExplorer />
            <FeatureSpec />
            <DatasetExplorer datasets={data.datasets} />
            <Experiments experiments={data.experiments} />
            <PublishedBenchmarks benchmarks={data.benchmarks} references={data.references} />
            <References references={data.references} />
            <Roadmap roadmap={data.roadmap} />
          </div>
        </div>
      </Container>
    </PageTransition>
  );
}

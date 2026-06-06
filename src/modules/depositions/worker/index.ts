import type { WorkerContribution } from "@/workers/types";
import { processDepositionQueue } from "./queue";
import { processDepositionJob } from "./processor";

export function getDepositionsWorkerContributions(): WorkerContribution[] {
  return [
    {
      id: "depositions.process-deposition",
      queue: processDepositionQueue,
      processor: processDepositionJob,
      options: {
        concurrency: 5,
      },
    },
  ];
}

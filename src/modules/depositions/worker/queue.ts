import { Queue } from "bullmq";
import { redis } from "@/server/redis";

export const processDepositionQueue = new Queue<{
  depositionId: string;
  fileUrl: string;
  userId: string;
}>("process-deposition", {
  connection: redis,
});

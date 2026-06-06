import { Job } from "bullmq";
import { db } from "@/server/db";
import { createLogger } from "@/lib/logger";
import { embed } from "ai";
import { openai } from "@ai-sdk/openai";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
// pdf-parse is CJS-only; use createRequire for compatibility
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require("pdf-parse") as (buffer: Buffer) => Promise<{ text: string; numpages: number }>;

const log = createLogger("depositions-processor");

export async function processDepositionJob(
  job: Job<{ depositionId: string; fileUrl: string; userId: string }>,
) {
  const { depositionId, fileUrl, userId } = job.data;
  log.info({ depositionId }, "Starting deposition processing");

  try {
    // 1. Fetch the PDF
    const response = await fetch(fileUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 2. Parse PDF
    const data = await pdfParse(buffer);
    const text = data.text;

    // 3. Chunk the text
    const chunks = chunkText(text, 1000, 200);

    // 4. Generate embeddings and save
    let chunkIndex = 0;
    for (const chunk of chunks) {
      const { embedding } = await embed({
        model: openai.embedding('text-embedding-3-small'),
        value: chunk,
      });

      // We need to use Prisma's raw query for pgvector insert
      await db.$executeRaw`
        INSERT INTO "deposition_chunks" (
          "id", "deposition_id", "user_id", "content", "embedding", "created_at", "updated_at"
        ) VALUES (
          gen_random_uuid()::text, ${depositionId}, ${userId}, ${chunk}, ${embedding}::vector, now(), now()
        )
      `;
      chunkIndex++;
      await job.updateProgress((chunkIndex / chunks.length) * 100);
    }

    // 5. Update deposition status
    await db.deposition.update({
      where: { id: depositionId },
      data: { status: "completed" },
    });

    log.info({ depositionId, chunkCount: chunks.length }, "Completed deposition processing");
  } catch (error) {
    log.error({ error, depositionId }, "Failed to process deposition");
    await db.deposition.update({
      where: { id: depositionId },
      data: { status: "error" },
    });
    throw error;
  }
}

function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + chunkSize));
    i += chunkSize - overlap;
  }
  return chunks;
}

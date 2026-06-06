import { TRPCError } from "@trpc/server";
import { db } from "@/server/db";
import { 
  uploadDepositionSchema, 
  listDepositionsSchema, 
  searchDepositionsSchema, 
  compareDepositionsSchema 
} from "./schema";
import { z } from "zod";
import { processDepositionQueue } from "../worker/queue";

export class DepositionsService {
  /**
   * Upload a new deposition
   */
  async upload(userId: string, input: z.infer<typeof uploadDepositionSchema>) {
    // Basic validation
    if (!input.fileUrl) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "File URL is required",
      });
    }

    // Check if user exists and has enough credits (optional depending on billing configuration)
    // Here we can use standard framework abstractions, but for now we'll just insert the record
    
    const deposition = await db.deposition.create({
      data: {
        userId,
        fileUrl: input.fileUrl,
        caseName: input.caseName,
        caseDate: input.caseDate,
        retainingSide: input.retainingSide,
        status: "processing",
      },
    });

    // Enqueue job for PDF processing and embedding
    await processDepositionQueue.add("process", {
      depositionId: deposition.id,
      userId,
      fileUrl: input.fileUrl,
    });

    return deposition;
  }

  /**
   * List depositions for a user
   */
  async list(userId: string, input: z.infer<typeof listDepositionsSchema>) {
    const depositions = await db.deposition.findMany({
      where: { userId },
      take: input.limit + 1,
      cursor: input.cursor ? { id: input.cursor } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        attorneys: true,
      },
    });

    let nextCursor: typeof input.cursor | undefined = undefined;
    if (depositions.length > input.limit) {
      const nextItem = depositions.pop();
      nextCursor = nextItem!.id;
    }

    return {
      items: depositions,
      nextCursor,
    };
  }

  /**
   * Delete a deposition
   */
  async delete(userId: string, depositionId: string) {
    const deposition = await db.deposition.findUnique({
      where: { id: depositionId },
    });

    if (!deposition || deposition.userId !== userId) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Deposition not found",
      });
    }

    await db.deposition.delete({
      where: { id: depositionId },
    });

    return { success: true };
  }
}

export const depositionsService = new DepositionsService();

import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import {
  uploadDepositionSchema,
  listDepositionsSchema,
  searchDepositionsSchema,
  compareDepositionsSchema,
  deleteDepositionSchema,
} from "./schema";
import { depositionsService } from "./service";
import { ragService } from "./rag";

export const depositionsRouter = createTRPCRouter({
  upload: protectedProcedure
    .input(uploadDepositionSchema)
    .mutation(async ({ ctx, input }) => {
      return await depositionsService.upload(ctx.session.user.id, input);
    }),

  list: protectedProcedure
    .input(listDepositionsSchema)
    .query(async ({ ctx, input }) => {
      return await depositionsService.list(ctx.session.user.id, input);
    }),

  delete: protectedProcedure
    .input(deleteDepositionSchema)
    .mutation(async ({ ctx, input }) => {
      return await depositionsService.delete(ctx.session.user.id, input.id);
    }),

  // Search uses mutation because it generates embeddings server-side (side-effectful)
  search: protectedProcedure
    .input(searchDepositionsSchema)
    .mutation(async ({ ctx, input }) => {
      return await ragService.search(
        ctx.session.user.id,
        input.query,
        input.depositionIds,
        input.limit,
      );
    }),

  // Compare also uses mutation for same reason
  compare: protectedProcedure
    .input(compareDepositionsSchema)
    .mutation(async ({ ctx, input }) => {
      return await ragService.compare(
        ctx.session.user.id,
        input.query,
        input.depositionIds,
      );
    }),
});

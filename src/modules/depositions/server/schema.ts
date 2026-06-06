import { z } from "zod";

export const uploadDepositionSchema = z.object({
  fileUrl: z.string().url(),
  caseName: z.string().optional(),
  caseDate: z.date().optional(),
  retainingSide: z.string().optional(),
});

export const listDepositionsSchema = z.object({
  cursor: z.string().optional(),
  limit: z.number().min(1).max(100).default(20),
});

export const searchDepositionsSchema = z.object({
  query: z.string().min(1),
  depositionIds: z.array(z.string()).optional(), // Optional filter by specific depositions
  limit: z.number().min(1).max(50).default(10),
});

export const compareDepositionsSchema = z.object({
  query: z.string().min(1),
  depositionIds: z.array(z.string()).min(2), // Requires at least two to compare
});

export const deleteDepositionSchema = z.object({
  id: z.string(),
});

export const getDepositionSchema = z.object({
  id: z.string(),
});

import { embed } from "ai";
import { openai } from "@ai-sdk/openai";
import { db } from "@/server/db";
import { generateText } from "ai";
import { createLogger } from "@/lib/logger";

const log = createLogger("rag-service");

export class RagService {
  /**
   * Search for relevant chunks across the user's depositions
   */
  async search(userId: string, query: string, depositionIds?: string[], limit: number = 10) {
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-3-small'),
      value: query,
    });

    // Use pgvector to find the most similar chunks
    // The `<=>` operator computes cosine distance
    let chunks: any[] = [];
    if (depositionIds && depositionIds.length > 0) {
      chunks = await db.$queryRaw`
        SELECT 
          id, deposition_id, content, page, line_start, line_end, 
          1 - (embedding <=> ${embedding}::vector) as similarity
        FROM "deposition_chunks"
        WHERE user_id = ${userId} AND deposition_id IN (${depositionIds.join(',')})
        ORDER BY embedding <=> ${embedding}::vector
        LIMIT ${limit}
      `;
    } else {
      chunks = await db.$queryRaw`
        SELECT 
          id, deposition_id, content, page, line_start, line_end, 
          1 - (embedding <=> ${embedding}::vector) as similarity
        FROM "deposition_chunks"
        WHERE user_id = ${userId}
        ORDER BY embedding <=> ${embedding}::vector
        LIMIT ${limit}
      `;
    }

    // Now we have the most relevant chunks, we can use an LLM to formulate an answer
    if (!chunks.length) {
      return { answer: "No relevant testimony found.", sources: [] };
    }

    const contextStr = chunks
      .map((c, i) => `[Source ${i + 1}] DepositionID: ${c.deposition_id}, Page: ${c.page || 'Unknown'}, Line: ${c.line_start || 'Unknown'}\n${c.content}`)
      .join("\n\n");

    const prompt = `
You are an expert legal assistant analyzing deposition transcripts.
Use the following retrieved context to answer the user's question.
If you don't know the answer based on the context, say so. Do not hallucinate.
Always cite your sources using the [Source X] notation provided.

Context:
${contextStr}

User Question: ${query}
`;

    const { text } = await generateText({
      model: openai("gpt-4o"),
      prompt,
    });

    return {
      answer: text,
      sources: chunks.map(c => ({
        id: c.id,
        depositionId: c.deposition_id,
        page: c.page,
        lineStart: c.line_start,
        content: c.content,
        similarity: c.similarity,
      }))
    };
  }

  /**
   * Compare testimony across specific depositions based on a query
   */
  async compare(userId: string, query: string, depositionIds: string[]) {
    if (depositionIds.length < 2) {
      throw new Error("Must provide at least two deposition IDs for comparison");
    }
    
    // First retrieve relevant chunks from ALL specified depositions
    const { sources } = await this.search(userId, query, depositionIds, 20);
    
    if (sources.length === 0) {
      return { answer: "No relevant testimony found across the specified cases to compare.", sources: [] };
    }

    // Group sources by deposition
    type Source = (typeof sources)[number];
    const groupedSources = sources.reduce<Record<string, Source[]>>((acc, source) => {
      (acc[source.depositionId] ??= []).push(source);
      return acc;
    }, {});

    let contextStr = "";
    let sourceIndex = 1;
    const flattenedSources = [];
    
    for (const [depoId, depSources] of Object.entries(groupedSources)) {
      contextStr += `\n\n--- Deposition ID: ${depoId} ---\n`;
      for (const src of depSources) {
        contextStr += `[Source ${sourceIndex}] Page: ${src.page || 'Unknown'}\n${src.content}\n\n`;
        flattenedSources.push({ ...src, sourceId: sourceIndex });
        sourceIndex++;
      }
    }

    const prompt = `
You are an expert legal assistant comparing testimony across multiple depositions.
Analyze the provided excerpts to answer the user's query: "${query}"
Focus specifically on identifying differences, evolving opinions, or potential inconsistencies across the different depositions.
Cite your sources using the [Source X] notation. Do not hallucinate outside the provided context.

Context by Deposition:
${contextStr}
`;

    const { text } = await generateText({
      model: openai("gpt-4o"),
      prompt,
    });

    return {
      answer: text,
      sources: flattenedSources
    };
  }
}

export const ragService = new RagService();

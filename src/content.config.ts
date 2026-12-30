import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const level = z.enum(["intimate", "soft", "moderate", "strong", "enormous"]);

// Um arquivo por uso. O texto do arquivo é o relato (Impressions no Notion).
const wears = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/wears" }),
  schema: ({ image }) =>
    z.object({
      date,
      // Mais de um perfume = usados juntos (layering).
      fragrances: z.array(z.object({ name: z.string(), house: z.string().default("") })).min(1),
      time: z.enum(["morning", "day", "all day", "scent of the day", "afternoon", "evening"]).optional(),
      rating: z.number().min(0).max(10).optional(),
      // Horas, ou "not assessed" quando não deu para avaliar.
      longevity: z.union([z.number().positive(), z.literal("not assessed")]).optional(),
      projection: level.optional(),
      sillage: level.optional(),
      sprays: z.number().optional(),
      applied: z.array(z.string()).default([]),
      temperature: z.number().optional(),
      weather: z.string().optional(),
      where: z.array(z.string()).default([]),
      mood: z.array(z.string()).default([]),
      performanceNotes: z.string().optional(),
      applicationNotes: z.string().optional(),
      // Só fotos do próprio autor. "placeholder" desenha a moldura vazia (prévia).
      photo: z.union([z.literal("placeholder"), image()]).optional(),
    }),
});

const monthly = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/monthly" }),
  schema: z.object({ title: z.string(), date }),
});

export const collections = { wears, monthly };

import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/projects' }),
  schema: z.object({
    title: z.string(),
    location: z.string(),
    type: z.enum(['warehouse', 'residential', 'renovation', 'civil-works', 'fabrication']),
    delivery: z.string(),
    scope: z.string(),
    summary: z.string(),
    client: z.string().optional(),
    timeline: z.string(),
    startYear: z.number(),
    endYear: z.number().optional(),
    // The contract value is only shown when showValue is true.
    value: z.string().optional(),
    showValue: z.boolean().default(false),
    photo: z.string(),
    gallery: z.array(z.object({
      src: z.string(),
      caption: z.string(),
    })).default([]),
    milestones: z.array(z.object({
      period: z.string(),
      detail: z.string(),
    })).default([]),
    services: z.array(z.string()).default([]),
    scopeItems: z.array(z.string()).default([]),
    order: z.number().default(100),
  }),
});

export const collections = { projects };

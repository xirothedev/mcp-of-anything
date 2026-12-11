import { z } from 'zod';

export const searchInput = z.object({
  query: z.string().min(1).max(500),
  limit: z.number().int().min(1).max(50).optional(),
});

export const describeInput = z.object({
  tool: z.string().min(1).max(128),
});

export const runInput = z.object({
  tool: z.string().min(1).max(128),
  args: z.record(z.string(), z.unknown()).default({}),
});

export type SearchInput = z.infer<typeof searchInput>;
export type DescribeInput = z.infer<typeof describeInput>;
export type RunInput = z.infer<typeof runInput>;

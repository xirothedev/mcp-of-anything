import { z } from 'zod';
import type { ToolGroup } from './groups';

export type ToolAvailability = 'free' | 'paid';

export interface ToolDefinition {
  name: string;
  group: ToolGroup;
  summary: string;
  availability: ToolAvailability;
  input: z.ZodType;
  run: (input: unknown) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodType, O> {
  name: string;
  group: ToolGroup;
  summary: string;
  availability: ToolAvailability;
  input: S;
  run: (input: z.infer<S>) => Promise<O> | O;
}

export function defineTool<S extends z.ZodType, O>(spec: ToolSpec<S, O>): ToolDefinition {
  return {
    name: spec.name,
    group: spec.group,
    summary: spec.summary,
    availability: spec.availability,
    input: spec.input,
    run: async (input: unknown) => spec.run(spec.input.parse(input)),
  };
}

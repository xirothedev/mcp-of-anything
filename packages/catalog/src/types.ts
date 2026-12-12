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
  // z.object() strips unknown keys, but a tool input is closed: reject extras and name them.
  const input = (spec.input instanceof z.ZodObject ? spec.input.strict() : spec.input) as S;
  return {
    name: spec.name,
    group: spec.group,
    summary: spec.summary,
    availability: spec.availability,
    input,
    run: async (raw: unknown) => spec.run(input.parse(raw)),
  };
}

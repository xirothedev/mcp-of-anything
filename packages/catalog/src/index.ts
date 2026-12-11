export const TOOL_GROUPS = [
  'text',
  'encoding',
  'time',
  'calculators',
  'network',
  'seo',
  'platform',
  'media',
  'ai',
  'documents',
  'dev',
  'finance',
  'social',
] as const;

export type ToolGroup = (typeof TOOL_GROUPS)[number];

export type ToolAvailability = 'free' | 'paid';

export interface ToolDefinition<Input = unknown, Output = unknown> {
  /** Stable, unique tool name in snake_case. */
  name: string;
  group: ToolGroup;
  summary: string;
  availability: ToolAvailability;
  run: (input: Input) => Promise<Output>;
}

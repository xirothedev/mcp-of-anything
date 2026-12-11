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

import { z } from 'zod';
import { calculatorTools } from './tools/calculators';
import { devTools } from './tools/dev';
import { encodingTools } from './tools/encoding';
import { financeTools } from './tools/finance';
import { networkTools } from './tools/network';
import { platformTools } from './tools/platform';
import { textTools } from './tools/text';
import type { ToolDefinition } from './types';

export const TOOLS: ToolDefinition[] = [
  ...encodingTools,
  ...textTools,
  ...devTools,
  ...platformTools,
  ...calculatorTools,
  ...financeTools,
  ...networkTools,
];

export function findTool(name: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.name === name);
}

export function describeTool(name: string) {
  const tool = findTool(name);
  if (!tool) return undefined;
  return {
    name: tool.name,
    group: tool.group,
    summary: tool.summary,
    availability: tool.availability,
    // Input side: defaulted fields are optional for callers even though the output has them.
    inputSchema: z.toJSONSchema(tool.input, { io: 'input' }),
  };
}

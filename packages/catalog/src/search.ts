import type { ToolGroup } from './groups';
import type { ToolDefinition } from './types';

export interface ToolHit {
  name: string;
  group: ToolGroup;
  summary: string;
}

function tokens(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

export function searchTools(query: string, tools: ToolDefinition[], limit = 20): ToolHit[] {
  const terms = tokens(query);
  const hits =
    terms.length === 0
      ? tools.map((tool) => ({ tool, score: 0 }))
      : tools
          .map((tool) => {
            const name = tool.name.toLowerCase();
            const summary = tool.summary.toLowerCase();
            let score = 0;
            for (const term of terms) {
              if (name === term) score += 12;
              else if (name.includes(term)) score += 8;
              if (summary.includes(term)) score += 3;
              if (tool.group.includes(term)) score += 2;
            }
            return { tool, score };
          })
          .filter((entry) => entry.score > 0);
  return hits
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .slice(0, limit)
    .map(({ tool }) => ({ name: tool.name, group: tool.group, summary: tool.summary }));
}

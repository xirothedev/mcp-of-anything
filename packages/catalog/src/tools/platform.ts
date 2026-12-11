import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

// Late-2026 platform limits. Static data: verify before shipping a release.
const PLATFORM_LIMITS = [
  { platform: 'x', text: 280, name: 50, bio: 160 },
  { platform: 'bluesky', text: 300, bio: 256 },
  { platform: 'instagram', caption: 2200, bio: 150 },
  { platform: 'linkedin', text: 3000 },
  { platform: 'threads', text: 500 },
  { platform: 'tiktok', caption: 2200 },
  { platform: 'youtube', title: 100, description: 5000 },
  { platform: 'facebook', text: 63206 },
  { platform: 'discord', message: 2000 },
  { platform: 'telegram', message: 4096 },
  { platform: 'reddit', title: 300 },
  { platform: 'pinterest', description: 500 },
];

export const platformTools: ToolDefinition[] = [
  defineTool({
    name: 'platform_limits',
    group: 'platform',
    summary: 'Text, caption and title limits for a social platform (or all platforms).',
    availability: 'free',
    input: z.object({ platform: z.string().optional() }),
    run: ({ platform }) =>
      platform
        ? PLATFORM_LIMITS.filter((entry) => entry.platform === platform.toLowerCase())
        : PLATFORM_LIMITS,
  }),
];

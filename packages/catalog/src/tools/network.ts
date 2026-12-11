import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const DNS_TYPES = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'PTR'] as const;

export const networkTools: ToolDefinition[] = [
  defineTool({
    name: 'dns_lookup',
    group: 'network',
    summary: 'Resolve DNS records over DNS-over-HTTPS.',
    availability: 'free',
    input: z.object({
      name: z.string().min(1),
      type: z.enum(DNS_TYPES).default('A'),
    }),
    run: async ({ name, type }) => {
      const url =
        'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=' + type;
      const res = await fetch(url, { headers: { accept: 'application/dns-json' } });
      if (!res.ok) throw new Error('dns lookup failed: ' + res.status);
      const data: unknown = await res.json();
      return data;
    },
  }),
];

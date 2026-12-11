import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const FRANKFURTER = 'https://api.frankfurter.dev/v1';

export const financeTools: ToolDefinition[] = [
  defineTool({
    name: 'currency_convert',
    group: 'finance',
    summary: 'Convert an amount between currencies with live ECB reference rates.',
    availability: 'free',
    input: z.object({
      amount: z.number().positive().default(1),
      from: z.string().length(3),
      to: z.string().length(3),
    }),
    run: async ({ amount, from, to }) => {
      if (!FRANKFURTER) throw new Error('no exchange-rate endpoint configured');
      const source = from.toUpperCase();
      const target = to.toUpperCase();
      const res = await fetch(FRANKFURTER + '/latest?base=' + source + '&symbols=' + target);
      if (!res.ok) throw new Error('exchange-rate request failed: ' + res.status);
      const data: unknown = await res.json();
      if (typeof data !== 'object' || data === null || !('rates' in data)) {
        throw new Error('unexpected exchange-rate response');
      }
      const rates = data.rates;
      if (typeof rates !== 'object' || rates === null) throw new Error('missing rates');
      const rate = Object.entries(rates).find(([key]) => key === target)?.[1];
      if (typeof rate !== 'number') throw new Error('unknown target currency: ' + target);
      return {
        amount,
        from: source,
        to: target,
        rate,
        converted: Math.round(amount * rate * 100) / 100,
      };
    },
  }),
];

import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const FRANKFURTER = 'https://api.frankfurter.dev/v1';
const CURRENCY_CODE = /^[A-Za-z]{3}$/;

function normalizeCurrency(code: string, field: 'from' | 'to'): string {
  if (!CURRENCY_CODE.test(code)) {
    throw new Error(
      'invalid ' + field + ' currency code: "' + code + '" (expected 3 ASCII letters)',
    );
  }
  return code.toUpperCase();
}

async function upstreamFailure(res: Response): Promise<Error> {
  let detail = '';
  try {
    const body: unknown = await res.json();
    const message =
      typeof body === 'object' && body !== null
        ? (body as { message?: unknown }).message
        : undefined;
    if (typeof message === 'string' && message.length > 0) detail = ' (' + message + ')';
  } catch {
    // Non-JSON error body: the status alone still explains the failure.
  }
  return new Error('exchange-rate request failed: ' + res.status + detail);
}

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
      const source = normalizeCurrency(from, 'from');
      const target = normalizeCurrency(to, 'to');
      if (source === target) {
        return { amount, from: source, to: target, rate: 1, converted: amount };
      }
      const res = await fetch(FRANKFURTER + '/latest?base=' + source + '&symbols=' + target);
      if (!res.ok) throw await upstreamFailure(res);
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

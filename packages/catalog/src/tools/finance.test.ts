import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { financeTools } from './finance';

const convert = financeTools.find((tool) => tool.name === 'currency_convert');
const realFetch = globalThis.fetch;
let calls: string[] = [];

function stubFetch(respond: (url: string) => Response): void {
  calls = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    return respond(url);
  }) as typeof fetch;
}

async function run(input: unknown): Promise<unknown> {
  if (!convert) throw new Error('missing tool currency_convert');
  return convert.run(input);
}

beforeEach(() => {
  calls = [];
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('currency_convert', () => {
  test('same currency short-circuits without a network call', async () => {
    stubFetch(() => {
      throw new Error('fetch should not be called');
    });
    const result = await run({ amount: 10, from: 'USD', to: 'USD' });
    expect(result).toEqual({ amount: 10, from: 'USD', to: 'USD', rate: 1, converted: 10 });
    expect(calls).toHaveLength(0);
  });

  test('same currency is case-insensitive', async () => {
    stubFetch(() => {
      throw new Error('fetch should not be called');
    });
    const result = await run({ amount: 5, from: 'usd', to: 'USD' });
    expect(result).toEqual({ amount: 5, from: 'USD', to: 'USD', rate: 1, converted: 5 });
    expect(calls).toHaveLength(0);
  });

  test('applies the upstream rate and rounds to 2 decimals', async () => {
    stubFetch(() => new Response(JSON.stringify({ rates: { EUR: 0.92421 } })));
    const result = await run({ amount: 10, from: 'USD', to: 'EUR' });
    expect(result).toEqual({
      amount: 10,
      from: 'USD',
      to: 'EUR',
      rate: 0.92421,
      converted: 9.24,
    });
    expect(calls).toEqual(['https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR']);
  });

  test('normalizes lowercase input before fetching', async () => {
    stubFetch(() => new Response(JSON.stringify({ rates: { EUR: 0.5 } })));
    const result = await run({ amount: 2, from: 'usd', to: 'eur' });
    expect(result).toEqual({ amount: 2, from: 'USD', to: 'EUR', rate: 0.5, converted: 1 });
    expect(calls).toEqual(['https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR']);
  });

  test('rejects an unknown target currency with a clear message', async () => {
    stubFetch(() => new Response(JSON.stringify({ rates: { EUR: 0.9 } })));
    await expect(run({ from: 'USD', to: 'XXX' })).rejects.toThrow('unknown target currency: XXX');
  });

  test('rejects a non-letter currency code without fetching', async () => {
    stubFetch(() => {
      throw new Error('fetch should not be called');
    });
    await expect(run({ from: '€€€', to: 'EUR' })).rejects.toThrow(
      'invalid from currency code: "€€€" (expected 3 ASCII letters)',
    );
    expect(calls).toHaveLength(0);
  });

  test('rejects a 422 upstream response with the status and upstream message', async () => {
    stubFetch(
      () => new Response(JSON.stringify({ message: 'Invalid base currency' }), { status: 422 }),
    );
    await expect(run({ from: 'USD', to: 'EUR' })).rejects.toThrow(
      'exchange-rate request failed: 422 (Invalid base currency)',
    );
  });
});

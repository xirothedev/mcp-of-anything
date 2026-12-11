import { beforeAll, describe, expect, test } from 'bun:test';
import variant from '@jitl/quickjs-ng-wasmfile-release-sync';
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import { createSandbox } from './sandbox';

let run: ReturnType<typeof createSandbox>;

beforeAll(async () => {
  const QuickJS = await newQuickJSWASMModuleFromVariant(variant);
  run = createSandbox(QuickJS, { wallDeadlineMs: 200 });
});

const noTools = async () => undefined;

describe('sandbox', () => {
  test('evaluates code and returns the value', async () => {
    expect(await run('return 1 + 2', noTools)).toBe(3);
  });

  test('exposes tools and awaits their results', async () => {
    const dispatch = async (name: string, args: unknown[]) => ({ echo: name, args });
    const result = await run('const r = await tools.echo({ a: 1 }); return r;', dispatch);
    expect(result).toEqual({ echo: 'echo', args: [{ a: 1 }] });
  });

  test('propagates tool errors into the guest', async () => {
    const dispatch = async () => {
      throw new Error('boom');
    };
    await expect(run('await tools.fail({}); return 1;', dispatch)).rejects.toThrow('boom');
  });

  test('has no network access in the guest', async () => {
    expect(await run('return typeof fetch', noTools)).toBe('undefined');
  });

  test('interrupts an endless loop', async () => {
    await expect(run('while (true) {}', noTools)).rejects.toThrow();
  });
});

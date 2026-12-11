import { beforeAll, expect, test } from 'bun:test';
import variant from '@jitl/quickjs-ng-wasmfile-release-sync';
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import { createSandbox } from './sandbox';

let QuickJS: Awaited<ReturnType<typeof newQuickJSWASMModuleFromVariant>>;
beforeAll(async () => {
  QuickJS = await newQuickJSWASMModuleFromVariant(variant);
});

test('tight loop trips the check budget quickly', async () => {
  const run = createSandbox(QuickJS);
  const started = Date.now();
  await expect(run('while (true) {}', async () => undefined)).rejects.toThrow(/sandbox timed out/);
  const elapsed = Date.now() - started;
  // Keep well inside a 10 ms platform CPU budget: log for calibration.
  console.warn('tight loop interrupted after', elapsed, 'ms');
  expect(elapsed).toBeLessThan(200);
});

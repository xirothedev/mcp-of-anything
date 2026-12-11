import variant from '@jitl/quickjs-ng-wasmfile-release-sync';
import {
  newQuickJSWASMModuleFromVariant,
  newVariant,
  type QuickJSWASMModule,
} from 'quickjs-emscripten-core';
import wasmModule from './quickjs-ng.wasm';

// Workers forbid compiling wasm from bytes, so the imported module is
// handed to Emscripten directly instead of its normal file loader.
const workerdVariant = newVariant(variant, { wasmModule });

let modulePromise: Promise<QuickJSWASMModule> | undefined;

export function getQuickJS(): Promise<QuickJSWASMModule> {
  modulePromise ??= newQuickJSWASMModuleFromVariant(workerdVariant);
  return modulePromise;
}

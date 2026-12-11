import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(import.meta.resolve('@jitl/quickjs-ng-wasmfile-release-sync'));
const source = join(dirname(entry), 'emscripten-module.wasm');
const target = join(import.meta.dir, '../src/quickjs-ng.wasm');
await Bun.write(target, Bun.file(source));
console.log('vendored', source, '->', target);

// O harness resolve caminhos relativos a raiz do SDK, inclusive no clone avulso.
const assert = require('node:assert/strict');
const path = require('node:path');
const sdk = process.argv[2];
const { runApp } = require(path.join(sdk, 'test/js_harness/run.js'));
const entry = path.relative(sdk, path.resolve(__dirname, '../apps/Croqui/main.js'));
let checks = 0;
require('../apps/Croqui/test.js').suite(
    (_, wire) => runApp(entry, wire),
    (name, ok, info) => {
        assert.ok(ok, name + (info ? ' ' + info : ''));
        checks++;
    }
);
assert.ok(checks > 0);
console.log('OK: ' + checks + ' verificacoes de Croqui.');

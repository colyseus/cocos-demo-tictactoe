const { copyFileSync, mkdirSync } = require('node:fs');
const { dirname, join } = require('node:path');

const sdk = dirname(require.resolve('@colyseus/sdk/package.json'));
const runtime = join(__dirname, '../extensions/colyseus-sdk/runtime');
mkdirSync(runtime, { recursive: true });
copyFileSync(join(sdk, 'dist/colyseus.js'), join(runtime, 'colyseus.js'));
console.log('Updated the Cocos extension from the locked @colyseus/sdk package.');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// Exercise the real component's room lifecycle without starting the Cocos renderer.
function loadSceneManager() {
    const filename = resolve(__dirname, '../../assets/scripts/SceneManager.ts');
    const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.CommonJS,
            experimentalDecorators: true,
            useDefineForClassFields: false,
        },
    });
    const component = new Module(filename);
    component.require = (name) => {
        if (name === 'cc') return {
            _decorator: {
                ccclass: () => value => value,
                property: (...args) => args.length >= 2 ? undefined : () => {},
            },
            Component: class { scheduleOnce() {} },
        };
        if (name === './board') return { Board: class {} };
        if (name === 'db://colyseus-sdk/colyseus.js') return {};
        throw new Error(`Unexpected component dependency: ${name}`);
    };
    component._compile(outputText, filename);
    return component.exports.SceneManager;
}

test('client keeps the room through failed reconnect attempts and ends only on final leave', async (t) => {
    t.mock.method(console, 'warn', () => {});
    const SceneManager = loadSceneManager();
    const scene = new SceneManager();
    const events = {};
    let leaves = 0;
    const room = { reconnection: { minUptime: 5000 }, leave: () => { leaves++; } };
    for (const event of ['onStateChange', 'onDrop', 'onReconnect', 'onLeave', 'onError']) {
        room[event] = callback => { events[event] = callback; };
    }
    scene.client = { joinOrCreate: async () => room };
    scene.renderState = () => {};
    scene.setScreen = state => { scene.gameState = state; };
    scene.resultsText = { string: '' };
    scene.gameState = 'GAME';
    await scene.connect();
    assert.equal(room.reconnection.minUptime, 0);

    // Transport errors can precede onDrop as well as occur during a retry.
    events.onError(1006, 'Connection lost');
    events.onDrop();
    events.onError(1006, 'Still offline');
    assert.equal(scene.room, room);
    assert.equal(scene.gameState, 'GAME');
    assert.equal(scene.reconnecting, true);
    assert.equal(leaves, 0);

    events.onReconnect();
    assert.equal(scene.reconnecting, false);
    assert.equal(scene.room, room);

    events.onLeave();
    assert.equal(scene.gameState, 'ENDGAME');
    assert.equal(scene.room, null);
    assert.match(scene.resultsText.string, /Connection closed/);
});

const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { Client } = require('@colyseus/sdk');
const { createGameServer } = require('../lib/server');

let server;
let endpoint;
before(async () => {
    server = createGameServer();
    await server.listen(0, '127.0.0.1');
    endpoint = `http://127.0.0.1:${server.transport.server.address().port}`;
});
after(async () => server.gracefullyShutdown(false));

async function until(check, timeout = 4000) {
    const deadline = Date.now() + timeout;
    while (!check()) {
        if (Date.now() > deadline) throw new Error('Timed out waiting for synchronized state');
        await delay(10);
    }
}

async function pair(t) {
    const a = await new Client(endpoint).create('tictactoe');
    const b = await new Client(endpoint).joinById(a.roomId);
    t.after(async () => { await Promise.all([a.leave(), b.leave()]); });
    await until(() => a.state?.players?.size === 2 && b.state?.players?.size === 2);
    return [a, b];
}

async function move(rooms, index) {
    const player = rooms.find(room => room.sessionId === rooms[0].state.currentTurn);
    player.send('action', { x: index % 3, y: Math.floor(index / 3) });
    await until(() => rooms.every(room => room.state.board[index] !== 0));
    assert.deepEqual(Array.from(rooms[0].state.board), Array.from(rooms[1].state.board));
}

test('two clients synchronize a complete game and agree on the winner', async (t) => {
    const rooms = await pair(t);
    const winner = rooms[0].state.currentTurn;
    for (const index of [0, 3, 1, 4, 2]) await move(rooms, index);
    await until(() => rooms.every(room => room.state.winner === winner));
    assert.equal(rooms[0].state.draw, false);
});

test('a full board without a winning line is a draw', async (t) => {
    const rooms = await pair(t);
    for (const index of [0, 1, 2, 4, 3, 5, 7, 6, 8]) await move(rooms, index);
    await until(() => rooms.every(room => room.state.draw));
    assert.equal(rooms[0].state.winner, '');
});

test('rejects invalid, occupied, and out-of-turn moves without losing the next valid turn', async (t) => {
    const rooms = await pair(t);
    const current = rooms.find(room => room.sessionId === rooms[0].state.currentTurn);
    const other = rooms.find(room => room !== current);
    other.send('action', { x: 0, y: 0 });
    for (const data of [null, {}, { x: -1, y: 0 }, { x: 3, y: 0 }, { x: 0.5, y: 1 }, { x: '0', y: 0 }]) {
        current.send('action', data);
    }
    await delay(150);
    assert.deepEqual(Array.from(current.state.board), Array(9).fill(0));
    await move(rooms, 0);
    const board = Array.from(current.state.board);
    other.send('action', { x: 0, y: 0 });
    await delay(150);
    assert.deepEqual(Array.from(current.state.board), board);
    await move(rooms, 1);
    await assert.rejects(new Client(endpoint).joinById(current.roomId));
});

test('reconnects a dropped player with the same session and board', async (t) => {
    const rooms = await pair(t);
    await move(rooms, 4);
    const [a, b] = rooms;
    const sessionId = a.sessionId;
    const board = Array.from(a.state.board);
    a.reconnection.minUptime = 0;
    a.reconnection.delay = 300;
    const reconnected = new Promise(resolve => a.onReconnect.once(resolve));
    void a.leave(false);
    await until(() => b.state.players.get(sessionId) === false);
    assert.equal(b.state.winner, '');
    await Promise.race([reconnected, delay(4000).then(() => { throw new Error('Reconnect timed out'); })]);
    await until(() => rooms.every(room => room.state.players.get(sessionId) === true));
    assert.equal(a.sessionId, sessionId);
    assert.deepEqual(Array.from(a.state.board), board);
    await move(rooms, 0);
});

test('a voluntary departure awards the game to the remaining player', async (t) => {
    const [a, b] = await pair(t);
    await a.leave();
    await until(() => b.state.winner === b.sessionId);
});

test('the server makes a move when the turn timer expires', { timeout: 15000 }, async (t) => {
    const rooms = await pair(t);
    const originalTurn = rooms[0].state.currentTurn;
    await until(() => rooms.every(room => room.state.board.some(value => value !== 0)), 12000);
    assert.notEqual(rooms[0].state.currentTurn, originalTurn);
    assert.deepEqual(Array.from(rooms[0].state.board), Array.from(rooms[1].state.board));
});

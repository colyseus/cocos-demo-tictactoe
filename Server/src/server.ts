import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { TicTacToe } from './rooms/tictactoe';

export function createGameServer() {
    const server = new Server({ transport: new WebSocketTransport(), greet: false });
    server.define('tictactoe', TicTacToe);
    return server;
}

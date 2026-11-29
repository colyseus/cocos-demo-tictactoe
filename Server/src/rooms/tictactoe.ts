import { Room, Client } from '@colyseus/core';
import { type, Schema, MapSchema, ArraySchema } from '@colyseus/schema';

const TURN_SECONDS = 10;
const RECONNECT_SECONDS = 20;
const WIDTH = 3;

class State extends Schema {
    @type('string') currentTurn = '';
    @type({ map: 'boolean' }) players = new MapSchema<boolean>();
    @type(['number']) board = new ArraySchema<number>(0, 0, 0, 0, 0, 0, 0, 0, 0);
    @type('string') winner = '';
    @type('boolean') draw = false;
    @type('number') secondsRemaining = TURN_SECONDS;
}

export class TicTacToe extends Room<{ state: State }> {
    maxClients = 2;
    state = new State();
    private turnDeadline = 0;

    onCreate() {
        this.onMessage('action', (client, message) => this.playerAction(client, message));
        this.clock.setInterval(() => {
            if (!this.canPlay()) return;
            this.state.secondsRemaining = Math.max(0, Math.ceil((this.turnDeadline - this.clock.currentTime) / 1000));
            if (this.state.secondsRemaining === 0) this.doAutoMove();
        }, 100);
    }

    onJoin(client: Client) {
        this.state.players.set(client.sessionId, true);
        if (this.state.players.size === 2) {
            this.state.currentTurn = client.sessionId;
            this.startTurn();
            this.lock();
        }
    }

    private canPlay() {
        return this.state.players.size === 2 &&
            Array.from(this.state.players.values()).every(Boolean) &&
            !!this.state.currentTurn && !this.state.winner && !this.state.draw;
    }

    playerAction(client: Client, data: unknown) {
        if (!this.canPlay() || client.sessionId !== this.state.currentTurn) return;
        if (!data || typeof data !== 'object') return;
        const { x, y } = data as { x: number; y: number };
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= WIDTH || y < 0 || y >= WIDTH) return;
        const index = x + WIDTH * y;
        if (this.state.board[index] !== 0) return;

        const ids = Array.from(this.state.players.keys());
        const move = client.sessionId === ids[0] ? 1 : 2;
        this.state.board[index] = move;
        if (this.checkWin(move)) {
            this.state.winner = client.sessionId;
        } else if (this.state.board.every(value => value !== 0)) {
            this.state.draw = true;
        } else {
            this.state.currentTurn = ids.find(id => id !== client.sessionId)!;
            this.startTurn();
        }
    }

    private startTurn() {
        this.state.secondsRemaining = TURN_SECONDS;
        this.turnDeadline = this.clock.currentTime + TURN_SECONDS * 1000;
    }

    private doAutoMove() {
        const index = this.state.board.findIndex(value => value === 0);
        if (index >= 0) {
            this.playerAction({ sessionId: this.state.currentTurn } as Client,
                { x: index % WIDTH, y: Math.floor(index / WIDTH) });
        }
    }

    private checkWin(move: number) {
        const lines = [
            [0, 1, 2], [3, 4, 5], [6, 7, 8],
            [0, 3, 6], [1, 4, 7], [2, 5, 8],
            [0, 4, 8], [2, 4, 6],
        ];
        return lines.some(line => line.every(index => this.state.board[index] === move));
    }

    onDrop(client: Client) {
        this.state.players.set(client.sessionId, false);
        this.allowReconnection(client, RECONNECT_SECONDS);
    }

    onReconnect(client: Client) {
        this.state.players.set(client.sessionId, true);
        if (this.canPlay()) this.startTurn();
    }

    onLeave(client: Client) {
        this.state.players.delete(client.sessionId);
        if (this.state.currentTurn && !this.state.winner && !this.state.draw) {
            this.state.winner = Array.from(this.state.players.keys())[0] || '';
        }
    }
}

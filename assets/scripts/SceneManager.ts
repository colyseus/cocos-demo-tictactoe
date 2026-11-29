import { _decorator, Component, Node, input, Input, Vec2, Label, Color } from 'cc';
import { Board } from './board';
import Colyseus, { Client, Room } from 'db://colyseus-sdk/colyseus.js';

const { ccclass, property } = _decorator;

@ccclass('SceneManager')
export class SceneManager extends Component {
    @property private serverURL = 'localhost';
    @property private port = '2567';
    @property private useSSL = false;

    @property({ type: Node }) private menuNode: Node | null = null;
    @property({ type: Node }) private lobbyNode: Node | null = null;
    @property({ type: Node }) private gameNode: Node | null = null;
    @property({ type: Node }) private endgameNode: Node | null = null;
    @property({ type: Board }) private board: Board | null = null;
    @property({ type: Label }) private statusText: Label | null = null;
    @property({ type: Label }) private resultsText: Label | null = null;
    @property({ type: Label }) private timerText: Label | null = null;

    private gameState = 'MENU';
    private client!: Client;
    private room: Room | null = null;
    private reconnecting = false;
    private disposed = false;

    onLoad() {
        this.client = new Colyseus.Client(`${this.useSSL ? 'https' : 'http'}://${this.serverURL}:${this.port}`);
        this.resetGame();
    }

    onEnable() {
        input.on(Input.EventType.TOUCH_START, this.startGame, this);
    }

    onDisable() {
        input.off(Input.EventType.TOUCH_START, this.startGame, this);
    }

    onDestroy() {
        this.disposed = true;
        this.room?.leave();
        this.room = null;
    }

    private resetGame() {
        this.reconnecting = false;
        this.board!.initialize(this);
        this.setScreen('MENU');
    }

    private setScreen(state: string) {
        this.gameState = state;
        this.menuNode!.active = state === 'MENU';
        this.lobbyNode!.active = state === 'LOBBY';
        this.gameNode!.active = state === 'GAME';
        this.endgameNode!.active = state === 'ENDGAME';
    }

    private startGame() {
        if (this.gameState !== 'MENU') return;
        this.setScreen('LOBBY');
        void this.connect();
    }

    private async connect() {
        try {
            const room = await this.client.joinOrCreate('tictactoe');
            if (this.disposed) {
                await room.leave();
                return;
            }
            this.room = room;
            // Even a drop immediately after joining can resume this short game.
            room.reconnection.minUptime = 0;
            // Render complete snapshots, including the full state sent after reconnect.
            room.onStateChange(() => this.renderState());
            room.onDrop(() => {
                this.reconnecting = true;
                this.renderState();
            });
            room.onReconnect(() => {
                this.reconnecting = false;
                this.renderState();
            });
            room.onLeave(() => {
                if (this.room === room) this.showEndgame('Connection closed. Try again.');
            });
            room.onError((code, message) => {
                // A failed reconnect attempt also emits onError. Let the SDK retry;
                // onLeave handles the final failure when recovery is exhausted.
                console.warn('Room connection error:', code, message);
            });
            this.renderState();
        } catch (error) {
            console.error('Unable to join tictactoe:', error);
            if (!this.disposed) this.showEndgame('Could not connect. Is the server running?');
        }
    }

    private renderState() {
        const room = this.room;
        if (!room || !room.state?.players) return;
        const state = room.state;
        if (state.winner) {
            this.showEndgame(state.winner === room.sessionId ? 'You win!' : 'You lose!');
            return;
        }
        if (state.draw) {
            this.showEndgame('Draw!');
            return;
        }
        if (state.players.size < 2) return;

        this.setScreen('GAME');
        state.board.forEach((value: number, index: number) => {
            this.board!.set(index % 3, Math.floor(index / 3), value);
        });
        const connected = Array.from(state.players.values()).every(Boolean);
        this.statusText!.string = this.reconnecting ? 'Reconnecting...' :
            !connected ? 'Waiting for opponent to reconnect...' :
            state.currentTurn === room.sessionId ? 'Your move!' : "Opponent's turn...";
        this.timerText!.string = connected && !this.reconnecting ? String(state.secondsRemaining) : 'Paused';
        this.timerText!.color = new Color(state.secondsRemaining <= 3 ? '#934e60' : '#000000');
    }

    private showEndgame(message: string) {
        if (this.gameState === 'ENDGAME' || this.disposed) return;
        const room = this.room;
        this.room = null;
        room?.leave();
        this.resultsText!.string = message;
        this.setScreen('ENDGAME');
        this.scheduleOnce(() => this.resetGame(), 5);
    }

    playerAction(position: Vec2) {
        const room = this.room;
        if (!room || this.gameState !== 'GAME' || this.reconnecting) return;
        if (room.state.currentTurn !== room.sessionId) return;
        room.send('action', { x: position.x, y: position.y });
    }
}

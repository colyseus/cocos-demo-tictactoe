import { _decorator, Component, instantiate, Node } from 'cc';
import { GridClickListener } from './gridClickListener';
import { SceneManager } from './SceneManager';
import { Slot } from './slot';

const { ccclass, property } = _decorator;

@ccclass('Board')
export class Board extends Component {
    @property({ type: Node }) private slotRef: Node | null = null;
    @property({ type: GridClickListener }) private listeners: GridClickListener[] = [];
    private size = 190;
    private slots = new Map<number, Slot>();

    initialize(owner: SceneManager) {
        this.slots.forEach(slot => slot.node.destroy());
        this.slots.clear();
        this.listeners.forEach(listener => listener.registerForClick(owner));
    }

    set(x: number, y: number, value: number) {
        if (value === 0) return;
        const index = x + 3 * y;
        let slot = this.slots.get(index);
        if (!slot) {
            const node = instantiate(this.slotRef!);
            node.parent = this.node;
            node.setPosition((x - 1) * this.size, (y - 1) * this.size);
            slot = node.getComponent(Slot)!;
            this.slots.set(index, slot);
        }
        slot.set(value);
    }
}

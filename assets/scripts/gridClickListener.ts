import { _decorator, Component, Node, Vec2 } from 'cc';
import { SceneManager } from './SceneManager';
const { ccclass, property } = _decorator;

@ccclass('GridClickListener')
export class GridClickListener extends Component {
    @property({ type: Vec2 }) public gridPosition = new Vec2(0, 0);
    private owner: SceneManager | null = null;

    registerForClick(owner: SceneManager) {
        this.node.off(Node.EventType.TOUCH_END, this.spaceClicked, this);
        this.node.active = true;
        this.owner = owner;
        this.node.on(Node.EventType.TOUCH_END, this.spaceClicked, this);
    }

    onDestroy() {
        this.node.off(Node.EventType.TOUCH_END, this.spaceClicked, this);
    }

    private spaceClicked() {
        // A rejected move must not disable this cell. The server owns the board.
        this.owner?.playerAction(this.gridPosition);
    }
}

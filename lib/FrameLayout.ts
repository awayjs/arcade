import { SkinController } from './SkinController';

const EDGE_SIZE = 9;

// lays out skinned controls around a square game frame with edge sprites ("edge.png" in the skin)
// in portrait the stage is moved up to make room for the controls below
export class FrameLayout {
    public edgeLeft: HTMLDivElement;
    public edgeRight: HTMLDivElement;
    public portraitOffset = 0;

    constructor(
        public readonly skin: SkinController
    ) {
        // the skin may have no edge sprite
        if (skin.sprites['edge.png']) {
            const parent = skin.controller.domElement.parentNode;
            this.edgeLeft = parent.appendChild(this.createEdge());
            this.edgeRight = parent.appendChild(this.createEdge());
        }

        window.addEventListener('resize', () => this.resize());
        this.resize();

        // iOS can report the wrong size on first layout
        if (this.portraitOffset === 0)
            setTimeout(() => window.dispatchEvent(new Event('resize')), 3000);
    }

    public resize(): void {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const landscape = width > height;
        const aspect = width / height;
        const isTablet = landscape ? aspect <= 1.34 : aspect >= 0.75;

        this.updateStageOffset(landscape, isTablet);

        // joystick position has changed
        this.skin.controller.virtualJoystick.boundingRect = null;

        const joystick = this.skin.joystickElement.style;
        const buttons = this.skin.buttonsElement.style;

        if (landscape) {
            // edges either side of the frame, controls in the side gaps
            const gap = (width - height) / 2;

            if (this.edgeLeft) {
                const left = this.edgeLeft.style;
                const right = this.edgeRight.style;
                left.left = gap + 'px';
                left.top = '0px';
                left.height = height + 'px';
                left.width = EDGE_SIZE + 'px';
                left.transform = 'translate(-100%, 0%)';

                right.left = gap + height + 'px';
                right.top = '0px';
                right.height = height + 'px';
                right.width = EDGE_SIZE + 'px';
                right.transform = 'translate(0%, 0%) rotateZ(180deg)';
            }

            joystick.left = gap / 2 - EDGE_SIZE / 2 + 'px';
            joystick.top = 'unset';
            joystick.bottom = '80px';

            buttons.left = 'unset';
            buttons.right = gap / 2 - EDGE_SIZE / 2 + 'px';
            buttons.top = 'unset';
            buttons.bottom = '80px';
            buttons.paddingLeft = 'unset';
        } else {
            // edges above and below the frame, controls underneath
            const gap = (height - width) / 2;
            const bottom = gap / 2 - this.portraitOffset / 2 + 'px';

            if (this.edgeLeft) {
                const left = this.edgeLeft.style;
                const right = this.edgeRight.style;
                left.left = width / 2 + 'px';
                left.top = gap - EDGE_SIZE / 2 + this.portraitOffset + 'px';
                left.width = EDGE_SIZE + 'px';
                left.height = width + 'px';
                left.transform = 'translate(-50%, -50%) rotateZ(90deg)';

                right.left = width / 2 + 'px';
                right.top = gap + width + EDGE_SIZE / 2 + this.portraitOffset + 'px';
                right.width = EDGE_SIZE + 'px';
                right.height = width + 'px';
                right.transform = 'translate(-50%, -50%) rotateZ(-90deg)';
            }

            joystick.left = isTablet ? '15%' : '30%';
            joystick.top = 'unset';
            joystick.bottom = bottom;

            buttons.right = isTablet ? '14%' : '26%';
            buttons.left = 'unset';
            buttons.top = 'unset';
            buttons.bottom = bottom;
        }
    }

    // moves the stage up in portrait, using the player's setStageDimensions
    private updateStageOffset(landscape: boolean, isTablet: boolean): void {
        if (landscape) {
            this.portraitOffset = 0;
        } else {
            const gap = (window.innerHeight - window.innerWidth) / 2;
            this.portraitOffset = -(gap - gap * (isTablet ? 0.5 / 3 : 2 / 3));
        }

        const setStageDimensions = window['setStageDimensions'];
        if (setStageDimensions)
            setStageDimensions(0, this.portraitOffset, '100%', '100%');
    }

    private createEdge(): HTMLDivElement {
        const edge = document.createElement('div');
        edge.style.background = 'url(' + this.skin.sprites['edge.png'] + ')';
        edge.style.position = 'absolute';
        edge.style.transform = 'translate(-50%, -50%)';
        return edge;
    }
}

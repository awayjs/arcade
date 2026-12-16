import { DPAD_SVG, JOYSTICK_BASE_SVG, JOYSTICK_KNOB_SVG } from './svg';

// touch ids already claimed by a joystick
const activeTouchIds: number[] = [];

export class VirtualJoystick {

	public domElement: HTMLDivElement;
	public base: SVGSVGElement;
	public pad: SVGSVGElement;
	public padMode: string;
	public startX: number = 0;
	public startY: number = 0;
	public difX: number = 0;
	public difY: number = 0;
	public radius: number;
	public radiusSquared: number;
	public fixed: boolean;
	public sleepOpacity: number;
	public sleepTimer: number;
	public boundingRect: DOMRect;
	public minMovementMargin: number;
	public touchId: number | undefined;
	public realForce: number;
	public keysDown: Record<number, boolean> = {};

	private baseTranslate = 'translate(-50%, -50%)';

	// sizes: [[base radius, line thickness], [knob radius, line thickness]]
	constructor(sizes: number[][], container: HTMLElement, fixed: boolean, padMode: string, sleepOpacity: number, sleepTimer: number) {
		this.padMode = padMode;
		this.fixed = fixed;
		this.sleepOpacity = sleepOpacity;
		this.sleepTimer = sleepTimer;

		this.domElement = document.createElement('div');
		this.base = padMode ? this.buildDpad(sizes[0]) : this.buildJoystick(sizes[0], true);
		this.pad = this.buildJoystick(sizes[1], false);
		this.pad.style.pointerEvents = 'none';

		if (padMode)
			this.pad.style.opacity = '0';

		container.appendChild(this.domElement);
		this.makeAbsolute(this.domElement, '50%', false);
		this.makeAbsolute(this.base, '0%', true);
		this.makeAbsolute(this.pad, '0%', true);
		this.addListeners(fixed ? this.base : container);

		this.radius = sizes[0][0] - sizes[1][0];
		this.radiusSquared = this.radius * this.radius - sizes[1][0];
		this.minMovementMargin = padMode ? this.radius / 2 : this.radius / 5;

		if (sleepTimer)
			this.domElement.style.opacity = String(sleepOpacity);

		window.addEventListener('resize', () => {
			this.boundingRect = this.base.getBoundingClientRect();
		});
	}

	public left(): boolean {
		return this.difX < -this.minMovementMargin && this.isDominant(this.difX, this.difY);
	}

	public right(): boolean {
		return this.difX > this.minMovementMargin && this.isDominant(this.difX, this.difY);
	}

	public up(): boolean {
		return this.difY < -this.minMovementMargin && this.isDominant(this.difY, this.difX);
	}

	public down(): boolean {
		return this.difY > this.minMovementMargin && this.isDominant(this.difY, this.difX);
	}

	private buildDpad(size: number[]): SVGSVGElement {
		const svg = this.buildSVG(DPAD_SVG, 1.4 * (2 * size[0] + size[1]));
		svg.setAttribute('id', 'vjs_dpad');
		return svg;
	}

	private buildJoystick(size: number[], isBase: boolean): SVGSVGElement {
		return this.buildSVG(isBase ? JOYSTICK_BASE_SVG : JOYSTICK_KNOB_SVG, 2 * size[0] + size[1]);
	}

	private buildSVG(html: string, size: number): SVGSVGElement {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.innerHTML = html;
		svg.style.width = size + 'px';
		svg.style.height = size + 'px';
		svg.style.pointerEvents = 'all';
		this.domElement.appendChild(svg);
		return svg;
	}

	private makeAbsolute(element: HTMLElement | SVGElement, position: string, center: boolean): void {
		element.style.position = 'absolute';
		element.style.top = position;
		element.style.left = position;
		if (center)
			element.style.transform = 'translate(-50%, -50%)';
	}

	private addListeners(target: HTMLElement | SVGElement): void {
		target.addEventListener('touchstart', (event: TouchEvent) => this.touchStart(event), { passive: false });
		target.addEventListener('touchend', (event: TouchEvent) => this.touchEnd(event), { passive: false });
		target.addEventListener('touchmove', (event: TouchEvent) => this.touchMove(event), { passive: false });
	}

	private touchStart(event: TouchEvent): void {
		if (this.touchId !== undefined)
			return;

		// claim the first touch not used by another joystick
		let touch: Touch | undefined;
		for (let i = 0; i < event.changedTouches.length; i++) {
			if (!activeTouchIds.includes(event.changedTouches[i].identifier)) {
				touch = event.changedTouches[i];
				this.touchId = touch.identifier;
				activeTouchIds.push(this.touchId);
				break;
			}
		}

		if (touch === undefined)
			return;

		if (!this.boundingRect)
			this.boundingRect = this.base.getBoundingClientRect();

		if (this.fixed) {
			// measure from the joystick centre
			this.startX = this.boundingRect.left + this.boundingRect.width / 2;
			this.startY = this.boundingRect.top + this.boundingRect.height / 2;
		} else {
			// move the joystick to the touch
			this.startX = touch.clientX;
			this.startY = touch.clientY;
			this.domElement.style.top = this.startY + 'px';
			this.domElement.style.left = this.startX + 'px';
		}

		this.pad.style.transition = '';
		this.touchMove(event);
		this.domElement.style.transition = '';

		if (this.sleepTimer)
			this.domElement.style.opacity = '1';

		event.preventDefault();
	}

	private touchEnd(event: TouchEvent): void {
		for (let i = 0; i < event.changedTouches.length; i++) {
			if (event.changedTouches[i].identifier !== this.touchId)
				continue;

			this.pad.style.top = '0px';
			this.pad.style.left = '0px';
			this.pad.style.transition = 'all .1s ease-in';

			if (this.sleepTimer) {
				this.domElement.style.transition = 'opacity ' + (this.sleepTimer / 1000).toFixed(3) + 's ease-in .3s';
				this.domElement.style.opacity = String(this.sleepOpacity);
			}

			const index = activeTouchIds.indexOf(this.touchId);
			if (index !== -1)
				activeTouchIds.splice(index, 1);
			this.touchId = undefined;
		}

		this.difX = 0;
		this.difY = 0;

		if (this.padMode)
			this.base.style.transform = this.baseTranslate;

		event.preventDefault();
	}

	private touchMove(event: TouchEvent): void {
		if (this.touchId === undefined)
			return;

		for (let i = 0; i < event.changedTouches.length; i++) {
			const touch = event.changedTouches[i];
			if (touch.identifier === this.touchId) {
				this.difX = touch.clientX - this.startX;
				this.difY = touch.clientY - this.startY;
			}
		}

		// clamp to the joystick radius
		const lengthSquared = this.difX * this.difX + this.difY * this.difY;
		this.realForce = lengthSquared / this.radiusSquared;
		if (lengthSquared > this.radiusSquared) {
			const angle = Math.atan2(this.difY, this.difX);
			this.difX = this.radius * Math.cos(angle);
			this.difY = this.radius * Math.sin(angle);
		}

		this.pad.style.top = this.difY + 'px';
		this.pad.style.left = this.difX + 'px';

		// tilt the dpad towards the pressed direction
		if (this.padMode) {
			const tilt = this.baseTranslate + ' perspective(300px)';
			if (this.left())
				this.base.style.transform = tilt + ' rotateY(-10deg)';
			else if (this.right())
				this.base.style.transform = tilt + ' rotateY(10deg)';
			else if (this.up())
				this.base.style.transform = tilt + ' rotateX(10deg)';
			else if (this.down())
				this.base.style.transform = tilt + ' rotateX(-10deg)';
			else
				this.base.style.transform = this.baseTranslate;
		}

		event.preventDefault();
	}

	// true when the main axis is at least half the cross axis
	private isDominant(main: number, cross: number): boolean {
		return Math.abs(cross) < 2 * Math.abs(main);
	}
}

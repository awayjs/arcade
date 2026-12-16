import { getKeyCode } from './CharMap';
import { PadMode } from './PadMode';
import { OverlayController } from './OverlayController';
import { VirtualJoystick } from './VirtualJoystick';
import { FrameLayout } from './FrameLayout';

// sprite angle offset and number of direction sprites per pad mode
const padConfig = {
	[PadMode.DPAD]: { offset: 0, sprites: 8 },
	[PadMode.VPAD]: { offset: 0, sprites: 2 },
	[PadMode.HPAD]: { offset: Math.PI / 4, sprites: 2 }
};

interface SpriteFrame {
	frame: { x: number, y: number, w: number, h: number };
}

interface SpriteAtlas {
	frames: Record<string, SpriteFrame>;
}

// replaces the default svg controls with sprites from a skin atlas
export class SkinController {

	public buttons: HTMLImageElement[] = [];
	public buttonBlacks: HTMLImageElement[] = [];
	public buttonWhites: HTMLImageElement[] = [];
	public sprites: Record<string, string> = {};
	public active = false;
	public joystickElement: HTMLDivElement;
	public secondJoystickElement: HTMLDivElement;
	public buttonsElement: HTMLDivElement;
	public buttonsGridElement: HTMLDivElement;
	public joystickStick: HTMLImageElement;
	public joystickShadow: HTMLImageElement;
	public secondJoystickStick: HTMLImageElement;
	public secondJoystickShadow: HTMLImageElement;
	public pad: HTMLImageElement;
	public secondPad: HTMLImageElement;
	public frameLayout: FrameLayout;
	public spriteScale = parseFloat((new URLSearchParams(window.location.search)).get('uiscale') || '1');

	constructor(
		public readonly controller: OverlayController
	) {
		this.controller.domElement.style.visibility = 'hidden';
	}

	// loads <path>.png and <path>.json
	public load(path: string): void {
		const image = new Promise<HTMLImageElement>((resolve) => {
			const img = new Image();
			img.src = path + '.png';
			img.onload = () => resolve(img);
		});
		const atlas = fetch(path + '.json').then((response) => response.json());

		Promise.all([image, atlas]).then(([img, json]) => {
			this.parseSprites(img, json);
			this.placeSprites();

			if (this.controller.settings.frameLayout)
				this.frameLayout = new FrameLayout(this);

			const event = new CustomEvent('tOCParsed');
			event['skinner'] = this;
			document.dispatchEvent(event);
		});
	}

	// cuts the atlas into data urls, with white copies of the "_black_" sprites
	public parseSprites(image: HTMLImageElement, atlas: SpriteAtlas): void {
		const canvas = document.createElement('canvas');
		const context = canvas.getContext('2d');

		for (const [name, data] of Object.entries(atlas.frames)) {
			const { x, y, w, h } = data.frame;
			canvas.width = w;
			canvas.height = h;
			context.drawImage(image, x, y, w, h, 0, 0, w, h);
			this.sprites[name] = this.rescaleImage(context.getImageData(0, 0, w, h), this.spriteScale);

			if (name.startsWith('_black_')) {
				context.clearRect(0, 0, w, h);
				context.drawImage(image, x, y, w, h, 0, 0, w, h);
				context.globalCompositeOperation = 'source-in';
				context.fillStyle = 'white';
				context.rect(0, 0, w, h);
				context.fill();
				this.sprites[name.replace('_black_', '_white_')] = this.rescaleImage(context.getImageData(0, 0, w, h), this.spriteScale);
			}
		}
	}

	// nearest neighbour scale
	public rescaleImage(source: ImageData, scale: number): string {
		const canvas = document.createElement('canvas');
		const context = canvas.getContext('2d');
		canvas.width = source.width * scale;
		canvas.height = source.height * scale;

		const target = context.createImageData(source.width * scale, source.height * scale);
		const step = 1 / scale;
		let index = 0;
		for (let y = 0; y < target.height; y++) {
			const row = (y * step | 0) * source.width;
			for (let x = 0; x < target.width; x++) {
				const sourceIndex = row + x * step << 2;
				target.data[index] = source.data[sourceIndex];
				target.data[index + 1] = source.data[sourceIndex + 1];
				target.data[index + 2] = source.data[sourceIndex + 2];
				target.data[index + 3] = source.data[sourceIndex + 3];
				index += 4;
			}
		}
		context.putImageData(target, 0, 0);
		return canvas.toDataURL();
	}

	public placeSprites(): void {
		const { secondJoystickEnabled, padMode, secondPadMode, gameplayEnable } = this.controller.settings;

		this.joystickElement = this.controller.virtualJoystick.domElement;
		if (padMode) {
			this.pad = this.skinPad(this.joystickElement, padMode);
		} else {
			[this.joystickStick, this.joystickShadow] = this.skinStick(this.joystickElement);
		}

		if (secondJoystickEnabled) {
			this.secondJoystickElement = this.controller.secondVirtualJoystick.domElement;
			if (secondPadMode) {
				this.secondPad = this.skinPad(this.secondJoystickElement, secondPadMode);
			} else {
				[this.secondJoystickStick, this.secondJoystickShadow] = this.skinStick(this.secondJoystickElement);
			}
		}

		this.buttonsElement = this.controller.overlayButtons.domElement;
		this.buttonsGridElement = this.controller.overlayButtons.gridElement;
		const buttonSprite = this.getButtonSprite();
		Array.from(this.buttonsGridElement.children).forEach((child: HTMLElement) => {
			child.style.opacity = '0';

			this.buttonWhites.push(this.prependOverlay(this.sprites['_white_' + buttonSprite + '.png'], 'white'));
			this.buttonBlacks.push(this.prependOverlay(this.sprites['_black_' + buttonSprite + '.png'], 'black'));

			const sprite = this.createImage(this.sprites[buttonSprite + '.png']);
			sprite.style.transition = 'opacity 0.458s';
			this.buttonsElement.prepend(sprite);
			this.buttons.push(sprite);
		});

		if (gameplayEnable)
			this.controller.setUIVisibility(false);

		window.addEventListener('resize', () => this.resize());
		document.addEventListener('keydown', (event: KeyboardEvent) => this.handleKey(event, true));
		document.addEventListener('keyup', (event: KeyboardEvent) => this.handleKey(event, false));
		this.resize();

		this.controller.domElement.style.visibility = 'visible';
		this.active = true;
	}

	// shows the pressed state of skinned buttons for keyboard input
	public handleKey(event: KeyboardEvent, isDown: boolean): void {
		if (parseFloat(this.controller.domElement.style.opacity) > this.controller.settings.offOpacity) {
			const buttonSprite = this.getButtonSprite();
			const names = this.controller.overlayButtons.settings.buttons;
			for (let i = 0; i < names.length; i++) {
				if (event.keyCode === getKeyCode(names[i].toUpperCase()))
					this.buttons[i].src = this.sprites[buttonSprite + (isDown ? '_down.png' : '.png')];
			}
		} else if (window.navigator && window.navigator.vibrate) {
			window.navigator.vibrate(0);
		}
	}

	// aligns button sprites with the button elements
	public resize(): void {
		const gridRect = this.buttonsGridElement.getBoundingClientRect();
		Array.from(this.buttonsGridElement.children).forEach((child: HTMLElement, index: number) => {
			const rect = (<HTMLElement> child.firstChild).getBoundingClientRect();
			const left = rect.left - gridRect.left + rect.width / 2 + 'px';
			const top = rect.top - gridRect.top + rect.height / 2 + 'px';
			for (const image of [this.buttons[index], this.buttonWhites[index], this.buttonBlacks[index]]) {
				image.style.left = left;
				image.style.top = top;
			}
		});
	}

	public createImage(src: string): HTMLImageElement {
		const image = new Image();
		image.src = src;
		image.style.position = 'absolute';
		image.style.transform = 'translate(-50%, -50%)';
		image.style.imageRendering = 'pixelated';
		return image;
	}

	public updateJoystick(joystick: VirtualJoystick, pad: HTMLImageElement, padMode: PadMode | undefined, stick: HTMLImageElement, shadow: HTMLImageElement): void {
		let difX = joystick.difX;
		let difY = joystick.difY;
		const radius = joystick.radius;
		const length = Math.sqrt(difX * difX + difY * difY);

		if (pad) {
			// pick the direction sprite
			pad.src = this.sprites[padMode + '.png'];
			if (length > 0.5 * radius) {
				const numSprites = padConfig[padMode].sprites;
				const angle = Math.atan2(difY, difX) + Math.PI / 2 - padConfig[padMode].offset;
				let direction = Math.round(angle / (2 * Math.PI / numSprites));
				if (direction < 0)
					direction += numSprites;
				pad.src = this.sprites[padMode + '_' + Math.abs(direction) + '.png'];
			}
		} else {
			// move the stick, clamped to the radius
			if (length > radius) {
				const angle = Math.atan2(difY, difX);
				difX = radius * Math.cos(angle);
				difY = radius * Math.sin(angle);
			}
			stick.style.left = difX + 'px';
			stick.style.top = difY + 'px';
			shadow.style.left = difX + 'px';
			shadow.style.top = difY + 10 + 'px';
		}
	}

	public update(): void {
		if (!this.active)
			return;

		const settings = this.controller.settings;
		this.updateJoystick(this.controller.virtualJoystick, this.pad, settings.padMode, this.joystickStick, this.joystickShadow);

		if (settings.secondJoystickEnabled)
			this.updateJoystick(this.controller.secondVirtualJoystick, this.secondPad, settings.secondPadMode, this.secondJoystickStick, this.secondJoystickShadow);
	}

	private getButtonSprite(): string {
		return this.buttonsGridElement.children.length === 1 ? 'big' : 'small';
	}

	// pad sprite with black and white highlight overlays
	private skinPad(element: HTMLDivElement, padMode: PadMode): HTMLImageElement {
		const pad = element.appendChild(this.createImage(this.sprites[padMode + '.png']));
		element.querySelector('#vjs_dpad').querySelector('svg').style.opacity = '0';

		for (const color of ['black', 'white']) {
			const overlay = element.appendChild(this.createImage(this.sprites['_' + color + '_' + padMode + '.png']));
			overlay.style.opacity = '0';
			overlay.classList.add(color);
			overlay.style.marginTop = '-2px';
		}
		return pad;
	}

	// stick sprites with black and white highlight overlays, returns [stick, shadow]
	private skinStick(element: HTMLDivElement): HTMLImageElement[] {
		Array.from(element.children).forEach((child: Element) => {
			child.querySelector('svg').style.opacity = '0';
		});

		element.appendChild(this.createImage(this.sprites['stick_hole.png']));
		const shadow = element.appendChild(this.createImage(this.sprites['stick_shadow.png']));
		element.appendChild(this.createImage(this.sprites['stick_bottom.png']));
		const stick = element.appendChild(this.createImage(this.sprites['stick.png']));
		stick.style.zIndex = '997';

		for (const color of ['black', 'white']) {
			const overlay = element.appendChild(this.createImage(this.sprites['_' + color + '_stick.png']));
			overlay.style.opacity = '0';
			overlay.classList.add(color);
			overlay.style.zIndex = '998';
		}
		return [stick, shadow];
	}

	private prependOverlay(src: string, color: string): HTMLImageElement {
		const overlay = this.createImage(src);
		this.buttonsElement.prepend(overlay);
		overlay.style.opacity = '0';
		overlay.classList.add(color);
		overlay.style.marginTop = '-2px';
		return overlay;
	}
}

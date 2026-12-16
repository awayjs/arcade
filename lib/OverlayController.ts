import { getKeyCode } from './CharMap';
import { PadMode } from './PadMode';
import { SkinController } from './SkinController';
import { SVGController } from './SVGController';
import { VirtualButtons } from './VirtualButtons';
import { VirtualJoystick } from './VirtualJoystick';

const isMobile = /Mobi|Android/i.test(navigator.userAgent);

export interface KeyBindings {
	left?: string;
	right?: string;
	up?: string;
	down?: string;
}

export interface OverlaySettings {
	joystickEnabled: boolean;
	secondJoystickEnabled: boolean;
	padMode: PadMode | undefined;
	secondPadMode: PadMode | undefined;
	overlayButtonsEnabled: boolean;
	keyBindings: KeyBindings;
	secondKeyBindings: KeyBindings;
	buttons: string[];
	buttonSize: number;
	joystickSize: number;
	colors: string[];
	lineThickness: number;
	vibration: number;
	eventTarget: string;
	defaultOpacity: number;
	sleepOpacity: number;
	sleepTimer: number;
	offOpacity: number;
	gameplayEnable: boolean;
	skin: string | undefined;
	frameLayout: boolean; // skin only: square frame layout with edge sprites
}

// touch controls overlay, only created on mobile devices
export class OverlayController {

	public domElement: HTMLDivElement;
	public eventTargetElement: Element | Document | Window;
	public rAF: number;
	public virtualJoystick: VirtualJoystick;
	public secondVirtualJoystick: VirtualJoystick;
	public overlayButtons: VirtualButtons;

	private svgController: SVGController;
	private skinController: SkinController;

	public settings: OverlaySettings = {
		joystickEnabled: true,
		secondJoystickEnabled: false,
		padMode: undefined,
		secondPadMode: undefined,
		overlayButtonsEnabled: true,
		keyBindings: {
			left: undefined,
			right: undefined,
			up: undefined,
			down: undefined,
		},
		secondKeyBindings: {
			left: undefined,
			right: undefined,
			up: undefined,
			down: undefined,
		},
		buttons: [],
		buttonSize: 50,
		joystickSize: 50,
		colors: ['#FFFFFF', '#000', '#83FFE7', '#000'],
		lineThickness: 2,
		vibration: 25,
		eventTarget: 'document',
		defaultOpacity: 1,
		sleepOpacity: .5,
		sleepTimer: 500,
		offOpacity: .2,
		gameplayEnable: true,
		skin: undefined,
		frameLayout: false,
	};

	constructor(
		public targetElement: HTMLElement,
		config: Partial<OverlaySettings>
	) {
		if (!config)
			alert('Settings required');
		else if (isMobile)
			this.init(config);
	}

	public init(config: Partial<OverlaySettings>): void {
		this.settings = Object.assign(this.settings, config);

		const {
			eventTarget,
			joystickEnabled,
			secondJoystickEnabled,
			overlayButtonsEnabled,
			skin,
			joystickSize,
			buttonSize,
			colors,
			buttons,
			lineThickness,
			padMode,
			secondPadMode,
			defaultOpacity,
			sleepOpacity,
			sleepTimer
		} = this.settings;

		this.eventTargetElement = this.getEventTarget(eventTarget);

		if (!this.eventTargetElement)
			console.error('[Touch Overlay Controller] Invald eventTarget: ' + eventTarget);

		this.domElement = document.createElement('div');
		this.domElement.setAttribute('id', 'virtualJoystickHolder');

		Object.assign(this.domElement.style, {
			width: '100%',
			height: '100%',
			position: 'absolute',
			left: '0',
			top: '0',
			pointerEvents: 'none',
			zIndex: '9999',
			touchAction: 'manipulation'
		});

		// block page scrolling
		document.body.addEventListener('touchmove', (event: TouchEvent) => {
			if (!event['_isScroller'])
				event.preventDefault();
		}, { passive: false });

		window.addEventListener('resize', () => {
			window.scrollTo(0, 0);
			document.body.style.width = document.documentElement.style.width = this.domElement.style.width = window.innerWidth + 'px';
			document.body.style.height = document.documentElement.style.height = this.domElement.style.height = window.innerHeight + 'px';
		});

		if (defaultOpacity)
			this.domElement.style.opacity = String(defaultOpacity);

		this.targetElement.appendChild(this.domElement);

		// joystick sizes: [[base radius, line thickness], [knob radius, line thickness]]
		const joystickSizes = [[Math.round(joystickSize), lineThickness], [Math.round(.6 * joystickSize), lineThickness]];

		if (joystickEnabled) {
			this.virtualJoystick = new VirtualJoystick(joystickSizes, this.domElement, true, padMode, sleepOpacity, sleepTimer);

			Object.assign(this.virtualJoystick.domElement.style, {
				left: 2 * joystickSize + 'px',
				top: 'unset',
				bottom: 2 * joystickSize + 'px'
			});
		}

		if (secondJoystickEnabled) {
			this.secondVirtualJoystick = new VirtualJoystick(joystickSizes, this.domElement, true, secondPadMode, sleepOpacity, sleepTimer);

			Object.assign(this.secondVirtualJoystick.domElement.style, {
				left: 'unset',
				right: 2 * joystickSize + 'px',
				top: 'unset',
				bottom: 2 * joystickSize + 'px'
			});
		}

		if (overlayButtonsEnabled) {
			this.overlayButtons = new VirtualButtons(
				this.domElement,
				(type: string, keyCode: number) => this.triggerKeyEvent(type, keyCode),
				{
					buttons: buttons,
					buttonSize: buttonSize,
					buttonColor: colors[2],
					lineThickness: lineThickness,
					sleepOpacity: sleepOpacity,
					sleepTimer: sleepTimer
				}
			);

			Object.assign(this.overlayButtons.domElement.style, {
				right: 2 * buttonSize - buttonSize / 2 + 'px',
				top: 'unset',
				bottom: 2 * joystickSize + 'px'
			});
		}

		this.update();

		if (skin)
			this.loadSkin('./' + skin);
		else
			this.svgController = new SVGController(this);

		if (this.settings.gameplayEnable)
			this.createAnimations();
		else
			this.setUIVisibility(true);

		this.setCSS();
	}

	public update(): void {
		this.rAF = window.requestAnimationFrame(() => this.update());

		if (this.settings.joystickEnabled)
			this.triggerJoystickEvents(this.virtualJoystick, this.settings.keyBindings);

		if (this.settings.secondJoystickEnabled)
			this.triggerJoystickEvents(this.secondVirtualJoystick, this.settings.secondKeyBindings);

		if (this.skinController)
			this.skinController.update();
	}

	public loadSkin(path: string): void {
		this.skinController = new SkinController(this);
		this.skinController.load(path);
	}

	public setCSS(): void {
		const css = `
	.vjs-show > .black{
		animation: arcadeFadeIn 0.25s linear 0s 1 normal ;
	}
	.vjs-show > .white{
		animation: arcadeFadeIn 0.416s linear 0.25s 1 reverse;
	}
	@keyframes arcadeFadeIn {
		0% {opacity: 0;}
		100% {opacity: 100%;}
	}
	*{
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		user-select: none;
		-webkit-tap-highlight-color: rgba(0,0,0,0);
	}
		`;
		const link = document.createElement('link');
		link.setAttribute('rel', 'stylesheet');
		link.setAttribute('type', 'text/css');
		link.setAttribute('href', 'data:text/css;charset=UTF-8,' + encodeURIComponent(css));
		document.head.appendChild(link);
	}

	// hide the controls outside of gameplay
	public createAnimations(): void {
		this.setUIVisibility(false);

		const pokiSDK = window['PokiSDK'];
		const gameplayStart = pokiSDK.gameplayStart;
		pokiSDK.gameplayStart = () => {
			this.setUIVisibility(true);
			gameplayStart();
		};

		const gameplayStop = pokiSDK.gameplayStop;
		pokiSDK.gameplayStop = () => {
			this.setUIVisibility(false);
			gameplayStop();
		};

		this.virtualJoystick.domElement.style.transition = 'opacity 0.458s';
	}

	public setUIVisibility(visible: boolean): void {
		this.domElement.style.opacity = String(visible ? this.settings.defaultOpacity : this.settings.offOpacity);

		if (this.settings.joystickEnabled)
			this.setElementVisibility(this.virtualJoystick.domElement, this.virtualJoystick.domElement.querySelector('svg'), visible);

		if (this.settings.secondJoystickEnabled)
			this.setElementVisibility(this.secondVirtualJoystick.domElement, this.secondVirtualJoystick.domElement.querySelector('svg'), visible);

		if (this.settings.overlayButtonsEnabled)
			this.setElementVisibility(this.overlayButtons.domElement, this.overlayButtons.domElement, visible);
	}

	private setElementVisibility(element: HTMLElement, touchElement: HTMLElement | SVGElement, visible: boolean): void {
		touchElement.style.pointerEvents = visible ? 'all' : 'none';
		element.style.filter = visible ? 'unset' : 'grayscale(1.0)';

		if (visible) {
			// restart the show animation
			element.classList.remove('vjs-show');
			element.offsetWidth;
			element.classList.add('vjs-show');
		}
	}

	private getEventTarget(eventTarget: string): Element | Document | Window {
		switch (eventTarget) {
			case 'document':
				return document;
			case 'window':
				return window;
			case 'document.body':
				return document.body;
			default:
				return document.querySelector(eventTarget);
		}
	}

	// sends key up events before key down events
	private triggerJoystickEvents(joystick: VirtualJoystick, bindings: KeyBindings): void {
		const directions = Object.keys(bindings);

		for (const direction of directions) {
			if (direction && !joystick[direction]()) {
				const keyCode = getKeyCode(bindings[direction]);
				if (joystick.keysDown[keyCode]) {
					joystick.keysDown[keyCode] = false;
					this.triggerKeyEvent('keyup', keyCode);
				}
			}
		}

		for (const direction of directions) {
			if (direction && joystick[direction]()) {
				const keyCode = getKeyCode(bindings[direction]);
				if (!joystick.keysDown[keyCode]) {
					this.triggerKeyEvent('keydown', keyCode);
					joystick.keysDown[keyCode] = true;
				}
			}
		}
	}

	public triggerKeyEvent(type: string, keyCode: number): void {
		this.eventTargetElement.dispatchEvent(new KeyboardEvent(type, { keyCode: keyCode }));

		if (type === 'keydown' && this.settings.vibration && window.navigator && window.navigator.vibrate)
			window.navigator.vibrate(this.settings.vibration);
	}
}

window['OverlayController'] = OverlayController;

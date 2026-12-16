import { getKeyCode } from './CharMap';
import { buttonSVG } from './svg';

const BUTTON_FILLS = ['#83FFE7', '#FFC2D6', '#EAC0FC', '#FAEB59'];
const BUTTON_STROKES = ['#15C8D1', '#FF7690', '#C977E8', '#FF9E00'];

export interface VirtualButtonsSettings {
	buttons: string[];
	startX: number;
	startY: number;
	numColumns: number;
	buttonColumnYSpread: number;
	buttonMargin: number;
	buttonSize: number;
	buttonColor: string;
	lineThickness: number;
	sleepOpacity: number;
	sleepTimer: number;
}

export class VirtualButtons {
	public settings: VirtualButtonsSettings = {
		buttons: [],
		startX: 150,
		startY: 150,
		numColumns: 2,
		buttonColumnYSpread: 10,
		buttonSize: 60,
		buttonMargin: 15,
		buttonColor: 'white',
		lineThickness: 2,
		sleepOpacity: .5,
		sleepTimer: 500
	};

	public domElement: HTMLDivElement;
	public gridElement: HTMLDivElement;

	constructor(
		public targetElement: HTMLElement,
		public listener: (type: string, keyCode: number) => void,
		config: Partial<VirtualButtonsSettings>
	) {
		this.settings = Object.assign({}, this.settings, config);
		this.buildKeys();
	}

	public buildKeys(): void {
		this.domElement = document.createElement('div');
		this.domElement.style.position = 'absolute';

		if (this.settings.sleepTimer)
			this.domElement.style.opacity = String(this.settings.sleepOpacity);

		this.gridElement = document.createElement('div');
		this.gridElement.style.position = 'absolute';
		this.gridElement.style.left = '0';
		this.gridElement.style.top = '0';

		// button offsets for 1, 2, 3 and 4 buttons
		const o = this.settings.buttonSize / 2 * .9;
		const layouts = [
			[[0, 0]],
			[[o, -o], [-o, o]],
			[[1.5 * o, 0], [-o / 2, 2 * o], [-1.5 * o, -.75 * o]],
			[[0, -2 * o], [-2 * o, 0], [0, 2 * o], [2 * o, 0]]
		];
		const layout = layouts[this.settings.buttons.length - 1];

		this.settings.buttons.forEach((name: string, index: number) => {
			name = name.toUpperCase();

			const button = document.createElement('div');
			button.style.position = 'absolute';
			button.style.left = layout[index][0] + 'px';
			button.style.top = layout[index][1] + 'px';
			button.style.transform = 'translate(-50%,-50%)';
			button.style.userSelect = 'none';
			this.buildKey(button, index);

			const label = document.createElement('span');
			label.innerText = name;
			label.style.position = 'absolute';
			label.style.top = this.settings.buttonSize / 2 + 'px';
			label.style.left = this.settings.buttonSize / 2 + 'px';
			label.style.transform = 'translate(-50%,-50%)';
			label.style.fontSize = name.length > 1 ? '8px' : '16px';
			label.style.fontWeight = '700';
			label.style.color = '#002B50';
			label.style.fontFamily = 'sans-serif';
			button.appendChild(label);

			const onDown = (event: UIEvent) => {
				this.listener('keydown', getKeyCode(name));
				button.style.filter = 'brightness(0.5)';
				event.preventDefault();
				if (this.settings.sleepTimer) {
					this.domElement.style.transition = '';
					this.domElement.style.opacity = '1';
				}
			};

			const onUp = (event: UIEvent) => {
				this.listener('keyup', getKeyCode(name));
				button.style.filter = 'unset';
				event.preventDefault();
				if (this.settings.sleepTimer) {
					this.domElement.style.transition = 'opacity ' + (this.settings.sleepTimer / 1000).toFixed(3) + 's ease-in .3s';
					this.domElement.style.opacity = String(this.settings.sleepOpacity);
				}
			};

			button.addEventListener('mousedown', onDown);
			button.addEventListener('touchstart', onDown);
			button.addEventListener('mouseup', onUp);
			button.addEventListener('touchend', onUp);
			this.gridElement.appendChild(button);
		});

		this.domElement.appendChild(this.gridElement);
		this.targetElement.appendChild(this.domElement);
	}

	private buildKey(button: HTMLDivElement, index: number): SVGSVGElement {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.innerHTML = buttonSVG(BUTTON_FILLS[index % 4], BUTTON_STROKES[index % 4]);
		svg.style.width = this.settings.buttonSize + 'px';
		svg.style.height = this.settings.buttonSize + 'px';
		button.appendChild(svg);
		return svg;
	}
}

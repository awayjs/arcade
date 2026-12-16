import { OverlayController } from './OverlayController';
import { DUAL_BUTTON_BG_SVG, GRILL_SVG, POWERED_BY_POKI_SVG, SINGLE_BUTTON_BG_SVG } from './svg';

const OFFSCREEN = '-1e3';

// default artwork when no skin is set
export class SVGController {
	public poweredByPokiSVG: SVGSVGElement;
	public singleButtonBGSVG: SVGSVGElement;
	public dualButtonBGSVG1: SVGSVGElement;
	public dualButtonBGSVG2: SVGSVGElement;
	public grill: SVGSVGElement;
	public blackFrame: HTMLDivElement;

	constructor(
		public readonly controller: OverlayController
	) {
		this.placeSprites();

		window.addEventListener('resize', () => this.resize());
		this.resize();
	}

	private placeSprites(): void {
		const backgroundColor = '#7E91AB';
		document.documentElement.style.backgroundColor = backgroundColor;
		document.body.style.backgroundColor = backgroundColor;

		this.blackFrame = this.controller.domElement.parentNode.appendChild(document.createElement('div'));
		this.blackFrame.style.background = 'black';
		this.blackFrame.style.position = 'absolute';
		this.blackFrame.style.borderRadius = '2%';

		this.poweredByPokiSVG = this.buildSVG(POWERED_BY_POKI_SVG);
		this.poweredByPokiSVG.style.position = 'absolute';
		this.poweredByPokiSVG.style.width = '12vw';
		this.poweredByPokiSVG.style.height = '3vw';

		const buttonSize = this.controller.overlayButtons.settings.buttonSize;
		this.singleButtonBGSVG = this.buildButtonBG(SINGLE_BUTTON_BG_SVG, 1.2 * buttonSize);
		this.dualButtonBGSVG1 = this.buildButtonBG(DUAL_BUTTON_BG_SVG, 2.1 * buttonSize);
		this.dualButtonBGSVG2 = this.buildButtonBG(DUAL_BUTTON_BG_SVG, 2.1 * buttonSize);

		this.grill = this.buildSVG(GRILL_SVG);
		this.grill.style.position = 'absolute';
		this.grill.style.transform = 'translate(50%, -50%)';
		this.grill.style.width = '10vw';
		this.grill.style.height = '5vw';
	}

	private buildButtonBG(html: string, size: number): SVGSVGElement {
		const svg = this.buildSVG(html);
		svg.style.position = 'absolute';
		svg.style.transform = 'translate(-50%, -50%)';
		svg.style.width = size + 'px';
		svg.style.height = size + 'px';
		return svg;
	}

	private buildSVG(html: string): SVGSVGElement {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.innerHTML = html;
		this.controller.domElement.parentNode.appendChild(svg);
		return svg;
	}

	private resize(): void {
		const joystickStyle = this.controller.virtualJoystick.domElement.style;
		const buttonsStyle = this.controller.overlayButtons.domElement.style;

		this.controller.virtualJoystick.boundingRect = null;

		if (window.innerWidth > window.innerHeight) {
			// landscape: frame in the middle, controls either side
			const size = window.innerHeight;
			const margin = .02 * size;
			const border = .1 * size;
			const sideWidth = (window.innerWidth - size - border) / 2;

			this.blackFrame.style.width = size + border + 'px';
			this.blackFrame.style.height = size - margin + 'px';
			this.blackFrame.style.top = margin / 2 + 'px';
			this.blackFrame.style.left = sideWidth + 'px';

			joystickStyle.left = sideWidth / 2 + 'px';
			joystickStyle.top = 'unset';
			joystickStyle.bottom = '80px';

			buttonsStyle.left = 'unset';
			buttonsStyle.right = sideWidth / 2 + 'px';
			buttonsStyle.top = 'unset';
			buttonsStyle.bottom = '80px';
			buttonsStyle.paddingLeft = 'unset';

			this.poweredByPokiSVG.style.top = 10 + margin + 'px';
			this.poweredByPokiSVG.style.right = size + (window.innerWidth - size) / 2 + border / 2 + 10 + 'px';
			this.poweredByPokiSVG.style.left = 'unset';
			this.poweredByPokiSVG.style.width = '12vw';
			this.poweredByPokiSVG.style.height = '3vw';

			this.grill.style.top = sideWidth / 3 + 'px';
			this.grill.style.right = sideWidth / 2 + 'px';
		} else {
			// portrait: frame at the top, controls below
			const size = window.innerWidth;
			const margin = .02 * size;
			const border = .1 * size;
			const bottom = (window.innerHeight - size - border) / 2;

			this.blackFrame.style.width = size - margin + 'px';
			this.blackFrame.style.height = size - margin + 'px';
			this.blackFrame.style.top = margin / 2 + 'px';
			this.blackFrame.style.left = margin / 2 + 'px';

			joystickStyle.left = '25%';
			joystickStyle.top = 'unset';
			joystickStyle.bottom = bottom + 'px';

			buttonsStyle.right = '19%';
			buttonsStyle.left = 'unset';
			buttonsStyle.top = 'unset';
			buttonsStyle.bottom = bottom + 'px';

			this.poweredByPokiSVG.style.top = size + 10 + 'px';
			this.poweredByPokiSVG.style.right = 'unset';
			this.poweredByPokiSVG.style.left = '10px';
			this.poweredByPokiSVG.style.width = '12vh';
			this.poweredByPokiSVG.style.height = '3vh';

			this.grill.style.top = '-1000px';
		}

		this.placeButtonBGs();
	}

	// position the button backgrounds behind the buttons
	private placeButtonBGs(): void {
		const rect = this.controller.overlayButtons.domElement.getBoundingClientRect();
		const size = this.controller.overlayButtons.settings.buttonSize;
		const single = this.singleButtonBGSVG.style;
		const dual1 = this.dualButtonBGSVG1.style;
		const dual2 = this.dualButtonBGSVG2.style;

		switch (this.controller.overlayButtons.settings.buttons.length) {
			case 1:
				single.left = rect.x + 'px';
				single.top = rect.y - 2 + 'px';
				dual1.top = OFFSCREEN;
				dual2.top = OFFSCREEN;
				break;
			case 2:
				single.top = OFFSCREEN;
				dual1.left = rect.x + 'px';
				dual1.top = rect.y - 2 + 'px';
				dual2.top = OFFSCREEN;
				break;
			case 3:
				single.left = rect.x - size / 2 - 7 + 'px';
				single.top = rect.y - size / 2 + 5 + 'px';
				dual1.left = rect.x + size / 4 - 1 + 'px';
				dual1.top = rect.y + size / 4 + 6 + 'px';
				dual2.top = OFFSCREEN;
				break;
			case 4:
				single.top = OFFSCREEN;
				dual1.left = rect.x + size / 2 - 2 + 'px';
				dual1.top = rect.y + size / 2 - 5 + 'px';
				dual2.left = rect.x - size / 2 + 2 + 'px';
				dual2.top = rect.y - size / 2 + 'px';
				break;
		}
	}
}

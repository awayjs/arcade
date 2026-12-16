export enum CharMap {
	LEFT = 37,
	RIGHT = 39,
	UP = 38,
	DOWN = 40,
	ENTER = 13,
	BKSP = 8,
	TAB = 9,
	ALT = 18,
	CTRL = 17,
	SPACE = 32,
	SHIFT = 16,
	ESC = 27
}

// key code for a key name such as "left", "space" or "a"
export function getKeyCode(key: string): number {
	return CharMap[key.toUpperCase()] || key.charCodeAt(0);
}

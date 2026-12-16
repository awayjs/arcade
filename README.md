# arcade
Control overlay for arcade-style controls on touch devices

## Usage ##
```typescript
import { OverlayController } from "@awayjs/arcade";

new OverlayController(document.body, {
    padMode: "dpad",
    keyBindings: { up: "up", down: "down", left: "left", right: "right" },
    buttons: ["space"],
    skin: "assets/skin-controller",
});
```

The overlay is only created on mobile devices. Options not set keep their defaults (see `OverlaySettings` in `lib/OverlayController.ts`).

## Skin ##
`skin` loads `<skin>.png` and `<skin>.json` (a sprite atlas) and replaces the default svg controls with its sprites.

`frameLayout: true` (off by default, needs a skin with an `edge.png` sprite) lays the controls out around a square game frame:
- landscape: edge sprites either side of the frame, joystick and buttons in the side gaps
- portrait: edge sprites above and below the frame, controls underneath, and the stage moved up through `window.setStageDimensions` when the page provides it (as the poki-player loader does)

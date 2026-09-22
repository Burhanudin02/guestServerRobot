# Static Assets Directory

This directory contains vector graphics and UI assets used across the `guestServerRobot` touchscreen interface.

## Icons (`assets/icons/`)

All icons are vector SVG assets formatted for high-DPI touchscreen displays:

| File | Purpose | Used In |
|---|---|---|
| `icon1.svg` | Option 1 Icon (Audio & Brightness settings) | `front-end/index.html` |
| `icon11.svg`| Option 1 Alternate / Pressed State | UI States |
| `icon2.svg` | Option 2 Icon (User Text Input) | `front-end/index.html` |
| `icon21.svg`| Option 2 Alternate / Pressed State | UI States |
| `icon3.svg` | Option 3 Icon (Main Option / Voice Assistant) | `front-end/index.html` |
| `icon31.svg`| Option 3 Alternate / Pressed State | UI States |
| `icon4.svg` | Option 4 Icon (Item Listing / Directory) | `front-end/index.html` |
| `icon41.svg`| Option 4 Alternate / Pressed State | UI States |
| `icon5.svg` | Option 5 Icon (Acknowledgment / Status) | `front-end/index.html` |
| `icon51.svg`| Option 5 Alternate / Pressed State | UI States |
| `menu.svg`  | Return to Main Menu Button | `front-end/number1.html` through `number5.html` |

## Asset Guidelines
- **Format:** Optimized SVG with clean path declarations.
- **Color Scheme:** Primary white/silver vector paths for rendering against dark gradient container buttons.
- **Scaling:** Styled via CSS classes (`.button-icon`) responsive to viewport height and width.


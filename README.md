# Pocket Tool Suite

Mobile-first static app shell with three built-in utilities:

- Timer
- Stopwatch
- Calculator
- Saved timer and stopwatch sessions with optional notes

## Files

- `index.html`: shell layout and app screens
- `styles.css`: visual system and responsive mobile styling
- `script.js`: launcher behavior and app logic
- `manifest.webmanifest`: install metadata for mobile browsers

Timer and stopwatch saves use browser `localStorage`, so they remain on the same iPhone
Safari/PWA install unless site data is cleared.

## Run

You can open `index.html` directly in a browser.

If you want manifest behavior that more closely matches a mobile app install flow, serve the
folder over a local static server.

## Extend

1. Add a new app section to `index.html` with `data-view="your-app-id"`.
2. Add the app metadata to `appRegistry` in `script.js`.
3. Add the app logic in `script.js`.

The launcher grid and dock wiring are already in place.

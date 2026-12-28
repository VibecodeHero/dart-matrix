# DartGlow
A local Chrome extension for two 16 × 16 standard WLED scoreboards. Version 0.1 is a prototype for two-player Autodarts X01 matches.

## Try it without LEDs

1. Unzip the project. Open the file named index.html in the extension folder in desktop Chrome to try demo scores. Or open the single-file preview if provided.
2. Press ▶ beside 180, bull, bust, checkout, miss or 26. Change the dropdown to remap an effect or disable that trigger.
3. Press GIF beside a throw to import your own animation. The entire picture is fitted onto each panel against black. Simple, square artwork works best. Use the dropdown to remove an import. The installed extension saves your choices locally. File preview changes last until you reload.

## Install in Chrome

1. Unzip the project into a folder you will keep. In desktop Chrome open chrome://extensions and enable Developer mode.
2. Choose **Load unpacked**. Select the **extension** folder that contains manifest.json.
3. Click the DartGlow icon in Chrome's Extensions menu. Keep its window visible next to Autodarts for smooth animation. A hidden or minimised Chrome window may slow down or suspend effects.
4. Open just one two-player X01 game. Refresh the match page if it was already open. Choose **Link Autodarts** in DartGlow. Check that both scores change in the preview as you throw. You can do this without LEDs.

The reader watches visible Autodarts score elements. It recognises a displayed 180, a three-dart 26, a labelled bull or miss, an explicit bust and a score falling to zero. It does not infer a checkout where the page skips zero. Translations, custom themes, unusual formats or updates to Autodarts may affect detection. The reader locks onto the first matching tab. Unlink before changing tabs. If the feed drops, the last scores stay up with a warning. Unlink returns to demo scores.

## Connect the panels

Use this only with **standard WLED**. WLED Hub's DartMatrix firmware is a separate system. No flashing is required or included. If the controller page does not identify as WLED, stop at the preview.

- Use one controller with a single full segment of 512 pixels (32 × 16, 16 × 32 or two 256-pixel panels in sequence), or two controllers with one full segment of 256 pixels each (16 × 16 or linear).
- Use normal segment direction, no mirroring, no offset, no spacing and one LED per group. WLED handles its own 2D wiring. For linear panels, pixels start top left and run in rows. Tick zigzag for alternating directions. Swap panels if required.
- Pause other apps, realtime streams, WLED sync, nightlight and playlists. Check that the LEDs already work in WLED at low brightness. Keep the controller's current limiter set for your hardware.
- Choose **Connect WLED** and type the controller's private IPv4 address. Choose **Check connection** and allow Chrome to access that address. This reads /json without writing. The extension checks the WLED brand, pixel count and segment layout. If it fails, check that you can open the address over HTTP on the same network. An error alone does not identify your firmware.
- Choose **Start output** to send the current preview. Brightness defaults to 12% and can be set between 1% and 35%. Effect previews and GIF imports also play on the LEDs while output is live. Use **Show scores** to cancel an effect early.
- Choose **Stop output** before closing. The extension releases frozen pixels and restores the previous power and brightness values. No saved preset or configuration is written. On a crash or Wi-Fi failure, toggle power in the WLED interface to release the pixels, then reselect your normal brightness or preset. It cannot reconstruct a previous live frame.

## Development and limitations

No build, package install, account or server is needed. Run `node --test` from the project root with Node 22 or newer. The tests use representative scoreboard text and a local HTTP simulator. Live Autodarts, installed-extension behaviour, Chrome's GIF decoder and real panels still need field testing.

The Manifest V3 content script runs on play and app pages of autodarts.com and autodarts.io, reading scoreboard fields locally. Chrome host access for each WLED IP is requested on demand. Device communication is plain HTTP on a trusted LAN. There are no analytics or external GIF services. Controller settings and effect choices stay in extension storage. Uninstalling clears them.

The renderer aims for 10 frames per second, skipping obsolete queued frames on slow networks. GIF input uses WebCodecs, supports up to 5 MiB, one megapixel per frame, 180 frames and 48 million pixels in total. Frames are resized to 16 × 16, timed and looped during the chosen effect duration. Fast GIFs may drop frames.

See the [WLED JSON API](https://kno.wled.ge/interfaces/json-api/#per-segment-individual-led-control) for the segment pixel protocol. Autodarts page selectors are isolated in extension/score.js. This independent project is unaffiliated with Autodarts and WLED.

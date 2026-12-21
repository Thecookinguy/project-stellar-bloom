# Project Stellar Bloom

Project Stellar Bloom tracks work toward a playable 26.2 browser client
for Chromebooks with 4 GiB of RAM. It pins the source workspace, records the
Aura reference build, and holds our build automation and patches.

Play: https://thecookinguy.github.io/project-stellar-bloom/

## Automatic profiles

Open **Display** before joining. Auto chooses a profile at launch using approximate
browser memory and logical processor count. These hints stay on the device.
The summary shows render and simulation distances in chunks, resolution and pack detail.

| Profile | Render | Simulation | Resolution limit | Pack detail |
| --- | ---: | ---: | --- | --- |
| [Ultra Lite](https://thecookinguy.github.io/project-stellar-bloom/?profile=lite) | 2 | 2 | 540p | Fast |
| [Lite](https://thecookinguy.github.io/project-stellar-bloom/?profile=compact) | 4 | 3 | 720p | Fast |
| [Balanced](https://thecookinguy.github.io/project-stellar-bloom/?profile=balanced) | 6 | 4 | 900p | Full |
| [Performance](https://thecookinguy.github.io/project-stellar-bloom/?profile=extreme) | 8 | 6 | Native | Full |

Auto uses Ultra Lite at 2 GiB or below, or with up to four logical processors
and up to 4 GiB or unknown memory. It uses Lite for other devices with up to
4 GiB, up to six logical processors or unknown processor count. Performance
requires at least 12 logical processors and 8 GiB reported memory. Remaining
devices use Balanced. These are starting points. Browser limits, graphics hardware
and server conditions affect performance.

Override the profile, resolution or pack detail independently and choose
**Apply and reload**. Each project saves its own choices when storage is available.
Explicit URL choices take priority. The legacy profile=lite link keeps its 2/2
distances. Choose **In-game distances** to leave distance control to the game.
Servers control multiplayer simulation and how many chunks they send.
**Reset to Auto** followed by **Apply and reload** clears overrides.

## Models, textures and display

- **Fast** skips interpolation between animated texture frames. It draws at most
  two copies of dropped stacks beyond 12 blocks and one beyond 24. Inventory
  counts, held items, other entities and the original texture pixels stay intact.
- **Full detail** keeps the pack's animation blending and normal stack visuals.
  Both modes reuse baked geometry and cache single-model ground bounds.

Static atlas uploads use batches of at most 128 sprites with a 4 MiB target
for temporary RGBA texture data including mip levels. A larger sprite gets its
own batch. This excludes the atlas itself, source images and browser overhead.
Large packs can still exhaust memory.

All devices can choose Auto, 360p, 540p, 720p, 900p, 1080p or Native. Presets fit
within the selected dimensions and never upscale past native. Higher settings
can reduce FPS or cause a crash. [Launch at Auto](https://thecookinguy.github.io/project-stellar-bloom/?auto=1)
to bypass a saved resolution. Ctrl+Shift+H restores the hidden panel.

## Current status

- The pinned 26.2 Java source compiled successfully with Temurin 25.0.5.1.
- Its asset task packed 19,509 files and verified the pack by round trip.
- GitHub Pages serves a streaming build, a [standalone HTML file](https://thecookinguy.github.io/project-stellar-bloom/StellarBloom-26.2.html) and a [static hosting ZIP](https://thecookinguy.github.io/project-stellar-bloom/StellarBloom-AWS.zip). SHA256SUMS lists their checksums.
- The Aura HTML is a separate compiled build; this project does not claim to
  reproduce its customizations.
- OneClient feature porting and further Chromebook performance tuning are still future work.
- Auto chooses a lower resolution on small devices. The web FAST preset uses two chunks, disables clouds and lowers mipmap levels.
- The browser title screen uses a static Stellar Bloom gradient and wordmark instead of the rotating panorama; the regular Singleplayer, Multiplayer, Options, and Credits actions remain. The startup curtain uses an original star mark and a simple fade, with no copied One Client artwork or continuous animation.
- The browser build starts with unlimited FPS and VSync off. It also ignores saved FPS caps from older builds. The browser or operating system may still throttle a hidden tab, and idle behavior is separate from active gameplay.
- The WebGL2 texture state patch caches the mip range for each texture object. Model and terrain draws keep their textures and mip levels while avoiding repeated `texParameteri` calls when a view's mip range is unchanged. Its FPS effect needs a live comparison.
- Pointer Lock input discards the first relative mouse event after lock is regained and isolated movement spikes larger than the browser viewport can plausibly produce in one event. Normal mouse sensitivity remains adjustable in Options.
- On December 15, 2026, a Chromium in-app browser test on the deployed build reached 60 FPS while moving in the UnlimitedSMP WSS lobby after initial chunk loading. The same test saw a short loading spike. This is one environment and one scene; Chrome on the user's PC and a 4 GiB Chromebook have not yet been measured on this build.

Display also offers optional terrain statistics. Alt+H toggles the minimal HUD.

## Featured server

The Multiplayer screen includes two UnlimitedSMP entries:

- **UnlimitedSMP (Relay):** `Unlimitedsmp.dedyn.io` through the client's
  configured Minecraft relay.
- **UnlimitedSMP (WSS):** `wss://dol8uzq3t49zd.cloudfront.net/` as a direct
  EaglerX WebSocket connection.

The normal host resolves and accepts TCP connections on port 25565. The WSS
endpoint accepts a WebSocket handshake. The WSS entry was joined in the
deployed client for a short performance test; longer session stability remains
unverified.

## Source pin

Upstream: https://github.com/kingjoeishere/Eaglercraft-26.2-Workspace

Commit: `f73bff91f0f0840bc958c09ab536dbba1e146b2e`

The source workspace is large and is fetched separately. It is not copied into
this repository. Its `GUIDE.md` documents Java 25 and the standalone build.

## Aura reference

Repository: https://github.com/koolaidguyhey/26.2isaura

The ZIP provided for this project contained a single 75,535,996-byte HTML file.
Its SHA-256 is `cc7fba1571ba5cc63112790ae38f83709e1ea49eba6249c433b8b42e0c88cc1a`.
The HTML matches that repository's `index.html` byte for byte.

## Next milestone

Measure startup, frame rate, memory, and stability on a real 4 GiB Chromebook.
Then add the requested OneClient features and targeted performance changes.

### Custom 3D Models & Textures

Open Options → Video Settings → Quality. The switch starts on. Switch it off and leave Video Settings to reload default visuals without removing your local packs. Local sounds and translations remain active. Built-in and server packs are unchanged. Turn it back on to restore your selected pack visuals. Fast and Full detail remain independent.

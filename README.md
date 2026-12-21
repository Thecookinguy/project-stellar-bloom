# Project Stellar Bloom

A 26.2 browser client with adjustable graphics profiles for Chromebooks and desktops.

[Play Stellar Bloom](https://thecookinguy.github.io/project-stellar-bloom/) · [Standalone HTML](https://thecookinguy.github.io/project-stellar-bloom/StellarBloom-26.2.html) · [Static hosting ZIP](https://thecookinguy.github.io/project-stellar-bloom/StellarBloom-AWS.zip)

## Display

Open **Display** before joining a world. **Auto** picks a profile locally from
the memory and processor count reported by the browser. On a 4 GB Chromebook,
start with **Ultra Lite** if movement stutters.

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
devices use Balanced.

Change the profile, resolution or pack detail independently, then select
**Apply and reload**. URL settings override saved choices. **In-game distances**
leaves distance controls to the game. Multiplayer servers can limit both
simulation distance and the chunks they send.

- **Alt+H** toggles the minimal HUD.
- **Ctrl+Shift+H** restores the Display panel.
- [Launch at Auto](https://thecookinguy.github.io/project-stellar-bloom/?auto=1) bypasses the saved resolution if the client fails to start.
- **Reset to Auto** followed by **Apply and reload** clears saved overrides.

## Resource packs

In the preview, **Options → Video Settings → Quality → Custom 3D Models & Textures**
switches local pack visuals on or off. Leaving Video Settings reloads the resources.
Sounds, translations and pack selections stay in place. Built-in and server packs
are unaffected.

**Fast** skips animation interpolation and limits dropped stack copies to two
beyond 12 blocks and one beyond 24. **Full** keeps interpolated animations and
normal stack visuals. Both modes keep the original texture resolution.

## Multiplayer

Choose **UnlimitedSMP (WSS)** for a direct connection to
`wss://dol8uzq3t49zd.cloudfront.net/` or **UnlimitedSMP (Relay)** for
`Unlimitedsmp.dedyn.io` through the configured relay.

## Rendering

Stellar Bloom uses a static title screen and filters isolated pointer jumps after mouse capture.

The foreground frame rate is uncapped. **Display → Show terrain stats** shows
the latest worker sample. P95 is the 95th percentile frame time in milliseconds.
Idle workers can leave the last sample on screen.

Static atlas uploads batch up to 128 sprites with a 4 MiB scratch texture
target. A larger sprite gets its own batch. Large packs may still exhaust memory.

## Build and host

The [build workflow](.github/workflows/build-26.2.yml) patches the
[pinned 26.2 workspace](https://github.com/kingjoeishere/Eaglercraft-26.2-Workspace/tree/f73bff91f0f0840bc958c09ab536dbba1e146b2e)
and builds standalone HTML on a 16 GB Linux runner. Run the script tests with
Node 24 and Java 25 using `node --test tests/*.test.js`.

For static hosting, extract the ZIP with `index.html` and `data/` together at
the site root. Serve over HTTPS. The loader decompresses `.gz.bin` files itself,
so serve them as binary files without an extra gzip Content-Encoding header.
The [Pages workflow](.github/workflows/deploy-pages.yml) generates the hosted
files and SHA256SUMS.

## Aura reference

[Aura reference repository](https://github.com/koolaidguyhey/26.2isaura)

The reference archive contains one 75,535,996-byte HTML file.
Its SHA-256 is `cc7fba1571ba5cc63112790ae38f83709e1ea49eba6249c433b8b42e0c88cc1a`.
The HTML matches that repository's `index.html` byte for byte.

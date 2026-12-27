# XIFO for Nintendo 3DS

A native Homebrew Launcher companion for XI Forever Offline. Weather, calendar and the field guide run offline. The Armory tabs read your launcher’s last uploaded snapshot over HTTPS. The game launcher handles Hub login, new characters and Play on another device.

## Run

Extract the companion ZIP to the SD root with the file at `/3ds/XIFO/XIFO.3dsx`. Start XIFO from Homebrew Launcher. Choose the UTC offset of the local time set on the console. Check this again when daylight saving time changes. If your console clock uses UTC, select zero.

| Screen | Touch | Buttons |
| --- | --- | --- |
| All | Select a tab | L and R change tabs, SELECT adjusts the clock, START exits |
| Clock offset | Adjust by hours or 15 minutes, then save | Up and down change hours, left and right change minutes, A saves |
| Weather | Tap left or right half of zone and day controls | Left and right choose a zone, up and down browse today plus six days, A searches by part of a name, Y returns to today |
| Me | Pair, refresh, select a character or forget | A pairs or refreshes, left and right choose a character, X then A forgets the link, Y opens a 3DS snapshot |
| Me / Stable | Tap Stable on a paired character | B opens the report. A refreshes. B returns to Me |
| Squad | Select a character and member page | Left and right choose a character, up and down page through five members at a time |
| Guide | Select a topic | D-pad cycles topics |
| Fishing | Select tackle, cast and tap directions | Y toggles Auto or Manual. A casts, B stops and X opens the journal |
| Ventures | Choose up to six mates and a camp | X opens camp choice. Change camp with left or right and time with up or down. A reviews and confirms |

The top screen shows the current Vana’diel clock and moon. Weather follows the fixed calendar the server uses, so the forecast is exact: today shows this hour, and future days show each weather’s share of the day. The guide explains pairing, weather, squads and transfers. It is a short field reference. Fishing and Ventures use local SD journals. Volunteers let you try a one-minute Venture without a roster. X triggers a skillchain at 55% enemy HP or less. A collects a finished report. Music, market orders and item transfers are outside this build.

## 3DS-only players

Use the game's optional snapshot export for a Hub resident. On **Me** or **Squad** press X, or Y when the app is paired, or tap the snapshot button. A reloads the local file. X closes the view and leaves the file on the SD card. This path never requests a pairing code, uploads data or modifies the game.

The game writes a plain-text copy to /3ds/xinet/xifo-roster.txt. Keep it private and remove it before sharing the card. The companion opens it read-only and displays the selected character's name, main job, mode, fallen status and up to 18 squad names, jobs and levels. File age is approximate and depends on the console's clock and SD modification time. Re-export after changes. An invalid, missing or oversized file clears the previous local view.

## Pairing and privacy

In the regular game launcher, open **Characters** and generate an app pairing code. Enter that six-character code on **Me** within ten minutes. This is separate from a game save transfer code. Keep it private. Refresh after the launcher syncs another snapshot. The snapshot can include hidden characters. This client is read-only after pairing.

The app keeps fishing.sav and fishing.sav.bak, ventures.dat and ventures.dat.alt in /3ds/XIFO. Back up the whole folder. Settings are in `/3ds/XIFO/preferences.txt`, containing a zone ID and the UTC offset in quarter hours. Pairing uses a random 16-byte identifier, saved in `/3ds/XIFO/armory.key` and sealed to this console with AES-256-GCM, so a copied card opens nothing. The six-character code is never saved. The app refreshes once when you open **Me** or **Squad**. Forgetting deletes the file, and so does the Armory’s own answer that the device was unlinked. If the console cannot seal it, nothing is written and the link lasts until you exit. The existing Armory API keeps the server record until you revoke devices in the launcher, which affects all linked devices. A new code is only needed after forgetting, unlinking or changing consoles.

The app uses the existing fixed HTTPS origin at xiforever.com. It sends the identifier in X-Armory-Phone to POST /armory/api/claim and GET /armory/api/me. Opening or refreshing Stable also requests GET /armory/api/stable?char=NAME for the selected paired character. TLS verifies the hostname and server certificate using the CA bundle embedded at build time. Redirects and proxies are disabled. There is no insecure fallback. Check Wi-Fi and the console date if TLS fails. A missing CA bundle prevents pairing.

Responses are limited to 6 MiB after decompression, including the market snapshot the service returns. The first 32 characters and up to 18 squad members each are displayed. A failed roster refresh preserves the previous roster, while the Armory’s own HTTP 403 answer clears the link. The compact font supports ASCII and substitutes unsupported glyphs. There is no automatic background polling.

## Chocobo Raising

On **Me** select a paired Armory character with left or right. Press **B** or tap **Stable**. The latest report shows your bird with Biscuit, its day and stage, vitals, four growth stats, care plan and condition. Adult appearance traits come from the game. The portrait animates locally. The report shows its age when fetched and stays unchanged until you refresh with **A**. Use **B** to return and choose another character.

The report is read-only. Feed, walk and manage your bird in the game or the main XIFO app. The local SD roster, fallen characters and Era characters without Era+ cannot open the report. If there is no report yet, visit the stable in game, let the launcher sync and refresh. A failed stable refresh clears the report while preserving the linked roster. No stable reports are saved to the SD card.

## Build and test

Place this directory at `3ds/companion` in the XIFO app checkout. Use Python 3.9+, a C++17 host compiler, devkitARM, libctru, 3ds-pkg-config, 3ds-curl with its mbedTLS and zlib dependencies, and the devkitPro 3DS tools. Use a clean, trusted CA bundle for release builds. The Linux paths below match the release image.

```sh
# From the root of the xifo-app repository
mkdir -p 3ds/companion/build
node 3ds/companion/tests/fishing_art.cjs "$PWD" 3ds/companion/build/fishing_art.hpp
python3 3ds/companion/tests/test.py --app "$PWD" --art
export PATH="$DEVKITPRO/portlibs/3ds/bin:$DEVKITARM/bin:$PATH"
make -C 3ds/companion XIFO_APP="$PWD" XIFO_CA=/etc/ssl/certs/ca-certificates.crt
```

The build writes `3ds/companion/XIFO.3dsx`. It reads package.json, app.json, src/weather/data.ts, src/weather/engine.ts, src/armory.ts and src/store.ts. Each pool’s weather changes, day names, moon names, jobs, modes and the version are rebuilt from the same app checkout. The build packs the idle poses from src/stable/motion.json and assets/stable into build/stable_grid.hpp with the Python standard library. Weather formulas are ported C++. To compare outputs when an app rule changes, install the app’s normal TypeScript dependency and use the optional parity test. Node 22+ also supports generating seven previews from the native renderer and synthetic sample data.

```sh
python3 3ds/companion/tests/test.py --app "$PWD" --parity --previews
```

The tests compile the C++ implementation with warnings as errors. Host-only stubs simulate network and system services, including a timeout, TLS failure, redirect, oversized response and revoked session. No credentials or live requests are used. On Windows use a Visual Studio Developer Command Prompt. The previews are 2× framebuffer captures from the host. They do not establish device performance.

Release automation builds an additional companion package for app tags. Install subsequent packages by replacing XIFO.3dsx while the app is closed. Keep preferences.txt and both journals. Embedded native code, TLS roots and data update with the installed binary. There is no unattended on-device updater.

## Before distributing a build

- Verify the ARM build, SMDH and bundled CA file, then start on Old and New 3DS hardware.
- Confirm sleep/resume, touch alignment, software keyboard, clock persistence and a Vana midnight transition.
- On Me, open Stable by touch and with B. Check the selected character and bird against the game, then test A to refresh and B to return during a request. Check that a local SD roster hides Stable.
- With a test account, pair, switch characters, refresh a large roster and revoke the link. Check the 403 behavior and confirm that a network interruption leaves the offline tabs usable.
- Confirm that a wrong certificate is rejected and that no Armory credentials are stored in the settings or journals.
- Include the toolchain library notices and applicable CA trust-store licensing materials with distributed binaries.

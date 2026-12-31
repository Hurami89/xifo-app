# XIFO: the XI: Forever Offline phone app

![XIFO](assets/splash-icon.png)

The phone app for [XI: Forever Offline](https://github.com/Hurami89/xi-forever-offline). Five tabs:

- **Home** shows your character’s progress, your pinned activity, release notes, community links, World and the offline Wiki.
- **Chat**: Stinkshell, the one chat room shared by players in game, on xiforever.com and on phones (you show as `mobile: Name`).
- **Play** includes Fishing, Ventures, Craftzilla, Cards, Crystal Boy, Gambits, Weather and [Chocobo Raising](wiki/chocobo-raising.md). In the stable, Biscuit tends the bird that belongs to your selected character. Care goes through the paired launcher to the game, which checks inventory, updates your bird and sends back the result.
- **Market** shows the auction house from the last launcher sync. For chocobo food and care supplies, open Chocobo Raising under Play.
- **Me**: your characters as the launcher synced them (pair the phone with PAIR APP on the launcher's Characters page).

In **Play**, choose **Change pin** to put your favorite activity at the top of the Adventure grid and on Home. The choice stays on this device. The speaker mutes game audio and restores your music and effects settings when you tap it again. VanaSync has its own controls.

Review your squad, camp and duration before sending a venture. In Market, review an order or listing and check the maximum cost or fee before confirming. Your launcher processes confirmed orders when your world starts.

**Get it:**
- **No install, any device:** [xiforever.com/app](https://xiforever.com/app)
- **Android:** [XIFO.apk](https://github.com/Hurami89/xifo-app/releases/latest/download/XIFO.apk). Open it on your phone and allow installing from your browser when asked. Updates install over the old version, and the app tells you when there's a new one.
- **Windows / Linux:** the newest release's `XIFO-Setup-<version>.exe` or `XIFO-<version>.AppImage`. The desktop app loads [xiforever.com/app](https://xiforever.com/app). Reopen it online after a web update.
- **iPhone, iPad and Mac** can use the same web app. Open the hosted app online before going offline. Reading the guide works offline. Live stable actions need a connection.
- **[New 3DS companion](3ds/companion/README.md)** includes a read-only Chocobo Raising view for paired characters. Use Play on the phone, web or desktop app for care, purchases and breeding.

Four looks, behind the gear at the top right (Settings): **Dark Fantasy** (the default), **Online 2003**, **Vana'diel 2006** and **Frutiger Aero**. A look is colours, lettering and pictures; the layout is the same in all four (`src/Desktop.tsx` is the frame, `src/ui.tsx` the parts, `src/theme.ts` the looks).

## Editing the wiki
Edit or add a page in `wiki/` (markdown) and list it in `wiki/index.json`. Phones pick up the change the next time they open the WIKI tab; the next APK also carries it inside. Pictures: `![](banner_1)` ... `banner_5`, `hub`, `hc_cards`, `hc_iron`, `hc_steel`, `hc_silver`, `hc_random`.

## Releasing (one tag updates everywhere)
Keep the version in `app.json`, `package.json` and the lockfile root in sync. Increase `android.versionCode` in `app.json`. The same version tag also starts the [New 3DS companion build](3ds/release/README.md). The *Release* workflow builds the Android APK, the Windows and Linux PC apps (`desktop/`, Electron) and the web version, and publishes them as one release. The hub (`dev/armory/update_app_web.py` in the kit repo) puts the web version on xiforever.com/app within 10 minutes; the PC app shows that page, so it updates with it; Android shows "a new version is out". The release key comes from the repo's Actions secrets (`XIFO_KEYSTORE_BASE64`, `XIFO_KEYSTORE_PASSWORD`, `XIFO_KEY_ALIAS`, `XIFO_KEY_PASSWORD`).

On a PC: `npm install`, then `npm run wiki` and `npx expo start` to try it in Expo Go or a browser.

## Fishing data
`src/fishData.json` comes from the game server's own fishing tables: `python tools/make_fish_data.py <xi-forever-offline-server checkout>` (era zones only). The rules are in `src/fishing/engine.ts` (hook chances, losses and skill-ups follow the server's `fishingutils.cpp`); `node tools/sim_fishing.js` plays a few hundred casts with them.

## Character pages
ME and FISH talk to the armory on xiforever.com (`dev/armory/armory_service.py` in the kit repo), which also serves the character pages, the Armory and the Hall of Fame.

## Art
`art/make_ui_icons.py` draws the small one-colour icons of the tab bar and the top bar (`assets/ui`); the app tints them with the look's colours.

`art/make_app_art.py` draws the app icons, buddy icons and emoticons (and the taskbar and 88x31 buttons of the old desktop layout, which the app no longer shows) with the launcher's Aero art code (`art-src/scripts/aero_lib.py` in the kit repo), and copies the Aero banners, The Hub banner and the hardcore shields and cards from the kit. Lettering: Selawik (SIL Open Font License, `assets/fonts/OFL-selawik.txt`).

The Ventures squad mates (`assets/ventures/gm`, a file for each job and race look, and `src/ventures/gen_art.ts`) are cut by `art/gen_mates.py` from sprite sheets made with an AI image tool. `art/gen/PROMPT.md` has the prompt, what a sheet must look like and how to add or replace one; the raw sheets are about 3 MB each and stay out of the repository.

## License
GPL-3.0, like the rest of XI: Forever Offline. XI: Forever Offline is an unofficial fan project, not affiliated with or endorsed by Square Enix. FINAL FANTASY is a registered trademark of Square Enix Holdings Co., Ltd. FINAL FANTASY XI © SQUARE ENIX CO., LTD.

## Chocobo Raising artwork

Run `node art/make_stable.cjs --kit PATH_TO_FFXISOLO` to rebuild the app sprites and the Ashita add-on's padded textures and motion tables together. Append `--check` to compare without writing. The images and timing are shared, while each client waits for a successful game response before playing a visit. See the [player guide](wiki/chocobo-raising.md) for care and replay controls.

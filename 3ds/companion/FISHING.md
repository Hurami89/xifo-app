# Fishing on 3DS

Open **Fishing** using a touch tab or the L and R buttons. Your first session starts in Northern San d'Oria with a Willow Fishing Rod and Little Worms. The starting pool has four fish that take this bait, including Crayfish and Moat Carp.

| Control | Use |
| --- | --- |
| Up and Down | Choose a zone, spot, rod or bait row. |
| Left and Right or tap the arrows | Change the highlighted selection. The top screen shows how many fish take this bait. Items can still bite. |
| Y | Switch between Auto and Manual before casting. |
| A or Cast | Start fishing. Auto repeats until stopped. |
| Left and Right during Manual | Answer the lit direction before the light fades. Touch arrows work too. Gold indicates a critical bite. |
| B or Stop | Reel in. In Auto, A also stops the session. |
| X or Log | Open the journal. Use the arrows to page through catches. B, A or X returns. |

## What stays on the SD card

The catch journal, local skill in tenths and automatic session are saved in `/3ds/XIFO/fishing.sav` and `/3ds/XIFO/fishing.sav.bak`. Back up both copies together. Each completed cycle writes the next copy. The reader picks the newest complete record and matches equipment and species by stable item IDs across updates.

Auto continues when you switch tabs or close the app. Returning to Fishing plays out elapsed time using the saved start and random seed, for up to seven days of catch-up. Keep the console clock and UTC offset accurate. Manual ends after a single cast. Check for a save warning at the bottom if the card is full or read-only.

This is a shared local practice journal per SD card. All 18 rods and 27 baits and lures are available as reusable practice gear. The skill cap is 110. The practice journal stays separate from your account. It cannot spend gil, use character inventory, deliver items, update Armory skill, or modify a Hardcore save. There are no fishing shop requests or background network calls.

## Build and checks

`tools/import_fishing.py --app APP_ROOT --output build/fishing_data.hpp` reads the matching checkout’s `src/fishData.json` and fishing constants. It validates all references before generating tables. Current data covers 95 zones, 164 fishing spots and 109 fish and item entries.

Run `node tests/fishing_art.cjs APP_ROOT build/fishing_art.hpp` before compiling to include XIFO's own artwork from `assets/lakes` and `assets/px`. This packs all 95 lake scenes and 96 sprite images using the original pixel grid. The remaining 13 species use a generic fish symbol. Without this optional header the renderer draws a simple shore.

Build `tests/fishing.cpp` as C++17 with include paths for `source` and the generated headers. Run the test executable in an empty scratch folder. It writes simulated saves and `fishing-parity.bin` there. From that folder, run `node PATH_TO_TESTS/fishing_parity.cjs APP_ROOT` to cross-check 19,620 combinations against the paired TypeScript engine. This optional step uses the checkout’s installed TypeScript package.

Host tests cover all pools, Auto catch-up, hands-on catches and missed inputs, journal paging and recovery from a truncated newest copy. The rule cross-check covers rod loss, fish stamina, healing, natural recovery and arrow cadence. Hit damage uses whole stamina points. The local random sequence and skill progression are independent of the live account.

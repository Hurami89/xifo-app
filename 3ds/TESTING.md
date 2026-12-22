# XI Forever Offline • New 3DS hardware test

This is a test build from the isolated XIFO branch. Both ZIPs use different folders. Extract each at the root of a homebrew SD card. Keep a backup first. Never overwrite your data packs, credentials, pairing codes or saves with another player's files.

## XIFO companion

Start `3ds/XIFO/XIFO.3dsx` from the Homebrew Launcher. Pick your local UTC offset, then use L and R or the six tabs. Weather and the field guide work offline. Try Fishing and Ventures. Their journals live on this SD card. These activities do not deposit items or XP into live characters.

On Me, use a private six-character Armory pairing code or press X to read a resident's saved roster on the same system. Never post codes, SD files or logs. The Armory link lasts for this session.

## Hub client

Start `3ds/XIFO-Hub/XIFO-Hub.3dsx`. This client needs the upstream New 3DS main data set, prepared from your own game installation. No game files or offline world are included. Run `python 3ds/release/check_sd.py --sd E:/` against your SD drive letter before launch.

The official Hub must enable the new 3DS service before registration, character creation or a visit can succeed. An unavailable Hub is expected during early testing. Wait for server readiness before testing any travel. Use a disposable Normal character when enabled. Keep the home launcher open while visiting. Log out before sending the visitor home, then check pickup on the original computer.

In game, open Main Menu, Forever Offline. Use the lower screen for Squad, Camp, Help, Orders and Gambits. Only use supported server commands. Verify the result after an order. Use hold or Y to pin.

Game integration uses [XI on 3DSwitch](https://github.com/hasanzainul10/xi-on-3dswitch/tree/7ab333dee0f0237de29c8ef7bb45353bb48e1b91), by hasanzainul10 and upstream contributors. The fork and library licenses accompany the binary.

For testing notes record model, build identifier, which screen and control you used, and the visible error without private player data.

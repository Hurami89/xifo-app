/* Preflight controls tour. Only the libctru BGR8 buffers and SD metadata
 * are needed. No packs, audio, render context or network are opened here.
 * The small bitmap alphabet is shared with the XIFO companion. */
static const u8 *field_letter(char c) {
    static const u8 letters[][5]={
        {126,9,9,9,126},{127,73,73,73,54},{62,65,65,65,34},{127,65,65,34,28},
        {127,73,73,73,65},{127,9,9,9,1},{62,65,73,73,122},{127,8,8,8,127},
        {0,65,127,65,0},{32,64,65,63,1},{127,8,20,34,65},{127,64,64,64,64},
        {127,2,12,2,127},{127,4,8,16,127},{62,65,65,65,62},{127,9,9,9,6},
        {62,65,81,33,94},{127,9,25,41,70},{38,73,73,73,50},{1,1,127,1,1},
        {63,64,64,64,63},{31,32,64,32,31},{127,32,24,32,127},{99,20,8,20,99},
        {3,4,120,4,3},{97,81,73,69,67}
    };
    static const u8 numbers[][5]={
        {62,81,73,69,62},{0,66,127,64,0},{98,81,73,73,70},{34,65,73,73,54},
        {24,20,18,127,16},{39,69,69,69,57},{62,73,73,73,48},{1,113,9,5,3},
        {54,73,73,73,54},{6,73,73,73,62}
    };
    static const u8 symbols[][5]={
        {0,0,0,0,0},{0,0,95,0,0},{35,19,8,100,98},{0,0,3,0,0},{0,62,65,0,0},
        {0,0,65,62,0},{8,8,62,8,8},{0,64,32,0,0},{8,8,8,8,8},{0,96,96,0,0},
        {64,32,16,8,4},{0,54,54,0,0},{8,20,34,65,0},{0,65,34,20,8},{2,1,81,9,6},
        {20,127,20,127,20},{64,64,64,64,64},{0,0,127,0,0}
    };
    if (c>='a' && c<='z') c=(char)(c-32);
    if (c>='A' && c<='Z') return letters[c-'A'];
    if (c>='0' && c<='9') return numbers[c-'0'];
    const char *chars=" !%'()+,-./:<>?#_|";
    const char *p=strchr(chars,c);
    return symbols[p && c ? p-chars : 14];
}

struct field_screen { u8 *pixels; int width; };
static const struct {
	const char *name;
	long bytes;
} field_file[] = {
	{ "xizone/zone.xz3", 68 }, { "xinet/compress.dat", 2048 },
	{ "xinet/ui.pak", 116 }, { "xinet/tables.bin", 3500 }, { "xinet/gear.pak", 16 }
};

static const struct {
	const char *title, *note, *how[3];
} field_guide[] = {
	{ "Squad", "Mates and gear", {
		"Open Squad to review your own roster of up to 18 mates.",
		"Choose a job and name to create a mate on the Hub.",
		"Pick a mate to call them or review their equipment." } },
	{ "Camp", "Pull and rest", {
		"Choose a puller and range before setting up camp.",
		"Check the pull count while the camp is running.",
		"Pause between fights or stop camp when you move on." } },
	{ "Help", "Field guide", {
		"Open Help while connected to request the Hub topic list.",
		"Choose a topic and press A to read the server guide.",
		"Press B to return to the list and X to close the menu." } },
	{ "Orders", "Battle orders", {
		"Select a target before choosing Attack target.",
		"Use Follow close or Follow far to adjust spacing.",
		"Orders send immediately in game. Check before pressing A." } },
	{ "Gambits", "Rules and plans", {
		"Select a mate, then open Rule sets or Member plan.",
		"Check compatibility or inspect Live rules on a called mate.",
		"Confirm a change to apply it. Press Y to refresh the roster." } },
	{ "SD check", "Startup data", { NULL, NULL, NULL } }
};

static void field_box(struct field_screen s, int x, int y, int w, int h, u32 color)
{
	if (x < 0 || y < 0 || x + w > s.width || y + h > 240)
		return;
	for (int i = x; i < x + w; i++) {
		u8 *p = s.pixels + 3 * (i * 240 + 240 - y - h);
		for (int j = 0; j < h; j++) {
			*p++ = (u8)color;
			*p++ = (u8)(color >> 8);
			*p++ = (u8)(color >> 16);
		}
	}
}

static void field_type(struct field_screen s, int x, int y, const char *t, int z, u32 color)
{
	for (; *t; t++, x += 6*z) {
		const u8 *g = field_letter(*t);
		for (int i = 0; i < 5; i++)
			for (int j = 0; j < 7; j++)
				if ((g[i] >> j) & 1)
					field_box(s, x + i*z, y + j*z, z, z, color);
	}
}

static void field_stone(struct field_screen s, int x, int y, int n, u32 a, u32 b)
{
	for (int j = -n; j <= n; j++) {
		int w = 1 + (n - abs(j)) * 2 / 3;
		field_box(s, x-w, y+j, w-w/3, 1, j < 0 ? a : 0x388dc9);
		field_box(s, x-w/3, y+j, w+w/3, 1, j < 0 ? b : 0x294689);
		field_box(s, x-w/3, y+j, 1, 1, j < 0 ? 0xffffff : a);
	}
}

static void field_top(struct field_screen s, int tab, const int *check, int ready, int tick)
{
	const u32 gold = 0xffd887, snow = 0xe1f0ff;
	int bob = abs(8 - tick % 16) / 2;
	field_box(s, 0, 0, 400, 240, 0x08152f);
	for (int y = 0; y < 92; y++)
		field_box(s, 0, y, 400, 1, 0x071636 + (y/3) * 0x010305);
	for (int i = 0; i < 82; i++) {
		int x = (73*i+11)%396+2, y = (29*i*i+17*i+1)%68+2;
		int gleam = (i+tick)%29 == 0;
		field_box(s, x, y, 1, 1, gleam ? gold : 0x719acb);
		if (gleam && x > 284) {
			field_box(s, x-2, y, 5, 1, snow);
			field_box(s, x, y-2, 1, 5, snow);
		}
	}
	for (int i = 0; i < 400; i++) {
		int h = 7 + abs(i%84-42)/3 + abs(i%36-18)/2;
		field_box(s, i, 92-h, 1, h, 0x224878);
		h = 3 + abs((i+26)%96-48)/4 + abs(i%26-13)/3;
		field_box(s, i, 92-h, 1, h, 0x122a51);
	}
	field_type(s, 18, 12, "XIFO  /  NEW NINTENDO 3DS", 1, 0xb3ecff);
	field_type(s, 19, 33, "Forever Offline", 3, 0x0b1c39);
	field_type(s, 18, 31, "Forever Offline", 3, snow);
	field_type(s, 19, 61, "CONTROLS TOUR   /   OFFLINE", 1, gold);
	field_stone(s, 307, 53+bob, 13, 0xffceff, 0x8b72dc);
	field_stone(s, 374, 36-bob, 12, 0xb4ffdf, 0x4dc49b);
	field_stone(s, 341, 41+bob, 33, 0xacf6ff, 0x459bee);
	field_box(s, 326, 29+bob, 9, 1, 0xffffff);
	field_box(s, 330, 25+bob, 1, 9, 0xffffff);
	field_box(s, 11, 92, 378, 115, 0x112747);
	for (int i = 91; i <= 206; i += 115) {
		field_box(s, 8, i, 384, 4, 0x926239);
		field_box(s, 8, i+1, 384, 1, gold);
		for (int x = 11; x < 390; x += 372)
			field_box(s, x, i-2, 5, 8, 0xe4b573);
	}
	if (tab == 5) {
		field_type(s, 24, 105, ready ? "SD files found" : "SD setup needed", 2, gold);
		field_type(s, 292, 109, "SDMC / 3DS /", 1, 0x93d6fc);
		for (int i = 0; i < 5; i++) {
			int y = 130 + i*14;
			field_type(s, 25, y, field_file[i].name, 1, snow);
			field_type(s, 295, y, check[i] == 1 ? "Ready" :
				check[i] ? "Too short" : "Missing", 1,
				check[i] == 1 ? 0x81f1df : 0xffaaa4);
		}
	} else {
		field_type(s, 24, 108, field_guide[tab].title, 2, gold);
		field_type(s, 256, 112, "IN-GAME CONTROLS", 1, 0x93d6fc);
		for (int k = 0; k < 3; k++) {
			field_stone(s, 23, 140+23*k, 4, gold, 0xbb8342);
			field_type(s, 32, 137+23*k, field_guide[tab].how[k], 1, snow);
		}
	}
	field_type(s, 17, 217, ready ? "Startup file sizes checked. Press A to start the game." :
		"Build the packs from your own install and copy them to SD.", 1, gold);
	field_type(s, 17, 229, ready ? "Hold Y at boot to revisit the controls tour." :
		"Exit before changing the SD card, then restart the game.", 1, snow);
}

static void field_bottom(struct field_screen s, int tab, int ready)
{
	const u32 gold = 0xffd887, snow = 0xe1f0ff;
	field_box(s, 0, 0, 320, 240, 0x08152f);
	field_type(s, 11, 9, "Controls tour", 2, gold);
	field_type(s, 205, 13, "Touch or D-pad", 1, snow);
	for (int i = 0; i < 6; i++) {
		int x = 10+154*(i%2), y = 32+60*(i/2);
		int on = i == tab;
		if (i == 5) {
			for (int j = 4; j < 49; j++)
				field_box(s, x+4, y+j, 138, 1, 0xd1ae72 + j*0x010102);
			for (int k = 1; k < 50; k += 45) {
				field_box(s, x, y+k, 146, 5, 0x915331);
				field_box(s, x+2, y+k+1, 142, 2, on ? 0xffefab : 0xe0b055);
			}
			field_type(s, x+26, y+12, "SD check", 2, 0x402718);
			field_type(s, x+29, y+33, ready ? "Files found" : "Setup needed", 1, 0x402718);
			if (on)
				field_stone(s, x+14, y+24, 8, 0x81efff, 0x1f6cb9);
			continue;
		}
		field_box(s, x, y, 146, 52, on ? gold : 0x7c9ec9);
		for (int j = 1; j < 51; j++)
			field_box(s, x+1, y+j, 144, 1, (on ? 0x163765 : 0x0d1c39) +
				(51-j)/3 * 0x010203);
		field_box(s, x+2, y+2, 142, 1, on ? gold : 0x5476a1);
		field_stone(s, x+17, y+25, 11, on ? 0xfff5ae : 0xa3f0ff,
			on ? 0xc78633 : 0x3e77cf);
		field_type(s, x+34, y+10, field_guide[i].title, 2, on ? gold : snow);
		field_type(s, x+34, y+33, field_guide[i].note, 1, 0xcde3ff);
	}
	field_box(s, 10, 213, 300, 1, 0x34537b);
	field_type(s, 11, 222, ready ? "A  Start game" : "Tour only / No connection", 1, gold);
	field_type(s, 219, 222, "B / START  Exit", 1, snow);
}

static int fox_field(void)
{
	int check[5], ready = 1, tab = 5, tick = 0;
	for (int i = 0; i < 5; i++) {
		struct stat st;
		char path[64];
		snprintf(path, sizeof(path), "sdmc:/3ds/%s", field_file[i].name);
		if (stat(path, &st) || !S_ISREG(st.st_mode))
			check[i] = 0;
		else
			check[i] = st.st_size >= field_file[i].bytes ? 1 : -1;
		if (check[i] != 1)
			ready = 0;
	}
	hidScanInput();
	if (ready && !(hidKeysHeld() & KEY_Y))
		return 1;
	while (aptMainLoop()) {
		hidScanInput();
		u32 keys = hidKeysDown();
		if (keys & (KEY_START | KEY_B))
			return 0;
		if (ready && (keys & KEY_A))
			return 1;
		if (keys & (KEY_DLEFT | KEY_DRIGHT))
			tab ^= 1;
		if (keys & KEY_DUP)
			tab = (tab + 4) % 6;
		if (keys & KEY_DDOWN)
			tab = (tab + 2) % 6;
		if (keys & KEY_TOUCH) {
			touchPosition p;
			hidTouchRead(&p);
			for (int i = 0; i < 6; i++) {
				int x = p.px - 10 - 154*(i%2), y = p.py - 32 - 60*(i/2);
				if (x >= 0 && x < 146 && y >= 0 && y < 52)
					tab = i;
			}
		}
		if (keys || tick % 6 == 0) {
			struct field_screen top = { gfxGetFramebuffer(GFX_TOP, GFX_LEFT, NULL, NULL), 400 };
			struct field_screen lower = { gfxGetFramebuffer(GFX_BOTTOM, GFX_LEFT, NULL, NULL), 320 };
			field_top(top, tab, check, ready, tick/6);
			field_bottom(lower, tab, ready);
			gfxFlushBuffers();
			gfxSwapBuffers();
		}
		gspWaitForVBlank();
		tick = (tick + 1) % 2784;
	}
	return 0;
}

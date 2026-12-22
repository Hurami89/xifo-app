/* Two-screen crystal motif. Integer scanlines are batched into UI quads. */
static void fox_gem(int x, int y, int size, u32 light, u32 dark)
{
	int step = size > 16 ? 2 : 1;

	for (int j = -size; j <= size; j += step) {
		int width = 1 + (size - abs(j)) * 2 / 3;
		int ridge = j > 0 ? -width / 3 : -width / 4;

		ui_fill(x - width, y + j, x + ridge, y + j + step,
			j < 0 ? light : 0x2D8EC9FFu);
		ui_fill(x + ridge, y + j, x + width, y + j + step,
			j < 0 ? dark : 0x264482FFu);
		ui_fill(x + ridge, y + j, x + ridge + 1, y + j + step,
			j < 0 ? UI_WHITE : light);
	}
}

static void fox_star(int x, int y, int r, u32 c)
{
	ui_fill(x - r, y, x + r + 1, y + 1, c);
	ui_fill(x, y - r, x + 1, y + r + 1, c);
}

/* Each end of the prism tapers to a point. The edge of the central
 * facet turns at the shoulder, catching light as the stone rises. */
static void fox_prism(int x, int y, int h)
{
	for (int j = -h; j <= h; j += 2) {
		int d = h - abs(j);
		int w = 1 + (d < 22 ? d * 4 / 5 : 17 + (d - 22) / 6);
		int split = -w / 3 + j * w / (2 * h);
		int edge = w * 2 / 3;
		int k = y + j;

		ui_fill(x - w, k, x + split, k + 2,
			j < -18 ? 0xE8FFFFFFu : j < 12 ? 0x76DAF8FFu : 0x388DBFFFu);
		ui_fill(x + split, k, x + edge, k + 2,
			j < -18 ? 0x86E5FFFFu : j < 12 ? 0x459FE8FFu : 0x3464C0FFu);
		ui_fill(x + edge, k, x + w, k + 2,
			j < -18 ? 0x53AEDCFFu : j < 12 ? 0x315BBAFFu : 0x253C8EFFu);
		ui_fill(x + split, k, x + split + 1, k + 2, 0xDEFFFFFFu);
	}
}

static void fox_sky(float phase)
{
	/* Two ribbons of polar light behind the crest. Draw in narrow
	 * columns so the title needs no texture allocations or SD art. */
	pol_gradient(0, 0, 400, 144, 0x030B23FFu, 0x103C70FFu);
	pol_gradient(0, 144, 400, 240, 0x103C70FFu, 0x030A23FFu);
	for (int i = 0; i < 48; i++) {
		int x = 160 + 5*i;
		float angle = i * 0.128f + phase * 0.16f;
		int y = 113 - i + (int)(13*sinf(angle) + 5*cosf(3*angle));
		int length = 21 + (int)(9*cosf(2*angle));
		u32 alpha = (u32)(i < 16 ? i*2 : 32);

		ui_fill(x, y-length, x+5, y+4, 0x52BBD300u | alpha);
		ui_fill(x, y, x+5, y+9, 0x6DFBEE00u | alpha);
		ui_fill(x, y+9, x+5, y+22, 0x918EFF00u | (alpha / 2));
	}
	for (int i = 0; i < 59; i++) {
		int x = 16 + (i*137 + 79) % 368;
		int y = 16 + (i*i*23 + i*17) % 166;
		if (x < 225 && y > 35)
			continue;
		ui_fill(x, y, x+1, y+1, i%4 ? 0x82B2E0ACu : 0xDDF7FFFFu);
	}
	/* A distant indigo ridge just below the text. */
	for (int x = 0; x < 400; x += 5) {
		int h = abs((x+19)%111 - 55)/3 + abs(x%53 - 26)/3;
		ui_fill(x, 215-h, x+5, 240, 0x050D27A0u);
	}
}

static void fox_seal(int model)
{
	/* A seamless slow cycle, including the short orbit of light. */
	float phase = (float)(osGetTime() % 9600) * 0.00065449847f;
	float pulse = sinf(phase);
	int cy = 109 + (int)(3.0f * sinf(2*phase));

	fox_sky(pulse);
	pol_frame(8, 8, 384, 224);
	for (int i = 0; i < 4; i++) {
		int x = i & 1 ? 385 : 14, y = i & 2 ? 225 : 14;
		int sx = i & 1 ? -1 : 1, sy = i & 2 ? -1 : 1;
		int xx = sx < 0 ? x-42 : x, yy = sy < 0 ? y-33 : y;
		ui_fill(xx, y, xx+43, y+1, 0xEDC987FFu);
		ui_fill(x, yy, x+1, yy+34, 0xEDC987FFu);
		fox_star(x, y, 3, UI_GOLD);
		for (int j = 0; j < 6; j++) {
			int a = x + sx*(2+j), b = y + sy*(7-j);
			ui_fill(a, b, a+1, b+1, 0xFFF1CCFFu);
		}
	}
	ui_fill(26, 119, 234, 120, 0x86BDF0BCu);
	fox_star(234, 119, 3, UI_GOLD);
	if (model)
		return;
	for (int i = 0; i < 56; i++) {
		float a = i * 0.11219974f;
		int x = 315 + (int)(54*cosf(a));
		int y = 109 + (int)(65*sinf(a));

		if (!(i % 7))
			fox_star(x, y, i%14 ? 2 : 3, 0xF2D5A3FFu);
		else
			ui_fill(x, y, x+1, y+1, 0xB8DBFFFFu);
	}
	for (int i = 0; i < 42; i++) {
		float a = i * 0.14959965f;
		int x = 315 + (int)(61*cosf(a));
		int y = 109 + (int)(28*sinf(a) - 23*cosf(a));
		ui_fill(x, y, x+2, y+1, 0xF2CD82BCu);
	}
	fox_star(315+(int)(54*cosf(phase)), 109+(int)(65*pulse), 3, UI_WHITE);
	fox_gem(280, 235-cy, 12, 0xE3C3FFFFu, 0x986FE1FFu);
	fox_gem(350, cy-16, 13, 0xC3FFE8FFu, 0x45BEAFFFu);
	fox_prism(315, cy, 42);
	fox_star(303, cy-15, 4+(int)(2*pulse), UI_WHITE);
	fox_star(328, cy+12, 3, 0xFFF0B3FFu);
	fox_star(345, cy-22, 2, 0xEBFFFFFFu);
}

/* Preserve normal main-menu hit boxes. Hub commands get generous targets. */
#define FOX_TILE_H 52
#include "fox_badges.h"

static void fox_emblem(int x, int y, int id, int lit)
{
	static const u32 colors[] = {
		0x83D7FFFFu, 0x95E8B6FFu, 0xEDD1A1FFu, 0xFFADA0FFu, 0xCEBCFFFFu
	};
	if (id < 0 || id >= 5)
		return;
	for (int i = 0; i < 15; i++) {
		unsigned mask = fox_badges[id][i];
		u32 c = lit ? (i < 7 ? 0xFFF0BCFFu : 0xFFC453FFu) :
			i < 5 ? UI_WHITE : colors[id];
		for (int j = 0; j < 15;) {
			if (mask & (1u << j)) {
				int first = j;
				while (mask & (1u << j))
					j++;
				ui_fill(x+first, y+i, x+j, y+i+1, c);
			} else {
				j++;
			}
		}
	}
}

static void fox_tile(int x, int y, int cmd, int on)
{
	static const char *const notes[] = {
		"Mates and gear", "Pull and rest", "Field guide",
		"Battle orders", "Rules and plans"
	};
	int index = cmd - CMD_XSQUAD;
	int w = CMD_W;

	pol_gradient(x + 1, y + 1, x + w - 1, y + FOX_TILE_H - 1,
		     on ? 0x3E6AB4FFu : 0x253D79FFu,
		     on ? 0x112965FFu : 0x070E29FFu);
	fox_bezel(x, y, w, FOX_TILE_H, on);
	ui_fill(x + 30, y + 8, x + 31, y + 44, on ? 0xDBB771FFu : 0x4E6695FFu);
	ui_fill(x + 6, y + 13, x + 27, y + 38, 0x071539FFu);
	ui_fill(x + 9, y + 12, x + 24, y + 13, 0x90A6C9FFu);
	ui_fill(x + 9, y + 38, x + 24, y + 39, 0x637FAAFFu);
	fox_emblem(x + 9, y + 18, index, on);
	if (on) {
		int gleam = 15 + (int)((osGetTime() / 22) % 115);
		fox_star(x + gleam, y + 2, 2, 0xFFF5BAFFu);
		ui_fill(x + 6, y + 39, x + 27, y + 40, UI_GOLD);
	}
	ui_print(x + 34, y + 9, g_cmd_name[cmd], on ? UI_GOLD : UI_WHITE);
	if (index >= 0 && (size_t)index < ARRAY_SIZE(notes))
		ui_print_small(x + 34, y + 29, notes[index], 0xCDE3FFFFu);
}

static void fox_scroll(int x, int y)
{
	/* A reference strip in the empty sixth position. */
	pol_gradient(x + 4, y + 3, x + 142, y + 49, 0xD2AE72FFu, 0xFAE5B6FFu);
	ui_fill(x + 8, y + 5, x + 9, y + 47, 0xB89360FFu);
	ui_fill(x + 137, y + 5, x + 138, y + 47, 0xB89360FFu);
	for (int k = 0; k < 2; k++) {
		int cy = y + 1 + k * 45;

		ui_fill(x, cy, x + 146, cy + 5, 0x985A30FFu);
		ui_fill(x + 3, cy + 1, x + 143, cy + 3, 0xF2CD83FFu);
		for (int i = 0; i < 2; i++) {
			int left = x + 2 + 137*i;
			ui_fill(left, cy - 1, left + 5, cy + 6, 0xAA783EFFu);
			ui_fill(left + 1, cy, left + 3, cy + 5, 0xFFE4A1FFu);
		}
	}
	ui_print_small(x + 12, y + 11, "L / R   Switch page", 0x392612FFu);
	ui_print_small(x + 12, y + 28, "Hold to pin a tab", 0x392612FFu);
}

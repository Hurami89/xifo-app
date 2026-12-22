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

static void fox_seal(int model)
{
	float phase = (float)(osGetTime() % 4800) * 0.001309f;
	int cy = 114 + (int)(3.0f * sinf(phase));

	ui_fill(17, 17, 65, 18, 0xEEC780FFu);
	ui_fill(17, 17, 18, 43, 0xEEC780FFu);
	ui_fill(334, 222, 383, 223, 0xEEC780FFu);
	ui_fill(382, 197, 383, 223, 0xEEC780FFu);
	fox_star(239, 119, 3, UI_GOLD);
	if (model)
		return;
	for (int i = 0; i < 32; i++) {
		float a = i * 0.19635f;
		int x = 315 + (int)(48 * cosf(a));
		int y = 113 + (int)(55 * sinf(a));

		if (!(i % 8))
			fox_star(x, y, 3, UI_GOLD);
		else
			ui_fill(x, y, x + 1, y + 1, 0x9ABCDFFFu);
	}
	fox_gem(283, cy + 12, 11, 0xBA9CFFFFu, 0x775FBDFFu);
	fox_gem(347, cy - 10, 10, 0xC3FFE8FFu, 0x45BEAFFFu);
	fox_gem(315, cy, 38, 0xA2F4FFFFu, 0x458BD5FFu);
	fox_star(304, cy - 14, 4, UI_WHITE);
	fox_star(332, cy + 17, 2, 0xFFF0B3FFu);
}

/* Preserve normal main-menu hit boxes. Hub commands get generous targets. */
#define FOX_TILE_H 52

static void fox_tile(int x, int y, int cmd, int on)
{
	static const char *const notes[] = {
		"Mates and gear", "Pull and rest", "Field guide",
		"Battle orders", "Rules and plans"
	};
	int index = cmd - CMD_XSQUAD;
	int w = CMD_W;

	pol_gradient(x, y, x + w, y + FOX_TILE_H,
		     on ? 0x295E90FFu : 0x193554FFu,
		     on ? 0x15365FFFu : 0x0C1933FFu);
	pol_frame(x, y, w, FOX_TILE_H);
	ui_fill(x + 1, y + 2, x + w - 1, y + 3,
		on ? UI_GOLD : 0x6281A5FFu);
	fox_gem(x + 17, y + 25, 10, on ? 0xFFF5AEFFu : 0xA3F0FFFFu,
		on ? 0xC78633FFu : 0x3E77CFFFu);
	ui_print(x + 34, y + 9, g_cmd_name[cmd], on ? UI_GOLD : UI_WHITE);
	if (index >= 0 && (size_t)index < ARRAY_SIZE(notes))
		ui_print_small(x + 34, y + 29, notes[index], 0xCDE3FFFFu);
}

static void fox_scroll(int x, int y)
{
	/* A reference strip in the empty sixth position. */
	pol_gradient(x + 4, y + 3, x + 142, y + 49, 0xD2AE72FFu, 0xFAE5B6FFu);
	for (int k = 0; k < 2; k++) {
		int cy = y + 1 + k * 45;

		ui_fill(x, cy, x + 146, cy + 5, 0x985A30FFu);
		ui_fill(x + 3, cy + 1, x + 143, cy + 3, 0xF2CD83FFu);
	}
	ui_print_small(x + 12, y + 11, "L / R   Switch page", 0x392612FFu);
	ui_print_small(x + 12, y + 28, "Hold to pin a tab", 0x392612FFu);
}

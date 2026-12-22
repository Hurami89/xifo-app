/* Window trim for the 320 px touch screen. All coordinates are integral. */
static void fox_bezel(int x, int y, int w, int h, int lit)
{
	int r = x + w, b = y + h;
	u32 rim = lit ? 0xFFE1A4FFu : 0xB4C4DCFFu;
	u32 side = lit ? 0xAA7540FFu : 0x536A90FFu;

	ui_fill(x + 3, y, r - 3, y + 1, rim);
	ui_fill(x + 2, y + 1, r - 2, y + 2, side);
	ui_fill(x + 2, b - 2, r - 2, b - 1, rim);
	ui_fill(x + 3, b - 1, r - 3, b, side);
	for (int j = 0; j < 2; j++) {
		int a = j ? r - 2 : x;
		ui_fill(a, y + 3, a + 2, b - 3, side);
		ui_fill(a, y + 3, a + 1, b - 3, rim);
		for (int k = 0; k < 2; k++) {
			int u = j ? r - 4 : x + 1, v = k ? b - 4 : y + 1;
			ui_fill(u, v, u + 3, v + 3, 0xAC743AFFu);
			ui_fill(u, v, u + 2, v + 2, 0xFFE3A0FFu);
			ui_fill(j ? r - 12 : x + 4, k ? b - 4 : y + 3,
				j ? r - 4 : x + 12, k ? b - 3 : y + 4, 0xC39C62FFu);
		}
	}
}

static void fox_band(int x, int y, int w, int h)
{
	/* Warm registration marks bracket the native pointing hand. */
	pol_gradient(x, y, x + w, y + h, 0x396AC6FFu, 0x132D79FFu);
	ui_fill(x + 2, y, x + w - 2, y + 1, 0xAACDEFFFu);
	ui_fill(x + 2, y + h - 1, x + w - 2, y + h, 0x627FBCFFu);
	ui_fill(x, y + 1, x + 2, y + h - 1, 0xFFD176FFu);
	ui_fill(x + w - 2, y + 1, x + w, y + h - 1, 0xFFD176FFu);
	int cy = y + h / 2;
	for (int t = -2; t <= 2; t++) {
		int d = 2 - abs(t);
		ui_fill(x + w - 5 - d, cy + t, x + w - 4 + d, cy + t + 1,
			t < 0 ? 0xFFF0BFFFu : 0xEBB054FFu);
	}
}

// (2026-12-04, TheGreatCacnea's suggestion; Hurami: "yes absolutely and make sure to use the in-game gear icons")
// Fishing and crafting gear for the Play tab's Fish and Craft: the character equips, here, gear it owns in the game
// (card.tools, sent by the launcher), and it helps the way the game's own item data says:
//   fish      fishing skill, added to the skill the bite, the fight and "too big" use (fishingutils GetEffectiveSkill);
//             skill-ups still follow the real skill, as in the game
//   craft[c]  crafting skill for craft c, added where the game adds it (synthutils getSynthDifficulty: success, HQ
//             tier and which recipes can be tried); skill-ups follow the real skill
//   ring      the guild craft rings: no HQ in that craft, and +1% success (synthutils)
// The table is made from the server's SQL by the kit's dev/craftzilla/build_tool_gear.py (era gear only).
import DATA from './crafting/toolGear.json';

export type ToolPiece = { name: string; slot: number; level: number; jobs: number; fish: number; craft: number[]; ring: number };
export const TOOL_GEAR = DATA as unknown as Record<string, ToolPiece>;

export type GearSlot = { key: string; label: string; mask: number };
// the game's equipment slot bits (item_equipment.slot); rings fit either ring slot
export const SLOTS: Record<'fish' | 'craft', GearSlot[]> = {
  fish: [
    // (2026-12-05, VirtualReality) the Forever Pole (main) and Forever Patch (head) carry fishing skill too
    { key: 'main', label: 'Main', mask: 1 }, { key: 'head', label: 'Head', mask: 16 },
    // (2026-12-14, Pochy) the Fisher's Torque
    { key: 'neck', label: 'Neck', mask: 512 },
    { key: 'body', label: 'Body', mask: 32 }, { key: 'hands', label: 'Hands', mask: 64 },
    { key: 'legs', label: 'Legs', mask: 128 }, { key: 'feet', label: 'Feet', mask: 256 },
  ],
  craft: [
    // (2026-12-14, Pochy) Sub for the Kupo Shield, Neck for the crafting torques
    { key: 'main', label: 'Main', mask: 1 }, { key: 'sub', label: 'Sub', mask: 2 }, { key: 'head', label: 'Head', mask: 16 },
    { key: 'neck', label: 'Neck', mask: 512 }, { key: 'body', label: 'Body', mask: 32 },
    { key: 'hands', label: 'Hands', mask: 64 }, { key: 'ring1', label: 'Ring', mask: 8192 }, { key: 'ring2', label: 'Ring', mask: 16384 },
  ],
};

export type Worn = Record<string, number>;               // slot key -> item id
export type Bonus = { fish: number; craft: number[]; ring: boolean[] };
export const NO_BONUS: Bonus = { fish: 0, craft: [0, 0, 0, 0, 0, 0, 0, 0], ring: [false, false, false, false, false, false, false, false] };

/** Gear the character owns that fits this slot, its main job and level, and helps this game. */
export function fits(game: 'fish' | 'craft', slot: GearSlot, owned: number[], mjob: number, mlvl: number, worn: Worn): number[] {
  return owned.filter((id) => {
    const g = TOOL_GEAR[String(id)];
    if (!g || !(g.slot & slot.mask)) return false;
    if (g.level > mlvl || !(g.jobs & (1 << (Math.max(1, mjob) - 1)))) return false;
    if (game === 'fish' ? g.fish <= 0 : !(g.craft.some((v) => v > 0) || g.ring >= 0)) return false;
    // one piece can't be worn twice (a single ring in both ring slots)
    return !Object.entries(worn).some(([k, w]) => w === id && k !== slot.key);
  });
}

/** What the worn pieces add up to. Only pieces still owned and still fitting count. */
export function bonusOf(game: 'fish' | 'craft', worn: Worn, owned: number[], mjob: number, mlvl: number): Bonus {
  const out: Bonus = { fish: 0, craft: [0, 0, 0, 0, 0, 0, 0, 0], ring: [false, false, false, false, false, false, false, false] };
  for (const slot of SLOTS[game]) {
    const id = worn[slot.key];
    if (!id || !fits(game, slot, owned, mjob, mlvl, worn).includes(id)) continue;
    const g = TOOL_GEAR[String(id)];
    out.fish += g.fish;
    g.craft.forEach((v, c) => { out.craft[c] += v; });
    if (g.ring >= 0) out.ring[g.ring] = true;
  }
  return out;
}

/** "Fishing +2" / "Goldsmithing +1, Smith's Ring" for a line under the slots. */
export function describe(piece: ToolPiece, crafts: string[]): string {
  const parts: string[] = [];
  if (piece.fish) parts.push(`Fishing +${piece.fish}`);
  piece.craft.forEach((v, c) => { if (v) parts.push(`${crafts[c]} +${v}`); });
  if (piece.ring >= 0) parts.push(`${crafts[piece.ring]}: success +1%, no HQ`);
  return parts.join(', ');
}

// Guild ranks and what the app says when a skill sits at its rank's cap. A rank's cap is (rank + 1) * 10.
// (2026-12-27, Hurami) Veteran, cap 100, is the last rank a guild master tests for on our server (Phoenix takes the step to
// Expert out: modules/phoenix/lua/globals/hobbies/crafting/guild_master_rank_cap.lua). So at 100 there is no test to ask for.
export const RANKS = ['Amateur', 'Recruit', 'Initiate', 'Novice', 'Apprentice', 'Journeyman', 'Craftsman', 'Artisan', 'Adept', 'Veteran', 'Expert'];
export const TOP_RANK = 9;

export function capLine(skill: string, rank: number): string {
  const cap = (rank + 1) * 10;
  if (rank >= TOP_RANK) return `${skill} is at ${cap}, the highest it goes. ${RANKS[rank] || 'Veteran'} is the top guild rank, so there is no test left to pass.`;
  const guild = skill === 'Fishing' ? "Fishermen's Guild" : 'guild';
  return `${skill} is at ${cap}, the cap of your guild rank (${RANKS[rank] || 'Amateur'}). Pass the ${guild}'s next test in the game to go higher.`;
}

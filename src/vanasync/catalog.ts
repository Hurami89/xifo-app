import { gilded } from './gilded';

export type Track = {
  id: string; title: string; artist: string; album: string; no: number; albumId: string;
  role: 'song' | 'episode' | 'spot'; source: any; art: any; radio: boolean;
  act?: string; actName?: string; aliases?: string[]; bonus?: boolean; version?: string;
  // (2026-12-26) a heading the collection's page shows above the first of its rows that carries it (a battle volume)
  section?: string;
  // (2026-12-27, NØX) plays only when the listener picks it: never part of a collection's Play all or Shuffle
  manual?: boolean;
  // L001 keeps a stable source identity across a replacement of the same recording.
  sourceId?: string;
};

// (2026-12-24, J's Final Album Numbering handoff) The album ids run A001 to A006: Launcher Themes (the old A004) is
// retired, Gilded Empire is A004 (was A005), the NØX LP is A005 (was A006), Holiday Specials is A006 (was A007).
// Song ids and audio files did not change, and J asked for the audio to stay where it is. So an audio folder is
// only where a recording was first packaged, NOT its album id:
//   assets/vanasync/A005/NN.mp3 = Gilded Empire (album A004)     A006/NN.mp3 = the NØX LP (album A005)
//   assets/vanasync/A004/01.mp3 = A Starlight to Remember (album A006, Holiday Specials)
// A cover IS under its album's id: assets/vanasync/<album id>/cover.webp. tests/catalog.test.cjs pins all of this.
// (2026-12-25) Vana After Hours is A007, the next unused id; its audio is in its own folder, A007/.
// (2026-12-26) The Dunes is A008, the next one; its audio is in A008/. (2026-12-27) Boss Chronicles Vol. 01 is A009.
// (2026-12-30) Before the World Awoke is A010, its audio in A010/. (2027-01-01) ÆTHERIS is A011.
// No saved preference names an album (session.ts keeps song ids only), so the app has nothing to move over.
// (2026-12-26, J's Title and Artist Consistency handoff of 25 Dec) Titles, artists and album names are the ones J
// approved (his YouTube titles), the same as the PC player's catalog.json: the album is its own field and no longer
// part of a title, J-NULL × NOX is spelled J-NULL × NØX, and what a song was called or credited before is an alias
// (search finds it). Ids, files and order did not change. Left as they were, as J's preserve list asks: XP FARMING,
// A Starlight to Remember, Choose to Fight, the activity and Mog House themes, and the Launcher Collection.
// (2026-12-27, NØX's editorial decisions) Their credits are settled now: J-NULL × NØX, also in the Launcher Collection
// where the duo is credited, and DISSØNANCE for A Starlight to Remember. Titles stay; the older credits are aliases.
// (2026-12-22) One album. (2026-12-26) All eight songs are credited NØX; NOX is the same artist and an alias.
// (2026-12-23, J's Collection Artwork handoff) One square cover per collection (assets/vanasync/<id>/cover.webp),
// shown for every one of its tracks. No track has a picture of its own. 07-08 complete the LP.
// (2026-12-25) One exception, J's: ROOTS (VANA AFTER HOURS) shows its own picture while it plays (ownArt, below).
const album = 'また、ヴァナ・ディールで。｜See You Again in Vana’diel';
const cover = require('../../assets/vanasync/A005/cover.webp');
const nox: Track[] = [
  { no: 1, id: '2a387f0e825feff9fa43374e7c6fa514', aliases: ["J-NULL", "jnull", "THANK YOU VANA'DIEL!"], title: 'HELLO, FOREVER!',
    source: require('../../assets/vanasync/A006/01.mp3') },
  { no: 2, id: 'c38a4ec23c0965419e338d2236a95521', aliases: ["J-NULL", "jnull"], title: 'おはよう、世界！ (Good Morning, World!)',
    source: require('../../assets/vanasync/A006/02.mp3') },
  { no: 3, id: '9167618fa4e4e8b21f7402c52dc4785d', aliases: ["J-NULL", "jnull", "Link Heart", "LINK//HEART"], title: '心をつないで (LINK//HEART)',
    source: require('../../assets/vanasync/A006/03.mp3') },
  { no: 4, id: 'bc73b7568819cd4a5724d552c0a8d8ce', aliases: ["J-NULL", "jnull", "The Road We Walked Together"], title: '君と歩いた道 (The Road We Walked Together)',
    source: require('../../assets/vanasync/A006/04.mp3') },
  { no: 5, id: '3b50b306462fdf3ce701f9d8dc874a49', aliases: ["J-NULL", "jnull", "CHASE THE WIND", "NOX"], title: '風を追いかけて (CHASE THE WIND!)', artist: 'NØX',
    source: require('../../assets/vanasync/A006/05.mp3') },
  { no: 6, id: 'e7120f7cf29ab3810cfafacf41eaf9a3', aliases: ["J-NULL", "jnull", "クリスタルライン", "NOX", "CRYSTAL LINE"], title: 'クリスタルライン (CRYSTAL LINE)', artist: 'NØX',
    source: require('../../assets/vanasync/A006/06.mp3') },
  { no: 7, id: 'c4d64554ffeec24a1e3c85af55a2532f', aliases: ["J-NULL", "jnull", "虚ろな鏡", "NOX", "EMPTY MIRROR"], title: '虚ろな鏡 (EMPTY MIRROR)', artist: 'NØX',
    source: require('../../assets/vanasync/A006/07.mp3') },
  { no: 8, id: '433a89f3698067c89bf33972f50b4326', aliases: ["J-NULL", "jnull", "EVERLIGHT", "Everlight", "NOX"], title: '灯火 (EVERLIGHT)', artist: 'NØX',
    source: require('../../assets/vanasync/A006/08.mp3') },
].map(t => ({ artist: 'NØX', ...t, art: cover, album, albumId: 'A005', role: 'song', radio: true,
  aliases: [...new Set([...(t.aliases || []), 'NOX'])] }));
const empire: Track[] = gilded.map(({ aliases, ...t }: any) => ({ ...t, role: 'song', aliases: ['jnull', ...(aliases || [])] }));

// Each source must be a literal require for Metro to package offline media.
// Swap only the cover of a release when a new sleeve is supplied.
// (2026-12-25, J and NØX's VANA AFTER HOURS handoff) ownArt: a picture of the song's own, shown while that song
// plays (the player's Cover is keyed by the song, so it changes with every song). The shelf, the album's page and
// every other song show the album's cover. Named in the song's row, by its id; never found by a title.
// (2026-12-26, J and NØX's Vol. XX and Vol. VI handoffs) A row may also name its own collection (album) and the
// heading its volume is listed under (section): a battle theme's album is its volume, "Melodies of Forever: Battle
// Themes Vol. XX", while it stays a row of the one Battle Themes collection. ownArt is then the volume's cover.
type Song = Pick<Track,'id'|'title'|'no'|'source'|'artist'|'aliases'|'version'|'bonus'|'sourceId'|'section'|'manual'>
  & { ownArt?: Track['art']; album?: string };
function release(albumId: string, album: string, art: Track['art'], rows: Song[], radio = true) {
  const tracks: Track[] = rows.map(({ ownArt, album: own, ...t }) =>
    ({ ...t, albumId, album: own ?? album, art: ownArt ?? art, role: 'song', radio }));
  // the album's own entry always shows the album's cover and name, whatever its first song shows
  const first = tracks[0].art === art && tracks[0].album === album ? tracks[0] : { ...tracks[0], art, album };
  const info = albumId === 'L001' ? { ...first, artist: 'Various artists' } : first;
  return { info, tracks };
}
// (2026-12-23) The game's own music (Melodies of Forever): the PC player's recordings under the same ids.
// Collections to browse and play. Never in Radio: a cover does not make a track a Radio song.
const gameplay = (albumId: string, album: string, art: Track['art'], rows: Song[]) => release(albumId, album, art, rows, false);

// (2026-12-26) A battle volume: its rows' album (J's collection name) and the heading they are listed under.
const volume = (name: string) => ({ album: 'Melodies of Forever: Battle Themes ' + name, section: name });
const coverXX = require('../../assets/vanasync/G001/profile-5.webp');
const coverVI = require('../../assets/vanasync/G001/profile-6.webp');

// Preserve the two original choices and listening history. New albums keep their own track order.
export const albums = [
  { info: empire[0], tracks: empire },
  { info: { ...nox[0], art: cover, artist: 'NØX' }, tracks: nox },
  release('A001', "RESONANCE OF VANA'DIEL", require('../../assets/vanasync/A001/cover.webp'), [
    { no: 1, id: "08956e3bb33d4af5fd4d0236f78c1e17", title: "A World Unwritten", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/01.mp3') },
    { no: 2, id: "90eea983b5b6b3c81e45f8f3feaecbbe", title: "The Weight of a Crown", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/02.mp3') },
    { no: 3, id: "a886a5ff25343d26d5e4e796f178e4bd", title: "Roots", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/03.mp3') },
    { no: 4, id: "2b269486c1328a47e83306854a7ff6b8", title: "Built, Not Born", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/04.mp3') },
    { no: 5, id: "d6f1012736fa06a0bb8f204895cb08c5", title: "Against the Grain", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/05.mp3') },
    { no: 6, id: "0b39106d316bd6123a50c7a1ab24f145", title: "Wonder", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/06.mp3') },
    { no: 7, id: "896acc942bdd10bcc1691a20fa00be33", title: "No Wrong Notes", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/07.mp3') },
    { no: 8, id: "e0d96a3544715624f957c245a4affa47", title: "Somewhere to Belong", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/08.mp3') },
    { no: 9, id: "6b8bd45b4a179140f20acfd831befc31", title: "The Space Between", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/09.mp3') },
    { no: 10, id: "ca1d11bb977d26c7451608f5378ffc0f", title: "Common Ground", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/10.mp3') },
    { no: 11, id: "3e5a50fbcdc43bf56f3f156e77cbc804", title: "Resonance", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A001/11.mp3') },
    { no: 12, id: "95633ad87e248fb2128eb0aea21cd6bb", title: "XP FARMING (Limit Break)", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"], bonus: true,
      source: require('../../assets/vanasync/A001/12.mp3') },
  ]),
  release('A002', "Straight Outta Vana'diel", require('../../assets/vanasync/A002/cover.webp'), [
    { no: 1, id: "e3f3d0941f526aa4f133afc727cfa922", title: "Straight Outta Vana'diel", artist: "J-NULL × NØX", aliases: ["Straight Outta Jeuno", "VSR 01 — Straight Outta Jeuno", "Straight Outta Vana’diel", "J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/01.mp3') },
    { no: 2, id: "b91dacdbc75a9f1bad2a27d13496cd3f", title: "Chocobo Drift", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/02.mp3') },
    { no: 3, id: "d10454e0e2f66709be062f0f9c1d3b29", title: "No Gil, No Problem", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/03.mp3') },
    { no: 4, id: "fb45d47172ab876e610aa839d0f628ed", title: "Moogle Frequency", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/04.mp3') },
    { no: 5, id: "349459b1f54437b3e0f546a90719754b", title: "Aggro Magnet", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/05.mp3') },
    { no: 6, id: "4c93cd96b4d0baa71999a507eabd9223", title: "Home Point Hijack", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/06.mp3') },
    { no: 7, id: "001cc7d9978f887fb7dee0e661c7ad97", title: "Too Cool to Warp", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/07.mp3') },
    { no: 8, id: "6756633a8ac9a8fda508c239bc138051", title: "Linkshell After Dark", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/08.mp3') },
    { no: 9, id: "a8130989cb4589d05919881431e6e69f", title: "Ballista Bounce", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/09.mp3') },
    { no: 10, id: "b2928dd2e0b17496035607263da8b194", title: "Don't Touch That Dial", artist: "J-NULL × NØX", aliases: ["Don’t Touch That Dial", "J-NULL × NOX"],
      source: require('../../assets/vanasync/A002/10.mp3') },
  ]),
  release('A003', "CHAINS OF CREATION", require('../../assets/vanasync/A003/cover.webp'), [
    { no: 1, id: "ce91505732fbf4e4c694b5f4c819bf4a", title: "FADED MEMORIES", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/01.mp3') },
    { no: 2, id: "4f0939643d9fb0c260b532e9368d8a11", title: "THE LOST CITY", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/02.mp3') },
    { no: 3, id: "13ad01fb1d0e715b38087a0e9c0082d2", title: "EMPTY SALVATION", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/03.mp3') },
    { no: 4, id: "ea48d61fb8a15629c695c37bc0a01b97", title: "DIVINE ERROR", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/04.mp3') },
    { no: 5, id: "06d015e5f0e58235469b6de7bae246a1", title: "THREE PATHS", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/05.mp3') },
    { no: 6, id: "a31904785b4cc15c482a952a531f5cb9", title: "THE LAST VERSE", artist: "DISSØNANCE", aliases: ["jnull"], version: "V3",
      source: require('../../assets/vanasync/A003/06.mp3') },
    { no: 7, id: "b353edb0e1785ea3fa37d93a0d9087dd", title: "CHAINS OF CREATION", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/07.mp3') },
    { no: 8, id: "ff4de6d86ed973212cdcde11951107a2", title: "SILENCE", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/08.mp3') },
  ]),
  // (2026-12-23) Seasonal launcher songs live in Holiday Specials. (2026-12-24) Its id is A006, and the old
  // Launcher Themes album is retired: ordinary launcher songs are the Launcher Collection's (L001).
  // A Starlight to Remember keeps its id and its file, which is still A004/01.mp3 (see the top of this file).
  release('A006', "Holiday Specials", require('../../assets/vanasync/A006/cover.webp'), [
    { no: 1, id: "e50fabfc73c43daa5fd49030cb49f165", title: "A Starlight to Remember", artist: "DISSØNANCE", aliases: ["J-NULL × NOX", "J-NULL × NØX", "jnull", "Starlight", "Launcher Themes"],
      source: require('../../assets/vanasync/A004/01.mp3') },
  ]),
  // (2026-12-26) Its titles no longer end in "(VANA AFTER HOURS)": the album says so. 13 is EVERLIGHT, ROOTS is
  // credited J-NULL × NØX. The older titles are aliases.
  // (2026-12-25, J and NØX's VANA AFTER HOURS final album handoff) Vana After Hours, album A007: 14 songs under the PC
  // player's ids (each is its audio's sha256). The audio is in assets/vanasync/A007/. All 14 are Radio songs.
  // ROOTS (14) shows its own picture while it plays; the album and the other 13 show the album's cover.
  // The PC player also offers 02, 03 and 04 as Game Sync themes; the app has no game triggers, so here they are songs.
  release('A007', "VANA AFTER HOURS", require('../../assets/vanasync/A007/cover.webp'), [
    { no: 1, id: "4a21965dcf1ca239ad77fda25ee0e964", title: "Across the Distance", artist: "NØX", aliases: ["jnull", "NOX", "Across the Distance (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/01.mp3') },
    { no: 2, id: "94a5cbc975a77dfde2a15f8d9230583b", title: "Beyond the Next Hill", artist: "NØX", aliases: ["jnull", "NOX", "Beyond the Next Hill (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/02.mp3') },
    { no: 3, id: "a6f8ad4b70a8d02188ab5bdf00df7d68", title: "Just One More Cast", artist: "NØX", aliases: ["jnull", "NOX", "Just One More Cast (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/03.mp3') },
    { no: 4, id: "b4af954373a9a81048d13cb0d5d88f30", title: "Plume de Chocobo", artist: "NØX", aliases: ["jnull", "NOX", "Plume de Chocobo (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/04.mp3') },
    { no: 5, id: "a1c6be6c1e8b720c329f7fbf458e5dfa", title: "Dolph-In", artist: "NØX", aliases: ["jnull", "NOX", "Dolph-In (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/05.mp3') },
    { no: 6, id: "9044990c521c8423cbde91f6bd154bc6", title: "HELLO, FOREVER!", artist: "NØX", aliases: ["jnull", "NOX", "HELLO, FOREVER! (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/06.mp3') },
    { no: 7, id: "ceaa3fc96a9aad3f7b99913d3b962466", title: "LINK//HEART", artist: "NØX", aliases: ["jnull", "NOX", "LINK//HEART (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/07.mp3') },
    { no: 8, id: "8b4cdeeef286fa93b1afa09bf6ee9e96", title: "君と歩いた道 (The Road We Walked Together)", artist: "NØX", aliases: ["jnull", "NOX", "君と歩いた道 (The Road We Walked Together) (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/08.mp3') },
    { no: 9, id: "502a6075734ffb2a05b0c08958812702", title: "Loaded Dice", artist: "NØX", aliases: ["jnull", "NOX", "Loaded Dice (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/09.mp3') },
    { no: 10, id: "9dc2bb19be0b35d7d1bd7f200412247b", title: "A Different Tomorrow", artist: "NØX", aliases: ["jnull", "NOX", "A Different Tomorrow (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/10.mp3') },
    { no: 11, id: "4feac13299337b562038de54ba97f811", title: "Beyond the Gold", artist: "NØX", aliases: ["jnull", "NOX", "Beyond the Gold (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/11.mp3') },
    { no: 12, id: "4245628ed3ddbdfe670c42cc2dc61e64", title: "EMPTY MIRROR", artist: "NØX", aliases: ["jnull", "NOX", "EMPTY MIRROR (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/12.mp3') },
    { no: 13, id: "8d7c039b92a4ec98e78d50bd92cc908d", title: "EVERLIGHT", artist: "NØX", aliases: ["jnull", "NOX", "灯火 (EVERLIGHT) (VANA AFTER HOURS)"],
      source: require('../../assets/vanasync/A007/13.mp3') },
    { no: 14, id: "ee1fc0bc282b12c3ab856c543003e59b", title: "ROOTS", artist: "J-NULL × NØX", aliases: ["jnull", "NOX", "JØ × NØX — Roots (VANA AFTER HOURS) [Duo Voice Edit]", "ROOTS (VANA AFTER HOURS)", "JØ × NØX"],
      ownArt: require('../../assets/vanasync/A007/ee1fc0bc282b12c3ab856c543003e59b.webp'),
      source: require('../../assets/vanasync/A007/14.mp3') },
  ]),
  // (2026-12-26, J and NØX's The Dunes handoff) The Dunes, album A008: six songs by the band The Dunes, credited
  // J-NULL × NØX, under the PC player's ids (each is its audio's sha256). The audio is in assets/vanasync/A008/, the
  // handoff's MP3s unchanged. All six are Radio songs and show the album's one cover. The braces, the question marks
  // and <call14> are part of the titles (the game's auto-translate look).
  release('A008', "The Dunes", require('../../assets/vanasync/A008/cover.webp'), [
    { no: 1, id: "6d316b90f3f40ebd07b41d7d24f18d02", title: "{Party} {Do you need it?}", artist: "J-NULL × NØX",
      source: require('../../assets/vanasync/A008/01.mp3') },
    { no: 2, id: "fbb28aeb7562ef03734a42838fd4c78b", title: "Back to {Camp}", artist: "J-NULL × NØX",
      source: require('../../assets/vanasync/A008/02.mp3') },
    { no: 3, id: "98e8e0492ec3c488ba42eab403249726", title: "{No more MP!} <call14>", artist: "J-NULL × NØX",
      source: require('../../assets/vanasync/A008/03.mp3') },
    { no: 4, id: "0c4cf770397420412be886c8865e339d", title: "{Magicked Skull} {Can I have it?}", artist: "J-NULL × NØX",
      source: require('../../assets/vanasync/A008/04.mp3') },
    { no: 5, id: "92f0771382432e3234864646a1ad7b98", title: "{Raise} {please}", artist: "J-NULL × NØX",
      source: require('../../assets/vanasync/A008/05.mp3') },
    { no: 6, id: "80dbb921fdea685c4632e40deebdfa07", title: "300 TNL {Just for a short time is fine.} (Camp Take)", artist: "J-NULL × NØX",
      source: require('../../assets/vanasync/A008/06.mp3') },
  ]),
  // (2026-12-27, J-NULL and NØX's Boss Chronicles Vol. 01 delivery) Album A009: the PC player's boss themes, to play
  // when picked. radio false, for all four and for good: J wants the album never to be on Radio (it is not offered
  // there, not listed and never shuffled in). J's listening order, titles (with the | and the cue id) and cover; the
  // audio is in assets/vanasync/A009/, the delivery's MP3s unchanged, under the PC player's ids.
  release('A009', "Melodies of Forever — Boss Chronicles Vol. 01", require('../../assets/vanasync/A009/cover.webp'), [
    { no: 1, id: "2b190d9a7646adcb2a7902a1fa92cf22", title: "The Tunnels Have Teeth | BOSS-001", artist: "J-NULL × NØX", aliases: ["The Tunnels Have Teeth"],
      source: require('../../assets/vanasync/A009/01.mp3') },
    { no: 2, id: "a8fb0eb71cb8e3d150e5f6e3c315616b", title: "A Throne Built on Sorrow | BOSS-002A", artist: "J-NULL × NØX", aliases: ["A Throne Built on Sorrow"],
      source: require('../../assets/vanasync/A009/02.mp3') },
    { no: 3, id: "5f2fa97a978bb7917a386ba7e0e00bd6", title: "When the Crown Breaks | BOSS-002B", artist: "J-NULL × NØX", aliases: ["When the Crown Breaks"],
      source: require('../../assets/vanasync/A009/03.mp3') },
    { no: 4, id: "73d37f318716d69c13e26110a5c93d6e", title: "VanaSync Boss Victory Fanfare | FAN-001", artist: "J-NULL × NØX", aliases: ["VanaSync Boss Victory Fanfare"],
      source: require('../../assets/vanasync/A009/04.mp3') },
  ], false),
  // (2026-12-30, J-NULL and NØX's Before the World Awoke handoff) The five-song EP, album A010, under the PC player's
  // ids. On Radio too since J-NULL and Hurami said so the same evening (as on the PC, VanaSync 0.23.0). Each song
  // shows its own picture while it plays. The audio is in assets/vanasync/A010/, the handoff's MP3s unchanged.
  release('A010', "Before the World Awoke | 世界が目覚める前に", require('../../assets/vanasync/A010/cover.webp'), [
    { no: 1, id: "8087955f9503006b39e5819f32e7daed", title: "The Shore That Waited — 帰る場所 (Chamber Overture)", artist: "J-NULL × NØX", aliases: ["The Shore That Waited", "帰る場所", "Chamber Overture"],
      ownArt: require('../../assets/vanasync/A010/8087955f9503006b39e5819f32e7daed.webp'),
      source: require('../../assets/vanasync/A010/01.mp3') },
    { no: 2, id: "e68811cdb05ec36435a7a611ca3d2237", title: "The Sun Goes Down Twice", artist: "J-NULL × NØX", aliases: ["Lost on Purpose", "Lost on Purpose (XI Finalized Version)"],
      ownArt: require('../../assets/vanasync/A010/e68811cdb05ec36435a7a611ca3d2237.webp'),
      source: require('../../assets/vanasync/A010/02.mp3') },
    { no: 3, id: "0543cc542fe9de6f89100ff1b835e811", title: "帰り道", artist: "J-NULL × NØX", aliases: ["Kaerimichi"],
      ownArt: require('../../assets/vanasync/A010/0543cc542fe9de6f89100ff1b835e811.webp'),
      source: require('../../assets/vanasync/A010/03.mp3') },
    { no: 4, id: "a0b0eedb8dc96f5e3da8ef12759033b2", title: "The Sun Goes Down Twice (Remix)", artist: "J-NULL × NØX", aliases: ["Lost on Purpose (Opening Mix II)", "The Sun Goes Down Twice Remix"],
      ownArt: require('../../assets/vanasync/A010/a0b0eedb8dc96f5e3da8ef12759033b2.webp'),
      source: require('../../assets/vanasync/A010/04.mp3') },
    { no: 5, id: "383b64b9ceb3cb8d60e0b5939d074696", title: "The Shore That Waited — 帰る場所 (Piano Reprise)", artist: "J-NULL × NØX", aliases: ["The Shore That Waited", "帰る場所", "Concert Grand Piano", "Piano Reprise"],
      ownArt: require('../../assets/vanasync/A010/383b64b9ceb3cb8d60e0b5939d074696.webp'),
      source: require('../../assets/vanasync/A010/05.mp3') },
  ]),
  // (2027-01-01, J-NULL and NØX's ÆTHERIS handoff v1.1) An album of its own, with the first of five planned hymns; the others
  // join it, in order, when they are released. In Radio, as on the PC (VanaSync 0.24.0). The handoff's MP3, unchanged.
  release('A011', "ÆTHERIS — Hymns Before the Sky", require('../../assets/vanasync/A011/cover.webp'), [
    { no: 1, id: "dbb1ae0403b68fffff70866353ec7a4d", title: "Breath | O-ma — ÆTHERIS Hymn I", artist: "DISSØNANCE", aliases: ["Breath", "O-ma", "AETHERIS"],
      ownArt: require('../../assets/vanasync/A011/dbb1ae0403b68fffff70866353ec7a4d.webp'),
      source: require('../../assets/vanasync/A011/01.mp3') },
  ]),
  release('L001', "FFXI Forever Offline — Launcher Collection", require('../../assets/vanasync/L001/cover.jpg'), [
    { no: 1, id: "b5cb4f53b14795169ac161cfc001e82e", title: "Beyond the Veil (Launcher Version)", artist: "JØ", sourceId: "beyond_the_veil",
      source: require('../../assets/vanasync/L001/01.mp3') },
    { no: 2, id: "9ebbc4491d13d838b341de4a95330e19", title: "We Are Who We Choose (Launcher Version)", artist: "JØ", sourceId: "default",
      source: require('../../assets/vanasync/L001/02.mp3') },
    { no: 3, id: "d527a60833550602f43a904cf05eaa70", title: "No Signal, All Vibes (Launcher Version)", artist: "JØ", sourceId: "no_signal_all_vibes",
      source: require('../../assets/vanasync/L001/03.mp3') },
    { no: 4, id: "7463ccd70094483f2bb1a2aebfc07f39", title: "PlayOffline Viewer (Instrumental) (Launcher Version)", artist: "JO (jnull)", sourceId: "playoffline_viewer",
      source: require('../../assets/vanasync/L001/04.mp3') },
    { no: 5, id: "553b6f350ef4951514cd18410884b7a6", title: "Plume de Chocobo (Les Ailes de l’Envol) (Launcher Version)", artist: "J-NULL × NØX", aliases: ["JØ and Nox"], sourceId: "plume_de_chocobo",
      source: require('../../assets/vanasync/L001/05.mp3') },
    { no: 6, id: "9a55df35c1867bf277f4c8278c7d9a37", title: "TOMORROW.EXE (Launcher Version)", artist: "J-NULL × NØX", aliases: ["JØ and Nox"], sourceId: "tomorrow_exe",
      source: require('../../assets/vanasync/L001/06.mp3') },
    { no: 7, id: "b4938eca95250d2d9408f8a2562b2a4c", title: "Eternal Vows (Launcher Version)", artist: "Hurami", sourceId: "vows_eternal_vows",
      source: require('../../assets/vanasync/L001/07.mp3') },
    { no: 8, id: "7bba20d31c11bdc3336fc5e8d4fb6a3d", title: "From This Day, Together (Launcher Version)", artist: "JØ", sourceId: "vows_from_this_day_together",
      source: require('../../assets/vanasync/L001/08.mp3') },
    { no: 9, id: "fad100beed09611703d7e2bfc0d88bef", title: "Chocobo Drift (Instrumental Remix) (Launcher Version)", artist: "J-NULL × NØX", aliases: ["J-NULL × NOX"], sourceId: "vsr_chocobo_drift_instrumental_remix",
      source: require('../../assets/vanasync/L001/09.mp3') },
    { no: 10, id: "d1d05b8f038d457ad0d6198ca2645ad0", title: "Windurst Theme (Launcher Version)", artist: "Kaza", sourceId: "windurst_theme",
      source: require('../../assets/vanasync/L001/10.mp3') },
    { no: 11, id: "b6598105b0511ef197476842fd40f103", title: "Xifo Theme (Launcher Version)", artist: "JØ", sourceId: "xifo_theme",
      source: require('../../assets/vanasync/L001/11.mp3') },
  ]),
  // (2026-12-26, J and NØX's handoffs of 25 and 26 Dec) The battle themes by volume, as J's titles name them: each
  // row's album is its volume and the page lists it under that volume's heading. Vol. VI — The Linkshell Calls is
  // new and sits between Vol. V and Vol. XX. Vol. XX leads with its bonus track, The First Experiment (Origin Story).
  // The rows of Vol. XX and Vol. VI show their volume's own cover (the same files as the PC player's
  // app/art/G001/profile-5.webp and profile-6.webp); the other rows and the collection show G001's cover.
  // A row's number (no) is the PC catalog's number for that recording and never changes, and its file is named by
  // it: 17 to 19 are Vol. XX's three themes, 20 is its bonus track, 21 to 23 are Vol. VI's. J asked that no song be
  // renumbered to change the order, so the order of this list is the order of the page and nothing else: the page
  // numbers a volume-listed collection's rows by their place (VanaSync.tsx).
  gameplay('G001', "Melodies of Forever — Battle Themes", require('../../assets/vanasync/G001/cover.webp'), [
    { no: 1, id: "78d5829eb5edc85aaea418f897e9e4bc", title: "Against the Odds (Solo Battle)", artist: "J-NULL × NØX", aliases: ["Against the Odds (Solo Battle Theme)", "Against the Odds (Solo)", "J-NULL × NOX"],
      ...volume('Vol. I'),
      source: require('../../assets/vanasync/G001/01.mp3') },
    { no: 2, id: "371d6059e3fd4ac4601d02feede4d9c2", title: "Beyond the Veil (Party Battle)", artist: "J-NULL × NØX", aliases: ["Beyond the Veil (Party Battle Theme)", "Beyond the Veil (Party)", "J-NULL × NOX"],
      ...volume('Vol. I'),
      source: require('../../assets/vanasync/G001/02.mp3') },
    { no: 3, id: "2b914a51e1d9fdf0cc804fe65ac950c7", title: "The March of Many (Alliance Battle)", artist: "J-NULL × NØX", aliases: ["The March of Many (Alliance Battle Theme)", "The March of Many (Alliance)", "J-NULL × NOX"],
      ...volume('Vol. I'),
      source: require('../../assets/vanasync/G001/03.mp3') },
    { no: 4, id: "9c66b7937662c2ab3decdd756805756d", title: "Choose to Fight (Special Battle Theme XIFO Exclusive)", artist: "J-NULL × NØX", aliases: ["J-NULL & NOX"],
      section: 'Special Battle Theme',
      source: require('../../assets/vanasync/G001/04.mp3') },
    { no: 5, id: "27adee817a1e00eba5b248e5a1c6242b", title: "One Blade Drawn (Solo Battle)", artist: "J-NULL × NØX", aliases: ["One Blade Drawn", "One Blade Drawn (Solo)", "J-NULL × NOX"],
      ...volume('Vol. II'),
      source: require('../../assets/vanasync/G001/05.mp3') },
    { no: 6, id: "b6e9cf99832a513f32ff353a5d7e14a7", title: "Crossing Blades (Party Battle)", artist: "J-NULL × NØX", aliases: ["Crossing Blades", "Crossing Blades (Party)", "J-NULL × NOX"],
      ...volume('Vol. II'),
      source: require('../../assets/vanasync/G001/06.mp3') },
    { no: 7, id: "06f2995e3808ac30cbbc46757c9d9bec", title: "All Banners Rise (Alliance Battle)", artist: "J-NULL × NØX", aliases: ["All Banners Rise", "All Banners Rise (Alliance)", "J-NULL × NOX"],
      ...volume('Vol. II'),
      source: require('../../assets/vanasync/G001/07.mp3') },
    { no: 8, id: "a3697f7726a0919474469e73a9426d5e", title: "Unbroken Resolve (Solo Battle)", artist: "J-NULL × NØX", aliases: ["Unbroken Resolve (Solo)", "J-NULL × NOX"],
      ...volume('Vol. III'),
      source: require('../../assets/vanasync/G001/08.mp3') },
    { no: 9, id: "a79ec70674c12e87d24499518b48975d", title: "Bound by Valor (Party Battle)", artist: "J-NULL × NØX", aliases: ["Bound by Valor (Party)", "J-NULL × NOX"],
      ...volume('Vol. III'),
      source: require('../../assets/vanasync/G001/09.mp3') },
    { no: 10, id: "6aa26e5855351065c078e6670451d907", title: "When Legends Collide (Alliance Battle)", artist: "J-NULL × NØX", aliases: ["When Legends Collide (Alliance)", "J-NULL × NOX"],
      ...volume('Vol. III'),
      source: require('../../assets/vanasync/G001/10.mp3') },
    { no: 11, id: "c94e4b1bd4dd711d8e9f0dba5a767e92", title: "Paradigm of Heroes (Solo Battle)", artist: "J-NULL × NØX", aliases: ["Paradigm of Heroes (Solo)", "J-NULL × NOX"],
      ...volume('Vol. IV'),
      source: require('../../assets/vanasync/G001/11.mp3') },
    { no: 12, id: "b0116d1e6e030ea54c16dd37ebe1312c", title: "Silver Horizon (Party Battle)", artist: "J-NULL × NØX", aliases: ["Silver Horizon (Party)", "J-NULL × NOX"],
      ...volume('Vol. IV'),
      source: require('../../assets/vanasync/G001/12.mp3') },
    { no: 13, id: "945a76782a8cef38a3a4c6ddb9073d16", title: "Beyond the Firmament (Alliance Battle)", artist: "J-NULL × NØX", aliases: ["Beyond the Firmament (Alliance)", "J-NULL × NOX"],
      ...volume('Vol. IV'),
      source: require('../../assets/vanasync/G001/13.mp3') },
    { no: 14, id: "8814366efabd74286d13a6acd454d5aa", title: "Right on Cue (Solo Battle)", artist: "J-NULL × NØX", aliases: ["Right on Cue (Solo)", "J-NULL × NOX"],
      ...volume('Vol. V'),
      source: require('../../assets/vanasync/G001/14.mp3') },
    { no: 15, id: "fd8bf63f04afcf0de1d227414d39930c", title: "In Perfect Sync (Party Battle)", artist: "J-NULL × NØX", aliases: ["In Perfect Sync (Party)", "J-NULL × NOX"],
      ...volume('Vol. V'),
      source: require('../../assets/vanasync/G001/15.mp3') },
    { no: 16, id: "70398fae1f1d0d8f1b8b028140676a57", title: "The Final Gambit (Alliance Battle)", artist: "J-NULL × NØX", aliases: ["The Final Gambit (Alliance)", "J-NULL × NOX"],
      ...volume('Vol. V'),
      source: require('../../assets/vanasync/G001/16.mp3') },
    { no: 21, id: "2c61edc3579de86bc1c2fac46c852337", title: "One Blade Out", artist: "J-NULL × NØX",
      ...volume('Vol. VI — The Linkshell Calls'), ownArt: coverVI,
      source: require('../../assets/vanasync/G001/21.mp3') },
    { no: 22, id: "0733747fb0dfcc5660e0e290df3248f2", title: "Close the Chain", artist: "J-NULL × NØX",
      ...volume('Vol. VI — The Linkshell Calls'), ownArt: coverVI,
      source: require('../../assets/vanasync/G001/22.mp3') },
    { no: 23, id: "a3c76d99ec204d8805fde04fe87ad068", title: "When the Third Horn Sounds", artist: "J-NULL × NØX",
      ...volume('Vol. VI — The Linkshell Calls'), ownArt: coverVI,
      source: require('../../assets/vanasync/G001/23.mp3') },
    { no: 20, id: "1142a2df610662628fafe558647c4f4e", title: "The First Experiment (Origin Story)", artist: "J-NULL × NØX", aliases: ["The First Experiment"], bonus: true, manual: true,
      ...volume('Vol. XX'), ownArt: coverXX,
      source: require('../../assets/vanasync/G001/20.mp3') },
    { no: 17, id: "274a2e6c19d187180d1f90d1bcac8906", title: "The Second Experiment (Solo Battle)", artist: "J-NULL × NØX", aliases: ["The Second Experiment (Solo)", "J-NULL × NOX"],
      ...volume('Vol. XX'), ownArt: coverXX,
      source: require('../../assets/vanasync/G001/17.mp3') },
    { no: 18, id: "10646fb0b84a20ff58bb82a69c3f74b2", title: "The Third Experiment (Party Battle)", artist: "J-NULL × NØX", aliases: ["The Third Experiment (Party)", "J-NULL × NOX"],
      ...volume('Vol. XX'), ownArt: coverXX,
      source: require('../../assets/vanasync/G001/18.mp3') },
    { no: 19, id: "725d73fa95b2a5cd9445c26376556032", title: "The Fourth Experiment (Alliance Battle)", artist: "J-NULL × NØX", aliases: ["The Fourth Experiment (Alliance)", "J-NULL × NOX"],
      ...volume('Vol. XX'), ownArt: coverXX,
      source: require('../../assets/vanasync/G001/19.mp3') },
  ]),
  gameplay('G002', "Melodies of Forever — Fishing", require('../../assets/vanasync/G002/cover.webp'), [
    { no: 1, id: "637919e33cab000692ebb548c65e41d2", title: "Just One More Cast (Fishing Theme)", artist: "J-NULL × NØX", aliases: ["J-NULL & NOX"],
      source: require('../../assets/vanasync/G002/01.mp3') },
  ]),
  gameplay('G003', "Melodies of Forever — Ventures", require('../../assets/vanasync/G003/cover.webp'), [
    { no: 1, id: "8996907e7d6ce42800f52a109524551c", title: "Beyond the Next Hill (Venture Theme)", artist: "J-NULL × NØX", aliases: ["J-NULL & NOX"],
      source: require('../../assets/vanasync/G003/01.mp3') },
  ]),
  gameplay('G004', "Melodies of Forever — Mog Houses", require('../../assets/vanasync/G004/cover.webp'), [
    { no: 1, id: "f98c00e87087de1a538dab2f68df7044", title: "A Place to Call Home (Mog House Theme)", artist: "J-NULL × NØX", aliases: ["J-NULL & NOX"],
      source: require('../../assets/vanasync/G004/01.mp3') },
  ]),
  gameplay('G005', "Melodies of Forever — Mounts", require('../../assets/vanasync/G005/cover.webp'), [
    { no: 1, id: "a81fc81a119fc68167cbd5a902bdd059", title: "Plume de Chocobo (Les Ailes de l’Envol) (Mount Theme)", artist: "J-NULL × NØX", aliases: ["J-NULL & NOX", "Plume de Chocobo (Ailes du vol)", "JØ × NOX — Plume de Chocobo (Ailes du vol)"],
      // The same recording as the Launcher Collection's Plume de Chocobo: one packaged file, two entries.
      source: require('../../assets/vanasync/L001/05.mp3') },
    { no: 2, id: "f6cd2a40ef24480b49617cb31cdc9cef", title: "Plume de Chocobo (Mount Theme)", artist: "J-NULL × NØX", aliases: ["J-NULL & NOX"],
      source: require('../../assets/vanasync/G005/02.mp3') },
  ]),
];
export const songs = albums.flatMap(a => a.tracks);
// (2026-12-27, NØX's decision 1) One line for a piece of music, wherever one line is shown: "Artist – Title | Album".
export const musicLabel = (t?: Pick<Track,'title'|'artist'|'album'>) => t ? `${t.artist} – ${t.title} | ${t.album}` : '';
// (2026-12-27, NØX's decision 6) What a list from the catalog plays: everything but the tracks that only play when
// picked. Picking such a track plays it by itself. The listener's own lists never come through here.
export const collectionQueue = (tracks: Track[]) => tracks.filter(t => t.source != null && !t.manual).map(t => t.id);
export const episodes: Track[] = [{
  id: 'e76ddb1ca5853b7706ed640cdac7eb7d', title: 'OUT OF SYNC — EP. 01: Different Minds, Shared Melodies (v2.0 — Between the Notes)',
  artist: 'jnull', album: 'Out of Sync podcast', no: 1, albumId: 'out-of-sync', role: 'episode',
  source: require('../../assets/vanasync/episode01.mp3'), art: require('../../assets/vanasync/P001/cover.webp'), radio: false,
}];
const promoCover = require('../../assets/vanasync/G006/cover.webp');
function spot(id: string, no: number, title: string, source: any): Track {
  return { id, no, title, source, artist: 'J-NULL × NØX', aliases: ['J-NULL & NOX'], album: 'Station promos', albumId: 'spots',
    role: 'spot', radio: false, art: promoCover };
}
export const spots = [
  spot('7018a3e69443833d7d4d323be14dc344', 1, "You’re Tuned In", require('../../assets/vanasync/spot01.mp3')),
  spot('54f7972642ff2f8a700cabd659e6a9b9', 2, "One More Song", require('../../assets/vanasync/spot02.mp3')),
  spot('c9698e48f7bf78ef8f6cb63e15c9d438', 3, "Made by Adventurers", require('../../assets/vanasync/spot03.mp3')),
  spot('405b2d54e8bb280296731017390aadb7', 4, "NOX Has the Next Track", require('../../assets/vanasync/spot04.mp3')),
  spot('731832b1ce4618b2292e8dbe06b823c6', 5, 'A Skill Issue', require('../../assets/vanasync/spot05.mp3')),
  spot('6cd14eab6913abdef7fdf212859a4862', 6, 'Identity Crisis', require('../../assets/vanasync/spot06.mp3')),
  spot('4b5cc36b4db93039b791180db39c84bf', 7, 'The Bastokan Economy', require('../../assets/vanasync/spot07.mp3')),
  spot('13039e243a8c1b334edc083bfe2859ba', 8, 'Offline, Together.', require('../../assets/vanasync/spot08.mp3')),
];
export const catalog = [...songs, ...episodes, ...spots];

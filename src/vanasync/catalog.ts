import { gilded } from './gilded';

export type Track = {
  id: string; title: string; artist: string; album: string; no: number; albumId: string;
  role: 'song' | 'episode' | 'spot'; source: any; art: any; radio: boolean;
  act?: string; actName?: string; aliases?: string[]; bonus?: boolean; version?: string;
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
// No saved preference names an album (session.ts keeps song ids only), so the app has nothing to move over.
// (2026-12-22) One album. From track 05 the artist is spelled NØX; NOX (01-04) is the same artist.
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
  { no: 3, id: '9167618fa4e4e8b21f7402c52dc4785d', aliases: ["J-NULL", "jnull", "Link Heart"], title: 'LINK//HEART',
    source: require('../../assets/vanasync/A006/03.mp3') },
  { no: 4, id: 'bc73b7568819cd4a5724d552c0a8d8ce', aliases: ["J-NULL", "jnull", "The Road We Walked Together"], title: '君と歩いた道 (The Road We Walked Together)',
    source: require('../../assets/vanasync/A006/04.mp3') },
  { no: 5, id: '3b50b306462fdf3ce701f9d8dc874a49', aliases: ["J-NULL", "jnull", "CHASE THE WIND", "NOX"], title: '風を追いかけて (CHASE THE WIND!)', artist: 'NØX',
    source: require('../../assets/vanasync/A006/05.mp3') },
  { no: 6, id: 'e7120f7cf29ab3810cfafacf41eaf9a3', aliases: ["J-NULL", "jnull", "クリスタルライン", "NOX"], title: 'CRYSTAL LINE', artist: 'NØX',
    source: require('../../assets/vanasync/A006/06.mp3') },
  { no: 7, id: 'c4d64554ffeec24a1e3c85af55a2532f', aliases: ["J-NULL", "jnull", "虚ろな鏡", "NOX"], title: 'EMPTY MIRROR', artist: 'NØX',
    source: require('../../assets/vanasync/A006/07.mp3') },
  { no: 8, id: '433a89f3698067c89bf33972f50b4326', aliases: ["J-NULL", "jnull", "EVERLIGHT", "Everlight", "NOX"], title: '灯火 (EVERLIGHT)', artist: 'NØX',
    source: require('../../assets/vanasync/A006/08.mp3') },
].map(t => ({ artist: 'NOX', ...t, art: cover, album, albumId: 'A005', role: 'song', radio: true, aliases: [...(t.aliases || []), 'NØX'] }));
const empire: Track[] = gilded.map(t => ({ ...t, role: 'song', aliases: ['jnull'] }));

// Each source must be a literal require for Metro to package offline media.
// Swap only the cover of a release when a new sleeve is supplied.
// (2026-12-25, J and NØX's VANA AFTER HOURS handoff) ownArt: a picture of the song's own, shown while that song
// plays (the player's Cover is keyed by the song, so it changes with every song). The shelf, the album's page and
// every other song show the album's cover. Named in the song's row, by its id; never found by a title.
type Song = Pick<Track,'id'|'title'|'no'|'source'|'artist'|'aliases'|'version'|'bonus'|'sourceId'> & { ownArt?: Track['art'] };
function release(albumId: string, album: string, art: Track['art'], rows: Song[], radio = true) {
  const tracks: Track[] = rows.map(({ ownArt, ...t }) => ({ ...t, albumId, album, art: ownArt ?? art, role: 'song', radio }));
  // the album's own entry always shows the album's cover, whatever its first song shows
  const first = tracks[0].art === art ? tracks[0] : { ...tracks[0], art };
  const info = albumId === 'L001' ? { ...first, artist: 'Various artists' } : first;
  return { info, tracks };
}
// (2026-12-23) The game's own music (Melodies of Forever): the PC player's recordings under the same ids.
// Collections to browse and play. Never in Radio: a cover does not make a track a Radio song.
const gameplay = (albumId: string, album: string, art: Track['art'], rows: Song[]) => release(albumId, album, art, rows, false);

// Preserve the two original choices and listening history. New albums keep their own track order.
export const albums = [
  { info: empire[0], tracks: empire },
  { info: { ...nox[0], art: cover, artist: 'NØX' }, tracks: nox },
  release('A001', "Resonance of Vana'diel", require('../../assets/vanasync/A001/cover.webp'), [
    { no: 1, id: "08956e3bb33d4af5fd4d0236f78c1e17", title: "A World Unwritten", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/01.mp3') },
    { no: 2, id: "90eea983b5b6b3c81e45f8f3feaecbbe", title: "The Weight of a Crown", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/02.mp3') },
    { no: 3, id: "a886a5ff25343d26d5e4e796f178e4bd", title: "Roots", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/03.mp3') },
    { no: 4, id: "2b269486c1328a47e83306854a7ff6b8", title: "Built, Not Born", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/04.mp3') },
    { no: 5, id: "d6f1012736fa06a0bb8f204895cb08c5", title: "Against the Grain", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/05.mp3') },
    { no: 6, id: "0b39106d316bd6123a50c7a1ab24f145", title: "Wonder", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/06.mp3') },
    { no: 7, id: "896acc942bdd10bcc1691a20fa00be33", title: "No Wrong Notes", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/07.mp3') },
    { no: 8, id: "e0d96a3544715624f957c245a4affa47", title: "Somewhere to Belong", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/08.mp3') },
    { no: 9, id: "6b8bd45b4a179140f20acfd831befc31", title: "The Space Between", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/09.mp3') },
    { no: 10, id: "ca1d11bb977d26c7451608f5378ffc0f", title: "Common Ground", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/10.mp3') },
    { no: 11, id: "3e5a50fbcdc43bf56f3f156e77cbc804", title: "Resonance", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A001/11.mp3') },
    { no: 12, id: "95633ad87e248fb2128eb0aea21cd6bb", title: "XP FARMING (Limit Break)", artist: "J-NULL × NOX", bonus: true,
      source: require('../../assets/vanasync/A001/12.mp3') },
  ]),
  release('A002', "Straight Outta Vana'diel", require('../../assets/vanasync/A002/cover.webp'), [
    { no: 1, id: "e3f3d0941f526aa4f133afc727cfa922", title: "Straight Outta Vana’diel", artist: "J-NULL × NOX", aliases: ["Straight Outta Jeuno", "VSR 01 — Straight Outta Jeuno"],
      source: require('../../assets/vanasync/A002/01.mp3') },
    { no: 2, id: "b91dacdbc75a9f1bad2a27d13496cd3f", title: "Chocobo Drift", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/02.mp3') },
    { no: 3, id: "d10454e0e2f66709be062f0f9c1d3b29", title: "No Gil, No Problem", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/03.mp3') },
    { no: 4, id: "fb45d47172ab876e610aa839d0f628ed", title: "Moogle Frequency", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/04.mp3') },
    { no: 5, id: "349459b1f54437b3e0f546a90719754b", title: "Aggro Magnet", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/05.mp3') },
    { no: 6, id: "4c93cd96b4d0baa71999a507eabd9223", title: "Home Point Hijack", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/06.mp3') },
    { no: 7, id: "001cc7d9978f887fb7dee0e661c7ad97", title: "Too Cool to Warp", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/07.mp3') },
    { no: 8, id: "6756633a8ac9a8fda508c239bc138051", title: "Linkshell After Dark", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/08.mp3') },
    { no: 9, id: "a8130989cb4589d05919881431e6e69f", title: "Ballista Bounce", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/09.mp3') },
    { no: 10, id: "b2928dd2e0b17496035607263da8b194", title: "Don’t Touch That Dial", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/A002/10.mp3') },
  ]),
  release('A003', "Chains of Creation", require('../../assets/vanasync/A003/cover.webp'), [
    { no: 1, id: "ce91505732fbf4e4c694b5f4c819bf4a", title: "Faded Memories", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/01.mp3') },
    { no: 2, id: "4f0939643d9fb0c260b532e9368d8a11", title: "The Lost City", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/02.mp3') },
    { no: 3, id: "13ad01fb1d0e715b38087a0e9c0082d2", title: "Empty Salvation", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/03.mp3') },
    { no: 4, id: "ea48d61fb8a15629c695c37bc0a01b97", title: "Divine Error", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/04.mp3') },
    { no: 5, id: "06d015e5f0e58235469b6de7bae246a1", title: "Three Paths", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/05.mp3') },
    { no: 6, id: "a31904785b4cc15c482a952a531f5cb9", title: "The Last Verse", artist: "DISSØNANCE", aliases: ["jnull"], version: "V3",
      source: require('../../assets/vanasync/A003/06.mp3') },
    { no: 7, id: "b353edb0e1785ea3fa37d93a0d9087dd", title: "Chains of Creation", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/07.mp3') },
    { no: 8, id: "ff4de6d86ed973212cdcde11951107a2", title: "Silence", artist: "DISSØNANCE", aliases: ["jnull"],
      source: require('../../assets/vanasync/A003/08.mp3') },
  ]),
  // (2026-12-23) Seasonal launcher songs live in Holiday Specials. (2026-12-24) Its id is A006, and the old
  // Launcher Themes album is retired: ordinary launcher songs are the Launcher Collection's (L001).
  // A Starlight to Remember keeps its id and its file, which is still A004/01.mp3 (see the top of this file).
  release('A006', "Holiday Specials", require('../../assets/vanasync/A006/cover.webp'), [
    { no: 1, id: "e50fabfc73c43daa5fd49030cb49f165", title: "A Starlight to Remember", artist: "J-NULL × NOX", aliases: ["jnull", "Starlight", "Launcher Themes"],
      source: require('../../assets/vanasync/A004/01.mp3') },
  ]),
  // (2026-12-25, J and NØX's VANA AFTER HOURS final album handoff) Vana After Hours, album A007: 14 songs under the PC
  // player's ids (each is its audio's sha256). The audio is in assets/vanasync/A007/. All 14 are Radio songs.
  // ROOTS (14) shows its own picture while it plays; the album and the other 13 show the album's cover.
  // The PC player also offers 02, 03 and 04 as Game Sync themes; the app has no game triggers, so here they are songs.
  release('A007', "Vana After Hours", require('../../assets/vanasync/A007/cover.webp'), [
    { no: 1, id: "4a21965dcf1ca239ad77fda25ee0e964", title: "Across the Distance (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/01.mp3') },
    { no: 2, id: "94a5cbc975a77dfde2a15f8d9230583b", title: "Beyond the Next Hill (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/02.mp3') },
    { no: 3, id: "a6f8ad4b70a8d02188ab5bdf00df7d68", title: "Just One More Cast (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/03.mp3') },
    { no: 4, id: "b4af954373a9a81048d13cb0d5d88f30", title: "Plume de Chocobo (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/04.mp3') },
    { no: 5, id: "a1c6be6c1e8b720c329f7fbf458e5dfa", title: "Dolph-In (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/05.mp3') },
    { no: 6, id: "9044990c521c8423cbde91f6bd154bc6", title: "HELLO, FOREVER! (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/06.mp3') },
    { no: 7, id: "ceaa3fc96a9aad3f7b99913d3b962466", title: "LINK//HEART (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/07.mp3') },
    { no: 8, id: "8b4cdeeef286fa93b1afa09bf6ee9e96", title: "君と歩いた道 (The Road We Walked Together) (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/08.mp3') },
    { no: 9, id: "502a6075734ffb2a05b0c08958812702", title: "Loaded Dice (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/09.mp3') },
    { no: 10, id: "9dc2bb19be0b35d7d1bd7f200412247b", title: "A Different Tomorrow (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/10.mp3') },
    { no: 11, id: "4feac13299337b562038de54ba97f811", title: "Beyond the Gold (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/11.mp3') },
    { no: 12, id: "4245628ed3ddbdfe670c42cc2dc61e64", title: "EMPTY MIRROR (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/12.mp3') },
    { no: 13, id: "8d7c039b92a4ec98e78d50bd92cc908d", title: "灯火 (EVERLIGHT) (VANA AFTER HOURS)", artist: "NØX", aliases: ["jnull", "NOX"],
      source: require('../../assets/vanasync/A007/13.mp3') },
    { no: 14, id: "ee1fc0bc282b12c3ab856c543003e59b", title: "ROOTS (VANA AFTER HOURS)", artist: "JØ × NØX", aliases: ["jnull", "NOX", "JØ × NØX — Roots (VANA AFTER HOURS) [Duo Voice Edit]"],
      ownArt: require('../../assets/vanasync/A007/ee1fc0bc282b12c3ab856c543003e59b.webp'),
      source: require('../../assets/vanasync/A007/14.mp3') },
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
    { no: 5, id: "553b6f350ef4951514cd18410884b7a6", title: "Plume de Chocobo (Les Ailes de l’Envol) (Launcher Version)", artist: "JØ and Nox", sourceId: "plume_de_chocobo",
      source: require('../../assets/vanasync/L001/05.mp3') },
    { no: 6, id: "9a55df35c1867bf277f4c8278c7d9a37", title: "TOMORROW.EXE (Launcher Version)", artist: "JØ and Nox", sourceId: "tomorrow_exe",
      source: require('../../assets/vanasync/L001/06.mp3') },
    { no: 7, id: "b4938eca95250d2d9408f8a2562b2a4c", title: "Eternal Vows (Launcher Version)", artist: "Hurami", sourceId: "vows_eternal_vows",
      source: require('../../assets/vanasync/L001/07.mp3') },
    { no: 8, id: "7bba20d31c11bdc3336fc5e8d4fb6a3d", title: "From This Day, Together (Launcher Version)", artist: "JØ", sourceId: "vows_from_this_day_together",
      source: require('../../assets/vanasync/L001/08.mp3') },
    { no: 9, id: "fad100beed09611703d7e2bfc0d88bef", title: "Chocobo Drift (Instrumental Remix) (Launcher Version)", artist: "J-NULL × NOX", sourceId: "vsr_chocobo_drift_instrumental_remix",
      source: require('../../assets/vanasync/L001/09.mp3') },
    { no: 10, id: "d1d05b8f038d457ad0d6198ca2645ad0", title: "Windurst Theme (Launcher Version)", artist: "Kaza", sourceId: "windurst_theme",
      source: require('../../assets/vanasync/L001/10.mp3') },
    { no: 11, id: "b6598105b0511ef197476842fd40f103", title: "Xifo Theme (Launcher Version)", artist: "JØ", sourceId: "xifo_theme",
      source: require('../../assets/vanasync/L001/11.mp3') },
  ]),
  gameplay('G001', "Melodies of Forever — Battle Themes", require('../../assets/vanasync/G001/cover.webp'), [
    { no: 1, id: "78d5829eb5edc85aaea418f897e9e4bc", title: "Against the Odds (Solo)", artist: "J-NULL × NOX", aliases: ["Against the Odds (Solo Battle Theme)"],
      source: require('../../assets/vanasync/G001/01.mp3') },
    { no: 2, id: "371d6059e3fd4ac4601d02feede4d9c2", title: "Beyond the Veil (Party)", artist: "J-NULL × NOX", aliases: ["Beyond the Veil (Party Battle Theme)"],
      source: require('../../assets/vanasync/G001/02.mp3') },
    { no: 3, id: "2b914a51e1d9fdf0cc804fe65ac950c7", title: "The March of Many (Alliance)", artist: "J-NULL × NOX", aliases: ["The March of Many (Alliance Battle Theme)"],
      source: require('../../assets/vanasync/G001/03.mp3') },
    { no: 4, id: "9c66b7937662c2ab3decdd756805756d", title: "Choose to Fight (Special Battle Theme XIFO Exclusive)", artist: "J-NULL & NOX",
      source: require('../../assets/vanasync/G001/04.mp3') },
    { no: 5, id: "27adee817a1e00eba5b248e5a1c6242b", title: "One Blade Drawn (Solo)", artist: "J-NULL × NOX", aliases: ["One Blade Drawn"],
      source: require('../../assets/vanasync/G001/05.mp3') },
    { no: 6, id: "b6e9cf99832a513f32ff353a5d7e14a7", title: "Crossing Blades (Party)", artist: "J-NULL × NOX", aliases: ["Crossing Blades"],
      source: require('../../assets/vanasync/G001/06.mp3') },
    { no: 7, id: "06f2995e3808ac30cbbc46757c9d9bec", title: "All Banners Rise (Alliance)", artist: "J-NULL × NOX", aliases: ["All Banners Rise"],
      source: require('../../assets/vanasync/G001/07.mp3') },
    { no: 8, id: "a3697f7726a0919474469e73a9426d5e", title: "Unbroken Resolve (Solo)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/08.mp3') },
    { no: 9, id: "a79ec70674c12e87d24499518b48975d", title: "Bound by Valor (Party)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/09.mp3') },
    { no: 10, id: "6aa26e5855351065c078e6670451d907", title: "When Legends Collide (Alliance)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/10.mp3') },
    { no: 11, id: "c94e4b1bd4dd711d8e9f0dba5a767e92", title: "Paradigm of Heroes (Solo)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/11.mp3') },
    { no: 12, id: "b0116d1e6e030ea54c16dd37ebe1312c", title: "Silver Horizon (Party)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/12.mp3') },
    { no: 13, id: "945a76782a8cef38a3a4c6ddb9073d16", title: "Beyond the Firmament (Alliance)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/13.mp3') },
    { no: 14, id: "8814366efabd74286d13a6acd454d5aa", title: "Right on Cue (Solo)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/14.mp3') },
    { no: 15, id: "fd8bf63f04afcf0de1d227414d39930c", title: "In Perfect Sync (Party)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/15.mp3') },
    { no: 16, id: "70398fae1f1d0d8f1b8b028140676a57", title: "The Final Gambit (Alliance)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/16.mp3') },
    { no: 17, id: "274a2e6c19d187180d1f90d1bcac8906", title: "The Second Experiment (Solo)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/17.mp3') },
    { no: 18, id: "10646fb0b84a20ff58bb82a69c3f74b2", title: "The Third Experiment (Party)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/18.mp3') },
    { no: 19, id: "725d73fa95b2a5cd9445c26376556032", title: "The Fourth Experiment (Alliance)", artist: "J-NULL × NOX",
      source: require('../../assets/vanasync/G001/19.mp3') },
  ]),
  gameplay('G002', "Melodies of Forever — Fishing", require('../../assets/vanasync/G002/cover.webp'), [
    { no: 1, id: "637919e33cab000692ebb548c65e41d2", title: "Just One More Cast (Fishing Theme)", artist: "J-NULL & NOX",
      source: require('../../assets/vanasync/G002/01.mp3') },
  ]),
  gameplay('G003', "Melodies of Forever — Ventures", require('../../assets/vanasync/G003/cover.webp'), [
    { no: 1, id: "8996907e7d6ce42800f52a109524551c", title: "Beyond the Next Hill (Venture Theme)", artist: "J-NULL & NOX",
      source: require('../../assets/vanasync/G003/01.mp3') },
  ]),
  gameplay('G004', "Melodies of Forever — Mog Houses", require('../../assets/vanasync/G004/cover.webp'), [
    { no: 1, id: "f98c00e87087de1a538dab2f68df7044", title: "A Place to Call Home (Mog House Theme)", artist: "J-NULL & NOX",
      source: require('../../assets/vanasync/G004/01.mp3') },
  ]),
  gameplay('G005', "Melodies of Forever — Mounts", require('../../assets/vanasync/G005/cover.webp'), [
    { no: 1, id: "a81fc81a119fc68167cbd5a902bdd059", title: "Plume de Chocobo (Les Ailes de l’Envol) (Mount Theme)", artist: "J-NULL & NOX", aliases: ["Plume de Chocobo (Ailes du vol)", "JØ × NOX — Plume de Chocobo (Ailes du vol)"],
      // The same recording as the Launcher Collection's Plume de Chocobo: one packaged file, two entries.
      source: require('../../assets/vanasync/L001/05.mp3') },
    { no: 2, id: "f6cd2a40ef24480b49617cb31cdc9cef", title: "Plume de Chocobo (Mount Theme)", artist: "J-NULL & NOX",
      source: require('../../assets/vanasync/G005/02.mp3') },
  ]),
];
export const songs = albums.flatMap(a => a.tracks);
export const episodes: Track[] = [{
  id: 'e76ddb1ca5853b7706ed640cdac7eb7d', title: 'OUT OF SYNC — EP. 01: Different Minds, Shared Melodies (v2.0 — Between the Notes)',
  artist: 'jnull', album: 'Out of Sync podcast', no: 1, albumId: 'out-of-sync', role: 'episode',
  source: require('../../assets/vanasync/episode01.mp3'), art: require('../../assets/vanasync/P001/cover.webp'), radio: false,
}];
const promoCover = require('../../assets/vanasync/G006/cover.webp');
function spot(id: string, no: number, title: string, source: any): Track {
  return { id, no, title, source, artist: 'J-NULL & NOX', album: 'Station promos', albumId: 'spots',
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

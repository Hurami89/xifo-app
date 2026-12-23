import { gilded } from './gilded';

export type Track = {
  id: string; title: string; artist: string; album: string; no: number; albumId: string;
  role: 'song' | 'episode' | 'spot'; source: any; art: any; radio: boolean;
  act?: string; actName?: string; aliases?: string[]; bonus?: boolean; version?: string;
  // L001 keeps a stable source identity across a replacement of the same recording.
  sourceId?: string;
};

// (2026-12-22) One album, A006. From track 05 the artist is spelled NØX; NOX (01-04) is the same artist.
const album = 'また、ヴァナ・ディールで。｜See You Again in Vana’diel';
const cover = require('../../assets/vanasync/A006/cover.png');
const nox: Track[] = [
  { no: 1, id: '2a387f0e825feff9fa43374e7c6fa514', aliases: ["J-NULL", "jnull", "THANK YOU VANA'DIEL!"], title: 'HELLO, FOREVER!',
    art: require('../../assets/vanasync/A006/01.webp'), source: require('../../assets/vanasync/A006/01.mp3') },
  { no: 2, id: 'c38a4ec23c0965419e338d2236a95521', aliases: ["J-NULL", "jnull"], title: 'おはよう、世界！ (Good Morning, World!)',
    art: require('../../assets/vanasync/A006/02.png'), source: require('../../assets/vanasync/A006/02.mp3') },
  { no: 3, id: '9167618fa4e4e8b21f7402c52dc4785d', aliases: ["J-NULL", "jnull", "Link Heart"], title: 'LINK//HEART',
    art: cover, source: require('../../assets/vanasync/A006/03.mp3') },
  { no: 4, id: 'bc73b7568819cd4a5724d552c0a8d8ce', aliases: ["J-NULL", "jnull", "The Road We Walked Together"], title: '君と歩いた道 (The Road We Walked Together)',
    art: cover, source: require('../../assets/vanasync/A006/04.mp3') },
  { no: 5, id: '3b50b306462fdf3ce701f9d8dc874a49', aliases: ["J-NULL", "jnull", "CHASE THE WIND", "NOX"], title: '風を追いかけて (CHASE THE WIND!)', artist: 'NØX',
    art: require('../../assets/vanasync/A006/05.png'), source: require('../../assets/vanasync/A006/05.mp3') },
  { no: 6, id: 'e7120f7cf29ab3810cfafacf41eaf9a3', aliases: ["J-NULL", "jnull", "クリスタルライン", "NOX"], title: 'CRYSTAL LINE', artist: 'NØX',
    art: require('../../assets/vanasync/A006/06.png'), source: require('../../assets/vanasync/A006/06.mp3') },
].map(t => ({ artist: 'NOX', ...t, album, albumId: 'A006', role: 'song', radio: true, aliases: [...(t.aliases || []), 'NØX'] }));
const empire: Track[] = gilded.map(t => ({ ...t, role: 'song', aliases: ['jnull'] }));

// Each source must be a literal require for Metro to package offline media.
// Swap only the cover of a release when a new sleeve is supplied.
type Song = Pick<Track,'id'|'title'|'no'|'source'|'artist'|'aliases'|'version'|'bonus'|'sourceId'>;
function release(albumId: string, album: string, art: Track['art'], rows: Song[]) {
  const tracks: Track[] = rows.map(t => ({ ...t, albumId, album, art, role: 'song', radio: true }));
  const info = albumId === 'L001' ? { ...tracks[0], artist: 'Various artists' } : tracks[0];
  return { info, tracks };
}

// Preserve the two original choices and listening history. New albums keep their own track order.
export const albums = [
  { info: empire[0], tracks: empire },
  { info: { ...nox[0], art: cover, artist: 'NØX' }, tracks: nox },
  release('A001', "Resonance of Vana'diel", require('../../assets/vanasync/A001/cover.jpg'), [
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
  release('A002', "Straight Outta Vana'diel", require('../../assets/vanasync/A002/cover.jpg'), [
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
  release('A003', "Chains of Creation", require('../../assets/vanasync/A003/cover.jpg'), [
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
  release('A004', "Launcher Themes", require('../../assets/vanasync/A004/cover.jpg'), [
    { no: 1, id: "e50fabfc73c43daa5fd49030cb49f165", title: "A Starlight to Remember", artist: "J-NULL × NOX", aliases: ["jnull", "Starlight"],
      source: require('../../assets/vanasync/A004/01.mp3') },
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
];
export const songs = albums.flatMap(a => a.tracks);
export const episodes: Track[] = [{
  id: 'e76ddb1ca5853b7706ed640cdac7eb7d', title: 'OUT OF SYNC — EP. 01: Different Minds, Shared Melodies (v2.0 — Between the Notes)',
  artist: 'jnull', album: 'Out of Sync podcast', no: 1, albumId: 'out-of-sync', role: 'episode',
  source: require('../../assets/vanasync/episode01.mp3'), art: require('../../assets/vanasync/episode01.jpg'), radio: false,
}];
function spot(id: string, no: number, title: string, source: any): Track {
  return { id, no, title, source, artist: 'J-NULL & NOX', album: 'Station promos', albumId: 'spots',
    role: 'spot', radio: false, art: null };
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

import { gilded } from './gilded';

export type Track = {
  id: string; title: string; artist: string; album: string; no: number; albumId: string;
  role: 'song' | 'episode' | 'spot'; source: any; art: any; radio: boolean;
  act?: string; actName?: string;
};

const album = 'また、ヴァナ・ディールで。｜See You Again in Vana’diel – NOX【FFXI Forever Offline】';
const cover = require('../../assets/vanasync/A006/cover.png');
const nox: Track[] = [
  { no: 1, id: '2a387f0e825feff9fa43374e7c6fa514', title: 'HELLO, FOREVER!',
    art: require('../../assets/vanasync/A006/01.webp'), source: require('../../assets/vanasync/A006/01.mp3') },
  { no: 2, id: 'c38a4ec23c0965419e338d2236a95521', title: 'おはよう、世界！ (Good Morning, World!)',
    art: require('../../assets/vanasync/A006/02.png'), source: require('../../assets/vanasync/A006/02.mp3') },
  { no: 3, id: '9167618fa4e4e8b21f7402c52dc4785d', title: 'LINK//HEART',
    art: cover, source: require('../../assets/vanasync/A006/03.mp3') },
].map(t => ({ ...t, album, albumId: 'A006', artist: 'NOX', role: 'song', radio: true }));
const empire: Track[] = gilded.map(t => ({ ...t, role: 'song' }));
export const albums = [
  { info: empire[0], tracks: empire },
  { info: { ...nox[0], art: cover }, tracks: nox },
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
  spot('731832b1ce4618b2292e8dbe06b823c6', 5, 'A Skill Issue', require('../../assets/vanasync/spot05.mp3')),
  spot('6cd14eab6913abdef7fdf212859a4862', 6, 'Identity Crisis', require('../../assets/vanasync/spot06.mp3')),
  spot('4b5cc36b4db93039b791180db39c84bf', 7, 'The Bastokan Economy', require('../../assets/vanasync/spot07.mp3')),
  spot('13039e243a8c1b334edc083bfe2859ba', 8, 'Offline, Together.', require('../../assets/vanasync/spot08.mp3')),
];
export const catalog = [...songs, ...episodes, ...spots];

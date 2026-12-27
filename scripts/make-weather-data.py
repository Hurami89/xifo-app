"""Vana'diel weather for the app's Weather screen (Mog Weather Network).

Usage:  python scripts/make-weather-data.py <server folder>      (e.g. C:\\ffxi-local\\server)
        python scripts/make-weather-data.py <server folder> --check    (only checks the maths against retail values)
Reads   <server>/data/weather.yaml, data/enums/zone.yaml and each zone's data/zones/<zone>/zone.yaml,
and writes src/weather/data.ts. Needs PyYAML (pip install pyyaml).

How the server picks the weather since December 2026 (Phoenix a56d69e5, LandSandBoat; src/map/weather/stream.cpp and
schedule.cpp): the way retail does it. Nothing is rolled while you play. Every group of zones (a "pool") has a fixed
list of weather changes for a cycle of 2160 Vana'diel days, and the cycle repeats:
- one stream of random numbers, the same on every server: std::mt19937, started the way the 1999 Mersenne Twister was
  (seed 4357). Roll i takes numbers 3i, 3i+1 and 3i+2: for the weather, for how long it lasts, and for its fade;
- a pool has its own first roll, its first weather, and for each weather a table of weights by day of the year (rows)
  and time of day (columns), how long it lasts (base + number % span, in Vana'diel minutes) and, for some, the
  weathers it may follow;
- a roll blends the four table values around its minute, drops weathers under 10/256 of the total and those that may
  not follow the last one, and picks by number % 100000;
- a Vana'diel minute of this clock is 2.4f seconds (5033165/2097152 s), a little longer than 2.4 s.
So a forecast is exact: src/weather/engine.ts runs the same steps. To keep the app from drawing more than a million
random numbers at its start, this script saves the stream's state at each pool's first roll.
The zones below are the era's outdoor areas and towns, one per place a player would ask about."""
import base64
import hashlib
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..'))
CYCLE_MINUTES = 2160 * 1440
EPOCH_MS = 1009810800 * 1000
WEATHERS = ['none', 'sunshine', 'clouds', 'fog', 'hot_spell', 'heat_wave', 'rain', 'squall', 'dust_storm', 'sand_storm', 'wind',
            'gales', 'snow', 'blizzards', 'thunder', 'thunderstorms', 'auroras', 'stellar_glare', 'gloom', 'darkness']
WX_ID = {n: i for i, n in enumerate(WEATHERS)}
M32 = 0xFFFFFFFF

# id, name, area, town?
ZONES = [
    (230, "San d'Oria", 'San d\'Oria', 1), (100, 'West Ronfaure', 'San d\'Oria', 0), (101, 'East Ronfaure', 'San d\'Oria', 0),
    (102, 'La Theine Plateau', 'San d\'Oria', 0), (103, 'Valkurm Dunes', 'San d\'Oria', 0), (104, 'Jugner Forest', 'San d\'Oria', 0),
    (149, 'Davoi', 'San d\'Oria', 0), (105, 'Batallia Downs', 'Northlands', 0), (111, 'Beaucedine Glacier', 'Northlands', 0),
    (112, 'Xarcabard', 'Northlands', 0), (5, 'Uleguerand Range', 'Northlands', 0), (126, 'Qufim Island', 'Northlands', 0),
    (127, "Behemoth's Dominion", 'Northlands', 0),
    (235, 'Bastok', 'Bastok', 1), (106, 'North Gustaberg', 'Bastok', 0), (107, 'South Gustaberg', 'Bastok', 0),
    (108, 'Konschtat Highlands', 'Bastok', 0), (109, 'Pashhow Marshlands', 'Bastok', 0), (110, 'Rolanberry Fields', 'Bastok', 0),
    (147, 'Beadeaux', 'Bastok', 0),
    (247, 'Rabao', 'Kuzotz', 1), (114, 'Eastern Altepa Desert', 'Kuzotz', 0), (125, 'Western Altepa Desert', 'Kuzotz', 0),
    (113, 'Cape Teriggan', 'Kuzotz', 0), (128, 'Valley of Sorrows', 'Kuzotz', 0),
    (238, 'Windurst', 'Windurst', 1), (115, 'West Sarutabaruta', 'Windurst', 0), (116, 'East Sarutabaruta', 'Windurst', 0),
    (117, 'Tahrongi Canyon', 'Windurst', 0), (118, 'Buburimu Peninsula', 'Windurst', 0), (119, 'Meriphataud Mountains', 'Windurst', 0),
    (120, 'Sauromugue Champaign', 'Windurst', 0), (151, 'Castle Oztroja', 'Windurst', 0), (249, 'Mhaura', 'Windurst', 1),
    (245, 'Jeuno', 'Jeuno', 1), (121, "The Sanctuary of Zi'Tah", 'Jeuno', 0), (122, "Ro'Maeve", 'Jeuno', 0),
    (130, "Ru'Aun Gardens", 'Jeuno', 0),
    (250, 'Kazham', 'Elshimo', 1), (123, 'Yuhtunga Jungle', 'Elshimo', 0), (124, 'Yhoator Jungle', 'Elshimo', 0),
    (252, 'Norg', 'Elshimo', 1), (248, 'Selbina', 'San d\'Oria', 1),
    (26, 'Tavnazian Safehold', 'Tavnazia', 1), (24, 'Lufaise Meadows', 'Tavnazia', 0), (25, 'Misareaux Coast', 'Tavnazia', 0),
    (7, 'Attohwa Chasm', 'Tavnazia', 0), (2, "Carpenters' Landing", 'Tavnazia', 0), (4, 'Bibiki Bay', 'Tavnazia', 0),
    (50, 'Aht Urhgan Whitegate', 'Aht Urhgan', 1), (51, 'Wajaom Woodlands', 'Aht Urhgan', 0), (52, 'Bhaflau Thickets', 'Aht Urhgan', 0),
    (61, 'Mount Zhayolm', 'Aht Urhgan', 0), (79, 'Caedarva Mire', 'Aht Urhgan', 0), (54, 'Arrapago Reef', 'Aht Urhgan', 0),
]


class Stream:
    """The server's WeatherStream: mt19937 started the 1999 way from 4357."""

    def __init__(self):
        value, mt = 4357, []
        for _ in range(624):
            high = value & 0xFFFF0000
            value = (69069 * value + 1) & M32
            mt.append(high | (value >> 16))
            value = (69069 * value + 1) & M32
        self.mt, self.at, self.drawn = mt, 624, 0

    def next(self):
        mt = self.mt
        if self.at >= 624:
            for k in range(624):
                y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7FFFFFFF)
                mt[k] = mt[(k + 397) % 624] ^ (y >> 1) ^ (0x9908B0DF if y & 1 else 0)
            self.at = 0
        y = mt[self.at]
        self.at += 1
        self.drawn += 1
        y ^= y >> 11
        y ^= (y << 7) & 0x9D2C5680
        y ^= (y << 15) & 0xEFC60000
        y ^= y >> 18
        return y & M32

    def skip_to_roll(self, index):
        assert self.drawn <= index * 3, 'the pools must be taken in the order of their first roll'
        while self.drawn < index * 3:
            self.next()

    def state(self):
        """624 words and the place in them, as the app reads it"""
        return struct.pack('<624IH', *self.mt, self.at)

    def copy(self):
        other = Stream.__new__(Stream)
        other.mt, other.at, other.drawn = list(self.mt), self.at, self.drawn
        return other


def load_pools(server):
    import yaml
    with open(os.path.join(server, 'data', 'weather.yaml'), encoding='utf-8') as f:
        doc = yaml.load(f, Loader=getattr(yaml, 'CSafeLoader', yaml.SafeLoader))
    pools = {}
    for name, src in doc['weather'].items():
        ws = []
        for wname, w in src['weathers'].items():
            rows = [w['weights'][k] for k in sorted(w['weights'])]
            after = 0xFFFFFFFF
            if w.get('after'):
                after = 0
                for prev in w['after']:
                    after |= 1 << WX_ID[prev]
            ws.append({'id': WX_ID[wname], 'dur': (w['duration']['base'], w['duration']['span']),
                       'fade': (w['fade']['base'], w['fade']['span']), 'after': after,
                       'w': [v for row in rows for v in row], 'rows': len(rows), 'cols': len(rows[0])})
        ws.sort(key=lambda x: x['id'])
        assert all(x['rows'] == ws[0]['rows'] and x['cols'] == ws[0]['cols'] for x in ws), name
        assert 360 % ws[0]['rows'] == 0 and 1440 % ws[0]['cols'] == 0, name
        pools[name] = {'name': name, 'start': src['rolls'][0], 'initial': WX_ID[src['initial_weather']],
                       'days': ws[0]['rows'], 'times': ws[0]['cols'], 'weathers': ws}
    return pools


def weights_at(pool, minute):
    def between(position, length, entries):
        spacing = length // entries
        left = position // spacing
        return left, (left + 1) % entries, spacing - position % spacing, position % spacing
    rl, rr, rls, rrs = between(minute // 1440 % 360, 360, pool['days'])
    cl, cr, cls, crs = between(minute % 1440, 1440, pool['times'])
    t, out = pool['times'], []
    for w in pool['weathers']:
        v = w['w']
        out.append((v[rl * t + cl] * cls + v[rl * t + cr] * crs) * rls + (v[rr * t + cl] * cls + v[rr * t + cr] * crs) * rrs)
    return out


def pick_weather(pool, minute, previous, number):
    weights = weights_at(pool, minute)
    total = sum(weights)
    weights = [0 if w * 256 < total * 10 else w for w in weights]
    weights = [w if (pool['weathers'][i]['after'] >> previous) & 1 else 0 for i, w in enumerate(weights)]
    remaining, share, reached = sum(weights), number % 100000, 0
    for i, w in enumerate(weights):
        reached += w
        if share * remaining < reached * 100000:
            return pool['weathers'][i]
    return pool['weathers'][-1]


def roll_cycle(pool, stream):
    """[(start minute, weather, fade)] of every roll of one cycle; the stream must stand at the pool's first roll"""
    rolls = []
    current = next(w for w in pool['weathers'] if w['id'] == pool['initial'])
    minute = 0
    while minute < CYCLE_MINUTES:
        n_weather, n_duration, n_fade = stream.next(), stream.next(), stream.next()
        if minute > 0:
            current = pick_weather(pool, minute, current['id'], n_weather)
        rolls.append((minute, current['id'], current['fade'][0] + n_fade % current['fade'][1]))
        minute += current['dur'][0] + n_duration % current['dur'][1]
    return rolls


def schedule(rolls):
    """What players see: a roll that repeats the weather before it is no change, and the last change never shows."""
    changes = []
    for r in rolls:
        if not changes or changes[-1][1] != r[1]:
            changes.append(r)
    if len(changes) > 1:
        changes.pop()
    return changes


def at(changes, minute):
    lo, hi = 0, len(changes)
    while lo < hi:
        mid = (lo + hi) // 2
        if changes[mid][0] <= minute:
            lo = mid + 1
        else:
            hi = mid
    return changes[lo - 1]


def before(changes, minute):
    start = at(changes, minute)[0]
    return changes[-1] if start == 0 else at(changes, start - 1)


def cycle_minute(ms):
    return ((ms - EPOCH_MS) * 2097152 // (5033165 * 1000)) % CYCLE_MINUTES


def pool_at_start(pools, name):
    stream = Stream()
    stream.skip_to_roll(pools[name]['start'])
    return stream


def check(pools):
    """The values of the server's own tests (src/test/tests/weather_container_tests.cpp), which come from retail."""
    s = Stream()
    assert [s.next() for _ in range(5)] == [2867219139, 1585203162, 3113124129, 2953900839, 2463794868]
    s.skip_to_roll(2093)
    assert [s.next() for _ in range(3)] == [3590887837, 1341669867, 2589196798]
    ron = pools['base_01']
    assert weights_at(ron, 442246) == [50602, 11564, 99824, 135218]
    assert [pick_weather(ron, 442246, 0, n)['id'] for n in (0, 27231, 27232, 99999)] == [0, 0, 3, 3]
    rolls = roll_cycle(ron, pool_at_start(pools, 'base_01'))
    assert rolls[2092][1] == 0 and rolls[2093] == (442246, 3, 28) and rolls[2094][0] == 442246 + 207
    assert [cycle_minute(EPOCH_MS + d) for d in (0, 2400, 2401, -1)] == [0, 0, 1, CYCLE_MINUTES - 1]
    zone_ins = [('base_01', 1790454431188, (1786460, 1, 15), (1786207, 0, 16)),
                ('base_07', 1797629367035, (1665684, 6, 18), (1665592, 14, 21)),
                ('base_18', 1778637986385, (0, 1, 22), (0, 1, 22)),
                ('cop_05', 1796780656579, (1312016, 2, 56), (1311855, 1, 42)),
                ('cop_03', 1793631517141, (3109124, 14, 30), (3109038, 10, 42)),
                ('cop_03', 1793631682595, (0, 18, 22), (3109124, 14, 30)),
                ('toau_06', 1792552492247, (2658930, 6, 27), (2658723, 18, 22)),
                ('wotg_12', 1796421943254, (1162513, 2, 26), (1161842, 12, 7)),
                ('adoulin_04', 1795991721680, (983262, 2, 58), (983143, 8, 28)),
                ('rov_02', 1797813396806, (1742251, 1, 5), (1742160, 0, 7))]
    for name, ms, latest, previous in zone_ins:
        changes = schedule(roll_cycle(pools[name], pool_at_start(pools, name)))
        minute = cycle_minute(ms)
        assert at(changes, minute) == latest and before(changes, minute) == previous, name
    return len(zone_ins)


def zone_pools(server):
    """zone id -> the name of its weather pool"""
    import re
    ids = {}
    for name, zid in re.findall(r'^\s+([a-z0-9_]+):\s+(\d+)\s*$', open(os.path.join(server, 'data', 'enums', 'zone.yaml'), encoding='utf-8').read(), re.M):
        ids[int(zid)] = name
    out = {}
    for zid, folder in ids.items():
        path = os.path.join(server, 'data', 'zones', folder, 'zone.yaml')
        if os.path.exists(path):
            m = re.search(r'^weather:\s*([a-z0-9_]+)\s*$', open(path, encoding='utf-8').read(), re.M)
            if m:
                out[zid] = m.group(1)
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    server = args[0] if args else os.environ.get('XIFO_SERVER', r'C:\ffxi-local\server')
    pools = load_pools(server)
    print('the maths gives the retail values of the server\'s tests (%d zone-ins)' % check(pools))
    if '--check' in sys.argv:
        return
    of_zone = zone_pools(server)
    used = sorted({of_zone[zid] for zid, _, _, _ in ZONES}, key=lambda n: pools[n]['start'])
    stream, states, sums = Stream(), {}, {}
    for name in used:
        stream.skip_to_roll(pools[name]['start'])
        states[name] = stream.state()
        # the whole cycle as this script works it out, for the tests of the app's and the add-on's own maths:
        # sha256 of every change's start minute (uint32, little-endian) followed by every change's weather (one byte each)
        changes = schedule(roll_cycle(pools[name], stream.copy()))
        sums[name] = hashlib.sha256(struct.pack('<%dI' % len(changes), *[c[0] for c in changes])
                                    + bytes(c[1] for c in changes)).hexdigest()[:16]
    index = {name: i for i, name in enumerate(used)}
    dst = os.path.join(APP, 'src', 'weather', 'data.ts')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    b64 = lambda raw: base64.b64encode(raw).decode()
    with open(dst, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Made by scripts/make-weather-data.py from the server\'s data/weather.yaml and zone.yaml files. Do not edit by hand.\n')
        f.write('// POOLS: the weather pools the zones below use. mt: the weather stream at the pool\'s first roll (624 little-endian\n')
        f.write('// uint32 and a uint16 place in them, base64). A weather: its id, how long it lasts (base, span, in Vana\'diel minutes),\n')
        f.write('// after (one bit for each weather it may follow) and w, its weights: days rows of times bytes, base64.\n')
        f.write('// sum: a fingerprint of the pool\'s whole cycle as the script worked it out (tests/weather.test.cjs compares).\n')
        f.write('export type WxPoolWeather = { id: number; dur: number[]; after: number; w: string };\n')
        f.write('export type WxPool = { name: string; initial: number; days: number; times: number; sum: string; mt: string; weathers: WxPoolWeather[] };\n')
        f.write('export const POOLS: WxPool[] = [\n')
        for name in used:
            p = pools[name]
            ws = ', '.join("{ id: %d, dur: [%d, %d], after: %d, w: '%s' }" % (w['id'], w['dur'][0], w['dur'][1], w['after'], b64(bytes(w['w'])))
                           for w in p['weathers'])
            f.write("  { name: '%s', initial: %d, days: %d, times: %d, sum: '%s', mt: '%s', weathers: [%s] },\n"
                    % (name, p['initial'], p['days'], p['times'], sums[name], b64(states[name]), ws))
        f.write('];\n')
        f.write('export type WxZone = { id: number; name: string; area: string; town: boolean; pool: number };\n')
        f.write('export const ZONES: WxZone[] = [\n')
        for zid, name, area, town in ZONES:
            f.write('  { id: %d, name: %s, area: %s, town: %s, pool: %d },\n' % (
                zid, '"%s"' % name, '"%s"' % area, 'true' if town else 'false', index[of_zone[zid]]))
        f.write('];\n')
    print('%d zones, %d pools -> %s (%d KB)' % (len(ZONES), len(used), dst, os.path.getsize(dst) // 1024))


if __name__ == '__main__':
    main()

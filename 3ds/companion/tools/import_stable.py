"""Pack the paired app's idle animation into a tiny, offline 3DS sprite set."""
import argparse
import json
from pathlib import Path
import struct
import zlib


def grid(path, cols, rows):
    # The stable generator writes unpaletted 8-bit RGBA sheets with a constant
    # integer zoom. Decode one sample per original pixel, without Pillow.
    png = path.read_bytes()
    if png[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError(f'Invalid PNG: {path}')
    offset, payload = 8, bytearray()
    while offset < len(png):
        size, kind = struct.unpack_from('>I4s', png, offset)
        part = png[offset+8:offset+8+size]
        offset += size + 12
        if kind == b'IHDR':
            w, h, *fmt = struct.unpack('>IIBBBBB', part)
            if fmt != [8, 6, 0, 0, 0] or w % cols or h % rows or w//cols != h//rows:
                raise ValueError(f'Unexpected RGBA grid: {path}')
        elif kind == b'IDAT':
            payload.extend(part)
        elif kind == b'IEND':
            break
    zoom, pitch = w//cols, 4*w+1
    raw = bytearray(zlib.decompress(payload))
    if not zoom or len(raw) != pitch*h:
        raise ValueError(f'Bad sheet size: {path}')
    for y in range(h):
        start = y*pitch+1
        mode = raw[start-1]
        if mode > 4:
            raise ValueError(f'Bad PNG filter: {path}')
        if mode:
            for pos in range(start, start+pitch-1):
                a = raw[pos-4] if pos-start >= 4 else 0
                b = raw[pos-pitch] if y else 0
                if mode == 4:
                    c = raw[pos-pitch-4] if y and pos-start >= 4 else 0
                    da, db, dc = abs(b-c), abs(a-c), abs(a+b-2*c)
                    predictor = a if da <= db and da <= dc else b if db <= dc else c
                else:
                    predictor = a if mode == 1 else b if mode == 2 else (a+b)//2
                raw[pos] = (raw[pos]+predictor) & 255
        if y % zoom == 0:
            yield [struct.unpack_from('>I', raw, start+4*x)[0] for x in range(0,w,zoom)]


def pack(pixels):
    # High bit set = transparent run, otherwise a run of palette indices.
    result = bytearray()
    i = 0
    while i < len(pixels):
        j = i+1
        while j < min(len(pixels), i+128) and bool(pixels[j]) == bool(pixels[i]):
            j += 1
        result.append((0 if pixels[i] else 128) | (j-i-1))
        if pixels[i]:
            result.extend(pixels[i:j])
        i = j
    return result


def build(app, output):
    motion = json.loads((app/'src/stable/motion.json').read_text(encoding='utf8'))
    frames = motion['clips']['idle']
    names = sorted({name for frame in frames for name, *_ in frame} - {'bird'})
    names.extend(['nest', 'chick', 'adolescent', 'adult', 'traits'])
    lines = ['// Generated from the paired XIFO stable by tools/import_stable.py.',
             '#pragma once', '#include <stdint.h>', 'namespace xifo::stablegrid {',
             'struct Sprite { int w,h; const uint32_t *palette; const uint8_t *data; };',
             'struct Layer { int sheet,index,x,y; };',
             'struct Mark { int index,x,y,stride; };',
             'inline constexpr int fps = %d;' % motion['fps']]
    sheets, poses, offsets = [], [], [0]
    used = 0
    for name in names:
        w, h, cols, rows = motion['sheets'][name][:4]
        image = list(grid(app/'assets/stable'/(name+'.png'), w*cols, h*rows))
        palette = {0:0}
        data, entries = bytearray(), []
        for tile in range(cols*rows):
            x0, y0 = tile%cols*w, tile//cols*h
            values = []
            for row in image[y0:y0+h]:
                for p in row[x0:x0+w]:
                    if p & 255 not in (0,255):
                        raise ValueError(f'Unexpected alpha in {name}')
                    values.append(palette.setdefault(p,len(palette)) if p & 255 else 0)
            if len(palette)>256:
                raise ValueError(f'Too many colors in {name}')
            entries.append('{%d,%d,%sPalette,%sData+%d}' % (w,h,name,name,len(data)))
            data.extend(pack(values))
        used += len(data)+4*len(palette)
        lines.append('inline constexpr uint32_t %sPalette[] = {%s};' %
                     (name, ','.join('0x%06x' % (p>>8) for p in palette)))
        lines.append('inline constexpr uint8_t %sData[] = {' % name)
        for pos in range(0,len(data),48):
            lines.append(','.join(map(str,data[pos:pos+48]))+',')
        lines.extend(['};','inline constexpr Sprite %s[] = {%s};' % (name,','.join(entries))])
        sheets.append(name)
    if used > 280*1024:
        raise ValueError('Stable sprite budget exceeded')
    for layers in frames:
        for key, index, x, y in layers:
            poses.append('{%d,%d,%d,%d}' % (-1 if key=='bird' else names.index(key),index,x,y))
        offsets.append(len(poses))
    lines.append('inline constexpr const Sprite *sheets[] = {%s};' % ','.join(sheets))
    lines.append('inline constexpr int heartSheet = %d;' % names.index('heart'))
    lines.append('inline constexpr int frameCount = %d;' % len(frames))
    lines.append('inline constexpr int offsets[] = {%s};' % ','.join(map(str,offsets)))
    lines.append('inline constexpr Layer layers[] = {')
    lines.extend(','.join(poses[i:i+8])+',' for i in range(0,len(poses),8))
    lines.extend(['};','inline constexpr Mark marks[][3] = {'])
    for pose in motion['traits']['adult']:
        lines.append('{'+','.join('{%d,%d,%d,%d}' % tuple(mark) for mark in pose)+'},')
    lines.extend(['};','} // namespace xifo::stablegrid',''])
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text('\n'.join(lines), encoding='ascii')
    print('Stable sprites and palettes:', used, 'bytes,', len(frames), 'frames')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--app',required=True,type=Path)
    parser.add_argument('--output',required=True,type=Path)
    args = parser.parse_args()
    build(args.app,args.output)

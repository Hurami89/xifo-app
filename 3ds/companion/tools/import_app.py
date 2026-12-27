"""Generate C++ data from XIFO's checked-out app. No network or TS execution."""
import argparse
import ast
import base64
import json
import re
import struct
from pathlib import Path


def pool_changes(pool, cycle):
    """A weather pool's changes over one cycle, [(minute it starts, weather)], as build() in src/weather/engine.ts and the
    server work them out. The console gets the finished list, so it never has to run the random numbers itself."""
    raw = base64.b64decode(pool["mt"], validate=True)
    state, at = list(struct.unpack_from("<624I", raw)), struct.unpack_from("<H", raw, 2496)[0]
    if len(raw) != 2498 or at > 624:
        raise ValueError("Unrecognized weather stream")

    def number():
        nonlocal at
        if at >= 624:
            for k in range(624):
                y = (state[k] & 0x80000000) | (state[(k + 1) % 624] & 0x7fffffff)
                state[k] = state[(k + 397) % 624] ^ (y >> 1) ^ (0x9908b0df if y & 1 else 0)
            at = 0
        y = state[at]
        at += 1
        y ^= y >> 11
        y ^= (y << 7) & 0x9d2c5680
        y ^= (y << 15) & 0xefc60000
        return y ^ (y >> 18)

    weathers, rows, columns = pool["weathers"], pool["days"], pool["times"]
    tables = [base64.b64decode(w["w"], validate=True) for w in weathers]
    if any(len(t) != rows * columns for t in tables) or any(not 0 <= w["id"] < 20 or min(w["dur"]) < 1 for w in weathers):
        raise ValueError("Unrecognized weather pool")
    row_span, column_span = 360 // rows, 1440 // columns

    def pick(minute, previous, value):
        day, time = minute // 1440 % 360, minute % 1440
        r, r_share = divmod(day, row_span)
        c, c_share = divmod(time, column_span)
        r2, c2 = (r + 1) % rows * columns, (c + 1) % columns
        r *= columns
        weights = [(t[r + c] * (column_span - c_share) + t[r + c2] * c_share) * (row_span - r_share) +
                   (t[r2 + c] * (column_span - c_share) + t[r2 + c2] * c_share) * r_share for t in tables]
        total = sum(weights)
        weights = [0 if x * 256 < total * 10 or not (w["after"] >> previous) & 1 else x for x, w in zip(weights, weathers)]
        remaining, share, reached = sum(weights), value % 100000, 0
        for i, x in enumerate(weights):
            reached += x
            if share * remaining < reached * 100000:
                return i
        return len(weathers) - 1

    changes, minute = [], 0
    current = next((i for i, w in enumerate(weathers) if w["id"] == pool["initial"]), 0)
    while minute < cycle * 1440:
        for_weather, for_duration = number(), number()
        number()                                            # the fade's number
        if minute:
            current = pick(minute, weathers[current]["id"], for_weather)
        if not changes or changes[-1][1] != weathers[current]["id"]:
            changes.append((minute, weathers[current]["id"]))
        base, span = weathers[current]["dur"]
        minute += base + for_duration % span
    return changes[:-1] if len(changes) > 1 else changes    # the last change of a cycle never shows


def generate(app, output):
    def read(name):
        return (app / name).read_text(encoding='utf-8-sig')

    version = json.loads(read("package.json"))["version"]
    if not re.fullmatch(r"[0-9A-Za-z.+-]{1,32}", version) or version != json.loads(read("app.json"))["expo"]["version"]:
        raise ValueError("XIFO app versions disagree or are invalid")
    weather = read("src/weather/data.ts")
    engine = read("src/weather/engine.ts")
    armory = read("src/armory.ts")
    if "https://xiforever.com" not in read("src/store.ts") or any(
            marker not in armory for marker in ["'/armory/api'", "'X-Armory-Phone'", "call('/claim'", "call('/me'"]):
        raise ValueError("Review XIFO Armory endpoint changes before shipping")
    lines = ["// Generated from the paired XIFO checkout. Do not edit.",
             "#pragma once", "#include <stdint.h>", "namespace xifo {",
             f'inline constexpr char version[] = "{version}";']
    for name in ("DAY_MS", "CYCLE", "BASE"):
        value = int(re.search(rf"export const {name} = (\d+);", engine)[1])
        if value <= 0 or (name == "DAY_MS" and value % 1440):
            raise ValueError(name)
        lines.append(f"inline constexpr int {name} = {value};")
        if name == "CYCLE":
            cycle = value
    for name, src, size in [("WX_NAME", engine, 20), ("DAYS", engine, 8), ("MOON_NAMES", engine, 8),
                            ("JOBS", armory, 22)]:
        values = ast.literal_eval(re.search(rf"export const {name} = (\[.*?\]);", src, re.S)[1])
        if len(values) != size or not all(isinstance(s, str) and s.isascii() for s in values):
            raise ValueError(name)
        lines.append(f"inline constexpr const char *{name}[] = {{{json.dumps(values)[1:-1]}}};")
    modes = dict((int(k), v) for k, v in re.findall(r"(\d+): '([^']+)'", re.search(
        r"export const MODES: .*? = \{(.*?)\};", armory, re.S)[1]))
    if sorted(modes) != [1, 2, 3, 4, 6] or "'Era+'" not in armory:
        raise ValueError("Review Hardcore mode changes")
    lines.append("inline constexpr const char *modes[] = {" +
                 ", ".join(json.dumps(modes.get(i, "Standard" if i == 0 else "?")) for i in range(7)) + "};")
    # each pool's weather changes: 32 * the minute of the cycle it starts + the weather's id
    raw = re.search(r"export const POOLS: .*? = \[(.*?)\n\];", weather, re.S)[1]
    pools = json.loads("[" + re.sub(r"([{ ])(name|initial|days|times|sum|mt|weathers|id|dur|after|w):", r'\1"\2":',
                                    raw.replace("'", '"')).strip().rstrip(",").replace("},\n  ] }", "}] }") + "]")
    for index, pool in enumerate(pools):
        data = [minute * 32 + wx for minute, wx in pool_changes(pool, cycle)]
        lines.append(f"inline constexpr uint32_t pool{index}[] = {{")
        for offset in range(0, len(data), 32):
            lines.append(",".join(map(str, data[offset:offset + 32])) + ",")
        lines.append("};")
    lines.extend(["struct Pool { const uint32_t *changes; int count; };", "inline constexpr Pool pools[] = {"])
    lines.extend(f"{{pool{i}, int(sizeof pool{i} / sizeof *pool{i})}}," for i in range(len(pools)))
    lines.extend(["};", "struct Zone { int id; const char *name; const char *area; bool town; int pool; };",
                  "inline constexpr Zone zones[] = {"])
    raw = re.search(r'export const ZONES: .*? = \[(.*?)\];', weather, re.S)[1]
    zones = json.loads("[" + re.sub(r'\b(id|name|area|town|pool):', r'"\1":', raw.strip().rstrip(",")) + "]")
    seen = set()
    for z in zones:
        if type(z["id"]) != int or z["id"] in seen or type(z["town"]) != bool or type(z["pool"]) != int or not 0 <= z["pool"] < len(pools):
            raise ValueError(z)
        seen.add(z["id"])
        lines.append("{" + ", ".join(json.dumps(z[k]) for k in ("id", "name", "area", "town", "pool")) + "},")
    if not zones:
        raise ValueError("Missing zones")
    lines.extend(["};", f"inline constexpr int zoneCount = {len(zones)};", "}"])
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_bytes(("\n".join(lines) + "\n").encode("utf-8"))
    print(f"XIFO {version}: {len(zones)} zones, {len(pools)} weather pools, a cycle of {cycle} days.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    generate(args.app, args.output)

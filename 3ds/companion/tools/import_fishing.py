"""Build bounded, offline C++ tables from the paired XIFO fishing data."""
import argparse
import json
from pathlib import Path
import re


def check(ok, message):
    if not ok:
        raise ValueError(message)


def integer(n, low=0, high=65535):
    check(type(n) is int and low <= n <= high, f"Unsupported fishing value {n}")
    return n


def name(item):
    s = item["name"]
    check(isinstance(s, str) and 0 < len(s) <= 40 and s.isascii() and s.isprintable(), s)
    return s


def flag(item, key):
    check(type(item[key]) is bool, key)
    return item[key]


def row(*args):
    return "{" + ",".join(json.dumps(v, separators=(",", ":")) for v in args) + "},"


def generate(app, output):
    data = json.loads((app / "src/fishData.json").read_text("utf-8-sig"))
    check(data["version"] == 1, "Review new XIFO fishing schema")
    engine = (app / "src/fishing/engine.ts").read_text("utf-8-sig")
    zones = data["zones"]
    all_ids = {}
    for key in ("rods", "bait", "fish"):
        ids = sorted(int(k) for k in data[key])
        check(0 < len(ids) <= 255, key)
        for i in ids:
            check(integer(data[key][str(i)]["id"], 1) == i, key)
        all_ids[key] = ids
    bait_ids, rods, fish = (all_ids[k] for k in ("bait", "rods", "fish"))
    zone_ids = [integer(z["id"], 1) for z in zones]
    check(0 < len(zone_ids) == len(set(zone_ids)) <= 255, "Repeated or invalid zone")
    check(231 in zone_ids and 17396 in bait_ids and 17391 in rods, "Starting equipment changed")
    lines = ["// Generated from XIFO's current fishing tables.", "#pragma once", "#include <stdint.h>",
             "namespace xifo::fishdata {"]
    for constant in ("AUTO_ACCURACY", "CAST_SECONDS", "AFTER_SECONDS", "CATCHUP_HOURS",
                     "REGEN_PER_SECOND", "DAILY_CATCHES"):
        match = re.search(rf"export const {constant}(?:: number)? = (\d+(?:\.\d+)?);", engine)
        check(match is not None, f"Review fishing rule {constant}")
        value = float(match[1])
        if constant == "DAILY_CATCHES":
            check(value == 0, "Review fishing fatigue before upgrading")
            continue
        check(0 < value <= (1 if constant == "AUTO_ACCURACY" else 168), constant)
        lines.append(f"inline constexpr double {constant}={value};")
    lines += [f"inline constexpr int baitCount={len(bait_ids)}, rodCount={len(rods)},",
              f"    fishCount={len(fish)}, zoneCount={len(zones)}, defaultZone={zone_ids.index(231)},",
              f"    defaultBait={bait_ids.index(17396)}, defaultRod={rods.index(17391)};",
              "struct Bait { int id; const char *name; bool lure; };",
              "inline constexpr Bait bait[] = {"]
    for i in bait_ids:
        b = data["bait"][str(i)]
        lines.append(row(i, name(b), flag(b, "lure")))
    lines += ["};", "struct Rod { int id; const char *name; bool large; int attack,recovery,time,maxRank; };",
              "inline constexpr Rod rods[] = {"]
    for i in rods:
        r = data["rods"][str(i)]
        lines.append(row(i, name(r), flag(r, "large"),
                         *(integer(r[k], 1, 255) for k in ("attack", "recovery", "time", "maxRank"))))
    lines += ["};", "struct Fish { int id; const char *name; int skill,diff,delay,move,small,big,rank;",
              "    bool large,item; uint8_t power[baitCount]; };", "inline constexpr Fish fish[] = {"]
    for i in fish:
        f = data["fish"][str(i)]
        fields = [integer(f[k], 0, 255) for k in ("skill", "diff", "delay", "move")]
        check(fields[1] > 0 and fields[2] <= 50, "Invalid fight")
        check(set(f["bait"]) <= set(map(str, bait_ids)), "Unknown bait")
        sizes = [integer(f["min"], 1), integer(f["max"], f["min"])]
        power = [integer(f["bait"].get(str(b), 0), 0, 3) for b in bait_ids]
        lines.append(row(i, name(f), *fields, *sizes, integer(f["rank"]), flag(f, "large"),
                         flag(f, "item"), "POWER").replace('"POWER"', "{" + ",".join(map(str, power)) + "}"))
    catches, spots, areas = [], [], []
    for zone in zones:
        nz = len(zone["spots"])
        check(1 <= nz <= 255 and len({s["id"] for s in zone["spots"]}) == nz, "Invalid spots")
        areas.append(row(zone["id"], name(zone), flag(zone, "city"), len(spots), nz))
        for spot in zone["spots"]:
            pool = spot["pool"]
            check(0 < len(pool) <= 128, "Empty or oversized pool")
            spots.append(row(integer(spot["id"], 1), name(spot), len(catches), len(pool)))
            for fid, rarity in pool:
                catches.append(row(fish.index(integer(fid, 1)), integer(rarity, 1, 1000)))
    lines += ["};", "struct Entry { int fish,rarity; };", "inline constexpr Entry pool[] = {",
              *catches, "};", "struct Spot { int id; const char *name; int start,count; };",
              "inline constexpr Spot spots[] = {", *spots, "};",
              "struct Area { int id; const char *name; bool city; int first,count; };",
              "inline constexpr Area zones[] = {", *areas, "};", "} // namespace xifo::fishdata", ""]
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes("\n".join(lines).encode("ascii"))
    print(f"Fishing: {len(zones)} zones, {len(spots)} spots, {len(fish)} catches, "
          f"{len(rods)} rods, {len(bait_ids)} baits and lures.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    generate(args.app, args.output)

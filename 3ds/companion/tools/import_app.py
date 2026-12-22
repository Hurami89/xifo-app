"""Generate C++ data from XIFO's checked-out app. No network or TS execution."""
import argparse
import ast
import base64
import json
import re
import struct
from pathlib import Path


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
    tables = ast.literal_eval(re.search(r"export const TABLES: .*? = (\[.*?\]);", weather, re.S)[1])
    lines.append("inline constexpr uint16_t tables[][CYCLE] = {")
    for table in tables:
        data = struct.unpack(f"<{cycle}H", base64.b64decode(table, validate=True))
        if any(max(i >> 10, (i >> 5) & 31, i & 31) >= 20 for i in data):
            raise ValueError("Unrecognized weather ID")
        lines.append("{")
        for offset in range(0, len(data), 32):
            lines.append(",".join(map(str, data[offset:offset + 32])) + ",")
        lines.append("},")
    lines.extend(["};", "struct Zone { int id; const char *name; const char *area; bool town; int table; };",
                  "inline constexpr Zone zones[] = {"])
    raw = re.search(r'export const ZONES: .*? = \[(.*?)\];', weather, re.S)[1]
    zones = json.loads("[" + re.sub(r'\b(id|name|area|town|table):', r'"\1":', raw.strip().rstrip(",")) + "]")
    seen = set()
    for z in zones:
        if type(z["id"]) != int or z["id"] in seen or type(z["town"]) != bool or type(z["table"]) != int or not 0 <= z["table"] < len(tables):
            raise ValueError(z)
        seen.add(z["id"])
        lines.append("{" + ", ".join(json.dumps(z[k]) for k in ("id", "name", "area", "town", "table")) + "},")
    if not zones:
        raise ValueError("Missing zones")
    lines.extend(["};", f"inline constexpr int zoneCount = {len(zones)};", "}"])
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_bytes(("\n".join(lines) + "\n").encode("utf-8"))
    print(f"XIFO {version}: {len(zones)} zones, {len(tables)} forecast tables, {cycle} days each.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    generate(args.app, args.output)

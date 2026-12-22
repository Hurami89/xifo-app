"""Make and check an SD card update from one compiled 3DS client.

Run from the game or app checkout. Only fixed input paths enter the ZIP.
"""
import argparse
import hashlib
import json
import re
import struct
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

UPSTREAM = "hasanzainul10/xi-on-3dswitch"
PIN = "7ab333dee0f0237de29c8ef7bb45353bb48e1b91"
NAMES = {"game": "XIFO-Hub", "companion": "XIFO"}
SUMS = "SHA256SUMS-3DS.txt"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def version(root, product, tag):
    if product == "companion":
        app = json.loads((root / "app.json").read_text("utf-8-sig"))["expo"]["version"]
        package = json.loads((root / "package.json").read_text("utf-8-sig"))["version"]
        tag = tag or f"v{app}"
        require(app == package and tag == f"v{app}", "Tag, Expo and package versions must match")
    else:
        tag = tag or "v0.0.0-preview"
    return checked_tag(tag)


def checked_tag(tag):
    require(isinstance(tag, str) and len(tag) <= 28 and
            re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?", tag),
            "Expected a version like v1.2.3")
    return tag


def check_binary(data):
    # devkitPro 3dsxtool, including its SMDH and optional RomFS extension.
    require(68 <= len(data) <= 32 * 1024**2, "Unexpected executable length")
    magic, header, reloc = struct.unpack_from("<4sHH", data)
    require((magic, header, reloc) == (b"3DSX", 44, 8), "Expected an extended 3DSX header")
    code, ro, rw, bss, icon, size, romfs = struct.unpack_from("<7I", data, 16)
    records = sum(struct.unpack_from("<6I", data, header))
    end = header + 3 * reloc + code + ro + rw - bss + 4 * records
    require(code > 0 and rw >= bss and end == icon, "Invalid segments or relocations")
    require(icon + size <= len(data) and size >= 4 and data[icon:icon+4] == b"SMDH",
            "Missing or incomplete launcher icon")
    require(not romfs or icon + size <= romfs < len(data), "Invalid RomFS offset")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inputs(root, product):
    files = {"LICENSE.txt": root / "LICENSE"}
    if product == "game":
        client = root / "xi3ds"
        binary = client / "build/3ds/xizone.3dsx"
        # The online target needs two shaders. Reject builds using any optional asset packs.
        romfs = binary.parent / "romfs-zone"
        require({p.name for p in romfs.iterdir()} == {"zone.shbin", "chars.shbin"} and
                all(p.is_file() and not p.is_symlink() and p.stat().st_size for p in romfs.iterdir()),
                "Only the two client shaders may be embedded")
        files["LICENSE-XI-on-Anything.txt"] = client / "LICENSE"
        for name in ("quirc", "qrcodegen", "mbedtls"):
            files[f"LICENSE-{name}.txt"] = client / "third_party" / name / "LICENSE"
    else:
        binary = root / "3ds/companion/XIFO.3dsx"
        romfs = binary.parent / "build/romfs"
        ca = romfs / "ca.pem"
        require(list(romfs.iterdir()) == [ca] and ca.is_file() and not ca.is_symlink() and
                b"-----BEGIN CERTIFICATE-----" in ca.read_bytes() and b"PRIVATE KEY" not in ca.read_bytes(),
                "Expected only the public CA bundle in companion RomFS")
        for name in ("curl", "mbedtls", "zlib"):
            files[f"LICENSE-{name}.txt"] = root / "3ds-notices" / f"{name}.txt"
    return binary, files


def package(root, product, tag, repository, commit):
    require(re.fullmatch(r"[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+", repository), "Bad repository")
    require(re.fullmatch(r"[0-9a-f]{40}", commit), "Expected full Git commit")
    tag = version(root, product, tag)
    name = NAMES[product]
    prefix = f"{name}-3DS"
    directory = f"3ds/{name}"
    sd_path = f"{directory}/{name}.3dsx"
    binary, notices = inputs(root, product)
    require(all(not p.is_symlink() and p.is_file() and p.stat().st_size
                for p in [binary, *notices.values()]), "Missing or linked package input")
    data = binary.read_bytes()
    check_binary(data)
    archive = f"{prefix}-{tag}.zip"
    source = f"https://github.com/{repository}/tree/{commit}"
    about = f"{name} {tag}\n\nCopy the 3ds folder to the root of your SD card.\n"
    about += f"Replace {sd_path} on updates. Keep your existing settings.\n"
    about += f"Start {name} from the Homebrew Launcher.\n\nSource and build instructions\n{source}/3ds\n"
    about += "Built with devkitPro and libctru. See the accompanying license files.\n"
    info = {"schema": 1, "product": product, "platform": "3ds", "tag": tag,
            "repository": repository, "commit": commit, "file": archive,
            "sd_path": sd_path, "binary_bytes": len(data), "binary_sha256": digest(data)}
    if product == "game":
        info.update(hub_only=True, upstream=UPSTREAM, upstream_commit=PIN)
        about += ("\nNew Nintendo 3DS / New 2DS XL. Hub only. Requires a network connection.\n"
                  "For a first install, prepare SD data from your own game files on a computer.\n"
                  "Keep your 3ds/xinet folder. This update contains no game data or server.\n"
                  "Based on Inhae's 3DS work and XI on Anything. Uses citro2d and citro3d.\n"
                  f"https://github.com/{UPSTREAM}/tree/{PIN}\n")

    out = root / "3ds-out"
    out.mkdir()  # Never mix outputs from different runs.
    entries = {sd_path: data, f"{directory}/README.txt": about.encode("utf-8")}
    entries.update({f"{directory}/licenses/{n}": p.read_bytes() for n, p in notices.items()})
    with ZipFile(out / archive, "x") as bundle:
        for path, contents in entries.items():
            bundle.writestr(ZipInfo(path), contents, compress_type=ZIP_DEFLATED)
    with ZipFile(out / archive) as bundle:
        require(bundle.namelist() == list(entries) and
                all(bundle.read(p) == b for p, b in entries.items()), "ZIP verification failed")
    zipped = (out / archive).read_bytes()
    info.update(sha256=digest(zipped), bytes=len(zipped))
    manifest = f"{prefix}.json"
    (out / manifest).write_bytes((json.dumps(info, indent=2, sort_keys=True) + "\n").encode())
    (out / f"{prefix}.zip").write_bytes(zipped)
    lines = [f"{digest(p.read_bytes())}  {p.name}\n" for p in sorted(out.iterdir())]
    (out / SUMS).write_bytes("".join(lines).encode("ascii"))
    return info


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["version", "package"])
    parser.add_argument("product", choices=NAMES)
    parser.add_argument("--tag", default="")
    parser.add_argument("--repository", default="")
    parser.add_argument("--commit", default="")
    args = parser.parse_args()
    if args.action == "version":
        print(version(Path.cwd(), args.product, args.tag))
    else:
        print(package(Path.cwd(), args.product, args.tag, args.repository, args.commit))

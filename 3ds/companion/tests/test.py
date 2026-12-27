"""Offline companion tests. Use --parity to compare with the installed app TS engine."""
import argparse
import os
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--app", required=True, type=pathlib.Path)
parser.add_argument("--parity", action="store_true")
parser.add_argument("--previews", action="store_true")
parser.add_argument("--art", action="store_true", help="Compile with the paired project's fishing art")
parser.add_argument("--kit",type=pathlib.Path)
args = parser.parse_args()
app = args.app.resolve()
with tempfile.TemporaryDirectory(dir=ROOT) as sandbox:
    def run(*command):
        subprocess.run(command, cwd=sandbox, check=True)

    run(sys.executable, ROOT / "tools/import_app.py", "--app", app, "--output", "generated.hpp")
    run(sys.executable, ROOT / "tools/import_fishing.py", "--app", app, "--output", "fishing_data.hpp")
    run(sys.executable, ROOT / "tools/import_stable.py", "--app", app, "--output", "stable_grid.hpp")
    run(sys.executable, ROOT / "tools/import_ventures.py", "--app", app, "--output", "ventures_data.hpp",
        *(["--kit", args.kit.resolve()] if args.kit else []))
    if args.art or args.previews:
        run("node",ROOT / "tests/fishing_art.cjs",app,"fishing_art.hpp")
    for name in ("test", "fishing", "ventures"):
        src = ROOT / "tests" / (name + ".cpp")
        if os.name == "nt":
            run(os.environ.get("CXX", "cl"), "/nologo", "/std:c++17", "/EHsc", "/utf-8", "/W4", "/WX",
                "/D_CRT_SECURE_NO_WARNINGS", "/I.", f"/I{ROOT / 'tests/mock'}", f"/I{ROOT / 'source'}", src, f"/Fe:{name}.exe")
            exe = pathlib.Path(sandbox) / (name + ".exe")
        else:
            run(os.environ.get("CXX", "c++"), "-std=c++17", "-O2", "-Wall", "-Wextra", "-Werror",
                "-I.", f"-I{ROOT / 'tests/mock'}", f"-I{ROOT / 'source'}", src, "-o", name)
            exe = pathlib.Path(sandbox) / name
        run(exe, *(["render"] if name=="test" and args.previews else []))
    if args.parity:
        run("node", ROOT / "tests/parity.cjs", app)
        run("node", ROOT / "tests/fishing_parity.cjs", app)
    if args.previews:
        run("node", ROOT / "tests/preview.cjs", ROOT / "previews")

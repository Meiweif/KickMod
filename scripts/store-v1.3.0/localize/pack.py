"""Build the publication ZIP from verified files, then re-read and hash each member."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED

here = Path(__file__).resolve().parent
qa = here / "qa"
root = here.parent / "KICKMOD_PROMOTIONAL_ASSETS"
master = here.parent / "ru/out/KickMod-v1.3.0-ru.mp4"
archive = root.with_suffix(".zip")


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


locales = read(qa / "locales.json")
ids = [lang["id"] for lang in locales]
require(sorted(ids) == sorted(p.name for p in (here.parents[2] / "_locales").iterdir()), "Locale mismatch")
require(sorted(ids) == sorted(p.name for p in root.iterdir()), "Folder mismatch")
approved = read(qa / "ru-verified.json")
require(digest(master) == approved["files"]["promotional-video.mp4"], "Master changed")
timeline = read(qa / "ru-layout.json")["timeline"]
expected = {}
for lang in locales:
    code = lang["id"]
    require(not lang["missing"], code + " missing translations")
    check = read(qa / f"{code}-verified.json")
    layout = read(qa / f"{code}-layout.json")
    play = read(here / f"work/{code}/qa/decoded-playback.json")
    require(play["ended"] and play["position"] == play["secondsWithAudio"] == 40
            and play["corrupt"] == 0 and play["frames"] == 2400, code + " playback")
    require(layout["timeline"] == timeline and not layout["checks"]["problems"], code + " timing")
    require([s["brand"] for s in layout["stills"]] == [True, False, False, False, False], code + " branding")
    require(layout["message"]["maxDelta"] == 0 and layout["message"]["clear"] > 2400, code + " 7TV")
    for key in ("video", "sound", "aacPacketsAndTiming", "pcm", "samples"):
        require(check[key] == approved[key], f"{code} mismatch for {key}")
    require(check["files"].keys() == approved["files"].keys(), code + " missing assets")
    for name, value in check["files"].items():
        if name.startswith("tiles/"):
            require(value == approved["files"][name], name)
        expected[f"{root.name}/{code}/{name}"] = value

paths = {p.relative_to(root.parent).as_posix(): p for p in root.rglob("*") if p.is_file()}
require(paths.keys() == expected.keys(), "Unexpected package contents")
for name, path in paths.items():
    require(not path.is_symlink() and digest(path) == expected[name], name + " changed since verification")

# Never overwrite an earlier archive. On rerun verify the previous ZIP or stop.
if not archive.exists():
    with ZipFile(archive, "x", compression=ZIP_STORED) as z:
        for name in sorted(paths):
            z.write(paths[name], name)
with ZipFile(archive, "r") as z:
    require(sorted(z.namelist()) == sorted(expected), "Wrong ZIP contents")
    require(z.testzip() is None, "ZIP CRC check failed")
    for name, value in expected.items():
        require(sha256(z.read(name)).hexdigest() == value, name + " ZIP mismatch")
result = dict(archive=archive.name, bytes=archive.stat().st_size, sha256=digest(archive),
              entries=len(expected), languages=ids, master=digest(master),
              audio=approved["aacPacketsAndTiming"], timeline=timeline, files=expected)
(qa / "manifest.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
print(archive, result["entries"], result["bytes"], result["sha256"])

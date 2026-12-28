"""Class mapping and sampling for `rabi-kaggle-sample`. Needs no Kaggle account or network."""

import contextlib
import csv
import http.server
import io
import json
import os
import sys
import tempfile
import threading
import zipfile
from pathlib import Path

from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "python"))

import kaggle_sample
from kaggle_sample import DEFAULT_DATASET, KNOWN_FOLDERS, classify, cli_main


def photo(path, shade):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (8, 8), (shade, 120, 40)).save(path)


def make_dataset(root):
    for i in range(6):
        photo(root / "Train" / "Wheat Brown leaf Rust" / f"{i}.png", i)
        photo(root / "Validation" / "Healthy Wheat" / f"{i}.png", 50 + i)
        photo(root / "Train" / "Yellow Rust Sugarcane" / f"{i}.png", 100 + i)
    photo(root / "Train" / "Flag Smut" / "a.png", 150)
    photo(root / "Train" / "Flag Smut" / "copy.png", 150)
    (root / "Train" / "Flag Smut" / "damaged.png").write_bytes(b"not an image")


def run(*args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        try:
            cli_main([str(a) for a in args])
            code = 0
        except SystemExit as exc:
            code = exc.code
    return code, out.getvalue()


def labels(folder):
    with open(folder / "labels.csv", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def test_folder_names_map_to_app_ids():
    known = KNOWN_FOLDERS[DEFAULT_DATASET]
    expected = {
        "Train/Wheat___Yellow_Rust/1.jpg": ("wheat_yellow_rust", "train"),
        "Validation/Wheat Brown leaf Rust/1.jpg": ("wheat_brown_rust", "validation"),
        "Train/Healthy Wheat/Wheat___Healthy/1.jpg": ("wheat_healthy", "train"),
        "Train/Flag Smut/1.jpg": ("wheat_flag_smut", "train"),
        "Train/Wheat Stem fly/1.jpg": ("wheat_stem_fly", "train"),
        "PlantVillage/Potato___Early_blight/1.jpg": ("potato_early_blight", "unsplit"),
        "potato/late blight/1.jpg": ("potato_late_blight", "unsplit"),
        "Mustard dataset/White Rust/1.jpg": ("mustard_white_rust", "unsplit"),
    }
    for path, result in expected.items():
        assert classify(path, known) == result, path


def test_other_crops_are_never_given_an_app_id():
    for folder in ("Yellow Rust Sugarcane", "Tomato___Late_blight", "Sweet potato healthy", "Wilt", "Wheat", "Rice/healthy"):
        assert classify(f"Train/{folder}/1.jpg")[0] is None, folder
    assert classify("Wheat dataset/Yellow Rust Sugarcane/1.jpg")[0] is None


def test_sample_is_labelled_and_reproducible():
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        make_dataset(tmp / "data")
        base = ["--from-dir", tmp / "data", "--per-class", 3]
        for name, seed in (("one", 1), ("again", 1), ("other", 2)):
            code, text = run(*base, "--seed", seed, "--out", tmp / name)
            assert code == 0, text
        rows = labels(tmp / "one")
        assert rows == labels(tmp / "again")
        assert rows != labels(tmp / "other")
        counts = {c: sum(r["class_id"] == c for r in rows) for c in {r["class_id"] for r in rows}}
        # The copy and the damaged file are passed over, so flag smut has a single photo.
        assert counts == {"wheat_brown_rust": 3, "wheat_healthy": 3, "wheat_flag_smut": 1}
        assert {r["class_id"]: r["has_app_advisory"] for r in rows}["wheat_flag_smut"] == "False"
        assert all((tmp / "one" / r["file"]).is_file() for r in rows)
        assert json.loads((tmp / "one" / "source.json").read_text())["seed"] == 1

        code, text = run(*base, "--out", tmp / "one")
        assert code == 1 and "already exists" in text
        assert sorted(p.name for p in tmp.iterdir()) == ["again", "data", "one", "other"]


def test_photo_under_two_labels_is_left_out_of_both():
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for folder, own in (("wheat_healthy", 1), ("wheat_yellow_rust", 2)):
            photo(tmp / "data" / folder / "shared.png", 200)
            photo(tmp / "data" / folder / "own.png", own)
        for seed in range(6):  # whichever is read first
            out = tmp / f"out{seed}"
            code, text = run("--from-dir", tmp / "data", "--per-class", 2, "--seed", seed, "--out", out)
            assert code == 0, text
            assert sorted(r["source_path"] for r in labels(out)) == ["wheat_healthy/own.png", "wheat_yellow_rust/own.png"]


def test_dry_run_crop_filter_and_manual_map():
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        make_dataset(tmp / "data")
        photo(tmp / "data" / "Karnal bunt" / "k.png", 220)
        out = tmp / "out"
        code, text = run("--from-dir", tmp / "data", "--dry-run", "--out", out, "--map", "Karnal bunt=wheat_karnal_bunt")
        assert code == 0 and "wheat_karnal_bunt" in text and "Yellow Rust Sugarcane" in text
        assert not out.exists()
        assert run("--from-dir", tmp / "data", "--crop", "potato", "--out", out)[0] == 1
        assert run("--from-dir", tmp / "data", "--map", "x=../escape", "--out", out)[0] == 1


def test_only_the_needed_parts_of_an_archive_are_fetched():
    """Reads a zip over real HTTP range requests, from a server on this computer."""
    try:
        import requests
    except ImportError:  # comes with the optional Kaggle client
        print("requests is not installed: SKIPPED")
        return

    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w") as z:
        for i in range(40):
            z.writestr(f"Train/Flag Smut/{i}.jpg", os.urandom(100_000))
        wanted = z.read("Train/Flag Smut/7.jpg")
    blob, sent = archive.getvalue(), []

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/whole":  # a server that ignores Range
                self.send_response(200)
                part = blob
            else:
                first, last = self.headers["Range"].split("=")[1].split("-")
                self.send_response(206)
                part = blob[int(first) : int(last) + 1]
            self.send_header("Content-Length", str(len(part)))
            self.end_headers()
            self.wfile.write(part)
            sent.append(len(part))

        def log_message(self, *args):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        session = requests.Session()
        session.trust_env = False
        url = f"http://127.0.0.1:{server.server_port}"

        def open_zip(path):
            remote = kaggle_sample._RemoteFile(session, url + path, len(blob))
            return zipfile.ZipFile(io.BufferedReader(remote, buffer_size=64 * 1024))

        z = open_zip("/ranges")
        assert len(z.namelist()) == 40
        assert z.read("Train/Flag Smut/7.jpg") == wanted
        assert sum(sent) < len(blob) / 4
        try:
            open_zip("/whole")
            raise AssertionError("a full response was accepted as a part")
        except kaggle_sample.SampleError:
            pass
    finally:
        server.shutdown()
        server.server_close()


def test_missing_kaggle_client_says_how_to_install_it():
    before = sys.modules.get("kagglesdk")
    sys.modules["kagglesdk"] = None  # makes the import fail
    try:
        code, text = run("--dry-run")
    finally:
        del sys.modules["kagglesdk"]
        if before is not None:
            sys.modules["kagglesdk"] = before
    assert code == 1 and "pip install kagglesdk" in text


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print(f"{name}: PASSED")

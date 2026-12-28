"""
kaggle_sample.py
----------------
Optional `rabi-kaggle-sample` CLI: save a small, labelled and reproducible set of
crop photos from a Kaggle dataset, for checking Gemini diagnoses against known labels.

Only the archive's index and the sampled photos are downloaded, never the whole
dataset. Needs `kagglesdk` (the `kaggle` extra) unless --from-dir is used.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import re
import tempfile
import time
import zipfile
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath
from typing import Any, Dict, Iterable, List, NamedTuple

from PIL import Image

try:
    from .predict_image import load_knowledge_base
except ImportError:
    from predict_image import load_knowledge_base

DEFAULT_DATASET = "jawadali1045/20k-multi-class-crop-disease-images"
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}
SPLITS = {
    "train": "train", "training": "train",
    "val": "validation", "valid": "validation", "validation": "validation",
    "test": "test", "testing": "test",
}  # fmt: skip
CROP_WORDS = {
    "wheat": "wheat",
    "mustard": "mustard", "sarson": "mustard",
    "chickpea": "chickpea", "chana": "chickpea",
    "potato": "potato", "aloo": "potato",
}  # fmt: skip
# A folder that names one of these is never one of the app's crops ("sweet" is for sweet potato).
OTHER_CROP_WORDS = {
    "apple", "banana", "barley", "bean", "cassava", "corn", "cotton", "grape", "maize", "mango", "millet",
    "pepper", "rice", "sorghum", "soybean", "sugarcane", "sweet", "tomato",
}  # fmt: skip
FILLER_WORDS = {"augmented", "data", "dataset", "image", "images", "original", "raw"}
# Folders that leave out the crop, in the dataset where we know what they show.
KNOWN_FOLDERS = {DEFAULT_DATASET: {"flag_smut": "wheat_flag_smut"}}
# Other names for a condition -> the name used in the app's class ids.
CONDITION_NAMES = {
    ("wheat", "leaf_rust"): "brown_rust",
    ("wheat", "brown_leaf_rust"): "brown_rust",
    ("wheat", "stripe_rust"): "yellow_rust",
    ("wheat", "yellow_stripe_rust"): "yellow_rust",
    ("wheat", "stem_rust"): "black_rust",
    ("mustard", "alternaria"): "alternaria_blight",
    ("chickpea", "ascochyta"): "ascochyta_blight",
}
MAX_TRIES = 6  # when Kaggle answers "too many requests"
CREDENTIALS_HELP = (
    "Create a token at https://www.kaggle.com/settings/api and set it as KAGGLE_API_TOKEN, "
    "or save it in ~/.kaggle/access_token. Never commit it."
)


class SampleError(RuntimeError):
    """A problem the person running the command can fix."""


class Photo(NamedTuple):
    path: str
    class_id: str
    split: str


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")


def map_folder(folders: Iterable[str], known: Dict[str, str] | None = None) -> str | None:
    """
    Turn dataset folder names (outermost first) into a "<crop>_<condition>" class id.

    The innermost folder decides; its parents are read only when it does not name both
    a crop and a condition. Returns None for other crops and unlabelled folders.
    """
    known = known or {}
    words: List[str] = []
    for folder in reversed(list(folders)):
        slug = _slug(folder)
        if slug in known:
            return known[slug]
        words = [w for w in slug.split("_") if w and w not in FILLER_WORDS] + words
        if OTHER_CROP_WORDS.intersection(words):
            return None
        crops = {CROP_WORDS[w] for w in words if w in CROP_WORDS}
        condition = "_".join(w for w in words if w not in CROP_WORDS)
        if len(crops) == 1 and condition:
            crop = crops.pop()
            return f"{crop}_{CONDITION_NAMES.get((crop, condition), condition)}"
    return None


def classify(path: str, known: Dict[str, str] | None = None) -> tuple[str | None, str]:
    """Return (class id or None, split) for one image path inside a dataset."""
    folders = list(PurePosixPath(path).parts[:-1])
    split = "unsplit"
    for i, folder in enumerate(folders):
        if folder.lower() in SPLITS:
            split = SPLITS[folder.lower()]
            folders = folders[:i] + folders[i + 1 :]
            break
    return map_folder(folders, known), split


class LocalSource:
    """A dataset that is already unpacked in a folder on this computer."""

    def __init__(self, root: str) -> None:
        self.root = Path(root)
        if not self.root.is_dir():
            raise SampleError(f"No such folder: {root}")
        self.info: Dict[str, Any] = {"dataset": None, "version": None, "licence": None}

    def list_files(self) -> List[str]:
        return [p.relative_to(self.root).as_posix() for p in self.root.rglob("*") if p.is_file()]

    def read(self, path: str) -> bytes:
        return (self.root / path).read_bytes()


class _RemoteFile(io.RawIOBase):
    """A read-only, seekable view of a file on a server that supports HTTP range requests."""

    def __init__(self, session: Any, url: str, size: int) -> None:
        self._session, self._url, self._size, self._pos = session, url, size, 0

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def seek(self, offset: int, whence: int = io.SEEK_SET) -> int:
        self._pos = offset + {io.SEEK_SET: 0, io.SEEK_CUR: self._pos, io.SEEK_END: self._size}[whence]
        return self._pos

    def tell(self) -> int:
        return self._pos

    def readinto(self, buffer: Any) -> int:
        end = min(self._pos + len(buffer), self._size)
        if self._pos >= end:
            return 0
        headers = {"Range": f"bytes={self._pos}-{end - 1}", "Accept-Encoding": "identity"}
        response = self._session.get(self._url, headers=headers, timeout=60)
        response.raise_for_status()
        if response.status_code != 206 or len(response.content) != end - self._pos:
            raise SampleError("Kaggle did not send the requested part of the archive. Download it and use --from-dir.")
        buffer[: end - self._pos] = response.content
        self._pos = end
        return len(response.content)


class KaggleSource:
    """A dataset on Kaggle. Uses the caller's own credentials when they are set up."""

    def __init__(self, dataset: str, version: int | None = None) -> None:
        if not re.fullmatch(r"[\w-]+/[\w-]+", dataset):
            raise SampleError(f"Expected a dataset like owner/name, got: {dataset}")
        try:
            from kagglesdk import KaggleClient
            from kagglesdk.datasets.types import dataset_api_service as types
        except ImportError as exc:
            raise SampleError(
                "Downloading needs the optional Kaggle client (Python 3.11 or newer): pip install kagglesdk"
            ) from exc
        self._types = types
        self._archive: zipfile.ZipFile | None = None
        self._owner, self._name = dataset.split("/")
        self._api = KaggleClient().datasets.dataset_api_client
        meta = self._call(self._api.get_dataset, self._request("ApiGetDatasetRequest"))
        self.info = {
            "dataset": dataset,
            "version": version or meta.current_version_number,
            "licence": meta.license_name or None,
        }

    def _request(self, kind: str) -> Any:
        request = getattr(self._types, kind)()
        request.owner_slug, request.dataset_slug = self._owner, self._name
        return request

    @staticmethod
    def _call(method: Any, request: Any) -> Any:
        import requests

        for attempt in range(MAX_TRIES):
            try:
                return method(request)
            except requests.exceptions.HTTPError as exc:
                status = exc.response.status_code if exc.response is not None else None
                if status == 429 and attempt < MAX_TRIES - 1:
                    wait = exc.response.headers.get("Retry-After", "")
                    time.sleep(min(int(wait), 60) if wait.isdigit() else 10)
                    continue
                if status == 429:
                    raise SampleError(f"Kaggle is limiting requests. Try again later. {CREDENTIALS_HELP}") from exc
                if status in (401, 403):
                    raise SampleError(f"Kaggle refused access ({status}). {CREDENTIALS_HELP}") from exc
                if status == 404:
                    raise SampleError("Kaggle has no such dataset, version or file.") from exc
                raise SampleError(f"Kaggle returned an error: {exc}") from exc
            except requests.exceptions.RequestException as exc:
                raise SampleError(f"Could not reach Kaggle: {exc}") from exc

    def _open_archive(self) -> zipfile.ZipFile:
        import requests
        from requests.adapters import HTTPAdapter
        from urllib3.util import Retry

        request = self._request("ApiDownloadDatasetRequest")
        request.dataset_version_number = self.info["version"]
        response = self._call(self._api.download_dataset, request)
        response.close()  # only its signed address is needed, not the whole archive
        session = requests.Session()  # a new one, so Kaggle credentials stay with Kaggle
        session.mount("https://", HTTPAdapter(max_retries=Retry(total=4, backoff_factor=1, status_forcelist=[429, 500, 502, 503])))
        remote = _RemoteFile(session, response.url, int(response.headers.get("Content-Length", 0)))
        return zipfile.ZipFile(io.BufferedReader(remote, buffer_size=256 * 1024))

    def _from_archive(self, action: Any) -> Any:
        import requests

        try:
            self._archive = self._archive or self._open_archive()
            return action(self._archive)
        except requests.exceptions.RequestException as exc:
            raise SampleError(f"Could not download from Kaggle: {type(exc).__name__}") from exc
        except zipfile.BadZipFile as exc:
            raise SampleError("Kaggle sent an archive that cannot be read. Download it and use --from-dir.") from exc

    def list_files(self) -> List[str]:
        return self._from_archive(lambda z: [i.filename for i in z.infolist() if not i.is_dir()])

    def read(self, path: str) -> bytes:
        return self._from_archive(lambda z: z.read(path))


def _is_image(data: bytes) -> bool:
    try:
        with Image.open(io.BytesIO(data)) as im:
            im.verify()
        return True
    except Exception:  # Pillow raises many types for damaged files
        return False


def choose_photos(photos: Iterable[Photo], read: Any, per_class: int, seed: int) -> Dict[str, List[tuple]]:
    """
    Pick up to `per_class` photos of each class, as (photo, bytes, sha256) tuples.

    The order comes from a hash of the seed and the path, so the same files and seed give
    the same sample on any computer. Damaged files and exact copies are passed over. A
    photo that turns up under two classes is left out of both, because its label cannot be
    trusted; copies among the files that were not sampled go unnoticed.
    """
    queues: Dict[str, List[Photo]] = defaultdict(list)
    for photo in photos:
        queues[photo.class_id].append(photo)
    for queue in queues.values():
        queue.sort(key=lambda p: hashlib.sha256(f"{seed}:{p.path}".encode()).hexdigest(), reverse=True)

    owner: Dict[str, str] = {}  # sha256 -> class it was first seen in
    picked: Dict[str, List[tuple]] = {class_id: [] for class_id in sorted(queues)}
    pending = list(picked)
    while pending:
        class_id = pending.pop(0)
        while len(picked[class_id]) < per_class and queues[class_id]:
            photo = queues[class_id].pop()
            data = read(photo.path)
            digest = hashlib.sha256(data).hexdigest()
            first = owner.setdefault(digest, class_id)
            if first != class_id:
                kept = [item for item in picked[first] if item[2] != digest]
                if len(kept) < len(picked[first]):
                    picked[first] = kept
                    pending.append(first)  # find a replacement
            elif not any(item[2] == digest for item in picked[class_id]) and _is_image(data):
                picked[class_id].append((photo, data, digest))
    return picked


def save_sample(picked: Dict[str, List[tuple]], out_dir: str, source: Dict[str, Any]) -> int:
    """Write <class_id>/<hash>.<ext>, labels.csv and source.json. Returns the number of photos."""
    out = Path(out_dir)
    if out.exists() and (not out.is_dir() or any(out.iterdir())):
        raise SampleError(f"{out} already exists. Choose another --out, or delete it first.")
    app_ids = {c["id"] for c in load_knowledge_base()["classes"]}
    out.parent.mkdir(parents=True, exist_ok=True)
    # Built next to the target and moved at the end, so a failed run leaves no half sample.
    with tempfile.TemporaryDirectory(dir=out.parent, prefix=".kaggle-sample-") as tmp:
        build = Path(tmp) / "sample"
        build.mkdir()
        rows = []
        for class_id, items in picked.items():
            for photo, data, digest in items:
                name = f"{class_id}/{digest[:16]}{PurePosixPath(photo.path).suffix.lower()}"
                (build / class_id).mkdir(exist_ok=True)
                (build / name).write_bytes(data)
                rows.append([name, class_id, class_id in app_ids, photo.split, photo.path, digest])
        with open(build / "labels.csv", "w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(["file", "class_id", "has_app_advisory", "split", "source_path", "sha256"])
            writer.writerows(rows)
        (build / "source.json").write_text(json.dumps(source, indent=2) + "\n", encoding="utf-8")
        if out.exists():
            out.rmdir()
        os.replace(build, out)
    return len(rows)


def _parse_maps(values: List[str]) -> Dict[str, str]:
    maps = {}
    for value in values:
        folder, _, class_id = value.partition("=")
        crop = class_id.split("_")[0]
        if not _slug(folder) or not re.fullmatch(r"[a-z]+(_[a-z0-9]+)+", class_id) or crop not in CROP_WORDS.values():
            raise SampleError(f'--map needs "Folder name=crop_condition" for one of the app\'s crops, got: {value}')
        maps[_slug(folder)] = class_id
    return maps


def _positive(value: str) -> int:
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be 1 or more")
    return number


def run(args: argparse.Namespace) -> None:
    source: Any = LocalSource(args.from_dir) if args.from_dir else KaggleSource(args.dataset, args.version)
    known = {**KNOWN_FOLDERS.get(args.dataset, {}), **_parse_maps(args.map)}
    if not args.from_dir:
        info = source.info
        print(f"Kaggle dataset {info['dataset']}, version {info['version']}, licence: {info['licence'] or 'not stated'}")

    photos, skipped = [], Counter()
    for path in source.list_files():
        if PurePosixPath(path).suffix.lower() not in IMAGE_SUFFIXES:
            continue
        class_id, split = classify(path, known)
        if class_id is None:
            skipped[PurePosixPath(path).parent.name or "(top folder)"] += 1
        elif not args.crop or class_id.split("_")[0] in args.crop:
            photos.append(Photo(path, class_id, split))
    if skipped:
        print(f"Skipped folders (other crops or no clear label): {', '.join(sorted(skipped))}")
    if not photos:
        raise SampleError("No photos matched. Use --map to label a folder by hand.")

    folders: Dict[str, set] = defaultdict(set)
    for photo in photos:
        folders[photo.class_id].add(PurePosixPath(photo.path).parent.name)
    counts = Counter(p.class_id for p in photos)
    for class_id in sorted(counts):
        print(f"  {class_id:<28} {counts[class_id]:>6} photos  from {', '.join(sorted(folders[class_id]))}")
    if args.dry_run:
        return

    picked = choose_photos(photos, source.read, args.per_class, args.seed)
    total = save_sample(picked, args.out, {**source.info, "seed": args.seed, "per_class": args.per_class})
    print(f"Saved {total} photos and labels.csv to {args.out}")


def cli_main(argv: List[str] | None = None) -> None:
    """Entrypoint for the installed `rabi-kaggle-sample` console script."""
    parser = argparse.ArgumentParser(
        description="Save a small labelled sample of crop photos from a Kaggle dataset, for checking diagnoses."
    )
    parser.add_argument("--dataset", default=DEFAULT_DATASET, help="Kaggle dataset as owner/name (default: %(default)s)")
    parser.add_argument("--version", type=_positive, help="Dataset version (default: the latest)")
    parser.add_argument("--from-dir", help="Sample an already unpacked dataset folder instead of using Kaggle")
    parser.add_argument("--crop", nargs="+", choices=sorted(set(CROP_WORDS.values())), help="Only these crops")
    parser.add_argument("--per-class", type=_positive, default=5, help="Photos for each class (default: %(default)s)")
    parser.add_argument("--seed", type=int, default=42, help="Change it to get a different sample (default: %(default)s)")
    parser.add_argument(
        "--map", action="append", default=[], metavar="FOLDER=CLASS_ID",
        help='Label a folder by hand, e.g. --map "Karnal bunt=wheat_karnal_bunt". Repeatable.',
    )  # fmt: skip
    parser.add_argument("--out", default=os.path.join("kaggle_downloads", "sample"), help="New folder (default: %(default)s)")
    parser.add_argument("--dry-run", action="store_true", help="Show the class mapping and counts, and save nothing")
    args = parser.parse_args(argv)
    try:
        run(args)
    except SampleError as exc:
        parser.exit(1, f"Error: {exc}\n")


if __name__ == "__main__":
    cli_main()

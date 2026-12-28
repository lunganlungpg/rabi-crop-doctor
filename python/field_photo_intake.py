"""
field_photo_intake.py
---------------------
Checks contributed leaf photos under `data/custom/<crop>_<disease>/` before they
are merged: known class folder, readable image, large enough, no private
metadata (EXIF / GPS / XMP / IPTC / text comments) and no duplicate photos.

    python python/field_photo_intake.py                   # check data/custom
    python python/field_photo_intake.py --strip-metadata  # clean photos, then check
"""

from __future__ import annotations

import argparse
import hashlib
import io
import os
import sys
from dataclasses import dataclass, field
from typing import Dict, List, Tuple

from PIL import Image, ImageOps

try:
    from .predict_image import load_knowledge_base
except ImportError:
    from predict_image import load_knowledge_base

DEFAULT_PHOTO_DIR = os.path.join("data", "custom")
MIN_SIDE_PX = 128

FORMAT_BY_EXTENSION = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}
# Pillow's JPEG reader reports files that carry a second picture (such as a depth map) as "MPO".
READABLE_FORMATS = ("JPEG", "PNG", "WEBP")
GPS_IFD = 0x8825
XMP_PREFIX = b"http://ns.adobe.com/x"  # standard (xap/1.0) and extended (xmp/extension) blocks


@dataclass
class IntakeReport:
    """Outcome of one check: photos per class folder and every problem found."""

    counts: Dict[str, int] = field(default_factory=dict)
    problems: List[Tuple[str, str]] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.problems


def known_class_ids() -> List[str]:
    """Class folder names accepted for photos, from the knowledge base."""
    return [c["id"] for c in load_knowledge_base()["classes"]]


def _open(data: bytes) -> Image.Image:
    """Decode a photo completely, so that truncated files are noticed too."""
    img = Image.open(io.BytesIO(data), formats=READABLE_FORMATS)
    img.load()
    return img


def _format(img: Image.Image) -> str:
    return "JPEG" if img.format == "MPO" else str(img.format)


def _is_animated(img: Image.Image) -> bool:
    return img.format != "MPO" and getattr(img, "n_frames", 1) > 1


def _upright(img: Image.Image) -> Image.Image:
    """Apply the EXIF rotation; a damaged EXIF block means there is none to apply."""
    try:
        return ImageOps.exif_transpose(img)
    except Exception:
        return img


def find_metadata(img: Image.Image) -> List[str]:
    """Name the kinds of private metadata that a decoded photo carries."""
    text = getattr(img, "text", {})  # PNG text chunks
    segments = [seg for _, seg in getattr(img, "applist", [])]  # JPEG APPn segments
    found = []

    try:
        exif = img.getexif()
        has_exif, has_gps = bool(exif), bool(exif.get_ifd(GPS_IFD))
    except Exception:  # damaged, but still there
        has_exif, has_gps = True, False
    if has_exif or img.info.get("exif"):
        found.append("EXIF")
    if has_gps:
        found.append("GPS location")
    if (
        img.info.get("xmp")
        or any("xmp" in key.lower() for key in text)
        or any(seg.startswith(XMP_PREFIX) for seg in segments)
    ):
        found.append("XMP")
    if img.info.get("photoshop"):
        found.append("IPTC")
    if img.info.get("comment") or any("xmp" not in key.lower() for key in text):
        found.append("text comment")
    if img.format == "MPO":
        found.append("embedded second picture")
    return found


def strip_metadata(path: str) -> List[str]:
    """
    Rewrite one photo without its metadata and return what was removed.

    The EXIF rotation is applied to the pixels first, and the color profile is
    kept. JPEG and WebP photos are re-saved at quality 95. Photos without
    metadata, and files that cannot be read, are left untouched.
    """
    with open(path, "rb") as f:
        data = f.read()
    try:
        img = _open(data)
        found = find_metadata(img)
    except Exception:
        return []  # check_photos() reports unreadable files
    if not found or _is_animated(img):
        return []

    clean = _upright(img).copy()
    clean.info = {k: v for k, v in img.info.items() if k in ("icc_profile", "transparency")}
    options = {} if _format(img) == "PNG" else {"quality": 95}
    if "icc_profile" in clean.info:
        options["icc_profile"] = clean.info["icc_profile"]
    out = io.BytesIO()
    clean.save(out, format=_format(img), **options)

    left = find_metadata(_open(out.getvalue()))
    if left:
        raise RuntimeError(f"{path}: could not remove {', '.join(left)}")
    # Replace in one step, so that an interrupted run cannot leave half a photo.
    temporary = path + ".tmp"
    with open(temporary, "wb") as f:
        f.write(out.getvalue())
    os.replace(temporary, path)
    return found


def _visible(folder: str) -> List[str]:
    return sorted(n for n in os.listdir(folder) if not n.startswith(".") and n != "Thumbs.db")


def _is_photo_name(name: str) -> bool:
    return os.path.splitext(name)[1].lower() in FORMAT_BY_EXTENSION


def _class_folders(root: str) -> List[str]:
    return [
        n for n in _visible(root)
        if os.path.isdir(os.path.join(root, n)) and not os.path.islink(os.path.join(root, n))
    ]


def strip_all(root: str = DEFAULT_PHOTO_DIR) -> Dict[str, List[str]]:
    """Strip every photo in the class folders; returns {photo: removed metadata}."""
    cleaned = {}
    for folder in _class_folders(root):
        for name in _visible(os.path.join(root, folder)):
            path = os.path.join(root, folder, name)
            if _is_photo_name(name) and os.path.isfile(path) and not os.path.islink(path):
                removed = strip_metadata(path)
                if removed:
                    cleaned[f"{folder}/{name}"] = removed
    return cleaned


def _check_photo(path: str, label: str, seen: Dict[str, str]) -> List[str]:
    """Problems of one photo. `seen` maps picture hashes to the first photo with them."""
    with open(path, "rb") as f:
        data = f.read()
    try:
        img = _open(data)
    except Image.DecompressionBombError:
        return ["has too many pixels; resize it"]
    except Exception:  # Pillow raises many different types for damaged files
        return ["cannot be read as a JPEG, PNG or WebP image"]

    problems = []
    expected = FORMAT_BY_EXTENSION[os.path.splitext(path)[1].lower()]
    if _format(img) != expected:
        problems.append(f"is really a {_format(img)} file; fix the file extension")
    if _is_animated(img):
        problems.append("is animated; submit a still photo")
    if min(img.size) < MIN_SIDE_PX:
        problems.append(
            f"is {img.width}x{img.height} px; the short side must be at least {MIN_SIDE_PX} px"
        )
    metadata = find_metadata(img)
    if metadata:
        problems.append(f"contains {', '.join(metadata)}; run with --strip-metadata")

    # Compare pixels, not bytes: a copy that differs only in its metadata is a duplicate.
    pixels = _upright(img).convert("RGB")
    digest = hashlib.sha256(repr(pixels.size).encode() + pixels.tobytes()).hexdigest()
    first = seen.setdefault(digest, label)
    if first != label:
        problems.append(f"is a duplicate of {first}")
    return problems


def check_photos(root: str = DEFAULT_PHOTO_DIR) -> IntakeReport:
    """Check every contributed photo under `root` and count the photos per class."""
    known = known_class_ids()
    report = IntakeReport(counts={class_id: 0 for class_id in known})
    seen: Dict[str, str] = {}
    folders = _class_folders(root)

    for name in _visible(root):
        if name not in folders and name != "README.md":
            report.problems.append((name, "is not in a class folder"))

    for folder in folders:
        if folder not in known:
            report.problems.append((folder + "/", "is not a known class folder"))
        report.counts.setdefault(folder, 0)
        for name in _visible(os.path.join(root, folder)):
            path, label = os.path.join(root, folder, name), f"{folder}/{name}"
            if os.path.islink(path) or not os.path.isfile(path):
                report.problems.append((label, "is not a regular file"))
            elif not _is_photo_name(name):
                report.problems.append((label, "is not a .jpg, .jpeg, .png or .webp file"))
            else:
                report.counts[folder] += 1
                report.problems += [(label, p) for p in _check_photo(path, label, seen)]
    return report


def cli_main(argv: List[str] | None = None) -> int:
    """Entrypoint for the installed `rabi-photo-check` CLI console script."""
    parser = argparse.ArgumentParser(
        description="Check contributed leaf photos in <crop>_<disease> folders before a pull request."
    )
    parser.add_argument(
        "photo_dir",
        nargs="?",
        default=DEFAULT_PHOTO_DIR,
        help="Folder that holds the class folders (default: data/custom)",
    )
    parser.add_argument(
        "--strip-metadata",
        action="store_true",
        help="First remove EXIF, GPS, XMP and other metadata from the photos, in place.",
    )
    args = parser.parse_args(argv)
    if not os.path.isdir(args.photo_dir):
        parser.error(f"folder not found: {args.photo_dir}")

    if args.strip_metadata:
        for label, removed in strip_all(args.photo_dir).items():
            print(f"Cleaned {label}: removed {', '.join(removed)}")

    report = check_photos(args.photo_dir)
    print("Photos per class:")
    for class_id, count in report.counts.items():
        print(f"  {class_id:<28}{count:>5}")
    print(f"  {'total':<28}{sum(report.counts.values()):>5}")

    if report.ok:
        print("All photo checks passed.")
        return 0
    print(f"\n{len(report.problems)} problem(s) found:")
    for label, problem in report.problems:
        print(f"  {label} {problem}")
    if any(folder not in known_class_ids() for folder in report.counts):
        print(f"\nKnown class folders: {', '.join(known_class_ids())}")
    return 1


if __name__ == "__main__":
    sys.exit(cli_main())

"""Checks on contributed leaf photos in data/custom/<crop>_<disease>/."""

import contextlib
import io
import os
import sys
import tempfile

from PIL import Image, PngImagePlugin

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(REPO, "python"))

from field_photo_intake import check_photos, cli_main, find_metadata, known_class_ids

RUST = "wheat_yellow_rust"
XMP = b'<x:xmpmeta xmlns:x="adobe:ns:meta/"></x:xmpmeta>'


def leaf(color=(40, 140, 50), size=(200, 160)):
    """A plain leaf-colored photo with a red top left corner, to tell which way is up."""
    img = Image.new("RGB", size, color)
    img.paste((220, 20, 20), (0, 0, size[0] // 4, size[1] // 4))
    return img


def exif_with_gps(orientation=1):
    exif = Image.Exif()
    exif[0x010F] = "PhoneMaker"
    exif[0x0112] = orientation
    exif[0x8825] = {1: "N", 2: (28.0, 38.0, 0.0)}
    return exif.tobytes()


def jpeg_with_xmp():
    """Built by hand, because older Pillow versions cannot write XMP to a JPEG."""
    out = io.BytesIO()
    leaf().save(out, "JPEG")
    payload = b"http://ns.adobe.com/xap/1.0/\x00" + XMP
    segment = b"\xff\xe1" + (len(payload) + 2).to_bytes(2, "big") + payload
    return out.getvalue()[:2] + segment + out.getvalue()[2:]


@contextlib.contextmanager
def photo_dir():
    """A temporary photo folder; yields it and a function that adds a photo."""
    with tempfile.TemporaryDirectory() as root:

        def add(name, img=None, folder=RUST, data=None, **save_options):
            os.makedirs(os.path.join(root, folder), exist_ok=True)
            path = os.path.join(root, folder, name)
            if data is None:
                (img or leaf()).save(path, **save_options)
            else:
                with open(path, "wb") as f:
                    f.write(data)
            return path

        yield root, add


def problems(root):
    return dict(check_photos(root).problems)


def run_cli(*args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = cli_main(list(args))
    return code, out.getvalue()


def test_good_photos_pass_and_are_counted():
    with photo_dir() as (root, add):
        for i, ext in enumerate(("jpg", "JPEG", "png", "webp")):
            add(f"leaf.{ext}", leaf((10 + 40 * i, 140, 50)))
        add("leaf.jpg", leaf((90, 90, 90), (128, 128)), folder="potato_healthy")
        open(os.path.join(root, "README.md"), "w").close()
        open(os.path.join(root, RUST, ".DS_Store"), "w").close()
        report = check_photos(root)
        assert report.ok, report.problems
        assert set(report.counts) == set(known_class_ids())
        assert report.counts[RUST] == 4 and report.counts["potato_healthy"] == 1
        assert sum(report.counts.values()) == 5


def test_misplaced_files_and_unknown_folders_are_reported():
    with photo_dir() as (root, add):
        add("leaf.jpg", folder="wheat_yelow_rust")
        add("notes.txt", data=b"near the canal")
        add("phone.heic", data=b"x")
        leaf().save(os.path.join(root, "loose.jpg"))
        os.makedirs(os.path.join(root, RUST, "batch2"))
        found = problems(root)
        assert set(found) == {
            "wheat_yelow_rust/", "loose.jpg",
            f"{RUST}/notes.txt", f"{RUST}/phone.heic", f"{RUST}/batch2",
        }


def test_damaged_small_animated_and_misnamed_photos_are_reported():
    with photo_dir() as (root, add):
        whole = add("whole.jpg", Image.effect_noise((300, 300), 80))
        with open(whole, "rb") as f:
            add("truncated.jpg", data=f.read()[:9000])
        add("text.jpg", data=b"not a photo")
        add("small.png", leaf(size=(400, 127)))
        add("png.jpg", leaf((1, 2, 3)), format="PNG")
        add("moving.webp", leaf((9, 9, 9)), save_all=True, append_images=[leaf((200, 9, 9))])
        found = problems(root)
        assert f"{RUST}/whole.jpg" not in found and len(found) == 5
        assert "cannot be read" in found[f"{RUST}/truncated.jpg"]
        assert "cannot be read" in found[f"{RUST}/text.jpg"]
        assert "400x127" in found[f"{RUST}/small.png"]
        assert "really a PNG" in found[f"{RUST}/png.jpg"]
        assert "animated" in found[f"{RUST}/moving.webp"]


def test_duplicates_are_found_across_classes_and_despite_metadata():
    with photo_dir() as (root, add):
        add("a.png", folder="wheat_brown_rust")
        add("b.png", exif=exif_with_gps())
        report = check_photos(root)
        found = [p for label, p in report.problems if label == f"{RUST}/b.png"]
        assert any("duplicate of wheat_brown_rust/a.png" in p for p in found)


def test_each_kind_of_metadata_is_reported_then_stripped():
    text = PngImagePlugin.PngInfo()
    text.add_text("Author", "A. Farmer")
    png_xmp = PngImagePlugin.PngInfo()
    png_xmp.add_itxt("XML:com.adobe.xmp", XMP.decode())
    with photo_dir() as (root, add):
        paths = {
            add("gps.jpg", leaf((1, 90, 9)), exif=exif_with_gps()): "GPS location",
            add("gps.png", leaf((2, 90, 9)), exif=exif_with_gps()): "GPS location",
            add("gps.webp", leaf((3, 90, 9)), exif=exif_with_gps()): "GPS location",
            add("xmp.jpg", data=jpeg_with_xmp()): "XMP",
            add("xmp.png", leaf((4, 90, 9)), pnginfo=png_xmp): "XMP",
            add("xmp.webp", leaf((5, 90, 9)), xmp=XMP): "XMP",
            add("comment.jpg", leaf((60, 90, 9)), comment=b"A. Farmer"): "text comment",
            add("text.png", leaf((7, 90, 9)), pnginfo=text): "text comment",
            add("depth.jpg", leaf((99, 90, 9)), format="MPO", save_all=True,
                append_images=[leaf()]): "embedded second picture",
        }
        found = problems(root)
        for path, kind in paths.items():
            assert kind in found[f"{RUST}/{os.path.basename(path)}"], path

        code, out = run_cli(root, "--strip-metadata")
        assert code == 0, out
        assert out.count("Cleaned ") == len(paths)
        for path in paths:
            with Image.open(path) as img:
                img.load()
                assert find_metadata(img) == [], path
            with open(path, "rb") as f:
                data = f.read()
            assert b"PhoneMaker" not in data and b"Farmer" not in data and b"xmpmeta" not in data


def test_stripping_keeps_rotation_color_profile_and_clean_files():
    with photo_dir() as (root, add):
        # Orientation 6: the camera was held upright, so viewers turn the photo clockwise.
        turned = add("turned.jpg", exif=exif_with_gps(6), icc_profile=b"profile", quality=95)
        clean = add("clean.jpg", leaf((9, 9, 200)))
        with open(clean, "rb") as f:
            before = f.read()
        assert run_cli(root, "--strip-metadata")[0] == 0
        with open(clean, "rb") as f:
            assert f.read() == before
        with Image.open(turned) as img:
            assert img.size == (160, 200) and img.info["icc_profile"] == b"profile"
            red, green, _ = img.getpixel((150, 10))  # top left moved to top right
            assert red > 180 and green < 60
        assert sorted(os.listdir(os.path.join(root, RUST))) == ["clean.jpg", "turned.jpg"]


def test_damaged_exif_is_still_reported_and_stripped():
    with photo_dir() as (root, add):
        add("leaf.jpg", exif=b"Exif\x00\x00garbage")
        assert "EXIF" in problems(root)[f"{RUST}/leaf.jpg"]
        assert run_cli(root, "--strip-metadata")[0] == 0


def test_cli_exit_codes_and_the_repository_folder():
    with photo_dir() as (root, add):
        add("leaf.jpg", folder="rice_blast")
        code, out = run_cli(root)
        assert code == 1 and "Known class folders: wheat_healthy" in out
    code, out = run_cli(os.path.join(REPO, "data", "custom"))
    assert code == 0, out


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print(f"{name}: PASSED")

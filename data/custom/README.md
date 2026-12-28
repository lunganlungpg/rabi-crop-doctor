# Contributed Field Photos

Each folder here holds leaf photos of one crop condition, named `<crop>_<disease>`:

| Folder | Condition |
|:---|:---|
| `wheat_healthy/` | Healthy Wheat (स्वस्थ गेहूँ) |
| `wheat_yellow_rust/` | Wheat Yellow (Stripe) Rust (गेहूँ का पीला रतुआ) |
| `wheat_brown_rust/` | Wheat Brown (Leaf) Rust (गेहूँ का भूरा रतुआ) |
| `mustard_healthy/` | Healthy Mustard (स्वस्थ सरसों) |
| `mustard_alternaria_blight/` | Mustard Alternaria Blight (सरसों का अल्टरनेरिया झुलसा) |
| `mustard_white_rust/` | Mustard White Rust (सरसों का सफेद रतुआ (रोली)) |
| `chickpea_healthy/` | Healthy Chickpea (स्वस्थ चना) |
| `chickpea_ascochyta_blight/` | Chickpea Ascochyta Blight (चने का एस्कोकाइटा झुलसा) |
| `chickpea_fusarium_wilt/` | Chickpea Fusarium Wilt (चने का उकठा रोग (विल्ट)) |
| `potato_healthy/` | Healthy Potato (स्वस्थ आलू) |
| `potato_early_blight/` | Potato Early Blight (आलू का अगेती झुलसा) |
| `potato_late_blight/` | Potato Late Blight (आलू का पछेती झुलसा (महारोग)) |

These are the class ids in [`rabi_crops_knowledge.json`](../rabi_crops_knowledge.json). Create the folder if it does not exist yet. To propose a new condition, open an issue first.

## Photo rules

- `.jpg`, `.jpeg`, `.png`, or `.webp`, at least 128 px on the short side. Convert HEIC photos to JPEG first.
- The whole leaf in focus, in daylight, shade, or overcast light. Natural backgrounds are welcome.
- No people, names, phone numbers, or other identifying details, in the picture or in the file name.
- No EXIF, GPS, XMP, or other metadata. Phones add these by default.
- No duplicates, including the same photo in two folders.
- Consent from the photographer and the field owner, and a diagnosis confirmed by a qualified reviewer.

## Check your photos

Run this from the repository root (it needs `pip install -r requirements.txt`):

```bash
python python/field_photo_intake.py --strip-metadata
```

It removes the metadata, counts the photos per class, and lists anything left to fix. Leave out `--strip-metadata` to check without changing any file. If you installed the Python package, `rabi-photo-check` does the same.

Stripping **overwrites the photos in this folder**, so keep your originals elsewhere. Only photos with metadata are rewritten; JPEG and WebP files are saved again at high quality (95).

The check cannot judge consent, the diagnosis, or what is visible in the picture. Reviewers check those by eye.

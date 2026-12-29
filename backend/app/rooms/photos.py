"""Profile photos: what a picture must be, and who may see it.

The browser crops a picture to a small square JPEG before sending it, but a request can hold
anything. Only the parts that draw the picture are kept: location, camera details, comments,
thumbnails and anything hidden after the picture are dropped here, never stored.
"""

from __future__ import annotations

import base64
import binascii

from app.models import Profile

PHOTO_SIDE = 256
PHOTO_BYTES = 48 * 1024
# Base64 writes three bytes as four letters.
PHOTO_LETTERS = 4 * ((PHOTO_BYTES + 2) // 3)

BAD_PHOTO = "That picture can't be used. Try another photo."

# Tables, one frame header, restart interval and scans: everything a picture needs to draw.
_TABLES = {0xDB, 0xC4, 0xDD}
_FRAMES = {0xC0, 0xC1, 0xC2}
_SCAN, _END = 0xDA, 0xD9


class BadPhoto(ValueError):
    pass


def _scan_end(data: bytes, at: int) -> int:
    """Where the compressed picture data starting at `at` stops: the next real marker."""
    while True:
        at = data.find(b"\xff", at)
        if at < 0 or at + 1 >= len(data):
            raise BadPhoto("The picture is cut short.")
        if data[at + 1] == 0x00 or 0xD0 <= data[at + 1] <= 0xD7:
            at += 2
            continue
        return at


def clean_jpeg(data: bytes) -> bytes:
    """The same picture with nothing but the picture in it, or `BadPhoto`."""
    if not 128 <= len(data) <= PHOTO_BYTES or data[:2] != b"\xff\xd8":
        raise BadPhoto("Not a small JPEG.")
    kept, at, framed, scanned = bytearray(b"\xff\xd8"), 2, False, False
    while True:
        if at + 1 >= len(data) or data[at] != 0xFF:
            raise BadPhoto("Not a complete JPEG.")
        marker = data[at + 1]
        if marker == 0xFF:
            at += 1
            continue
        if marker == _END:
            if not scanned:
                raise BadPhoto("No picture inside.")
            return bytes(kept + b"\xff\xd9")
        if at + 4 > len(data):
            raise BadPhoto("Not a complete JPEG.")
        end = at + 2 + int.from_bytes(data[at + 2 : at + 4])
        if end < at + 4 or end > len(data):
            raise BadPhoto("Not a complete JPEG.")
        if marker in _FRAMES:
            height, width = (int.from_bytes(data[at + n : at + n + 2]) for n in (5, 7))
            if framed or end < at + 10 or (width, height) != (PHOTO_SIDE, PHOTO_SIDE):
                raise BadPhoto("The picture must be one small square.")
            if data[at + 4] != 8 or data[at + 9] not in (1, 3):
                raise BadPhoto("Unsupported colours.")
            framed = True
        elif marker == _SCAN:
            if not framed:
                raise BadPhoto("Not a complete JPEG.")
            end, scanned = _scan_end(data, end), True
        elif marker not in _TABLES:
            # Notes about the picture (EXIF, GPS, colour profiles, comments) stay behind.
            if marker < 0xE0:
                raise BadPhoto("Unsupported JPEG.")
            at = end
            continue
        kept += data[at:end]
        at = end


def read_photo(letters: str) -> bytes:
    try:
        return clean_jpeg(base64.b64decode(letters, validate=True))
    except (binascii.Error, ValueError) as error:
        raise BadPhoto(str(error)) from error


def write_photo(image: bytes) -> str:
    return base64.b64encode(image).decode()


def photo_for(profile: Profile, strangers: bool) -> str | None:
    """The photo's id where friends look, or only a photo made public where strangers do."""
    return profile.photo if profile.photo_public or not strangers else None

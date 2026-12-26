"""Owner A. Render the Rosetta Rx icon at install sizes using the Python standard library.

The outlines match client/public/icons/app.svg. Supersampling keeps the edges
smooth on small home-screen icons. Run from any directory with Python 3.
"""

import math
from pathlib import Path
import struct
import zlib


def curve(start, control1, control2, end):
    """Approximate a cubic Bezier curve with short line segments."""
    points = []
    for step in range(1, 25):
        t = step / 24
        u = 1 - t
        points.append(tuple(u**3 * start[i] + 3 * u**2 * t * control1[i]
                            + 3 * u * t**2 * control2[i] + t**3 * end[i]
                            for i in range(2)))
    return points


def outlines():
    """Return the outer letter and its opening in SVG coordinates."""
    outer = [(53, 48), (101, 48)]
    outer += curve((101, 48), (125, 48), (139, 61), (139, 82))
    outer += curve((139, 82), (139, 97), (131, 107), (118, 112))
    outer += [(143, 144), (116, 144), (95, 116), (76, 116), (76, 144), (53, 144)]
    inner = [(76, 68), (76, 97), (99, 97)]
    inner += curve((99, 97), (110, 97), (116, 92), (116, 82))
    inner += curve((116, 82), (116, 73), (110, 68), (99, 68))
    return [outer, inner]


def spans_at(y, contours):
    """Find filled spans using the even-odd rule for the letter opening."""
    crossings = []
    for contour in contours:
        for start, end in zip(contour, contour[1:] + contour[:1]):
            if min(start[1], end[1]) <= y < max(start[1], end[1]):
                crossings.append(start[0] + (y - start[1]) * (end[0] - start[0]) / (end[1] - start[1]))
    crossings.sort()
    return zip(crossings[::2], crossings[1::2])


def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data) & 0xffffffff)


def render(size):
    """Render a transparent PNG with four samples along each axis."""
    samples = 4
    scale = size * samples / 192
    width = size * samples
    rows = []
    contours = outlines()
    for pixel_y in range(size):
        coverage = [0] * size
        white = [0] * size
        for sub_y in range(samples):
            y = (pixel_y * samples + sub_y + 0.5) / scale
            distance = max(36 - y, y - 156, 0)
            inset = 36 - math.sqrt(max(0, 36**2 - distance**2))
            left = max(0, math.ceil(inset * scale - 0.5))
            right = min(width, math.ceil((192 - inset) * scale - 0.5))
            for x in range(left, right):
                coverage[x // samples] += 1
            for start, end in spans_at(y, contours):
                for x in range(max(0, math.ceil(start * scale - 0.5)), min(width, math.ceil(end * scale - 0.5))):
                    white[x // samples] += 1
        row = bytearray([0])
        for count, letter in zip(coverage, white):
            if not count:
                row.extend((0, 0, 0, 0))
            else:
                color = tuple(round((base * (count - letter) + 255 * letter) / count) for base in (19, 78, 74))
                row.extend((*color, round(255 * count / samples**2)))
        rows.append(row)
    header = struct.pack('!2I5B', size, size, 8, 6, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b'')


if __name__ == '__main__':
    icon_dir = Path(__file__).resolve().parents[1] / 'client' / 'public' / 'icons'
    for icon_size in (192, 512):
        (icon_dir / f'app-{icon_size}.png').write_bytes(render(icon_size))

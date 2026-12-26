"""Owner A. Check the dimensions and reproducibility of the install icons."""

from pathlib import Path
import struct
import unittest

from generate_app_icons import render


class AppIconTests(unittest.TestCase):
    def test_png_dimensions(self):
        icon_dir = Path(__file__).resolve().parents[1] / 'client' / 'public' / 'icons'
        for size in (192, 512):
            with self.subTest(size=size):
                data = (icon_dir / f'app-{size}.png').read_bytes()
                self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
                self.assertEqual(data[12:16], b'IHDR')
                self.assertEqual(struct.unpack('!2I', data[16:24]), (size, size))

    def test_small_icon_is_reproducible(self):
        path = Path(__file__).resolve().parents[1] / 'client' / 'public' / 'icons' / 'app-192.png'
        self.assertEqual(path.read_bytes(), render(192))


if __name__ == '__main__':
    unittest.main()

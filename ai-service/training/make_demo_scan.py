"""@file ai-service/training/make_demo_scan.py - Creates a fictional scan fixture.
@owner A
@author A (written with ChatGPT)
@explain The image uses existing demo text for repeatable OCR checks.
@dependsOn Pillow
@usedBy manual patient scan tests
@contract none
@status real
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def main():
    image = Image.new("RGB", (1100, 260), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=40)
    draw.text((35, 35), "Tab FeverEase 500 mg BD x 5 days", fill="black", font=font)
    draw.text((35, 110), "Tab ColdAway Plus 1-0-1", fill="black", font=font)
    path = Path(__file__).resolve().parents[2] / "data" / "synthetic_prescriptions" / "demo-scan.png"
    image.save(path)
    print(path)


if __name__ == "__main__":
    main()

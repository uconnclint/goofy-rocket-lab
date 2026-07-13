from pathlib import Path
from PIL import Image


FRAME_CHECKS = {
    "environment": {
        "path": Path("public/assets/environment.png"),
        "allowed_edge_touches": {"grass", "glitter-cloud", "sparkles"},
        "frames": {
            "cloud-big": (32, 20, 496, 286),
            "cloud-small": (560, 80, 288, 184),
            "sun": (900, 0, 390, 320),
            "launch-pad": (1288, 36, 380, 286),
            "grass": (32, 446, 592, 118),
            "lunch-flag": (678, 322, 246, 268),
            "bell": (960, 320, 240, 300),
            "glitter-cloud": (1292, 350, 348, 240),
            "soup-marker": (0, 590, 350, 320),
            "moon-flag": (340, 600, 330, 310),
            "flame-puff": (700, 650, 230, 240),
            "confetti": (1000, 618, 300, 276),
            "sparkles": (1364, 640, 300, 236),
        },
    }
}


def frame_touches_edge(bbox: tuple[int, int, int, int], width: int, height: int) -> list[str]:
    left, top, right, bottom = bbox
    touches = []

    if left <= 2:
        touches.append("left")
    if top <= 2:
        touches.append("top")
    if right >= width - 2:
        touches.append("right")
    if bottom >= height - 2:
        touches.append("bottom")

    return touches


def main() -> None:
    failures: list[str] = []

    for sheet_name, sheet in FRAME_CHECKS.items():
        image = Image.open(sheet["path"]).convert("RGBA")
        sheet_width, sheet_height = image.size

        for frame_name, (x, y, width, height) in sheet["frames"].items():
            if x < 0 or y < 0 or x + width > sheet_width or y + height > sheet_height:
                failures.append(f"{sheet_name}:{frame_name} exceeds sheet bounds")
                continue

            alpha = image.crop((x, y, x + width, y + height)).getchannel("A")
            bbox = alpha.getbbox()

            if not bbox:
                failures.append(f"{sheet_name}:{frame_name} contains no visible pixels")
                continue

            touches = frame_touches_edge(bbox, width, height)

            if touches and frame_name not in sheet["allowed_edge_touches"]:
                failures.append(f"{sheet_name}:{frame_name} touches {', '.join(touches)} edge")

    badges = Image.open("public/assets/badges.png").convert("RGBA")
    corners = [
        badges.getpixel((0, 0))[3],
        badges.getpixel((badges.width - 1, 0))[3],
        badges.getpixel((0, badges.height - 1))[3],
        badges.getpixel((badges.width - 1, badges.height - 1))[3],
    ]

    if any(alpha != 0 for alpha in corners):
        failures.append("badges sheet corners are not transparent")

    for row in range(4):
        for col in range(4):
            left = round((badges.width / 4) * col)
            top = round((badges.height / 4) * row)
            right = round((badges.width / 4) * (col + 1))
            bottom = round((badges.height / 4) * (row + 1))
            alpha = badges.crop((left, top, right, bottom)).getchannel("A")

            if not alpha.getbbox():
                failures.append(f"badges:{row},{col} contains no visible pixels")

    if failures:
        print("Asset frame QA failed:")
        for failure in failures:
            print(f"- {failure}")
        raise SystemExit(1)

    print("Asset frame QA passed.")


if __name__ == "__main__":
    main()

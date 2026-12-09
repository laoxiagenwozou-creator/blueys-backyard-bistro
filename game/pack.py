#!/usr/bin/env python3
"""Single-file offline packer for Bluey's Backyard Bistro.

Bundles CSS, modular JS files, inline SVG artwork, and any Base64-encoded
offline MP3 voice clips in `game/audio/` into one self-contained HTML file
at `game/preview/index.html`.

Safety guarantees:
  - Single-pass regex replacement (replaced payloads are never re-scanned)
  - `</script` escaping (`<\\/script`) inside all inline script blocks
"""

from __future__ import annotations

import base64
import json
import re
from pathlib import Path

JS_MODULES = [
    "catalog.js",
    "profile.js",
    "order.js",
    "audio.js",
    "scenes.js",
    "ui.js",
    "game.js",
]

END_SCRIPT_RE = re.compile(r"</script", re.IGNORECASE)
BLOCK_RE = re.compile(
    r"<!--\s*PACK:(STYLE|SOUND_DATA|SCRIPTS)\s*-->.*?<!--\s*/PACK:\1\s*-->",
    re.DOTALL,
)


def escape_inline_script(js_text: str) -> str:
    """Prevent premature closing of inline <script> blocks."""
    return END_SCRIPT_RE.sub(r"<\/script", js_text)


def load_audio_base64_map(audio_dir: Path) -> dict[str, str]:
    sound_data: dict[str, str] = {}
    if not audio_dir.exists():
        return sound_data
    for mp3_path in sorted(audio_dir.glob("*.mp3")):
        raw = mp3_path.read_bytes()
        if not raw:
            continue
        b64 = base64.b64encode(raw).decode("ascii")
        sound_data[mp3_path.stem] = f"data:audio/mpeg;base64,{b64}"
    return sound_data


def pack_game(game_dir: Path | None = None, output_path: Path | None = None) -> dict[str, int | str]:
    gdir = (game_dir or Path(__file__).resolve().parent).resolve()
    out_file = (output_path or (gdir / "preview" / "index.html")).resolve()
    out_file.parent.mkdir(parents=True, exist_ok=True)

    template = (gdir / "index.html").read_text(encoding="utf-8")
    css_text = (gdir / "style.css").read_text(encoding="utf-8")

    sound_map = load_audio_base64_map(gdir / "audio")
    sound_json = json.dumps(sound_map, ensure_ascii=True, separators=(",", ":"))
    sound_script = f"<script>\nwindow.SOUND_DATA = {escape_inline_script(sound_json)};\n</script>"

    js_parts: list[str] = []
    for mod_name in JS_MODULES:
        mod_path = gdir / mod_name
        if not mod_path.exists():
            raise FileNotFoundError(f"Missing JS module: {mod_path}")
        src = mod_path.read_text(encoding="utf-8")
        js_parts.append(f"/* ===== {mod_name} ===== */\n{escape_inline_script(src)}")

    scripts_block = "<script>\n" + "\n\n".join(js_parts) + "\n</script>"
    style_block = f"<style>\n{css_text}\n</style>"

    replacements = {
        "STYLE": style_block,
        "SOUND_DATA": sound_script,
        "SCRIPTS": scripts_block,
    }

    seen_blocks: set[str] = set()

    def single_pass_replace(match: re.Match[str]) -> str:
        key = match.group(1)
        seen_blocks.add(key)
        return replacements[key]

    bundled = BLOCK_RE.sub(single_pass_replace, template)

    missing = set(replacements.keys()) - seen_blocks
    if missing:
        raise RuntimeError(f"Template missing required PACK markers: {sorted(missing)}")

    out_file.write_text(bundled, encoding="utf-8")
    size_bytes = out_file.stat().st_size

    return {
        "output": str(out_file),
        "bytes": size_bytes,
        "audio_clips": len(sound_map),
        "js_modules": len(JS_MODULES),
    }


def main() -> None:
    info = pack_game()
    kb = float(info["bytes"]) / 1024.0
    print(
        f"[pack.py] Built {info['output']} "
        f"({info['bytes']} bytes / {kb:.1f} KB, "
        f"{info['js_modules']} JS modules, {info['audio_clips']} audio clips)"
    )


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Generate compact offline English MP3 voice clips for Bluey's Backyard Bistro.

Uses Microsoft Edge TTS (`edge_tts`) with a complete Heeler family 3-voice cast:
  - Child voice: en-US-AnaNeural (Bluey / Bingo, counting, ingredients, polite cues)
  - Australian Dad voice: en-AU-WilliamMultilingualNeural (Bandit's iconic phrases)
  - Australian Mum voice: en-AU-NatashaNeural (Chilli's warm Australian dining lines)

Optional lightweight 32kbps mono MP3 compression via `ffmpeg` if installed.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import shutil
import subprocess
import sys
from pathlib import Path

CHILD_VOICE = "en-US-AnaNeural"
DAD_VOICE = "en-AU-WilliamMultilingualNeural"
MUM_VOICE = "en-AU-NatashaNeural"

CLIPS = [
    # Numbers 0-10 (child voice)
    ("num_0", CHILD_VOICE, "Zero!", "-5%"),
    ("num_1", CHILD_VOICE, "One!", "-5%"),
    ("num_2", CHILD_VOICE, "Two!", "-5%"),
    ("num_3", CHILD_VOICE, "Three!", "-5%"),
    ("num_4", CHILD_VOICE, "Four!", "-5%"),
    ("num_5", CHILD_VOICE, "Five!", "-5%"),
    ("num_6", CHILD_VOICE, "Six!", "-5%"),
    ("num_7", CHILD_VOICE, "Seven!", "-5%"),
    ("num_8", CHILD_VOICE, "Eight!", "-5%"),
    ("num_9", CHILD_VOICE, "Nine!", "-5%"),
    ("num_10", CHILD_VOICE, "Ten!", "-5%"),
    # Connectors & polite words
    ("word_and", CHILD_VOICE, "and", "-5%"),
    ("word_more", CHILD_VOICE, "more", "-5%"),
    ("word_no", CHILD_VOICE, "no", "-5%"),
    ("polite_please", CHILD_VOICE, "please!", "-5%"),
    ("polite_may_i_have", CHILD_VOICE, "May I have", "-6%"),
    ("polite_here_you_go", CHILD_VOICE, "Here you go!", "-4%"),
    ("polite_thank_you", CHILD_VOICE, "Thank you!", "-4%"),
    # Ingredients (singular & plural)
    ("ing_red_pepper", CHILD_VOICE, "red pepper", "-6%"),
    ("ing_red_peppers", CHILD_VOICE, "red peppers", "-6%"),
    ("ing_yellow_pepper", CHILD_VOICE, "yellow pepper", "-6%"),
    ("ing_yellow_peppers", CHILD_VOICE, "yellow peppers", "-6%"),
    ("ing_green_pepper", CHILD_VOICE, "green pepper", "-6%"),
    ("ing_green_peppers", CHILD_VOICE, "green peppers", "-6%"),
    ("ing_tomato", CHILD_VOICE, "tomato", "-6%"),
    ("ing_tomatoes", CHILD_VOICE, "tomatoes", "-6%"),
    ("ing_lettuce", CHILD_VOICE, "lettuce", "-6%"),
    ("ing_lettuce_leaves", CHILD_VOICE, "lettuce leaves", "-6%"),
    ("ing_strawberry", CHILD_VOICE, "strawberry", "-6%"),
    ("ing_strawberries", CHILD_VOICE, "strawberries", "-6%"),
    ("ing_banana", CHILD_VOICE, "banana", "-6%"),
    ("ing_bananas", CHILD_VOICE, "bananas", "-6%"),
    ("ing_kiwi", CHILD_VOICE, "kiwi", "-6%"),
    ("ing_kiwis", CHILD_VOICE, "kiwis", "-6%"),
    ("ing_blueberry", CHILD_VOICE, "blueberry", "-6%"),
    ("ing_blueberries", CHILD_VOICE, "blueberries", "-6%"),
    ("ing_cream", CHILD_VOICE, "cream", "-6%"),
    ("ing_creams", CHILD_VOICE, "creams", "-6%"),
    ("ing_edamame", CHILD_VOICE, "edamame bean", "-6%"),
    ("ing_edamame_beans", CHILD_VOICE, "edamame beans", "-6%"),
    ("ing_bread", CHILD_VOICE, "bread", "-6%"),
    ("ing_bread_slices", CHILD_VOICE, "bread slices", "-6%"),
    ("ing_cheese", CHILD_VOICE, "cheese", "-6%"),
    ("ing_cheese_slices", CHILD_VOICE, "cheese slices", "-6%"),
    ("ing_bacon", CHILD_VOICE, "bacon", "-6%"),
    ("ing_bacon_strips", CHILD_VOICE, "bacon strips", "-6%"),
    ("ing_baked_beans", CHILD_VOICE, "baked beans", "-6%"),
    # Takeaway Shop ingredients (S01E14)
    ("ing_spring_roll", CHILD_VOICE, "spring roll", "-6%"),
    ("ing_spring_rolls", CHILD_VOICE, "spring rolls", "-6%"),
    ("ing_noodles", CHILD_VOICE, "noodles", "-6%"),
    ("ing_dumpling", CHILD_VOICE, "dumpling", "-6%"),
    ("ing_dumplings", CHILD_VOICE, "dumplings", "-6%"),
    ("ing_rice", CHILD_VOICE, "rice", "-6%"),
    ("ing_rice_bowls", CHILD_VOICE, "rice bowls", "-6%"),
    ("ing_fortune_cookie", CHILD_VOICE, "fortune cookie", "-6%"),
    ("ing_fortune_cookies", CHILD_VOICE, "fortune cookies", "-6%"),
    ("takeaway_prefix", CHILD_VOICE, "Takeaway!", "-4%"),
    # Child gameplay phrases
    ("child_pavlova_with", CHILD_VOICE, "Pavlova with", "-6%"),
    ("child_edamame_order", CHILD_VOICE, "Ooh! Edamame beans, please!", "-5%"),
    ("child_make_anything", CHILD_VOICE, "Make anything yummy you like!", "-5%"),
    ("child_put_food_first", CHILD_VOICE, "Put some yummy food on the plate first!", "-5%"),
    ("child_yummy", CHILD_VOICE, "Yummy!", "+0%"),
    ("child_wackadoo", CHILD_VOICE, "Wackadoo!", "+4%"),
    ("child_hooray", CHILD_VOICE, "Hooray!", "+4%"),
    ("hint_almost", CHILD_VOICE, "Almost!", "-4%"),
    ("hint_oops", CHILD_VOICE, "Oops!", "-4%"),
    ("hint_oops_too_many", CHILD_VOICE, "Oops, too many", "-5%"),
    # Dad Bandit (Australian English) iconic lines
    ("dad_bonjour", DAD_VOICE, "Bonjour!", "+0%"),
    ("dad_wackadoo", DAD_VOICE, "Wackadoo!", "+4%"),
    ("dad_yummy", DAD_VOICE, "Yummy!", "+0%"),
    ("dad_smoochy_kiss", DAD_VOICE, "Smoochy kiss!", "+0%"),
    ("dad_ooh_la_la", DAD_VOICE, "Ooh la la!", "+0%"),
    ("dad_biscuits", DAD_VOICE, "Oh, biscuits! That is wacky!", "+0%"),
    ("dad_table_for_two", DAD_VOICE, "Ring ring! Table for two, please!", "-4%"),
    # Mum Chilli (Australian English) warm lines
    ("mum_lovely", MUM_VOICE, "Oh, lovely! Thank you, sweetie!", "-3%"),
    ("mum_may_i_have", MUM_VOICE, "May I have the special, please?", "-4%"),
    ("mum_may_i_have_prefix", MUM_VOICE, "May I have", "-4%"),
    ("mum_thank_you", MUM_VOICE, "Thank you so much!", "-3%"),
    ("mum_yummy", MUM_VOICE, "Mmm, delicious!", "-2%"),
    ("mum_smoochy_kiss", MUM_VOICE, "Aw, smoochy kiss!", "-2%"),
    ("mum_almost", MUM_VOICE, "Almost there, darling!", "-4%"),
    # Takeaway Fortune Cookie parent-child prompts
    ("fc_kangaroo", CHILD_VOICE, "Jump like a kangaroo!", "-3%"),
    ("fc_hug_dad", CHILD_VOICE, "Give Dad a big hug!", "-3%"),
    ("fc_dinosaur", CHILD_VOICE, "Roar like a dinosaur!", "-3%"),
    ("fc_dance", CHILD_VOICE, "Do a silly dance!", "-3%"),
    ("fc_kiss_mum", CHILD_VOICE, "Give Mum a smoochy kiss!", "-3%"),
    ("fc_wiggle", CHILD_VOICE, "Wiggle your tail like Bluey!", "-3%"),
    ("fc_high_five", CHILD_VOICE, "High five everyone nearby!", "-3%"),
    ("fc_spin", CHILD_VOICE, "Spin around like a helicopter!", "-3%"),
]


async def synth_one(edge_tts_mod, out_dir: Path, ffmpeg_bin: str | None, key: str, voice: str, text: str, rate: str, force: bool, proxy: str | None):
    target = out_dir / f"{key}.mp3"
    if target.exists() and target.stat().st_size > 128 and not force:
        return key, voice, "skipped", target.stat().st_size

    raw_path = out_dir / f"{key}.raw.mp3"
    kwargs = {"text": text, "voice": voice, "rate": rate}
    if proxy:
        kwargs["proxy"] = proxy

    last_err = None
    for attempt in range(4):
        try:
            raw_path.unlink(missing_ok=True)
            communicate = edge_tts_mod.Communicate(**kwargs)
            await communicate.save(str(raw_path))
            if raw_path.exists() and raw_path.stat().st_size > 128:
                break
        except Exception as err:  # noqa: BLE001
            last_err = err
            await asyncio.sleep(0.8 * (attempt + 1))
    else:
        raw_path.unlink(missing_ok=True)
        raise RuntimeError(f"Failed to synthesize {key} ({voice}): {last_err}")

    if ffmpeg_bin:
        cmd = [
            ffmpeg_bin,
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(raw_path),
            "-ac",
            "1",
            "-ar",
            "24000",
            "-b:a",
            "32k",
            str(target),
        ]
        subprocess.run(cmd, check=True)
        raw_path.unlink(missing_ok=True)
    else:
        raw_path.replace(target)

    return key, voice, "generated", target.stat().st_size


async def main_async(args):
    try:
        import edge_tts  # type: ignore
    except ImportError:
        print(
            "[record_voices] edge_tts is not installed. Install with: pip install edge-tts",
            file=sys.stderr,
        )
        return 1

    out_dir = Path(args.output).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    for stale in out_dir.glob("*.raw.mp3"):
        stale.unlink(missing_ok=True)
    ffmpeg_bin = None if args.no_ffmpeg else shutil.which("ffmpeg")
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or os.environ.get("HTTP_PROXY") or os.environ.get("http_proxy")

    print(f"[record_voices] Output dir: {out_dir}")
    print(f"[record_voices] ffmpeg compression: {'enabled (32kbps mono)' if ffmpeg_bin else 'not found (raw edge-tts mp3)'}")

    sem = asyncio.Semaphore(2)

    async def run_item(key: str, voice: str, text: str, rate: str):
        async with sem:
            return await synth_one(edge_tts, out_dir, ffmpeg_bin, key, voice, text, rate, args.force, proxy)

    results = await asyncio.gather(*(run_item(k, v, t, r) for k, v, t, r in CLIPS))

    total_bytes = 0
    generated = 0
    skipped = 0
    for key, voice, status, size in results:
        total_bytes += size
        if status == "generated":
            generated += 1
        else:
            skipped += 1
        print(f"  - {key:24s} [{status:9s}] {size:6d} B  ({voice})")

    print(f"[record_voices] Done: {generated} generated, {skipped} skipped, total {total_bytes / 1024:.1f} KB")
    return 0


def main():
    default_out = Path(__file__).resolve().parent / "audio"
    parser = argparse.ArgumentParser(description="Generate Edge TTS clips for Bluey's Backyard Bistro")
    parser.add_argument("--output", default=str(default_out), help="Target directory for .mp3 files")
    parser.add_argument("--force", action="store_true", help="Regenerate existing .mp3 files")
    parser.add_argument("--no-ffmpeg", action="store_true", help="Skip ffmpeg 32kbps compression")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(main_async(args)))


if __name__ == "__main__":
    main()

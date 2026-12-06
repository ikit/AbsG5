"""
Recale les repères du découpage musical de la cérémonie AGPA sur les temps forts du morceau.

Usage :
    pip install librosa soundfile
    python scripts/agpa-snap-cues.py <dossier ABSG_FILES/agpa> [--max-shift 0.5]

Lit final.json + final.mp3 et écrit final.synced.json (même schéma, final.json n'est pas modifié).
Les débuts de section visent en priorité les attaques fortes (onsets), les changements de photo
les temps (beats). Chaque photo garde au moins 4 secondes d'affichage.
"""
import argparse
import copy
import json
import os

import librosa
import numpy as np

MIN_PHOTO_SECONDS = 4.0


def timecode(t):
    m, s = divmod(t, 60)
    return f"{int(m):02d}:{s:06.3f}"


def nearest(t, candidates, max_shift):
    if len(candidates) == 0:
        return t
    best = candidates[np.argmin(np.abs(candidates - t))]
    return float(best) if abs(best - t) <= max_shift else t


def set_interval(obj, start, end):
    obj["start_seconds"] = round(start, 3)
    obj["end_seconds"] = round(end, 3)
    obj["start_timecode"] = timecode(start)
    obj["end_timecode"] = timecode(end)
    obj["duration_seconds"] = round(end - start, 3)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder")
    parser.add_argument("--max-shift", type=float, default=0.5)
    args = parser.parse_args()

    with open(os.path.join(args.folder, "final.json"), encoding="utf-8") as f:
        cues = json.load(f)

    y, sr = librosa.load(os.path.join(args.folder, cues["audio_file"]), sr=22050, mono=True)
    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    tempo, beat_frames = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr)
    beats = librosa.frames_to_time(beat_frames, sr=sr)
    onset_frames = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr)
    strong = onset_frames[onset_env[onset_frames] >= np.percentile(onset_env[onset_frames], 75)]
    strong_onsets = librosa.frames_to_time(strong, sr=sr)
    max_shift = args.max_shift

    def snap_section(t):
        s = nearest(t, strong_onsets, max_shift)
        return s if s != t else nearest(t, beats, max_shift)

    out = copy.deepcopy(cues)
    report = []
    sections = out["sections"]

    # 1. Débuts de section (la première reste à 0)
    starts = [0.0] + [snap_section(s["start_seconds"]) for s in sections[1:]]
    for idx, s in enumerate(sections):
        end = starts[idx + 1] if idx + 1 < len(sections) else s["end_seconds"]
        report.append((s["label"], s["start_seconds"], starts[idx]))
        set_interval(s, starts[idx], end)

    for s in sections:
        # 2. Sous-sections (remerciements / pêle-mêle)
        subs = s.get("subsections", [])
        for idx, sub in enumerate(subs):
            start = s["start_seconds"] if idx == 0 else snap_section(sub["start_seconds"])
            if idx > 0:
                report.append((sub["label"], sub["start_seconds"], start))
                subs[idx - 1]["end_seconds"] = start
                set_interval(subs[idx - 1], subs[idx - 1]["start_seconds"], start)
            set_interval(sub, start, s["end_seconds"] if idx == len(subs) - 1 else sub["end_seconds"])

        # 3. Annonce + photos d'un lauréat
        if "rank" not in s:
            continue
        announce = s["announcement"]
        photos = s["photos"]
        first = nearest(photos[0]["start_seconds"], beats, max_shift)
        set_interval(announce, s["start_seconds"], first)
        step = (s["end_seconds"] - first) / len(photos)
        times = [first]
        for i in range(1, len(photos)):
            ideal = first + i * step
            t = nearest(ideal, beats, max_shift)
            times.append(t if t - times[-1] >= MIN_PHOTO_SECONDS else ideal)
        for i, p in enumerate(photos):
            report.append((f"{s['label']} photo {p['index']}", p["start_seconds"], times[i]))
            end = times[i + 1] if i + 1 < len(photos) else s["end_seconds"]
            set_interval(p, times[i], end)
        s["photo_duration_seconds"] = round(step, 3)

    for tr in out.get("transitions", []):
        target = next((x for x in sections if x["id"] == tr["to"]), None)
        target = target or next(sub for x in sections for sub in x.get("subsections", []) if sub["id"] == tr["to"])
        tr["at_seconds"] = target["start_seconds"]
        tr["timecode"] = target["start_timecode"]

    out["timing_status"] = "Repères recalés automatiquement sur les temps forts (scripts/agpa-snap-cues.py) ; à confirmer à l'écoute."
    out["bpm"] = round(float(np.atleast_1d(tempo)[0]), 1)
    out["beats"] = [round(float(b), 3) for b in beats]

    with open(os.path.join(args.folder, "final.synced.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    print(f"Tempo estimé : {out['bpm']} BPM, {len(beats)} temps, {len(strong_onsets)} attaques fortes")
    print(f"{'Repère':<40} {'Avant':>10} {'Après':>10} {'Écart':>8}")
    for label, before, after in report:
        print(f"{label:<40} {timecode(before):>10} {timecode(after):>10} {after - before:+8.3f}")


if __name__ == "__main__":
    main()

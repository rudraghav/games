#!/usr/bin/env python3
"""Make the party DJ's records from nothing but arithmetic.

Every sound is synthesised here, so the records are ours: no samples, no recordings and no
licence. Each one is 32 bars at 120 BPM (64 seconds), the same tempo as the party's shared dance
clock, and is mixed on a circle, so its end already runs into its beginning.

    backend/.venv/bin/python scripts/make_party_records.py [name ...]

Needs numpy (already a backend dependency) and ffmpeg. Files go to apps/web/public/venue-audio.
Each file carries half a second of the loop again at both ends. The player loops 64 seconds from
inside the file, so an MP3's encoder delay never becomes a gap.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[1] / "apps/web/public/venue-audio"
RATE = 44_100
STEP = 0.125  # a sixteenth at 120 BPM
BARS = 32
LENGTH = int(BARS * 16 * STEP * RATE)
EDGE = RATE // 2
LOUDNESS = -17.0

A4 = 440.0
NOTES = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}


def hz(note: str) -> float:
    name, octave = re.fullmatch(r"([A-G]b?)(\d)", note).groups()
    return A4 * 2 ** ((NOTES[name] - 9) / 12 + int(octave) - 4)


def seconds(length: float) -> np.ndarray:
    return np.arange(int(length * RATE)) / RATE


def fade(signal: np.ndarray, attack: float = 0.002, release: float = 0.012) -> np.ndarray:
    a, r = int(attack * RATE), int(release * RATE)
    signal[:a] *= np.linspace(0, 1, a)
    signal[-r:] *= np.linspace(1, 0, r)
    return signal


class Track:
    """Named stereo buses on a circle of 64 seconds."""

    def __init__(self, seed: int):
        self.random = np.random.default_rng(seed)
        self.buses: dict[str, np.ndarray] = {}
        self.kicks: list[float] = []

    def add(self, bus: str, bar: float, step: float, signal: np.ndarray, gain: float = 1, pan: float = 0) -> None:
        target = self.buses.setdefault(bus, np.zeros((2, LENGTH)))
        start = int((bar * 16 + step) * STEP * RATE)
        where = (start + np.arange(len(signal))) % LENGTH
        angle = (pan + 1) * np.pi / 4
        target[0][where] += signal * gain * np.cos(angle) * 1.414
        target[1][where] += signal * gain * np.sin(angle) * 1.414

    # Drums -------------------------------------------------------------
    def kick(self, bar: float, step: float, gain: float = 1, soft: bool = False) -> None:
        t = seconds(0.42)
        pitch = 47 + (70 if soft else 125) * np.exp(-t * 36)
        body = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t * (9 if soft else 7.5))
        click = self.random.normal(size=len(t)) * np.exp(-t * 420) * (0.05 if soft else 0.16)
        self.add("kick", bar, step, fade(body + click, 0.0008), gain)
        self.kicks.append((bar * 16 + step) * STEP)

    def noise(self, length: float, low: float, high: float) -> np.ndarray:
        n = int(length * RATE)
        spectrum = np.fft.rfft(self.random.normal(size=n))
        f = np.fft.rfftfreq(n, 1 / RATE) + 1e-6
        spectrum *= 1 / (1 + (low / f) ** 6) / (1 + (f / high) ** 6)
        wave = np.fft.irfft(spectrum, n)
        return wave / np.abs(wave).max()

    def clap(self, bar: float, step: float, gain: float = 0.42) -> None:
        t = seconds(0.3)
        envelope = np.exp(-np.maximum(0, t - 0.026) * 19) * (t >= 0.026)
        for burst in (0, 0.009, 0.018):
            envelope += np.exp(-np.maximum(0, t - burst) * 260) * (t >= burst) * 0.75
        self.add("snare", bar, step, fade(self.noise(0.3, 850, 5200) * envelope, 0.0005), gain)

    def hat(self, bar: float, step: float, gain: float = 0.14, open_: bool = False, pan: float = 0.18) -> None:
        t = seconds(0.3 if open_ else 0.07)
        self.add("tops", bar, step, fade(self.noise(len(t) / RATE, 7200, 15500) * np.exp(-t * (15 if open_ else 65))), gain, pan)

    def shaker(self, bar: float, step: float, gain: float = 0.07, pan: float = -0.35) -> None:
        t = seconds(0.1)
        shape = np.minimum(1, t / 0.018) * np.exp(-np.maximum(0, t - 0.018) * 45)
        self.add("tops", bar, step, fade(self.noise(0.1, 4800, 11500) * shape), gain, pan)

    def rim(self, bar: float, step: float, gain: float = 0.2, pan: float = 0.25) -> None:
        t = seconds(0.07)
        self.add("snare", bar, step, fade((np.sin(2 * np.pi * 1720 * t) + 0.6 * np.sin(2 * np.pi * 2480 * t)) * np.exp(-t * 75)), gain, pan)

    def drum(self, bar: float, step: float, pitch: float, gain: float, pan: float = 0, bend: float = 0.35, decay: float = 13, slap: float = 0.1) -> None:
        """A hand drum: a skin that settles to its pitch, with the slap of a palm."""
        t = seconds(0.4)
        f = pitch * (1 + bend * np.exp(-t * 48))
        skin = np.sin(2 * np.pi * np.cumsum(f) / RATE) + 0.35 * np.sin(2 * np.pi * np.cumsum(f * 1.59) / RATE) * np.exp(-t * 22)
        self.add("hands", bar, step, fade(skin * np.exp(-t * decay) + slap * self.noise(0.4, 1500, 7000) * np.exp(-t * 150), 0.001), gain, pan)

    # Notes -------------------------------------------------------------
    @staticmethod
    def filtered(f: float, t: np.ndarray, cutoff: np.ndarray | float, odd: bool = False, detune: float = 0) -> np.ndarray:
        """A saw (or a square) through a soft low-pass, summed harmonic by harmonic. No aliasing."""
        out = np.zeros(len(t))
        for cents in ((-detune, detune) if detune else (0,)):
            pitch = f * 2 ** (cents / 1200)
            for k in range(1, 40, 2 if odd else 1):
                if k * pitch > 9000:
                    break
                gain = np.exp(-((k * pitch / cutoff) ** 2)) / k
                if np.max(gain) < 0.002:
                    break
                out += gain * np.sin(2 * np.pi * k * pitch * t + k * cents)
        return out / (2 if detune else 1)

    def bass(self, bar: float, step: float, note: str, length: float = 2, gain: float = 0.34, bite: float = 620, sub: float = 0.5) -> None:
        t = seconds(length * STEP)
        f = hz(note)
        wave = self.filtered(f, t, 170 + bite * np.exp(-t * 13)) + sub * np.sin(2 * np.pi * f * t)
        self.add("bass", bar, step, fade(wave * np.exp(-t * 1.6), 0.004, 0.02), gain)

    def keys(self, bar: float, step: float, chord: str, length: float = 6, gain: float = 0.085, bright: float = 1.1, bus: str = "keys") -> None:
        """An electric piano: a sine that growls when struck, a little bell on top."""
        t = seconds(length * STEP + 0.12)
        for i, note in enumerate(chord.split()):
            f = hz(note)
            growl = bright * np.exp(-t * 4.5) * np.sin(2 * np.pi * f * t)
            bell = 0.13 * np.exp(-t * 16) * np.sin(2 * np.pi * f * 7.01 * t)
            wave = (np.sin(2 * np.pi * f * t + growl) + bell) * np.exp(-t * (1.5 + f / 900))
            wobble = 1 + 0.12 * np.sin(2 * np.pi * 4.7 * t + i)
            self.add(bus, bar, step + i * 0.05, fade(wave * wobble, 0.003, 0.09), gain, -0.45 + 0.9 * (i % 3) / 2)

    def pad(self, bar: float, chord: str, bars: float = 2, gain: float = 0.035, cutoff: float = 900) -> None:
        t = seconds(bars * 2 + 1.1)
        shape = np.minimum(1, t / 0.9) * np.minimum(1, (t[-1] - t) / 1.1)
        sweep = cutoff * (1 + 0.35 * np.sin(2 * np.pi * t / (bars * 2) - 1))
        for i, note in enumerate(chord.split()):
            self.add("pad", bar, 0, self.filtered(hz(note), t, sweep, detune=7) * shape, gain, (-0.7, 0.7, -0.3, 0.3, 0)[i % 5])

    def stab(self, bar: float, step: float, chord: str, length: float = 1.5, gain: float = 0.06, cutoff: float = 2300, bus: str = "stab") -> None:
        t = seconds(length * STEP + 0.08)
        for i, note in enumerate(chord.split()):
            wave = self.filtered(hz(note), t, 260 + cutoff * np.exp(-t * 11), detune=6) * np.exp(-t * 5.5)
            self.add(bus, bar, step, fade(wave, 0.004, 0.06), gain, (-0.5, 0.5, 0)[i % 3])

    def mallet(self, bar: float, step: float, note: str, gain: float = 0.16, pan: float = 0.2, bus: str = "lead") -> None:
        t = seconds(0.7)
        f = hz(note)
        wave = np.sin(2 * np.pi * f * t) * np.exp(-t * 8) + 0.28 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 30)
        self.add(bus, bar, step, fade(wave, 0.0015, 0.08), gain, pan)

    def string(self, bar: float, step: float, note: str, length: float = 3, gain: float = 0.2, damp: float = 0.994, pan: float = 0.2, bus: str = "lead") -> None:
        """A plucked wire (Karplus-Strong), one period at a time."""
        f = hz(note)
        period = int(round(RATE / f - 0.5))
        n = int((length * STEP + 0.15) * RATE)
        ring = self.random.uniform(-1, 1, period)
        ring = (ring + np.roll(ring, 1)) / 2
        ring -= ring.mean()
        parts = []
        for _ in range(n // period + 1):
            parts.append(ring)
            ring = damp * 0.5 * (ring + np.roll(ring, 1))
        self.add(bus, bar, step, fade(np.concatenate(parts)[:n].copy(), 0.001, 0.05), gain, pan)

    def voice(self, bar: float, step: float, note: str, length: float, gain: float = 0.07, cutoff: float = 1500, pan: float = -0.15) -> None:
        """A reed: a hollow square with a slow vibrato that arrives late."""
        t = seconds(length * STEP + 0.1)
        bend = 0.007 * np.minimum(1, t / 0.35) * np.sin(2 * np.pi * 5.2 * t)
        warped = np.cumsum(1 + bend) / RATE
        wave = self.filtered(hz(note), warped, cutoff, odd=True) * np.minimum(1, t / 0.04) * np.exp(-t * 0.7)
        self.add("lead", bar, step, fade(wave, 0.02, 0.09), gain, pan)

    def crackle(self, gain: float = 0.02) -> None:
        pops = np.zeros((2, LENGTH))
        for side in pops:
            where = self.random.integers(0, LENGTH, 700)
            side[where] = np.clip(self.random.normal(size=700) ** 3, -2, 2)
        self.buses["dust"] = band(pops, 900, 7000) * gain * 9 + band(self.random.normal(size=(2, LENGTH)), 300, 5000) * gain * 0.02

    # Mixing ------------------------------------------------------------
    def duck(self, bus: str, depth: float) -> None:
        """Everything leans back for the kick, which is most of what makes house music move."""
        if bus not in self.buses:
            return
        curve = np.ones(LENGTH)
        t = seconds(0.42)
        dip = 1 - depth * np.exp(-((t / 0.17) ** 2)) * np.minimum(1, t / 0.004 + 0.2)
        for at in self.kicks:
            where = (int(at * RATE) + np.arange(len(t))) % LENGTH
            curve[where] = np.minimum(curve[where], dip)
        self.buses[bus] *= curve

    def master(self, sends: dict[str, float], echoes: dict[str, float], levels: dict[str, float], room: float = 1.7) -> np.ndarray:
        for bus, level in levels.items():
            if bus in self.buses:
                self.buses[bus] *= level
        for bus, amount in echoes.items():
            if bus in self.buses:
                self.buses[bus] = self.buses[bus] + echo(self.buses[bus]) * amount
        wet = sum((self.buses[bus] * amount for bus, amount in sends.items() if bus in self.buses), np.zeros((2, LENGTH)))
        dry = sum(self.buses.values())
        mix = band(dry + reverb(wet, room, self.random), 30, 16_500)
        mix = balance(mix)
        # Tame the loudest few milliseconds, never the whole beat.
        mix /= np.quantile(np.abs(mix), 0.9995)
        return np.tanh(mix * 1.1)


def band(x: np.ndarray, low: float, high: float) -> np.ndarray:
    f = np.fft.rfftfreq(x.shape[-1], 1 / RATE) + 1e-6
    return np.fft.irfft(np.fft.rfft(x) / (1 + (low / f) ** 4) / (1 + (f / high) ** 4), x.shape[-1])


# How much of a dance record sits in each band, in dB of the whole. Phone speakers play almost
# nothing under 200 Hz, so a mix that leans on its bass is silent there.
CENTRES = (52, 150, 450, 1400, 4200, 10_600)
EDGES = (30, 90, 250, 800, 2500, 7000, 16_000)
TARGET = (-4.6, -4.8, -8.2, -13.5, -19.0, -24.5)


def balance(x: np.ndarray) -> np.ndarray:
    f = np.fft.rfftfreq(x.shape[-1], 1 / RATE) + 1e-6
    for _ in range(3):
        power = (np.abs(np.fft.rfft(x)) ** 2).sum(axis=0)
        have = [10 * np.log10(power[(f >= a) & (f < b)].sum() / power.sum()) for a, b in zip(EDGES, EDGES[1:])]
        change = [np.clip(want - got, -4, 4) for want, got in zip(TARGET, have)]
        curve = np.interp(np.log(f), np.log(CENTRES), change)
        x = np.fft.irfft(np.fft.rfft(x) * 10 ** (curve / 20), x.shape[-1])
    return x


def echo(x: np.ndarray) -> np.ndarray:
    """A dotted-eighth echo that crosses sides and gets darker. It wraps, so the loop has no seam."""
    out = np.zeros_like(x)
    gap = int(3 * STEP * RATE)
    tap = band(x, 250, 3800)
    for i in range(1, 7):
        tap = band(tap[::-1], 260, 3400) * 0.56
        out += np.roll(tap, gap * i, axis=1)
    return out


def reverb(x: np.ndarray, length: float, random: np.random.Generator) -> np.ndarray:
    t = np.arange(LENGTH) / RATE
    tail = random.normal(size=(2, LENGTH)) * np.exp(-6.9 * t / length) * (t > 0.018)
    tail = band(tail, 240, 5200)
    tail /= np.sqrt((tail**2).sum(axis=1, keepdims=True))
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(tail), LENGTH) * 0.9


def every(pattern: str) -> list[int]:
    """Steps of a 16-step bar: 'x...x...' and so on."""
    return [i for i, c in enumerate(pattern.replace(" ", "")) if c != "."]


# The records -----------------------------------------------------------


def house_warming() -> np.ndarray:
    """Deep house in A minor: warm keys, an offbeat hat, and mallets that arrive halfway."""
    k = Track(11)
    chords = ["G3 B3 C4 E4", "E3 G3 A3 C4", "F3 A3 C4 E4", "D3 G3 B3 E4"]
    roots = ["A1", "F1", "D2", "E1"]
    fifths = ["E2", "C2", "A2", "B1"]
    tune = [(0, "E5"), (3, "D5"), (6, "C5"), (10, "A4"), (16, "C5"), (19, "D5"), (22, "E5"), (28, "G5"),
            (32, "A5"), (38, "G5"), (42, "E5"), (48, "D5"), (54, "B4"), (58, "D5")]
    for bar in range(BARS):
        c = bar // 2 % 4
        section, rest = bar // 8, 24 <= bar < 28
        if not rest:
            for s in (0, 4, 8, 12):
                k.kick(bar, s, 0.95)
            for s in (2, 6, 10, 14):
                k.hat(bar, s, 0.15, open_=True)
        for s in range(16):
            k.shaker(bar, s, (0.05, 0.03, 0.075, 0.035)[s % 4] * (0.6 if rest else 1))
        if section and not rest:
            k.clap(bar, 4)
            k.clap(bar, 12)
            for s, p, g in ((3, 196, 0.13), (6, 262, 0.1), (7, 262, 0.13), (11, 196, 0.12), (14, 330, 0.09)):
                k.drum(bar, s, p, g, pan=0.4 if p > 200 else -0.3)
        for s, note, length in ((0, roots[c], 2.4), (3, roots[c], 1.4), (6, fifths[c], 1.4), (10, roots[c], 2), (14, fifths[c], 1.6)):
            if not rest or s in (0, 10):
                k.bass(bar, s, note, length)
        for s, length, g in ((0, 5, 1), (3, 2, 0.75), (6, 5, 0.9), (11, 3, 0.65)):
            k.keys(bar, s, chords[c], 14 if rest and s == 0 else length, 0.085 * g * (0 if rest and s else 1))
        if bar % 2 == 0 and section != 0:
            k.pad(bar, chords[c], 2, 0.03 if not rest else 0.05, 800 if not rest else 1300)
    for start in (16, 28):
        for s, note in tune:
            k.mallet(start, s, note, 0.13, 0.25 if s % 4 else -0.25)
    for start in (20,):
        for s, note in tune[:8]:
            k.mallet(start, s, note, 0.13)
    for bus, depth in (("bass", 0.75), ("pad", 0.6), ("keys", 0.35)):
        k.duck(bus, depth)
    return k.master({"keys": 0.22, "lead": 0.35, "snare": 0.2, "hands": 0.18, "pad": 0.3}, {"lead": 0.6, "keys": 0.16}, {"tops": 0.9})


def terrace_gold() -> np.ndarray:
    """Disco with its shirt open: octave bass, a chicken-scratch wire and brass-ish stabs."""
    k = Track(23)
    chords = ["Eb4 G4 Bb4 D5", "Eb4 G4 A4 C5", "D4 F4 A4 C5", "D4 F4 Bb4 D5"]
    scratch = ["G4 Bb4", "G4 A4", "F4 A4", "F4 Bb4"]
    roots = [("C2", "C3"), ("F1", "F2"), ("Bb1", "Bb2"), ("G1", "G2")]
    hook = [(0, "G4", 3), (3, "Bb4", 3), (6, "C5", 4), (12, "D5", 2), (14, "C5", 4), (22, "A4", 6),
            (32, "F4", 3), (35, "A4", 3), (38, "C5", 4), (44, "D5", 2), (46, "F5", 4), (54, "D5", 8)]
    for bar in range(BARS):
        c, section = bar % 4, bar // 8
        thin = 16 <= bar < 20
        for s in (0, 4, 8, 12):
            k.kick(bar, s, 0.9 if not thin else 0.55, soft=thin)
        for s in range(0, 16, 2):
            k.hat(bar, s, 0.15 if s % 4 == 2 else 0.07, open_=s % 4 == 2)
        if not thin:
            k.clap(bar, 4, 0.46)
            k.clap(bar, 12, 0.46)
        if bar % 8 == 7:
            for i, s in enumerate((12, 13, 14, 15)):
                k.drum(bar, s, 300 - 45 * i, 0.22, pan=-0.4 + 0.25 * i, decay=9)
        low, high = roots[c]
        for s in range(0, 16, 2):
            k.bass(bar, s, high if s % 4 == 2 else low, 1.6, 0.3, bite=900, sub=0.35)
        if c == 3:
            k.bass(bar, 15, "Bb1", 0.9, 0.24)
        for s in every("..x..xx..x..x.x."):
            for i, note in enumerate(scratch[c].split()):
                k.string(bar, s, note, 0.6 if s % 3 else 1.1, 0.1, 0.94, -0.55, "scratch")
        if section in (1, 3):
            for s, length in ((0, 2), (3, 1.2), (7, 1.2), (10, 2.4)):
                k.stab(bar, s, chords[c], length, 0.055)
        if section in (0, 2):
            k.keys(bar, 0, chords[c], 10, 0.055)
            k.keys(bar, 10, chords[c], 5, 0.04)
        if bar % 4 == 0 and section:
            for i in range(4):
                k.pad(bar + i, chords[i], 1, 0.022, 1500)
    for start in (8, 16, 24, 28):
        for s, note, length in hook:
            k.voice(start, s, note, length, 0.06 if start != 16 else 0.045, 2100)
    for bus, depth in (("bass", 0.55), ("pad", 0.6), ("stab", 0.25)):
        k.duck(bus, depth)
    return k.master({"stab": 0.24, "lead": 0.3, "snare": 0.22, "keys": 0.25, "pad": 0.3, "scratch": 0.12}, {"lead": 0.45}, {"tops": 0.85})


def baraat_bass() -> np.ndarray:
    """A wedding procession that found a sound system: dhol, a one-string riff and a low drone."""
    k = Track(37)
    riff = {
        "a": [(0, "D5"), (2, "D5"), (3, "Eb5"), (4, "D5"), (6, "Gb5"), (7, "Eb5"), (8, "D5"), (10, "C5"), (11, "D5"), (12, "Eb5"), (14, "D5")],
        "b": [(0, "A5"), (2, "G5"), (3, "Gb5"), (4, "G5"), (6, "Gb5"), (7, "Eb5"), (8, "Gb5"), (10, "Eb5"), (11, "D5"), (12, "D5"), (14, "A4")],
    }
    low = ["D2", "D2", "C2", "Eb2"]
    for bar in range(BARS):
        section = bar // 8
        rest = 16 <= bar < 20
        if not rest:
            for s in (0, 4, 8, 12):
                k.kick(bar, s, 0.95)
        # The dhol's two hands: a bent low skin and a cane on the high one.
        for s in every("x..x..x.x.x..x.."):
            k.drum(bar, s, 82, 0.42 if s in (0, 8) else 0.3, -0.15, bend=0.7, decay=9, slap=0.05)
        for s in range(16):
            accent = {0: 1.0, 3: 0.75, 6: 0.9, 8: 0.7, 11: 0.8, 14: 0.9}.get(s, 0.32 if s % 2 else 0.42)
            swing = 0.18 if s % 2 else 0
            k.drum(bar, s + swing, 415, 0.17 * accent, 0.3, bend=0.12, decay=34, slap=0.5)
        if section and not rest:
            k.clap(bar, 4, 0.34)
            k.clap(bar, 12, 0.34)
            for s in (2, 6, 10, 14):
                k.hat(bar, s, 0.12, open_=True)
        if bar % 8 == 7:
            for s in (12, 12.67, 13.33, 14, 14.67, 15.33):
                k.drum(bar, s, 415, 0.2, 0.3, bend=0.12, decay=30, slap=0.6)
        root = low[bar // 2 % 4]
        for s, length in ((0, 2.6), (3, 1.6), (6, 1.8), (11, 1.6), (14, 1.6)):
            if not rest:
                k.bass(bar, s, root, length, 0.34, bite=1100)
        if section or bar >= 4:
            for s, note in riff["b" if bar % 4 == 3 else "a"]:
                k.string(bar, s, note, 1.6, 0.17 if not rest else 0.13, 0.991, 0.2 if s % 4 else -0.2)
        if bar % 4 == 0:
            k.pad(bar, "D3 A3 D4" if bar % 8 == 0 else "C3 G3 Eb4", 4, 0.035, 700 if not rest else 1400)
    for start in (16, 20, 24):
        for s, note, length in ((0, "A4", 10), (12, "Bb4", 4), (16, "A4", 6), (24, "G4", 4), (28, "Gb4", 10), (44, "Eb4", 4), (48, "D4", 14)):
            k.voice(start, s, note, length, 0.055, 1700)
    for bus, depth in (("bass", 0.7), ("pad", 0.6)):
        k.duck(bus, depth)
    return k.master({"lead": 0.22, "hands": 0.16, "snare": 0.2, "pad": 0.3}, {"lead": 0.22}, {"tops": 0.85, "hands": 0.95}, 1.3)


def monsoon_dub() -> np.ndarray:
    """Rain on a tin roof, a chord that keeps answering itself, and a bass line with manners."""
    k = Track(41)
    chords = ["F3 Ab3 C4 Eb4", "F3 Ab3 C4 Eb4", "Db3 F3 Ab3 C4", "Eb3 G3 Bb3 Db4"]
    lines = [
        [(0, "F1", 3), (6, "F1", 1.6), (8, "Ab1", 3), (12, "C2", 3)],
        [(0, "F1", 3), (6, "Eb2", 1.6), (8, "C2", 3), (13, "Ab1", 2.6)],
        [(0, "Db2", 3), (6, "Db2", 1.6), (8, "Ab1", 3), (12, "F1", 3)],
        [(0, "Eb2", 3), (6, "Eb2", 1.6), (8, "Bb1", 3), (12, "G1", 3)],
    ]
    for bar in range(BARS):
        c, section = bar % 4, bar // 8
        rest = 24 <= bar < 28
        for s in (0, 4, 8, 12):
            if not rest or s == 0:
                k.kick(bar, s, 0.85, soft=True)
        k.rim(bar, 8, 0.13)
        if bar % 4 == 3:
            k.rim(bar, 11, 0.08, -0.3)
            k.rim(bar, 14, 0.07, 0.4)
        for s in range(16):
            k.shaker(bar, s + (0.2 if s % 2 else 0), (0.06, 0.02, 0.05, 0.03)[s % 4])
        for s in (2, 6, 10, 14):
            k.hat(bar, s, 0.06)
        for s, note, length in lines[c]:
            k.bass(bar, s, note, length, 0.4, bite=260, sub=0.9)
        for s in ((2, 6, 10, 14) if section % 2 else (2, 10)):
            k.stab(bar, s, chords[c], 1, 0.06, 1500)
        if section >= 1:
            for s, p, g in ((5, 220, 0.1), (7, 175, 0.12), (13, 220, 0.09), (15, 294, 0.08)):
                k.drum(bar, s, p, g, pan=-0.4 if p < 200 else 0.35)
        if bar % 4 == 0:
            for i, (chord, length) in enumerate((("F3 C4 Ab4", 2), ("Db3 Ab3 F4", 1), ("Eb3 Bb3 G4", 1))):
                k.pad(bar + (0, 2, 3)[i], chord, length, 0.026, 650)
    for start in (8, 16, 24):
        for s, note, length in ((4, "C5", 5), (10, "Eb5", 3), (14, "C5", 8), (28, "Bb4", 3), (32, "Ab4", 9), (44, "C5", 3), (48, "Bb4", 5), (54, "G4", 8)):
            k.voice(start, s, note, length, 0.055, 1300, 0.2 if start == 16 else -0.2)
    rain = band(k.random.normal(size=(2, LENGTH)), 1300, 6500)
    swell = 0.7 + 0.3 * np.sin(2 * np.pi * np.arange(LENGTH) / LENGTH * 3)
    k.buses["rain"] = rain * swell * 0.007
    for bus, depth in (("bass", 0.4), ("pad", 0.45)):
        k.duck(bus, depth)
    return k.master({"stab": 0.35, "lead": 0.4, "snare": 0.5, "hands": 0.25, "pad": 0.35}, {"stab": 0.95, "lead": 0.7, "snare": 0.45}, {}, 2.4)


def night_bus_home() -> np.ndarray:
    """For when the kitchen is the only room still talking: a slow beat, long chords, old vinyl."""
    k = Track(53)
    chords = ["Gb3 A3 Db4 E4", "D3 Gb3 A3 Db4", "D3 G3 B3 Gb4", "E3 A3 B3 D4"]
    roots = ["D2", "B1", "G1", "A1"]
    arps = [["D5", "A4", "Gb5", "E5"], ["D5", "B4", "Gb5", "Db5"], ["B4", "D5", "Gb5", "A5"], ["B4", "E5", "A4", "D5"]]
    for bar in range(BARS):
        c, section = bar // 2 % 4, bar // 8
        rest = 24 <= bar < 28
        first = bar % 2 == 0
        if not rest:
            for s in ((0, 10) if first else (2, 8)):
                k.kick(bar, s, 0.8, soft=True)
            k.clap(bar, 8, 0.2)
            k.rim(bar, 8, 0.12, 0)
        for s in range(0, 16, 2):
            k.hat(bar, s + (0.35 if s % 4 else 0), 0.07 if s % 4 == 0 else 0.04)
        if first:
            k.keys(bar, 0, chords[c], 20, 0.085, 0.8)
            k.pad(bar, chords[c], 2, 0.036, 720 if section % 2 == 0 else 1100)
            k.bass(bar, 0, roots[c], 7, 0.34, bite=150, sub=0.9)
        else:
            k.keys(bar, 6, chords[c], 7, 0.05, 0.6)
            k.bass(bar, 2, roots[c], 3, 0.26, bite=150, sub=0.9)
            k.bass(bar, 12, roots[c], 3, 0.24, bite=150, sub=0.9)
        if section:
            for i, s in enumerate((0, 3, 6, 9, 12, 14) if section != 2 else (0, 2, 5, 8, 11, 13)):
                note = arps[c][(i + bar) % 4]
                if section == 3 or i % 3 != 2:
                    k.mallet(bar, s, note, 0.075, -0.5 + i * 0.2)
    for start in (8, 16, 24):
        for s, note, length in ((0, "Gb5", 6), (8, "E5", 4), (14, "D5", 10), (32, "Db5", 6), (40, "D5", 4), (46, "B4", 12),
                                (64, "D5", 6), (72, "B4", 4), (78, "A4", 10), (96, "B4", 6), (104, "D5", 4), (110, "E5", 14)):
            k.string(start, s, note, length, 0.11, 0.997, 0.3)
    k.crackle()
    for bus, depth in (("bass", 0.3), ("pad", 0.35)):
        k.duck(bus, depth)
    return k.master({"keys": 0.35, "lead": 0.45, "snare": 0.35, "pad": 0.4}, {"lead": 0.5, "keys": 0.12}, {}, 2.6)


RECORDS = {
    "house-warming": house_warming,
    "terrace-gold": terrace_gold,
    "baraat-bass": baraat_bass,
    "monsoon-dub": monsoon_dub,
    "night-bus-home": night_bus_home,
}


def loudness(pcm: bytes) -> float:
    report = subprocess.run(
        ["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
        input=pcm, capture_output=True, check=True,
    ).stderr.decode()
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", report)[-1])


def write(name: str) -> None:
    mix = RECORDS[name]()
    mix *= 10 ** ((LOUDNESS - loudness(mix.T.astype("<f4").tobytes())) / 20)
    peak = np.abs(mix).max()
    if peak > 0.84:
        # A soft ceiling keeps a loud kick from turning into a click on a phone speaker.
        mix = np.where(np.abs(mix) > 0.6, np.sign(mix) * (0.6 + 0.24 * np.tanh((np.abs(mix) - 0.6) / 0.24)), mix)
    padded = np.concatenate([mix[:, -EDGE:], mix, mix[:, :EDGE]], axis=1)
    target = OUT / f"{name}.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-",
         "-map_metadata", "-1", "-codec:a", "libmp3lame", "-b:a", "112k", str(target)],
        input=padded.T.astype("<f4").tobytes(), check=True,
    )
    print(f"{name}: {target.stat().st_size // 1024} KB, peak {np.abs(mix).max():.2f}")


if __name__ == "__main__":
    for chosen in sys.argv[1:] or RECORDS:
        write(chosen)

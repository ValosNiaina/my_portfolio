"""
Original futuristic ambient loop for the portfolio, synthesised from scratch
(no samples, no third-party recordings), so it carries no copyright issues.

Output: a seamless 88 s stereo loop + 4 s of its own continuation, so the
player can cross-fade two copies with no audible seam.
Usage: python3 scripts/audio/compose-ambient.py out.wav
"""
import sys, wave
import numpy as np

SR = 44100
CHORD_S = 22.0
N_CH = 4
L = int(SR * CHORD_S * N_CH)           # loop length in samples (88 s)
TAIL = int(SR * 4)                     # continuation appended for the cross-fade
rng = np.random.default_rng(7)

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)

out = np.zeros((2, L), np.float64)

def add(sig_l, sig_r, start):
    """Add a local signal into the circular buffer starting at sample `start`."""
    n = sig_l.shape[0]
    idx = (np.arange(n) + start) % L
    np.add.at(out[0], idx, sig_l)
    np.add.at(out[1], idx, sig_r)

def env(n, a, r):
    """Raised-cosine attack/release envelope (samples)."""
    e = np.ones(n)
    a, r = int(a), int(r)
    e[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    e[-r:] = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, r))
    return e

# global slow "brightness" movement, periodic over the loop
def brightness(gt):
    return 2.4 + 1.1 * np.sin(2 * np.pi * gt / (L / 2) + 0.6) + 0.4 * np.sin(2 * np.pi * gt / (L / 4))

PADS = [
    [50, 57, 60, 64, 65],   # Dm9
    [46, 53, 57, 60, 62],   # Bbmaj9
    [53, 57, 60, 64, 67],   # Fmaj9
    [48, 55, 58, 62, 65],   # C9sus4
]
BASS = [38, 34, 41, 36]
SPARK = [74, 76, 77, 79, 81, 84, 86]

OVER = 5.0
seg = int(SR * (CHORD_S + 2 * OVER))
t = np.arange(seg) / SR

for c, chord in enumerate(PADS):
    start = int(SR * (c * CHORD_S - OVER)) % L
    gt = (np.arange(seg) + start) % L
    b = brightness(gt)
    e = env(seg, SR * 6.5, SR * 6.5)
    L_, R_ = np.zeros(seg), np.zeros(seg)
    for v, m in enumerate(chord):
        f = mtof(m)
        for side, cents in ((0, -4.0), (1, 4.0)):
            vib = 1 + 0.0012 * np.sin(2 * np.pi * (0.11 + 0.03 * v) * t + v + side)
            ff = f * 2 ** (cents / 1200) * vib
            ph = 2 * np.pi * np.cumsum(ff) / SR + rng.uniform(0, 2 * np.pi)
            s = np.zeros(seg)
            for k in range(1, 9):
                s += np.exp(-k / b) / k * np.sin(k * ph)
            amp = 0.055 * (0.8 if m < 50 else 1.0)
            if side == 0: L_ += s * amp
            else: R_ += s * amp
    add(L_ * e, R_ * e, start)

    # deep, subtle sub bass (sine + a touch of 2nd harmonic), slow swell
    fb = mtof(BASS[c])
    ph = 2 * np.pi * fb * t
    sub = (np.sin(ph) + 0.18 * np.sin(2 * ph)) * 0.11
    sw = 0.75 + 0.25 * np.sin(2 * np.pi * t / 11.0 - 1.2)
    add(sub * e * sw, sub * e * sw, start)

# delicate digital sparkles: soft FM bells on a D minor pentatonic
spark = np.zeros((2, L))
bell_n = int(SR * 3.2)
bt = np.arange(bell_n) / SR
for i in range(40):
    pos = int(rng.uniform(0, L))
    m = SPARK[rng.integers(len(SPARK))]
    f = mtof(m)
    idx_env = np.exp(-bt * 3.0)
    mod = np.sin(2 * np.pi * f * 3.5 * bt) * 1.6 * idx_env
    bell = np.sin(2 * np.pi * f * bt + mod) * np.exp(-bt * 1.6) * (1 - np.exp(-bt * 400))
    pan = rng.uniform(0.15, 0.85)
    g = rng.uniform(0.03, 0.05)
    idx = (np.arange(bell_n) + pos) % L
    np.add.at(spark[0], idx, bell * g * (1 - pan))
    np.add.at(spark[1], idx, bell * g * pan)

# ping-pong delay on the sparkles (circular, so the loop stays seamless)
d = int(SR * 0.42)
dl, dr = spark[0].copy(), spark[1].copy()
for n in range(1, 7):
    gn = 0.45 ** n
    src = spark[1] if n % 2 else spark[0]
    dst = dl if n % 2 else dr
    dst += np.roll(src, n * d) * gn
out[0] += dl
out[1] += dr

# airy texture: band-limited noise shaped in the frequency domain (circular)
for ch in range(2):
    spec = np.fft.rfft(rng.standard_normal(L))
    fr = np.fft.rfftfreq(L, 1 / SR)
    shape = np.exp(-((np.log(fr + 1) - np.log(2600)) ** 2) / 0.5)
    air = np.fft.irfft(spec * shape, L)
    air /= np.abs(air).max()
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * np.arange(L) / (L / 4) + ch * 1.3)
    out[ch] += air * 0.012 * lfo

# reverb: synthetic stereo exponential-decay IR, circular convolution
ir_n = int(SR * 5)
it = np.arange(ir_n) / SR
for ch in range(2):
    ir = rng.standard_normal(ir_n) * np.exp(-it / 1.15)
    ir = np.convolve(ir, np.ones(12) / 12, mode="same")    # darken
    ir[: int(SR * 0.02)] *= np.linspace(0, 1, int(SR * 0.02))
    ir /= np.sqrt((ir ** 2).sum())
    wet = np.fft.irfft(np.fft.rfft(out[ch]) * np.fft.rfft(ir, L), L)
    out[ch] = out[ch] * 0.55 + wet * 0.85

# high-pass at ~38 Hz (removes rumble/DC from the reverb), circular
fr = np.fft.rfftfreq(L, 1 / SR)
hp = 1 / np.sqrt(1 + (38 / np.maximum(fr, 1e-3)) ** 8)
out = np.stack([np.fft.irfft(np.fft.rfft(out[ch]) * hp, L) for ch in range(2)])

# gentle saturation, then a calm background level (RMS about -20 dBFS)
out = np.tanh(out * 1.4) / 1.4
out *= 10 ** (-20 / 20) / np.sqrt((out ** 2).mean())
out *= min(1.0, 10 ** (-3 / 20) / np.abs(out).max())

full = np.concatenate([out, out[:, :TAIL]], axis=1)
pcm = (full.T * 32767).astype("<i2")
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("loop seconds", L / SR, "file seconds", full.shape[1] / SR)

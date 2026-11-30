"""Objects in front of the distant-scenery band (mountains / forest near the horizon), for the S03 layer split.

The band only scrolls sideways (and moves up and down with the view height), so
  1. per frame, find the vertical position of the band that best continues the previous frame,
     and per band row the sideways shift
  2. paste every frame's row into a long panorama at its accumulated offset and keep the most frequent color
     -> the scenery without the objects that pass in front of it
  3. object = band pixel that differs from the panorama at that place
"""
import numpy as np

R0, R1 = -12, 7          # band rows relative to the anchor (the row below the lowest sky row); the forest reaches 6 rows below it
M = 3                    # vertical search margin around the rough anchor
MAXS = 8                 # largest sideways shift per frame (pixels)


def pack(a):
    return (a[..., 0].astype(np.int32) << 16) | (a[..., 1].astype(np.int32) << 8) | a[..., 2]


def row_match(prev, cur, sky):
    """(score, shift) with cur[x] == prev[x - shift]; score None for rows with almost no scenery"""
    if ((prev != sky).sum() < 16) or ((cur != sky).sum() < 16):
        return None, None
    best, bs = -1.0, 0
    for s in range(-MAXS, MAXS + 1):
        a = cur[max(0, s):256 + min(0, s)]; b = prev[max(0, -s):256 - max(0, s)]
        m = (a != sky) | (b != sky)
        sc = float((a[m] == b[m]).mean()) if m.any() else 0.0
        if sc > best:
            best, bs = sc, s
    return best, bs


def band_masks(wins, sky):
    """wins: (N, R1-R0+2M, 256) packed colors, rows anchor+R0-M .. anchor+R1+M-1 around a rough anchor.
    returns masks (N, R1-R0, 256) and dy (N,): the band of frame i is wins[i, M+dy : M+dy+R1-R0]"""
    N = wins.shape[0]; R = R1 - R0
    dy = np.zeros(N, int); off = np.zeros((N, R), int)
    for i in range(1, N):
        prev = wins[i - 1, M + dy[i - 1]:M + dy[i - 1] + R]
        best = None
        for d in range(-M, M + 1):
            cur = wins[i, M + d:M + d + R]
            res = [row_match(prev[r], cur[r], sky) for r in range(R)]
            sc = sum(s for s, _ in res if s is not None)
            if best is None or sc > best[0]:
                best = (sc, d, res)
        _, dy[i], res = best
        sh = [s for _, s in res]
        known = [s for s in sh if s is not None]
        fill = int(np.median(known)) if known else 0
        sh = np.array([fill if s is None else s for s in sh])
        # rows of the same layer move together: median of the neighbours
        sm = np.array([int(np.median(sh[max(0, r - 1):r + 2])) for r in range(R)])
        off[i] = off[i - 1] + sm
    bands = np.stack([wins[i, M + dy[i]:M + dy[i] + R] for i in range(N)])
    # near the bottom the forest (in front, faster) and the mountains (behind) share rows:
    # a pixel is scenery when it matches the panorama of its own row's motion, the mountains' or the forest's
    tracks = [None, off[:, R // 3], off[:, R - 1]]
    masks = np.ones((N, R, 256), bool)
    for r in range(R):
        for o in tracks:
            o = off[:, r] if o is None else o
            lo = o.min(); W = o.max() - lo + 256
            P = np.arange(256)[None, :] - (o - lo)[:, None]                  # (N, 256) panorama positions
            key = P.astype(np.int64) * (1 << 24) + bands[:, r]
            u, cnt = np.unique(key.ravel(), return_counts=True)
            up, uc = u >> 24, u & 0xFFFFFF
            order = np.lexsort((-cnt, up))                                   # per position, most frequent first
            first = np.r_[True, up[order][1:] != up[order][:-1]]
            pano = np.zeros(W, np.int64); pano[up[order][first]] = uc[order][first]
            masks[:, r] &= bands[:, r] != pano[P]
    return masks, dy

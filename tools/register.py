# line each photo up with the 3D frame it was made from: ref/plates/<n>.png -> ref/plates/<n>-reg.png
# tries several straight-line-preserving fits and keeps the one whose edges agree best
import cv2, numpy as np, os, sys
from concurrent.futures import ProcessPoolExecutor
W, H = 1536, 1024; w, h = W // 2, H // 2
def grad(i, k):
    g = cv2.cvtColor(i, cv2.COLOR_BGR2GRAY).astype(np.float32); m = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    return cv2.GaussianBlur(np.minimum(m, 160) / 160, (0, 0), k)
def eq(i): return cv2.GaussianBlur(cv2.createCLAHE(3, (8, 8)).apply(cv2.cvtColor(i, cv2.COLOR_BGR2GRAY)), (0, 0), 1)
FL = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
def job(n):
    cv2.setNumThreads(2); src = f'ref/plates/{n}.png'
    if not os.path.exists(src): return n + ' missing'
    g0 = cv2.imread(f'ref/plates/{n[:-2]}-reg.png' if n.endswith('-n') else f'ref/guide/{n}.jpg'); p0 = cv2.imread(src); p = cv2.resize(p0, (W, H), interpolation=cv2.INTER_LANCZOS4)
    g, q = [cv2.resize(i, (w, h), interpolation=cv2.INTER_AREA) for i in (g0, p)]
    G = {k: grad(g, k) for k in (1, 2.5, 6)}; Q = {k: grad(q, k) for k in (1, 2.5, 6)}; mask = np.zeros((h, w), bool); mask[24:-24, 24:-24] = 1
    def score(M):
        v = cv2.warpPerspective(Q[1], M.astype(np.float64), (w, h), flags=FL); return float(np.corrcoef(v[mask], G[1][mask])[0, 1])
    C = {'as is': np.eye(3)}
    lo = lambda M: np.vstack([M, [0, 0, 1]]).astype(np.float64)
    best = max(((np.corrcoef(cv2.warpAffine(Q[6], T, (w, h), flags=FL)[mask], G[6][mask])[0, 1], i, T) for i, T in enumerate(np.float32([[sc, 0, w / 2 * (1 - sc)], [0, sc, h / 2 * (1 - sc) + dy]]) for dy in range(-30, 31, 3) for sc in (.95, .975, 1, 1.025, 1.05))), key=lambda t: t[:2])[2]
    C['slide'] = lo(best)
    for name, start in (('ecc0', np.eye(3)[:2].astype(np.float32)), ('ecc1', best)):
        P = start.copy(); ok = True
        for k in (6, 2.5, 1):
            try: _, P = cv2.findTransformECC(G[k], Q[k], P, cv2.MOTION_AFFINE, (3, 40, 1e-5), None, 5)
            except cv2.error: ok = False; break
        if ok: C[name] = lo(P)
        try: _, Hm = cv2.findTransformECC(G[1], Q[1], C.get(name, lo(start)).astype(np.float32), cv2.MOTION_HOMOGRAPHY, (3, 40, 1e-5), None, 5); C[name + '+h'] = Hm.astype(np.float64)
        except cv2.error: pass
    # refine the leader with optical flow and a robust homography
    f = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f.setFinestScale(1); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); a = eq(g)
    for it in range(2):
        k0 = max(C, key=lambda k: score(C[k])); b = eq(cv2.warpPerspective(q, C[k0], (w, h), flags=FL, borderMode=cv2.BORDER_REPLICATE)); fl = f.calc(a, b, None)
        pts = np.argwhere((G[1] > .25) & mask & (np.linalg.norm(fl, axis=2) < 8)); pts = pts[np.random.default_rng(it).choice(len(pts), min(8000, len(pts)), False)]; s = pts[:, ::-1].astype(np.float32)
        Hm, _ = cv2.findHomography(s, s + fl[pts[:, 0], pts[:, 1]], cv2.RANSAC, .8)
        if Hm is not None: C[f'flow{it}'] = C[k0] @ Hm
    sc = {k: score(M) for k, M in C.items()}; k0 = max(sc, key=sc.get); S = np.diag([2., 2., 1.]); M = S @ C[k0] @ np.linalg.inv(S)
    out = cv2.warpPerspective(p, M, (W, H), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE);
    # close things need more: a smooth local warp. Seats take a fine one; wide views only a slow drift, or straight lines start to wobble
    fine = n.startswith('seat')
    for sg, cap, hold in (((14, 7, .0001), (7, 7, .0001), (4, 7, .0001)) if fine else ((60, 4, .02), (45, 3, .02)) if n[0] == 'v' else ()):
        fl = f.calc(a, eq(cv2.resize(out, (w, h), interpolation=cv2.INTER_AREA)), None); mag = np.linalg.norm(fl, axis=2); wt = np.where(mag < cap, G[1] ** 1.5, 0).astype(np.float32); bl = cv2.GaussianBlur(wt, (0, 0), sg) + hold
        F = cv2.resize(np.dstack([cv2.GaussianBlur(fl[..., i] * wt, (0, 0), sg) / bl for i in (0, 1)]), (W, H), interpolation=cv2.INTER_CUBIC) * 2; Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
        out = cv2.remap(out, X + F[..., 0], Y + F[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(f'ref/plates/{n}-reg.png', out)
    r = np.linalg.norm(f.calc(a, eq(cv2.resize(out, (w, h))), None), axis=2)[(G[1] > .25) & mask] * 2
    Y, X = np.mgrid[0:H, 0:W]; ck = ((X // 96 + Y // 96) % 2)[..., None]; cv2.imwrite(f'shots/reg-{n}.jpg', cv2.resize(np.where(ck > 0, out, g0).astype(np.uint8), (1024, 683), interpolation=cv2.INTER_AREA))
    c = cv2.perspectiveTransform(np.float32([[[0, 0], [W, 0], [0, H], [W, H]]]), M)[0] - [[0, 0], [W, 0], [0, H], [W, H]]
    return f"{n:7s} {p0.shape[1]}x{p0.shape[0]} fit {k0:7s} edge match {sc['as is']:.3f} -> {sc[k0]:.3f}  corner shift {np.abs(c).max():.0f}px  leftover median {np.median(r):.2f}px"
if __name__ == '__main__':
    os.makedirs('shots', exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        L = sys.argv[1].split(',') if len(sys.argv) > 1 else ['home', 'E', 'N', 'S', 'W', 'lounge', 'vE', 'vN', 'vS', 'vW', 'seat']
        for l in ex.map(job, L): print(l)
        for l in ex.map(job, [k + '-n' for k in L]): print(l) # night photos line up with their day twins

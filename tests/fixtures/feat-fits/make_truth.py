#!/usr/bin/env python3
"""Independent truth for FigureLab's four-parameter logistic fit: scipy.optimize.curve_fit.

Model (the form FigureLab states in Methods):
    y = bottom + (top - bottom) / (1 + (x / EC50) ** (-hill))
fitted by unweighted least squares to every individual value (replicates are not averaged),
with log10(EC50) as the fitted parameter. x = 0 is in the fit (the model gives bottom there
for hill > 0, top for hill < 0). The curve is reported with top > bottom, so hill > 0 rises
(EC50) and hill < 0 falls (IC50).
95 % CI of EC50: 10 ** (log10EC50 +/- t(0.975, n - p) * SE), SE from scipy's pcov
(= s^2 (J'J)^-1, s^2 = SSR / (n - p)), p = number of free parameters.

Usage: python3 make_truth.py   (writes truth.json beside itself; numpy + scipy needed)
"""
import csv, json, os, itertools, warnings
import numpy as np, scipy
from scipy.optimize import curve_fit
from scipy import stats
here = os.path.dirname(os.path.abspath(__file__))
fx = lambda *p: os.path.join(here, '..', *p)

def model(x, bottom, top, le, h):
    x = np.asarray(x, float)
    with np.errstate(divide='ignore', over='ignore', invalid='ignore'):
        return bottom + (top - bottom) / (1 + np.power(x / 10.0 ** le, -h))

def fit(x, y, bottom=None, top=None, hill=None):
    """Free parameters are those passed as None. hill=1 means |hill| fixed at 1 (both signs tried)."""
    x = np.asarray(x, float); y = np.asarray(y, float)
    names = [n for n, v in (('bottom', bottom), ('top', top), ('le', None), ('hill', hill)) if v is None]
    best = None
    signs = [1.0, -1.0] if hill is not None else [None]
    pos = x[x > 0]
    for sg in signs:
        def f(xx, *a):
            d = dict(zip(names, a))
            return model(xx, d.get('bottom', bottom), d.get('top', top), d['le'], d.get('hill', (hill or 0) * (sg or 1)))
        for le0, h0, flip in itertools.product(np.quantile(np.log10(pos), [0.2, 0.5, 0.8]), [0.6, 1.0, 2.5, -0.6, -1.0, -2.5], [False, True]):
            lo, hi = float(y.min()), float(y.max())
            if flip: lo, hi = hi, lo
            p0 = [dict(bottom=lo, top=hi, le=le0, hill=h0)[n] for n in names]
            try:
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore')
                    p, cov = curve_fit(f, x, y, p0=p0, method='lm', maxfev=40000, xtol=1e-13, ftol=1e-13, gtol=1e-13)
            except Exception:
                continue
            ssr = float(np.sum((y - f(x, *p)) ** 2))
            if not np.isfinite(ssr) or not np.all(np.isfinite(cov)): continue
            if best is None or ssr < best[0] * (1 - 1e-10):
                best = (ssr, dict(zip(names, map(float, p))), cov, sg)
    if best is None: return None
    ssr, d, cov, sg = best
    b, t, le = d.get('bottom', bottom), d.get('top', top), d['le']
    h = d.get('hill', (hill or 0) * (sg or 1))
    se = dict(zip(names, map(float, np.sqrt(np.diag(cov)))))
    if 'bottom' in names and 'top' in names and t < b:      # one convention: top > bottom
        b, t, h = t, b, -h
        se['bottom'], se['top'] = se['top'], se['bottom']
    n, p = len(x), len(names)
    tq = float(stats.t.ppf(0.975, n - p))
    sst = float(np.sum((y - y.mean()) ** 2))
    rising = (t - b) * h > 0
    F = ((sst - ssr) / (p - 1)) / (ssr / (n - p)) if p > 1 else None
    def p10(v):
        try: return 10.0 ** v
        except OverflowError: return None       # an unbounded interval: nothing to report
    return dict(bottom=b, top=t, log10_ec50=le, ec50=p10(le), hill=h, rising=bool(rising),
                se_bottom=se.get('bottom'), se_top=se.get('top'), se_log10_ec50=se['le'], se_hill=se.get('hill'),
                ci_lo=p10(le - tq * se['le']), ci_hi=p10(le + tq * se['le']), t975=tq,
                n=n, p=p, dof=n - p, ssr=ssr, sst=sst, r2=1 - ssr / sst,
                F_vs_flat=F, P_vs_flat=float(stats.f.sf(F, p - 1, n - p)) if p > 1 else None)

def wide(path):
    """A table with a dose column and replicate columns -> every (dose, value) pair."""
    R = list(csv.reader(open(path)))
    xs, ys = [], []
    for r in R[1:]:
        for v in r[1:]:
            if v.strip() != '': xs.append(float(r[0])); ys.append(float(v))
    return xs, ys

cases = []
def case(cid, src, x, y, expect, why='', **opt):
    r = fit(x, y, **opt)
    cases.append(dict(id=cid, source=src, options={k: v for k, v in opt.items()}, x=list(map(float, x)), y=list(map(float, y)), expect=expect, why=why, scipy=r))

pd1 = wide(fx('ux6-import', 'IL2_release_antiPD1_dose.csv'))
ctla4 = wide(fx('ux6-names', 'IL2_release_antiCTLA4_dose.csv'))
via = wide(fx('feat-fits', 'viability_drugX_uM.csv'))
case('il2_antiPD1', 'ux6-import/IL2_release_antiPD1_dose.csv', *pd1, 'ok')
case('il2_antiPD1_bottom0', 'ux6-import/IL2_release_antiPD1_dose.csv', *pd1, 'ok', bottom=0.0)
case('il2_antiPD1_slope1', 'ux6-import/IL2_release_antiPD1_dose.csv', *pd1, 'ok', hill=1.0)
case('il2_antiPD1_positive_doses_only', 'ux6-import/IL2_release_antiPD1_dose.csv', pd1[0][3:], pd1[1][3:], 'ok', 'for reference: the same table without its dose-0 row (FigureLab keeps that row in the fit)')
case('viability_free', 'feat-fits/viability_drugX_uM.csv', *via, 'ok')
case('viability_bottom0_top100', 'feat-fits/viability_drugX_uM.csv', *via, 'ok', bottom=0.0, top=100.0)
case('viability_bottom0', 'feat-fits/viability_drugX_uM.csv', *via, 'ok', bottom=0.0)
case('viability_top100', 'feat-fits/viability_drugX_uM.csv', *via, 'ok', top=100.0)
case('viability_slope1_bottom0_top100', 'feat-fits/viability_drugX_uM.csv', *via, 'ok', bottom=0.0, top=100.0, hill=1.0)
case('steep_molar', 'feat-fits/steep_molar_M.csv', *wide(fx('feat-fits', 'steep_molar_M.csv')), 'ok')
case('single_values', 'feat-fits/single_values_ngml.csv', *wide(fx('feat-fits', 'single_values_ngml.csv')), 'ok')
# the ELISA standards as the Gen5 file lists them (its Standard Curve block), 0 pg/mL wells included
R = list(csv.reader(open(fx('ux6-import', 'ELISA_IL6_plate1_Gen5.csv'))))
k = next(i for i, r in enumerate(R) if r and r[0] == 'Well' and len(r) > 1 and r[1].startswith('Conc'))
std = [(float(r[1]), float(r[2])) for r in R[k + 1:] if len(r) >= 3 and r[0]]
case('elisa_il6_standards', 'ux6-import/ELISA_IL6_plate1_Gen5.csv (Standard Curve block)', [c for c, _ in std], [o for _, o in std], 'ok')
# ill-conditioned: scipy still returns numbers for some of these; FigureLab must flag them, not report them
case('il2_antiCTLA4', 'ux6-names/IL2_release_antiCTLA4_dose.csv', *ctla4, 'ok', 'a shallow curve whose top is only approached: fitted, with a wide interval')
case('incomplete', 'feat-fits/incomplete_antiCTLA4_to_10nM.csv', *wide(fx('feat-fits', 'incomplete_antiCTLA4_to_10nM.csv')), 'flagged', 'cut at 10 nM: no upper plateau, so the midpoint is not placed by the data')
case('flat', 'feat-fits/flat_response_nM.csv', *wide(fx('feat-fits', 'flat_response_nM.csv')), 'flagged', 'no dose-response')
x2, y2 = wide(fx('feat-fits', 'two_doses_nM.csv'))
cases.append(dict(id='two_doses', source='feat-fits/two_doses_nM.csv', options={}, x=x2, y=y2, expect='not fitted', why='two doses cannot place four parameters', scipy=None))

# ELISA: concentrations read off the standard curve, per sample well (plate columns 3-6), x dilution 1
grid = {}
g = next(i for i, r in enumerate(R) if len(r) > 12 and r[0] == '' and r[1] == '1')
for r in R[g + 1:g + 9]:
    for c in range(1, 13): grid[f'{r[0]}{c}'] = float(r[c])
sf = next(c for c in cases if c['id'] == 'elisa_il6_standards')['scipy']
def back(y):
    q = (sf['top'] - sf['bottom']) / (y - sf['bottom']) - 1
    return sf['ec50'] * q ** (-1 / sf['hill']) if (sf['bottom'] < y < sf['top']) else None
elisa = dict(note='concentration of each well read off the scipy 4PL of the 16 standard wells (0 pg/mL wells in the fit, no blank subtraction), dilution factor 1',
             wells={w: back(od) for w, od in grid.items() if int(w[1:]) >= 3},
             standards_range=[min(c for c, _ in std if c > 0), max(c for c, _ in std)])
# the tester's own table (ELISA_IL6_concentrations.csv): which sample sits in which wells is not in the Gen5
# file; the pairs below (duplicates side by side, WT in columns 3-4, KO in 5-6, unstim in rows A-D, LPS in E-H)
# are the only layout that matches it.
T = list(csv.DictReader(open(fx('ux6-import', 'ELISA_IL6_concentrations.csv'))))
lay = {}
for geno, cols in (('WT', (3, 4)), ('KO', (5, 6))):
    for stim, rows in (('unstim', 'ABCD'), ('LPS', 'EFGH')):
        for i, row in enumerate(rows): lay[f'{geno}_{stim}_{i + 1}'] = [f'{row}{cols[0]}', f'{row}{cols[1]}']
cmp_ = []
for t in T:
    w = lay[t['sample']]; m = float(np.mean([elisa['wells'][q] for q in w]))
    cmp_.append(dict(sample=t['sample'], wells=w, scipy_mean=m, tester=float(t['IL6_pg_ml']), diff_pct=100 * (m - float(t['IL6_pg_ml'])) / float(t['IL6_pg_ml'])))
elisa['samples'] = cmp_
elisa['max_abs_diff_pct_vs_tester'] = max(abs(c['diff_pct']) for c in cmp_)

def clean(o):          # JSON has no NaN or Infinity: an unbounded value is null
    if isinstance(o, float): return o if np.isfinite(o) else None
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [clean(v) for v in o]
    return o
# two more ways of marking the same plate, each fitted afresh by scipy:
#  blank_col12 — wells A12-H12 marked as blanks: their mean is taken from every well (a constant shift:
#                the curve's bottom and top move by it and no concentration changes);
#  typed_series — the standards typed as 1000 divided by 2 down rows A-G (15.625, where the file says 15.63),
#                 with H1, H2 marked as blanks instead of 0 standards.
def read_off(fitd, od_of):
    def b(y):
        q = (fitd['top'] - fitd['bottom']) / (y - fitd['bottom']) - 1
        return fitd['ec50'] * q ** (-1 / fitd['hill']) if (fitd['bottom'] < y < fitd['top']) else None
    return {w: b(od_of(w)) for w in grid if 3 <= int(w[1:]) <= 6}
bl = float(np.mean([grid[f'{r}12'] for r in 'ABCDEFGH']))
f_bl = fit([c for c, _ in std], [o - bl for _, o in std])
elisa['blank_col12'] = dict(blank=bl, scipy=f_bl, wells=read_off(f_bl, lambda w: grid[w] - bl))
bl2 = float(np.mean([grid['H1'], grid['H2']]))
xs2 = [1000 / 2 ** i for i in range(7) for _ in (1, 2)]; ys2 = [grid[f'{r}{c}'] - bl2 for r in 'ABCDEFG' for c in (1, 2)]
f_ty = fit(xs2, ys2)
elisa['typed_series'] = dict(blank=bl2, scipy=f_ty, wells=read_off(f_ty, lambda w: grid[w] - bl2), standards_range=[1000 / 64, 1000])

json.dump(clean(dict(made_with=f'scipy {scipy.__version__}, numpy {np.__version__} (scipy.optimize.curve_fit, method lm)',
               model='y = bottom + (top - bottom) / (1 + (x / EC50) ** (-hill)); log10(EC50) fitted; unweighted; every replicate a point; x = 0 kept',
               tolerance=dict(ec50_rel=0.005, ci_rel=0.03, others_rel=0.01, note='relative; FigureLab must agree with scipy within these on every case marked ok'),
               t975={str(d): float(stats.t.ppf(0.975, d)) for d in (1, 2, 3, 5, 8, 12, 26, 60, 200)},
               cases=cases, elisa=elisa)), open(os.path.join(here, 'truth.json'), 'w'), indent=1, allow_nan=False)
for c in cases:
    s = c['scipy']
    print(c['id'].ljust(34), c['expect'].ljust(11), '' if not s else 'EC50 %.5g  CI %s-%s  hill %.4g  bottom %.4g  top %.4g  R2 %.4f  P %.2g' % (s['ec50'] or float('nan'), s['ci_lo'], s['ci_hi'], s['hill'], s['bottom'], s['top'], s['r2'], s['P_vs_flat'] or float('nan')))
print('ELISA vs tester: max |diff| %.1f %%' % elisa['max_abs_diff_pct_vs_tester'])
print({k: (round(v, 2) if v else v) for k, v in list(elisa['wells'].items())[:14]})

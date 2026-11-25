#!/usr/bin/env python3
"""Writes the dose-response tables used by tests/feat-fits.spec.js (seeded, so they never change).
Run once; the CSVs are committed. make_truth.py then fits them with scipy."""
import numpy as np, os
here = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(20261125)
def hill(x, bottom, top, ec50, h):
    x = np.asarray(x, float)
    with np.errstate(divide='ignore'):
        return bottom + (top - bottom) / (1 + np.power(x / ec50, -h))
def write(name, head, doses, cols, fmt='%.1f'):
    with open(os.path.join(here, name), 'w') as f:
        f.write(','.join(head) + '\n')
        for i, d in enumerate(doses):
            f.write(','.join([('%g' % d)] + [fmt % c[i] for c in cols]) + '\n')
# 1. A falling curve, normalised to the vehicle (% viability), three replicates: IC50 about 0.8 uM
d = np.array([0, 0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100])
write('viability_drugX_uM.csv', ['drugX_uM', 'Rep1', 'Rep2', 'Rep3'], d,
      [np.clip(hill(d, 100, 2, 0.8, 1.4) + rng.normal(0, 3.5, d.size), 0, None) for _ in range(3)])
# 2. No dose-response at all (flat)
d2 = np.array([0.1, 0.3, 1, 3, 10, 30, 100])
write('flat_response_nM.csv', ['compound_nM', 'Rep1', 'Rep2', 'Rep3'], d2, [50 + rng.normal(0, 4, d2.size) for _ in range(3)])
# 3. Two doses only
write('two_doses_nM.csv', ['compound_nM', 'Rep1', 'Rep2', 'Rep3'], np.array([1, 100]), [np.array([10, 60]) + rng.normal(0, 3, 2) for _ in range(3)])
# 4. A steep curve with doses in mol/L (1e-10 ... 1e-5): the fit must not depend on the unit's size
d4 = np.array([1e-10, 3e-10, 1e-9, 3e-9, 1e-8, 3e-8, 1e-7, 3e-7, 1e-6, 1e-5])
write('steep_molar_M.csv', ['agonist_M', 'Rep1', 'Rep2'], d4, [hill(d4, 120, 4300, 2.2e-8, 2.6) + rng.normal(0, 90, d4.size) for _ in range(2)], fmt='%.0f')
# 5. One value per dose (means only, no replicates)
d5 = np.array([0.5, 1, 2, 4, 8, 16, 32, 64, 128])
write('single_values_ngml.csv', ['ligand_ng_ml', 'response'], d5, [hill(d5, 0.08, 1.9, 9.0, 1.2) + rng.normal(0, 0.04, d5.size)], fmt='%.3f')
# 6. Two series in one tidy table: WT falls with an IC50 inside the range, the resistant mutant barely moves
rows = []
d6 = np.array([0.03, 0.1, 0.3, 1, 3, 10, 30])
for strain, ic, lo in (('WT', 1.5, 5), ('R42K', 400, 5)):
    for rep in (1, 2, 3):
        y = hill(d6, 100, lo, ic, 1.1) + rng.normal(0, 3, d6.size)
        rows += ['%s,%g,%.1f' % (strain, d6[i], y[i]) for i in range(d6.size)]
with open(os.path.join(here, 'two_strains_tidy.csv'), 'w') as f:
    f.write('strain,inhibitor_uM,activity_pct\n' + '\n'.join(rows) + '\n')
# 7. An incomplete curve: the round-6 anti-CTLA-4 table cut at 10 nM, before any upper plateau
src = open(os.path.join(here, '..', 'ux6-names', 'IL2_release_antiCTLA4_dose.csv')).read().strip().split('\n')
with open(os.path.join(here, 'incomplete_antiCTLA4_to_10nM.csv'), 'w') as f:
    f.write('\n'.join(l for l in src if l.split(',')[0] not in ('30', '100')) + '\n')
print('written')

/* Randomised calculation drills. Every call produces a new question with new numbers.
   Each generator: {id, t (topic code), m (module no.), name, f() -> {q, o:[correct, wrong, wrong], e}}
   Distractors are built from the most common mistakes (wrong compounding, sign, forgetting a term...). */
(function () {
  const G = [];
  const rnd = (a, b, s = 1) => { const n = Math.round((b - a) / s); return +(a + s * Math.floor(Math.random() * (n + 1))).toFixed(6); };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const f = (x, d = 2) => Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const p = (x, d = 2) => f(x * 100, d) + '%';
  // make a question; v = correct value, w = wrong values, fm = formatter
  function mk(q, v, w, e, fm = x => f(x)) {
    const o = [fm(v)];
    const seen = new Set(o);
    let k = 0;
    for (let x of w.concat([v * 1.08, v * 0.92, v * 1.15, v * 0.85, v + 1, v - 1])) {
      if (o.length >= 3) break;
      let s = fm(x);
      if (!isFinite(x) || seen.has(s)) continue;
      seen.add(s); o.push(s); k++;
    }
    return { q, o, e };
  }
  const add = (id, t, m, name, fn) => G.push({ id, t, m, name, f: fn });
  const pv = (cfs, r) => cfs.reduce((s, c, i) => s + c / Math.pow(1 + r, i + 1), 0);
  const npv0 = (cfs, r) => cfs.reduce((s, c, i) => s + c / Math.pow(1 + r, i), 0);
  function irr(cfs) { let lo = -0.99, hi = 1.5; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (npv0(cfs, mid) > 0) lo = mid; else hi = mid; } return (lo + hi) / 2; }
  // standard normal cdf
  function N(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); let pr = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - pr : pr; }

  /* ---------------- QUANTITATIVE METHODS ---------------- */
  add('qm-hpr', 'QM', 1, 'Holding period return', () => {
    const P0 = rnd(20, 80, 0.5), P1 = +(P0 * (1 + rnd(-0.15, 0.25, 0.01))).toFixed(2), D = rnd(0.5, 3, 0.25);
    const v = (P1 - P0 + D) / P0;
    return mk(`A share is bought for ${f(P0)}, pays a dividend of ${f(D)} and is sold one year later for ${f(P1)}. What is the holding period return?`,
      v, [(P1 - P0) / P0, (P1 - P0 + D) / P1], `HPR = (P1 − P0 + D) / P0 = (${f(P1)} − ${f(P0)} + ${f(D)}) / ${f(P0)} = ${p(v)}. Forgetting the dividend gives the price return only; dividing by P1 is a common slip.`, x => p(x));
  });
  add('qm-geo', 'QM', 2, 'Arithmetic vs geometric mean', () => {
    const r = [rnd(-0.2, 0.3, 0.01), rnd(-0.2, 0.3, 0.01), rnd(-0.2, 0.3, 0.01)];
    const g = Math.pow(r.reduce((s, x) => s * (1 + x), 1), 1 / 3) - 1, a = (r[0] + r[1] + r[2]) / 3;
    return mk(`Annual returns over three years were ${r.map(x => p(x, 0)).join(', ')}. What is the geometric mean annual return?`,
      g, [a, r.reduce((s, x) => s * (1 + x), 1) - 1], `Geometric mean = [(1+r1)(1+r2)(1+r3)]^(1/3) − 1 = ${p(g)}. The arithmetic mean (${p(a)}) is always ≥ the geometric mean; the gap grows with volatility.`, x => p(x));
  });
  add('qm-cc', 'QM', 2, 'Continuously compounded return', () => {
    const P0 = rnd(40, 120, 1), P1 = +(P0 * (1 + rnd(-0.2, 0.35, 0.01))).toFixed(2);
    const v = Math.log(P1 / P0);
    return mk(`A stock moves from ${f(P0)} to ${f(P1)}. What is the continuously compounded return?`, v, [P1 / P0 - 1, Math.log(P0 / P1)],
      `r_cc = ln(P1/P0) = ln(${f(P1)}/${f(P0)}) = ${p(v)}. Continuously compounded returns are additive over time; the simple return is ${p(P1 / P0 - 1)}.`, x => p(x));
  });
  add('qm-real', 'QM', 1, 'Real return', () => {
    const n = rnd(0.03, 0.12, 0.005), i = rnd(0.01, 0.06, 0.005);
    const v = (1 + n) / (1 + i) - 1;
    return mk(`Nominal return is ${p(n, 1)} and inflation is ${p(i, 1)}. What is the exact real return?`, v, [n - i, (1 + n) * (1 + i) - 1],
      `(1 + real) = (1 + nominal)/(1 + inflation) → real = ${p(v)}. The approximation nominal − inflation = ${p(n - i)} overstates it slightly.`, x => p(x, 2));
  });
  add('qm-ear', 'QM', 4, 'Effective annual rate', () => {
    const r = rnd(0.04, 0.14, 0.005), m = pick([2, 4, 12, 365]);
    const v = Math.pow(1 + r / m, m) - 1;
    return mk(`A stated annual rate of ${p(r, 1)} is compounded ${({ 2: 'semi-annually', 4: 'quarterly', 12: 'monthly', 365: 'daily' })[m]}. What is the effective annual rate?`, v, [r, Math.exp(r) - 1 + (m === 365 ? 0.001 : 0)],
      `EAR = (1 + r/m)^m − 1 = (1 + ${f(r, 4)}/${m})^${m} − 1 = ${p(v, 3)}.`, x => p(x, 3));
  });
  add('qm-twr', 'QM', 3, 'Time-weighted return', () => {
    const r1 = rnd(-0.1, 0.25, 0.01), r2 = rnd(-0.1, 0.25, 0.01);
    const v = Math.sqrt((1 + r1) * (1 + r2)) - 1;
    return mk(`A portfolio returned ${p(r1, 0)} in year 1 and ${p(r2, 0)} in year 2; the client added money at the start of year 2. What is the annualised time-weighted return?`, v, [(r1 + r2) / 2, (1 + r1) * (1 + r2) - 1],
      `TWR links sub-period returns and ignores the size/timing of client flows: [(1+${f(r1)})(1+${f(r2)})]^(1/2) − 1 = ${p(v)}. That is why TWR is preferred for judging a manager who does not control flows.`, x => p(x));
  });
  add('qm-mwr', 'QM', 3, 'Money-weighted return', () => {
    const P0 = 100, n = rnd(1, 3, 1), P1 = rnd(105, 130, 1), d = rnd(0, 3, 1), P2 = rnd(100, 140, 1);
    // buy 1 share t0, buy n more at t1, dividends d per share each year, sell all at t2
    const cfs = [-P0, d - n * P1, (1 + n) * (P2 + d)];
    const v = irr(cfs);
    const t1 = (P1 + d) / P0 - 1, t2 = (P2 + d) / P1 - 1, tw = Math.sqrt((1 + t1) * (1 + t2)) - 1;
    return mk(`You buy 1 share at ${P0}. One year later you buy ${n} more at ${P1}. Each share pays a dividend of ${d} at the end of each year. At the end of year 2 you sell all shares at ${P2}. What is the money-weighted return (IRR)?`, v, [tw, (P2 - P0) / P0 / 2],
      `Cash flows: t0 = ${cfs[0]}, t1 = ${d} − ${n}×${P1} = ${cfs[1]}, t2 = ${1 + n}×(${P2}+${d}) = ${cfs[2]}. IRR solving NPV = 0 → ${p(v)}. The TWR would be ${p(tw)}; MWR is pulled toward the period when more money was invested.`, x => p(x));
  });
  add('qm-pvbond', 'QM', 4, 'PV of a fixed-income instrument', () => {
    const c = rnd(0.02, 0.08, 0.005), y = rnd(0.02, 0.09, 0.005), n = rnd(3, 10, 1);
    const cfs = Array.from({ length: n }, (_, i) => 100 * c + (i === n - 1 ? 100 : 0));
    const v = pv(cfs, y);
    return mk(`An annual-pay bond has a ${p(c, 1)} coupon, ${n} years to maturity and a market discount rate of ${p(y, 1)}. What is its price per 100 of par?`, v, [pv(cfs, c), pv(cfs.map((x, i) => i === n - 1 ? 100 * c : x), y) + 100 / Math.pow(1 + c, n)],
      `PV = Σ coupon/(1+r)^t + 100/(1+r)^N with r = ${p(y, 1)} → ${f(v)}. ${y > c ? 'Discount rate above coupon → trades at a discount.' : y < c ? 'Discount rate below coupon → premium.' : 'Coupon = yield → par.'}`, x => f(x, 2));
  });
  add('qm-ggm', 'QM', 4, 'Implied growth / required return (equity)', () => {
    const D0 = rnd(1, 4, 0.1), g = rnd(0.02, 0.06, 0.005), r = g + rnd(0.03, 0.07, 0.005);
    const P = D0 * (1 + g) / (r - g);
    const v = r;
    return mk(`A stock trades at ${f(P)}. It just paid a dividend of ${f(D0)} and dividends are expected to grow at ${p(g, 1)} forever. What is the implied required return?`, v, [D0 / P + g, D0 * (1 + g) / P],
      `r = D1/P0 + g = ${f(D0)}×(1+${f(g, 3)})/${f(P)} + ${p(g, 1)} = ${p(v)}. Using D0 instead of D1 (${p(D0 / P + g)}) is the classic mistake.`, x => p(x));
  });
  add('qm-annuity', 'QM', 4, 'Loan payment (annuity)', () => {
    const L = rnd(100000, 500000, 10000), r = rnd(0.03, 0.08, 0.0025), n = pick([10, 15, 20, 25, 30]);
    const i = r / 12, N2 = n * 12, v = L * i / (1 - Math.pow(1 + i, -N2));
    const wrong = L * r / (1 - Math.pow(1 + r, -n)) / 12;
    return mk(`A ${f(L, 0)} mortgage at ${p(r, 2)} annual rate (monthly compounding) is repaid over ${n} years with level monthly payments. What is the monthly payment?`, v, [wrong, L / N2 * (1 + r)],
      `PMT = PV × i / [1 − (1+i)^−N] with i = ${f(r, 4)}/12 and N = ${N2} → ${f(v)}.`, x => f(x, 2));
  });
  add('qm-fwd', 'QM', 4, 'Implied forward rate', () => {
    const s1 = rnd(0.01, 0.05, 0.0025), s2 = s1 + rnd(-0.005, 0.015, 0.0025);
    const v = Math.pow(1 + s2, 2) / (1 + s1) - 1;
    return mk(`The 1-year spot rate is ${p(s1, 2)} and the 2-year spot rate is ${p(s2, 2)}. What is the implied 1-year rate one year from now (1y1y)?`, v, [(s1 + s2) / 2, 2 * s2 - s1 + 0.0005],
      `(1+S2)² = (1+S1)(1+F1,1) → F = (1+${f(s2, 4)})²/(1+${f(s1, 4)}) − 1 = ${p(v, 3)}. This is the no-arbitrage (cash flow additivity) result.`, x => p(x, 3));
  });
  add('qm-stats', 'QM', 5, 'Sample mean & standard deviation', () => {
    const r = Array.from({ length: 5 }, () => rnd(-10, 20, 1));
    const m = r.reduce((s, x) => s + x, 0) / 5, ss = r.reduce((s, x) => s + (x - m) ** 2, 0), sd = Math.sqrt(ss / 4);
    return mk(`Five annual returns (%) are: ${r.join(', ')}. What is the sample standard deviation (in %)?`, sd, [Math.sqrt(ss / 5), ss / 4],
      `Mean = ${f(m)}%. Sum of squared deviations = ${f(ss)}. Sample variance divides by n − 1 = 4 → ${f(ss / 4)}; s = ${f(sd)}%. Dividing by n gives the population value ${f(Math.sqrt(ss / 5))}.`, x => f(x, 2));
  });
  add('qm-cv', 'QM', 5, 'Coefficient of variation', () => {
    const m1 = rnd(0.05, 0.15, 0.005), s1 = rnd(0.08, 0.3, 0.01), m2 = rnd(0.05, 0.15, 0.005), s2 = rnd(0.08, 0.3, 0.01);
    const c1 = s1 / m1, c2 = s2 / m2;
    return mk(`Fund A: mean return ${p(m1, 1)}, standard deviation ${p(s1, 0)}. Fund B: mean ${p(m2, 1)}, standard deviation ${p(s2, 0)}. What is Fund A's coefficient of variation?`, c1, [m1 / s1, c2],
      `CV = s / mean = ${f(s1)}/${f(m1, 3)} = ${f(c1)} (risk per unit of return; lower is better). Fund B's CV = ${f(c2)}.`, x => f(x, 2));
  });
  add('qm-ev', 'QM', 6, 'Expected value and variance', () => {
    const pr = pick([[0.2, 0.5, 0.3], [0.25, 0.5, 0.25], [0.3, 0.4, 0.3], [0.1, 0.6, 0.3]]);
    const x = [rnd(-15, 0, 1), rnd(3, 10, 1), rnd(12, 25, 1)];
    const m = pr.reduce((s, q, i) => s + q * x[i], 0), v = pr.reduce((s, q, i) => s + q * (x[i] - m) ** 2, 0);
    return mk(`Returns of ${x.join('%, ')}% occur with probabilities ${pr.join(', ')}. What is the standard deviation of returns (in %)?`, Math.sqrt(v), [v, Math.sqrt(x.reduce((s, y) => s + (y - m) ** 2, 0) / 2)],
      `E(R) = Σp·x = ${f(m)}%. Var = Σp(x − E)² = ${f(v)} %². σ = ${f(Math.sqrt(v))}%.`, x => f(x, 2));
  });
  add('qm-bayes', 'QM', 6, "Bayes' formula", () => {
    const pA = rnd(0.2, 0.6, 0.05), pBA = rnd(0.6, 0.95, 0.05), pBnA = rnd(0.1, 0.4, 0.05);
    const pB = pBA * pA + pBnA * (1 - pA), v = pBA * pA / pB;
    return mk(`Prior probability that a company beats earnings is ${f(pA)}. If it beats, the probability it had raised guidance earlier is ${f(pBA)}; if it does not beat, that probability is ${f(pBnA)}. The company raised guidance. What is the updated probability it beats?`, v, [pBA, pBA * pA],
      `P(beat|raise) = P(raise|beat)P(beat)/P(raise). P(raise) = ${f(pBA)}×${f(pA)} + ${f(pBnA)}×${f(1 - pA)} = ${f(pB, 4)} → ${f(v, 4)}.`, x => f(x, 3));
  });
  add('qm-ci', 'QM', 7, 'Confidence interval for the mean', () => {
    const m = rnd(0.5, 2, 0.1), s = rnd(2, 6, 0.5), n = pick([36, 49, 64, 100, 144]), lvl = pick([[0.95, 1.96], [0.99, 2.58], [0.90, 1.645]]);
    const se = s / Math.sqrt(n), hi = m + lvl[1] * se;
    return mk(`A sample of ${n} monthly returns has mean ${f(m, 1)}% and standard deviation ${f(s, 1)}%. Using the z-distribution, what is the upper limit of the ${p(lvl[0], 0)} confidence interval for the population mean?`, hi, [m + lvl[1] * s, m + 1.96 * s / n],
      `Standard error = s/√n = ${f(s, 1)}/${Math.sqrt(n)} = ${f(se, 4)}. Upper limit = ${f(m, 1)} + ${lvl[1]}×${f(se, 4)} = ${f(hi, 3)}%.`, x => f(x, 3) + '%');
  });
  add('qm-ttest', 'QM', 7, 'Test statistic for a mean', () => {
    const m = rnd(0.2, 1.5, 0.1), mu = 0, s = rnd(1.5, 5, 0.5), n = pick([25, 36, 49, 64, 81, 100]);
    const t = (m - mu) / (s / Math.sqrt(n));
    return mk(`H0: μ = 0. A sample of ${n} observations has mean ${f(m, 1)} and standard deviation ${f(s, 1)}. What is the t-statistic, and is H0 rejected at 5% (two-tailed, critical value ≈ 2.0)?`, t, [(m - mu) / s, (m - mu) / (s / n)],
      `t = (x̄ − μ0)/(s/√n) = ${f(m, 1)}/(${f(s, 1)}/${Math.sqrt(n)}) = ${f(t)} → ${Math.abs(t) > 2 ? 'reject H0' : 'fail to reject H0'}.`, x => f(x, 2) + (Math.abs(x) > 2 ? ' (reject)' : ' (do not reject)'));
  });
  add('qm-port', 'QM', 8, 'Two-asset portfolio standard deviation', () => {
    const w = rnd(0.2, 0.8, 0.1), s1 = rnd(0.1, 0.3, 0.01), s2 = rnd(0.05, 0.25, 0.01), rho = rnd(-0.5, 0.9, 0.1);
    const v = Math.sqrt(w * w * s1 * s1 + (1 - w) ** 2 * s2 * s2 + 2 * w * (1 - w) * rho * s1 * s2);
    return mk(`A portfolio holds ${p(w, 0)} in Asset 1 (σ = ${p(s1, 0)}) and the rest in Asset 2 (σ = ${p(s2, 0)}). Correlation = ${f(rho, 1)}. What is the portfolio standard deviation?`, v, [w * s1 + (1 - w) * s2, Math.sqrt(w * w * s1 * s1 + (1 - w) ** 2 * s2 * s2)],
      `σp = √(w1²σ1² + w2²σ2² + 2w1w2ρσ1σ2) = ${p(v)}. The weighted average ${p(w * s1 + (1 - w) * s2)} applies only when ρ = 1.`, x => p(x));
  });
  add('qm-reg', 'QM', 10, 'Regression prediction & R²', () => {
    const b0 = rnd(-1, 1, 0.1), b1 = rnd(0.5, 1.5, 0.05), x = rnd(-5, 8, 0.5), sst = rnd(200, 500, 10), sse = +(sst * rnd(0.2, 0.7, 0.05)).toFixed(0);
    const r2 = (sst - sse) / sst;
    return mk(`A regression of stock excess returns on market excess returns gives Ŷ = ${f(b0, 1)} + ${f(b1)}X. Total sum of squares = ${sst}, sum of squared errors = ${sse}. What is R²?`, r2, [sse / sst, b1 * b1 / 2],
      `R² = (SST − SSE)/SST = (${sst} − ${sse})/${sst} = ${f(r2, 3)}. Bonus: if X = ${f(x, 1)}, predicted Y = ${f(b0, 1)} + ${f(b1)}×${f(x, 1)} = ${f(b0 + b1 * x, 3)}.`, x => f(x, 3));
  });
  add('qm-regpred', 'QM', 10, 'Regression predicted value', () => {
    const b0 = rnd(-1, 2, 0.1), b1 = rnd(0.4, 1.6, 0.05), x = rnd(-4, 8, 0.5);
    const v = b0 + b1 * x;
    return mk(`Estimated regression: Ŷ = ${f(b0, 1)} + ${f(b1)}X. What is the predicted value of Y when X = ${f(x, 1)}?`, v, [b1 * x, b0 * x + b1], `Ŷ = b0 + b1X = ${f(b0, 1)} + ${f(b1)}×${f(x, 1)} = ${f(v, 3)}.`, x => f(x, 3));
  });
  add('qm-sfr', 'QM', 8, "Roy's safety-first ratio", () => {
    const rl = rnd(0.02, 0.05, 0.005), A = [rnd(0.07, 0.12, 0.005), rnd(0.1, 0.2, 0.01)], B = [rnd(0.05, 0.1, 0.005), rnd(0.05, 0.12, 0.01)];
    const sa = (A[0] - rl) / A[1], sb = (B[0] - rl) / B[1];
    return mk(`Threshold return is ${p(rl, 1)}. Portfolio A: E(R) ${p(A[0], 1)}, σ ${p(A[1], 0)}. Portfolio B: E(R) ${p(B[0], 1)}, σ ${p(B[1], 0)}. What is the higher safety-first ratio (and so the preferred portfolio)?`, Math.max(sa, sb), [Math.min(sa, sb), Math.max(A[0] / A[1], B[0] / B[1])],
      `SFRatio = (E(R) − R_L)/σ. A: ${f(sa, 3)}, B: ${f(sb, 3)}. Choose ${sa > sb ? 'A' : 'B'} (minimises P(R < R_L) under normality).`, x => f(x, 3));
  });

  /* ---------------- ECONOMICS ---------------- */
  add('ec-cross', 'EC', 8, 'Cross rate', () => {
    const usdeur = rnd(1.02, 1.2, 0.0005), jpyusd = rnd(130, 160, 0.05);
    const v = usdeur * jpyusd;
    return mk(`USD/EUR = ${f(usdeur, 4)} (USD per EUR) and JPY/USD = ${f(jpyusd, 2)}. What is the JPY/EUR cross rate?`, v, [jpyusd / usdeur, usdeur / jpyusd * 10000],
      `JPY/EUR = JPY/USD × USD/EUR = ${f(jpyusd, 2)} × ${f(usdeur, 4)} = ${f(v, 2)}. Check that the "USD" cancels.`, x => f(x, 2));
  });
  add('ec-fwd', 'EC', 8, 'Forward rate (covered interest parity)', () => {
    const S = rnd(1.05, 1.35, 0.0005), ip = rnd(0.01, 0.06, 0.0025), ib = rnd(0.01, 0.06, 0.0025), days = pick([90, 180, 360]);
    const v = S * (1 + ip * days / 360) / (1 + ib * days / 360);
    return mk(`Spot USD/GBP = ${f(S, 4)} (USD per GBP). ${days}-day USD rate = ${p(ip, 2)}, GBP rate = ${p(ib, 2)} (both 360-day basis). What is the ${days}-day forward USD/GBP rate?`, v, [S * (1 + ib * days / 360) / (1 + ip * days / 360), S * (1 + ip - ib)],
      `F(P/B) = S × (1 + i_price × t)/(1 + i_base × t); price currency = USD, base = GBP → ${f(v, 4)}. The currency with the higher interest rate trades at a forward discount.`, x => f(x, 4));
  });
  add('ec-pts', 'EC', 8, 'Forward points', () => {
    const S = rnd(1.05, 1.35, 0.0001), pts = rnd(-60, 60, 1);
    const v = S + pts / 10000;
    return mk(`Spot USD/EUR is ${f(S, 4)} and the 6-month forward points are ${pts > 0 ? '+' : ''}${pts}. What is the 6-month forward rate?`, v, [S + pts / 100, S - pts / 10000],
      `Forward = spot + points/10,000 (four-decimal quote) = ${f(S, 4)} ${pts >= 0 ? '+' : '−'} ${f(Math.abs(pts) / 10000, 4)} = ${f(v, 4)}. ${pts > 0 ? 'Positive points → base currency (EUR) at a forward premium.' : 'Negative points → base currency (EUR) at a forward discount.'}`, x => f(x, 4));
  });
  add('ec-pct', 'EC', 7, 'Percentage change of a currency', () => {
    const a = rnd(1.0, 1.3, 0.005), b = +(a * (1 + rnd(-0.08, 0.08, 0.005))).toFixed(4);
    const v = a / b - 1;
    return mk(`USD/EUR moves from ${f(a, 4)} to ${f(b, 4)}. By what percentage has the USD changed against the EUR?`, v, [b / a - 1, (b - a)],
      `The base currency (EUR) changed by ${p(b / a - 1)}. For the price currency (USD) invert the quote: (1/${f(b, 4)})/(1/${f(a, 4)}) − 1 = ${p(v)}.`, x => p(x));
  });
  add('ec-hhi', 'EC', 1, 'Herfindahl–Hirschman index', () => {
    let s = [rnd(20, 40, 5), rnd(15, 30, 5), rnd(10, 20, 5), rnd(5, 15, 5)]; const rest = 100 - s.reduce((a, b) => a + b, 0);
    if (rest > 0) s.push(rest);
    const top = s.slice(0, 4), v = top.reduce((a, b) => a + (b / 100) ** 2, 0);
    return mk(`An industry's four largest firms have market shares of ${top.join('%, ')}%. What is the four-firm HHI (as a decimal)?`, v, [top.reduce((a, b) => a + b, 0) / 100, v * 2],
      `HHI = Σ(share²) = ${top.map(x => f(x / 100) + '²').join(' + ')} = ${f(v, 4)}. The four-firm concentration ratio would be ${top.reduce((a, b) => a + b, 0)}%; HHI is more sensitive to mergers among large firms.`, x => f(x, 4));
  });
  add('ec-shut', 'EC', 1, 'Breakeven and shutdown', () => {
    const avc = rnd(10, 30, 1), afc = rnd(3, 10, 1), atc = avc + afc, P = pick([avc - 2, avc + 1, atc + 2]);
    const ans = P >= atc ? 'Operate: price covers ATC (economic profit ≥ 0)' : P >= avc ? 'Operate in the short run, exit in the long run' : 'Shut down in the short run';
    const opts = ['Operate: price covers ATC (economic profit ≥ 0)', 'Operate in the short run, exit in the long run', 'Shut down in the short run'];
    return { q: `A perfectly competitive firm has AVC = ${avc} and AFC = ${afc} at its profit-maximising output. Market price is ${P}. What should it do?`, o: [ans].concat(opts.filter(x => x !== ans)), e: `ATC = ${atc}. If P ≥ ATC → operate. If AVC ≤ P < ATC → keep operating short term (covers variable costs and part of fixed) but exit long term. If P < AVC → shut down now.` };
  });

  /* ---------------- CORPORATE FINANCE ---------------- */
  add('cf-npv', 'CF', 5, 'Net present value', () => {
    const I = rnd(500, 2000, 50), r = rnd(0.06, 0.14, 0.01), c = [rnd(150, 700, 10), rnd(150, 700, 10), rnd(150, 900, 10), rnd(150, 900, 10)];
    const v = -I + pv(c, r);
    return mk(`A project costs ${I} today and returns ${c.join(', ')} at the end of years 1–4. Cost of capital is ${p(r, 0)}. What is the NPV?`, v, [c.reduce((a, b) => a + b, 0) - I, -I + pv(c, r) * (1 + r)],
      `NPV = −${I} + Σ CF_t/(1+${f(r)})^t = ${f(v)}. ${v > 0 ? 'Accept (NPV > 0).' : 'Reject (NPV < 0).'}`, x => f(x, 2));
  });
  add('cf-irr', 'CF', 5, 'Internal rate of return', () => {
    const I = rnd(800, 1500, 50), c = rnd(300, 600, 10), n = 4;
    const cfs = [-I, c, c, c, c], v = irr(cfs);
    return mk(`A project costs ${I} and returns ${c} per year for ${n} years. What is its IRR?`, v, [(c * n - I) / I / n, c / I],
      `Solve −${I} + ${c}×[1 − (1+IRR)^−4]/IRR = 0 → IRR = ${p(v)}. Accept if IRR > cost of capital.`, x => p(x));
  });
  add('cf-wacc', 'CF', 6, 'WACC', () => {
    const wd = rnd(0.2, 0.5, 0.05), wp = pick([0, 0, 0.1]), we = 1 - wd - wp, kd = rnd(0.04, 0.08, 0.0025), kp = rnd(0.06, 0.09, 0.0025), ke = rnd(0.09, 0.15, 0.0025), t = rnd(0.2, 0.35, 0.01);
    const v = wd * kd * (1 - t) + wp * kp + we * ke;
    return mk(`Target weights: debt ${p(wd, 0)}${wp ? `, preferred ${p(wp, 0)}` : ''}, equity ${p(we, 0)}. Before-tax cost of debt ${p(kd, 2)}, ${wp ? `cost of preferred ${p(kp, 2)}, ` : ''}cost of equity ${p(ke, 2)}, tax rate ${p(t, 0)}. What is the WACC?`, v, [wd * kd + wp * kp + we * ke, wd * kd * t + wp * kp + we * ke],
      `WACC = wd·kd(1 − t) + wp·kp + we·ke = ${p(v)}. Only interest is tax-deductible.`, x => p(x));
  });
  add('cf-ccc', 'CF', 4, 'Cash conversion cycle', () => {
    const dio = rnd(30, 90, 1), dso = rnd(20, 70, 1), dpo = rnd(20, 60, 1);
    const v = dio + dso - dpo;
    return mk(`Days of inventory on hand = ${dio}, days sales outstanding = ${dso}, days payables outstanding = ${dpo}. What is the cash conversion cycle (days)?`, v, [dio + dso + dpo, dio - dso + dpo],
      `CCC = DOH + DSO − DPO = ${dio} + ${dso} − ${dpo} = ${v} days. Shorter is better for liquidity.`, x => f(x, 0));
  });
  add('cf-mm', 'CF', 6, 'MM with taxes', () => {
    const VU = rnd(500, 2000, 50), D = rnd(100, 600, 25), t = rnd(0.2, 0.35, 0.01);
    const v = VU + t * D;
    return mk(`An unlevered firm is worth ${VU}m. It issues ${D}m of perpetual debt and uses it to buy back shares. Corporate tax rate ${p(t, 0)}. Under MM with taxes (no distress costs), what is the levered firm value?`, v, [VU, VU + D],
      `V_L = V_U + tD = ${VU} + ${f(t)}×${D} = ${f(v, 1)}m. The tax shield adds value; MM without taxes would say V_L = V_U.`, x => f(x, 1) + 'm');
  });
  add('cf-roic', 'CF', 5, 'ROIC', () => {
    const ebit = rnd(80, 300, 5), t = rnd(0.2, 0.3, 0.01), ic = rnd(600, 2000, 50);
    const v = ebit * (1 - t) / ic;
    return mk(`EBIT = ${ebit}, tax rate ${p(t, 0)}, average invested capital (debt + equity) = ${ic}. What is ROIC?`, v, [ebit / ic, ebit * t / ic],
      `ROIC = after-tax operating profit / invested capital = ${ebit}×(1 − ${f(t)})/${ic} = ${p(v)}. Value is created when ROIC > WACC.`, x => p(x));
  });

  /* ---------------- FINANCIAL STATEMENT ANALYSIS ---------------- */
  add('fsa-eps', 'FSA', 2, 'Basic EPS', () => {
    const NI = rnd(50, 300, 5), pd = rnd(2, 20, 1), sh = rnd(40, 100, 5), iss = rnd(5, 20, 1), mon = pick([3, 6, 9]);
    const w = sh + iss * (12 - mon) / 12, v = (NI - pd) / w;
    return mk(`Net income ${NI}m, preferred dividends ${pd}m. ${sh}m shares outstanding on 1 Jan; ${iss}m new shares issued on 1 ${['', '', '', 'Apr', '', '', 'Jul', '', '', 'Oct'][mon]}. What is basic EPS?`, v, [(NI - pd) / (sh + iss), NI / w],
      `Weighted shares = ${sh} + ${iss}×${12 - mon}/12 = ${f(w)}m. Basic EPS = (NI − pref div)/weighted shares = ${f(v)}.`, x => f(x, 2));
  });
  add('fsa-deps', 'FSA', 2, 'Diluted EPS (convertible preferred)', () => {
    const NI = rnd(100, 300, 5), pd = rnd(5, 20, 1), sh = rnd(50, 100, 5), conv = rnd(5, 20, 1);
    const basic = (NI - pd) / sh, dil = NI / (sh + conv), v = Math.min(basic, dil);
    return mk(`Net income ${NI}m, preferred dividends ${pd}m on convertible preferred that converts into ${conv}m shares. Weighted average common shares ${sh}m. What is diluted EPS?`, v, [Math.max(basic, dil), (NI - pd) / (sh + conv)],
      `If converted: no preferred dividends, more shares → ${NI}/(${sh}+${conv}) = ${f(dil)}. Basic = ${f(basic)}. ${dil < basic ? 'Dilutive, so diluted EPS = ' + f(dil) : 'Antidilutive (would raise EPS), so ignore it: diluted EPS = basic = ' + f(basic)}.`, x => f(x, 2));
  });
  add('fsa-cfo', 'FSA', 4, 'CFO, indirect method', () => {
    const NI = rnd(50, 200, 5), dep = rnd(10, 60, 5), ar = rnd(-20, 20, 1), inv = rnd(-20, 20, 1), ap = rnd(-15, 15, 1), gain = rnd(0, 10, 1);
    const v = NI + dep - gain - ar - inv + ap;
    return mk(`Net income ${NI}, depreciation ${dep}, gain on sale of equipment ${gain}. Accounts receivable ${ar >= 0 ? 'increased' : 'decreased'} by ${Math.abs(ar)}, inventory ${inv >= 0 ? 'increased' : 'decreased'} by ${Math.abs(inv)}, accounts payable ${ap >= 0 ? 'increased' : 'decreased'} by ${Math.abs(ap)}. What is cash flow from operations?`, v, [NI + dep + gain + ar + inv - ap, NI + dep - gain + ar + inv + ap],
      `CFO = NI + non-cash charges − gains − ΔAR − ΔInventory + ΔAP = ${NI} + ${dep} − ${gain} ${ar >= 0 ? '−' : '+'} ${Math.abs(ar)} ${inv >= 0 ? '−' : '+'} ${Math.abs(inv)} ${ap >= 0 ? '+' : '−'} ${Math.abs(ap)} = ${v}. Increases in operating assets use cash; increases in operating liabilities provide cash.`, x => f(x, 0));
  });
  add('fsa-fcff', 'FSA', 5, 'FCFF and FCFE from CFO', () => {
    const cfo = rnd(150, 400, 5), int = rnd(10, 40, 1), t = rnd(0.2, 0.3, 0.01), capex = rnd(50, 200, 5), nb = rnd(-30, 50, 5);
    const fcff = cfo + int * (1 - t) - capex, fcfe = cfo - capex + nb;
    const which = pick(['FCFF', 'FCFE']);
    return which === 'FCFF' ? mk(`CFO = ${cfo} (interest paid ${int} is in CFO, IFRS/US GAAP treatment), tax rate ${p(t, 0)}, capital expenditure ${capex}, net borrowing ${nb}. What is FCFF?`, fcff, [cfo - capex, cfo + int - capex],
      `FCFF = CFO + Int(1 − t) − FCInv = ${cfo} + ${int}×(1 − ${f(t)}) − ${capex} = ${f(fcff, 1)}.`, x => f(x, 1))
      : mk(`CFO = ${cfo} (after interest), capital expenditure ${capex}, net borrowing ${nb}, interest ${int}, tax rate ${p(t, 0)}. What is FCFE?`, fcfe, [cfo - capex, cfo + int * (1 - t) - capex + nb],
        `FCFE = CFO − FCInv + net borrowing = ${cfo} − ${capex} ${nb >= 0 ? '+' : '−'} ${Math.abs(nb)} = ${f(fcfe, 1)}.`, x => f(x, 1));
  });
  add('fsa-inv', 'FSA', 6, 'FIFO vs LIFO cost of goods sold', () => {
    const u1 = rnd(100, 200, 10), c1 = rnd(10, 15, 1), u2 = rnd(100, 200, 10), c2 = c1 + rnd(1, 4, 1), sold = rnd(120, Math.min(u1 + u2 - 20, 300), 10);
    const fifo = Math.min(sold, u1) * c1 + Math.max(0, sold - u1) * c2, lifo = Math.min(sold, u2) * c2 + Math.max(0, sold - u2) * c1;
    const which = pick(['FIFO', 'LIFO']);
    return mk(`A company buys ${u1} units at ${c1} and then ${u2} units at ${c2} (no opening inventory, prices rising). It sells ${sold} units. What is COGS under ${which}?`, which === 'FIFO' ? fifo : lifo, [which === 'FIFO' ? lifo : fifo, sold * (u1 * c1 + u2 * c2) / (u1 + u2)],
      `FIFO: oldest costs to COGS = ${fifo}. LIFO: newest costs to COGS = ${lifo}. Weighted average = ${f(sold * (u1 * c1 + u2 * c2) / (u1 + u2), 0)}. With rising prices LIFO gives higher COGS, lower profit and lower ending inventory (LIFO is not allowed under IFRS).`, x => f(x, 0));
  });
  add('fsa-dep', 'FSA', 7, 'Depreciation methods', () => {
    const cost = rnd(50000, 200000, 5000), sv = rnd(0, 20000, 5000), n = pick([4, 5, 8, 10]), yr = pick([1, 2]);
    const sl = (cost - sv) / n, r = 2 / n, ddb1 = cost * r, ddb2 = (cost - ddb1) * r;
    const which = pick(['SL', 'DDB']);
    const v = which === 'SL' ? sl : (yr === 1 ? ddb1 : ddb2);
    return mk(`Equipment costs ${f(cost, 0)}, salvage value ${f(sv, 0)}, useful life ${n} years. What is year-${yr} depreciation using ${which === 'SL' ? 'straight-line' : 'double-declining balance'}?`, v, which === 'SL' ? [cost / n, ddb1] : [(cost - sv) * r, sl],
      `Straight-line = (cost − salvage)/life = ${f(sl, 0)} each year. DDB rate = 2/${n} = ${p(r, 0)} applied to beginning book value (ignoring salvage until the floor): year 1 = ${f(ddb1, 0)}, year 2 = ${f(ddb2, 0)}.`, x => f(x, 0));
  });
  add('fsa-dupont', 'FSA', 11, 'DuPont ROE', () => {
    const npm = rnd(0.03, 0.15, 0.005), ato = rnd(0.5, 2, 0.05), lev = rnd(1.2, 3, 0.1);
    const v = npm * ato * lev;
    return mk(`Net profit margin ${p(npm, 1)}, total asset turnover ${f(ato)}, financial leverage (avg assets/avg equity) ${f(lev, 1)}. What is ROE?`, v, [npm * ato, npm * ato * (lev - 1)],
      `ROE = margin × turnover × leverage = ${f(npm, 3)} × ${f(ato)} × ${f(lev, 1)} = ${p(v)}. ROA = ${p(npm * ato)}.`, x => p(x));
  });
  add('fsa-liq', 'FSA', 11, 'Liquidity ratios', () => {
    const cash = rnd(20, 80, 5), msec = rnd(0, 40, 5), ar = rnd(30, 120, 5), inv = rnd(50, 150, 5), cl = rnd(80, 250, 5);
    const which = pick(['current', 'quick', 'cash']);
    const cur = (cash + msec + ar + inv) / cl, qk = (cash + msec + ar) / cl, ca = (cash + msec) / cl;
    const v = { current: cur, quick: qk, cash: ca }[which];
    return mk(`Cash ${cash}, marketable securities ${msec}, receivables ${ar}, inventory ${inv}, current liabilities ${cl}. What is the ${which} ratio?`, v, [cur, qk, ca].filter(x => x !== v),
      `Current = all current assets/CL = ${f(cur)}; quick = (cash + securities + receivables)/CL = ${f(qk)}; cash ratio = (cash + securities)/CL = ${f(ca)}.`, x => f(x, 2));
  });
  add('fsa-act', 'FSA', 11, 'Activity ratios (DSO, DOH)', () => {
    const rev = rnd(500, 2000, 10), ar = rnd(40, 250, 5), cogs = +(rev * rnd(0.5, 0.75, 0.01)).toFixed(0), inv = rnd(40, 250, 5);
    const which = pick(['DSO', 'DOH']);
    const v = which === 'DSO' ? 365 * ar / rev : 365 * inv / cogs;
    return mk(`Revenue ${rev}, COGS ${cogs}, average receivables ${ar}, average inventory ${inv}. What is ${which === 'DSO' ? 'days of sales outstanding' : 'days of inventory on hand'} (365-day year)?`, v, which === 'DSO' ? [365 * ar / cogs, rev / ar] : [365 * inv / rev, cogs / inv],
      `${which === 'DSO' ? `Receivables turnover = ${rev}/${ar} = ${f(rev / ar)}; DSO = 365/turnover = ${f(v, 1)}` : `Inventory turnover = COGS/avg inventory = ${f(cogs / inv)}; DOH = 365/turnover = ${f(v, 1)}`} days.`, x => f(x, 1));
  });
  add('fsa-dtl', 'FSA', 9, 'Deferred tax liability', () => {
    const cost = rnd(100, 500, 10), n = pick([4, 5, 10]), t = rnd(0.2, 0.3, 0.01);
    const book = cost - cost / n, tax = cost - 2 * cost / n; // tax uses accelerated (2/n first year as simplification: double SL)
    const v = (book - tax) * t;
    return mk(`An asset costing ${cost} is depreciated straight-line over ${n} years for accounting, but for tax purposes ${f(2 * cost / n, 1)} is deductible in year 1. Tax rate ${p(t, 0)}. What deferred tax liability exists at the end of year 1?`, v, [(book - tax), cost / n * t],
      `Carrying amount = ${f(book, 1)}; tax base = ${f(tax, 1)}. Taxable temporary difference = ${f(book - tax, 1)}. DTL = difference × tax rate = ${f(v, 2)}. DTL arises when the carrying amount of an asset exceeds its tax base.`, x => f(x, 2));
  });
  add('fsa-etr', 'FSA', 9, 'Effective tax rate', () => {
    const pbt = rnd(100, 500, 5), cur = +(pbt * rnd(0.15, 0.25, 0.01)).toFixed(0), def = rnd(-15, 25, 1);
    const ite = cur + def, v = ite / pbt;
    return mk(`Pre-tax income ${pbt}. Current tax payable ${cur}; deferred tax expense ${def}. What is the effective tax rate?`, v, [cur / pbt, (cur - def) / pbt],
      `Income tax expense = current + deferred = ${ite}. Effective rate = tax expense / pre-tax income = ${p(v)}. The cash tax rate would be ${p(cur / pbt)} (taxes payable/pre-tax income).`, x => p(x));
  });

  /* ---------------- EQUITY ---------------- */
  add('eq-ggm', 'EQ', 6, 'Gordon growth model', () => {
    const D0 = rnd(1, 5, 0.1), g = rnd(0.02, 0.06, 0.005), r = g + rnd(0.03, 0.06, 0.005);
    const v = D0 * (1 + g) / (r - g);
    return mk(`Last dividend paid ${f(D0)}, constant growth ${p(g, 1)}, required return ${p(r, 1)}. What is the intrinsic value?`, v, [D0 / (r - g), D0 * (1 + g) / r],
      `V0 = D1/(r − g) = ${f(D0)}×(1+${f(g, 3)})/(${f(r, 3)} − ${f(g, 3)}) = ${f(v)}. Using D0 instead of D1 is the most common error.`, x => f(x, 2));
  });
  add('eq-2stage', 'EQ', 6, 'Two-stage dividend discount model', () => {
    const D0 = rnd(1, 3, 0.1), g1 = rnd(0.1, 0.2, 0.01), g2 = rnd(0.02, 0.05, 0.005), r = rnd(0.09, 0.12, 0.005);
    const D1 = D0 * (1 + g1), D2 = D1 * (1 + g1), D3 = D2 * (1 + g2), P2 = D3 / (r - g2);
    const v = D1 / (1 + r) + (D2 + P2) / (1 + r) ** 2;
    return mk(`D0 = ${f(D0)}. Dividends grow ${p(g1, 0)} for two years, then ${p(g2, 1)} forever. Required return ${p(r, 1)}. What is the value today?`, v, [D1 / (1 + r) + D2 / (1 + r) ** 2 + P2 / (1 + r) ** 3, D0 * (1 + g2) / (r - g2)],
      `D1 = ${f(D1, 3)}, D2 = ${f(D2, 3)}, D3 = ${f(D3, 3)}. Terminal value at t=2: D3/(r − g) = ${f(P2)}. V0 = D1/(1+r) + (D2 + P2)/(1+r)² = ${f(v)}. Discount the terminal value from the period it is measured at (t = 2), not t = 3.`, x => f(x, 2));
  });
  add('eq-pref', 'EQ', 6, 'Preferred stock value', () => {
    const par = 100, d = rnd(0.04, 0.08, 0.0025), r = rnd(0.05, 0.1, 0.0025);
    const v = par * d / r;
    return mk(`A non-callable, non-convertible perpetual preferred share has par ${par} and a ${p(d, 2)} annual dividend. Required return ${p(r, 2)}. What is its value?`, v, [par * r / d, par * d / (r - 0.02)],
      `V = D/r = ${f(par * d)}/${f(r, 4)} = ${f(v)}.`, x => f(x, 2));
  });
  add('eq-pe', 'EQ', 7, 'Justified forward P/E', () => {
    const b = rnd(0.2, 0.7, 0.05), r = rnd(0.08, 0.12, 0.005), g = rnd(0.02, 0.06, 0.005);
    const v = (1 - b) / (r - g);
    return mk(`Retention ratio ${p(b, 0)}, required return ${p(r, 1)}, sustainable growth ${p(g, 1)}. What is the justified forward P/E (P0/E1)?`, v, [b / (r - g), (1 - b) * (1 + g) / (r - g)],
      `Forward P/E = payout/(r − g) = (1 − ${f(b)})/(${f(r, 3)} − ${f(g, 3)}) = ${f(v)}. Trailing P/E would multiply by (1 + g): ${f(v * (1 + g))}.`, x => f(x, 2));
  });
  add('eq-ev', 'EQ', 7, 'Enterprise value / EBITDA', () => {
    const mc = rnd(500, 3000, 50), debt = rnd(100, 1200, 50), cash = rnd(20, 300, 10), ebitda = rnd(100, 500, 10);
    const ev = mc + debt - cash, v = ev / ebitda;
    return mk(`Market cap ${mc}, debt ${debt}, cash and short-term investments ${cash}, EBITDA ${ebitda}. What is EV/EBITDA?`, v, [(mc + debt + cash) / ebitda, mc / ebitda],
      `EV = market cap + debt (+ preferred + minority) − cash = ${ev}. EV/EBITDA = ${f(v)}. EV multiples allow comparison across different capital structures.`, x => f(x, 2) + 'x');
  });
  add('eq-tr', 'EQ', 4, 'Price and total return', () => {
    const P0 = rnd(20, 100, 1), P1 = +(P0 * (1 + rnd(-0.2, 0.3, 0.01))).toFixed(2), D = rnd(0.5, 4, 0.25);
    const which = pick(['price', 'total']);
    const v = which === 'price' ? P1 / P0 - 1 : (P1 + D) / P0 - 1;
    return mk(`A share bought at ${f(P0)} is worth ${f(P1)} after one year and paid a dividend of ${f(D)}. What is the ${which} return?`, v, [which === 'price' ? (P1 + D) / P0 - 1 : P1 / P0 - 1, (P1 - P0 + D) / P1],
      `Price return = (P1 − P0)/P0 = ${p(P1 / P0 - 1)}; total return adds income: (P1 − P0 + D)/P0 = ${p((P1 + D) / P0 - 1)}.`, x => p(x));
  });
  add('eq-capm', 'EQ', 12, 'CAPM required return', () => {
    const rf = rnd(0.02, 0.05, 0.0025), b = rnd(0.6, 1.8, 0.05), mrp = rnd(0.04, 0.07, 0.0025);
    const v = rf + b * mrp;
    return mk(`Risk-free rate ${p(rf, 2)}, equity beta ${f(b)}, market risk premium ${p(mrp, 2)}. What is the required return on equity?`, v, [rf + b * (mrp - rf), b * (rf + mrp)],
      `E(R) = Rf + β × MRP = ${p(rf, 2)} + ${f(b)}×${p(mrp, 2)} = ${p(v)}. If you are given the expected market RETURN (not premium), subtract Rf first.`, x => p(x));
  });
  add('eq-float', 'EQ', 3, 'Free float', () => {
    const so = rnd(100, 500, 10), ins = rnd(5, 40, 1) / 100, strat = rnd(0, 20, 1) / 100;
    const v = so * (1 - ins - strat);
    return mk(`A company has ${so}m shares outstanding. Insiders hold ${p(ins, 0)} and a strategic investor holds ${p(strat, 0)}; neither trades. What is the free float in shares?`, v, [so, so * (1 - ins)],
      `Free float = shares available to the public = ${so} × (1 − ${f(ins)} − ${f(strat)}) = ${f(v, 1)}m. Float-adjusted indexes weight by this number.`, x => f(x, 1) + 'm');
  });

  /* ---------------- FIXED INCOME ---------------- */
  add('fi-price', 'FI', 6, 'Bond price (semi-annual)', () => {
    const c = rnd(0.02, 0.08, 0.005), y = rnd(0.02, 0.09, 0.0025), n = rnd(2, 10, 1);
    const cfs = Array.from({ length: 2 * n }, (_, i) => 100 * c / 2 + (i === 2 * n - 1 ? 100 : 0));
    const v = pv(cfs, y / 2);
    const ann = pv(Array.from({ length: n }, (_, i) => 100 * c + (i === n - 1 ? 100 : 0)), y);
    return mk(`A ${n}-year bond pays a ${p(c, 1)} coupon semi-annually. Its YTM (stated annual, semi-annual compounding) is ${p(y, 2)}. What is the price per 100 par?`, v, [ann, pv(cfs, y)],
      `Use ${2 * n} periods, coupon ${f(100 * c / 2, 2)}, rate ${p(y / 2, 3)} per period → ${f(v, 3)}.`, x => f(x, 3));
  });
  add('fi-ai', 'FI', 6, 'Accrued interest and full price', () => {
    const c = rnd(0.03, 0.08, 0.005), t = rnd(20, 160, 1), T = 180, flat = rnd(95, 105, 0.25);
    const ai = 100 * c / 2 * t / T, full = flat + ai;
    return mk(`A bond with a ${p(c, 1)} semi-annual coupon is quoted at a flat price of ${f(flat, 2)}. ${t} days have passed in a ${T}-day coupon period (30/360). What is the full (dirty) price?`, full, [flat - ai, flat + 100 * c * t / T],
      `AI = coupon × t/T = ${f(100 * c / 2, 2)} × ${t}/${T} = ${f(ai, 4)}. Full price = flat + AI = ${f(full, 4)}.`, x => f(x, 4));
  });
  add('fi-cy', 'FI', 7, 'Current yield', () => {
    const c = rnd(0.02, 0.09, 0.0025), P = rnd(85, 115, 0.25);
    const v = 100 * c / P;
    return mk(`A bond with a ${p(c, 2)} annual coupon trades at ${f(P, 2)}. What is its current yield?`, v, [c, c * P / 100],
      `Current yield = annual coupon/flat price = ${f(100 * c, 2)}/${f(P, 2)} = ${p(v, 3)}. It ignores time value and pull-to-par.`, x => p(x, 3));
  });
  add('fi-period', 'FI', 7, 'Periodicity conversion', () => {
    const y = rnd(0.03, 0.08, 0.0025), from = pick([2, 4, 12]), to = pick([1, 2, 4].filter(x => x !== from));
    const v = to * (Math.pow(1 + y / from, from / to) - 1);
    const nm = { 1: 'annual', 2: 'semi-annual', 4: 'quarterly', 12: 'monthly' };
    return mk(`A yield of ${p(y, 2)} is quoted on a ${nm[from]} basis. What is the equivalent yield on a ${nm[to]} basis?`, v, [y, Math.pow(1 + y / from, from) - 1 + (to === 1 ? 0.001 : 0)],
      `(1 + ${f(y, 4)}/${from})^${from} = (1 + y/${to})^${to} → y = ${p(v, 3)}. More frequent compounding ⇒ lower stated rate for the same return.`, x => p(x, 3));
  });
  add('fi-mm', 'FI', 8, 'Money market: discount rate to price', () => {
    const dr = rnd(0.02, 0.06, 0.0005), days = pick([90, 180, 270]);
    const P = 100 * (1 - dr * days / 360), aor = (100 - P) / P * 360 / days;
    const which = pick(['price', 'AOR']);
    return which === 'price' ? mk(`A ${days}-day T-bill is quoted at a discount rate of ${p(dr, 2)} (360-day year). What is its price per 100?`, P, [100 / (1 + dr * days / 360), 100 * (1 - dr * days / 365)],
      `PV = FV × (1 − DR × days/year) = 100 × (1 − ${f(dr, 4)} × ${days}/360) = ${f(P, 4)}.`, x => f(x, 4))
      : mk(`A ${days}-day instrument is quoted at a discount rate of ${p(dr, 2)} (360-day year). What is the equivalent add-on rate (360-day basis)?`, aor, [dr, dr * 365 / 360],
        `Price = ${f(P, 4)}. AOR = (FV − PV)/PV × 360/days = ${p(aor, 3)}. Add-on rate > discount rate because it is earned on price, not face.`, x => p(x, 3));
  });
  add('fi-spot', 'FI', 9, 'Price using spot rates', () => {
    const c = rnd(0.02, 0.07, 0.005), s = [rnd(0.01, 0.04, 0.0025)]; s.push(s[0] + rnd(0, 0.01, 0.0025)); s.push(s[1] + rnd(0, 0.01, 0.0025));
    const cf = [100 * c, 100 * c, 100 + 100 * c], v = cf.reduce((a, x, i) => a + x / (1 + s[i]) ** (i + 1), 0);
    return mk(`A 3-year annual-pay bond has a ${p(c, 1)} coupon. Spot rates: 1y ${p(s[0], 2)}, 2y ${p(s[1], 2)}, 3y ${p(s[2], 2)}. What is its price?`, v, [pv(cf, s[2]), pv(cf, s[0])],
      `Discount each cash flow at its own spot rate: ${f(cf[0], 2)}/(1+S1) + ${f(cf[1], 2)}/(1+S2)² + ${f(cf[2], 2)}/(1+S3)³ = ${f(v, 3)}.`, x => f(x, 3));
  });
  add('fi-fwd2', 'FI', 9, 'Forward rate from spot curve (2y1y)', () => {
    const s2 = rnd(0.02, 0.05, 0.0025), s3 = s2 + rnd(-0.003, 0.01, 0.0005);
    const v = (1 + s3) ** 3 / (1 + s2) ** 2 - 1;
    return mk(`The 2-year spot rate is ${p(s2, 2)} and the 3-year spot rate is ${p(s3, 2)}. What is the 1-year forward rate two years from now (2y1y)?`, v, [s3 - s2, (3 * s3 - 2 * s2) / 1 + 0.0007],
      `(1+S3)³ = (1+S2)²(1+F2,1) → F = ${p(v, 3)}. When the spot curve slopes up, forward rates lie above spot rates.`, x => p(x, 3));
  });
  add('fi-mac', 'FI', 10, 'Macaulay & modified duration', () => {
    const c = rnd(0.03, 0.08, 0.01), y = rnd(0.03, 0.08, 0.005), n = 3;
    const cf = [100 * c, 100 * c, 100 + 100 * c], P = pv(cf, y), mac = cf.reduce((a, x, i) => a + (i + 1) * x / (1 + y) ** (i + 1), 0) / P, mod = mac / (1 + y);
    const which = pick(['Macaulay', 'modified']);
    return mk(`A 3-year annual-pay bond has a ${p(c, 0)} coupon and a YTM of ${p(y, 1)}. What is its ${which} duration?`, which === 'Macaulay' ? mac : mod, [which === 'Macaulay' ? mod : mac, 3],
      `Price = ${f(P, 3)}. Macaulay = Σ t × PV(CF_t)/Price = ${f(mac, 4)} years. Modified = Mac/(1 + y) = ${f(mod, 4)}. A zero would have duration = maturity (3).`, x => f(x, 3));
  });
  add('fi-dpct', 'FI', 11, 'Price change from modified duration', () => {
    const md = rnd(2, 12, 0.1), dy = pick([-100, -50, -25, 25, 50, 75, 100]);
    const v = -md * dy / 10000;
    return mk(`A bond has modified duration ${f(md, 1)}. Its yield ${dy > 0 ? 'rises' : 'falls'} by ${Math.abs(dy)} bp. What is the approximate percentage price change?`, v, [md * dy / 10000, -md * dy / 1000],
      `%ΔP ≈ −ModDur × Δy = −${f(md, 1)} × ${f(dy / 10000, 4)} = ${p(v)}.`, x => p(x));
  });
  add('fi-conv', 'FI', 12, 'Duration + convexity adjustment', () => {
    const md = rnd(4, 12, 0.1), cx = rnd(20, 150, 1), dy = pick([-150, -100, -50, 50, 100, 150]);
    const d = dy / 10000, v = -md * d + 0.5 * cx * d * d;
    return mk(`Modified duration ${f(md, 1)}, (annual) convexity ${cx}. Yield ${dy > 0 ? 'rises' : 'falls'} by ${Math.abs(dy)} bp. What is the estimated % price change?`, v, [-md * d, -md * d + cx * d * d],
      `%ΔP ≈ −ModDur·Δy + ½·Convexity·(Δy)² = ${p(-md * d)} + ${p(0.5 * cx * d * d, 3)} = ${p(v)}. Positive convexity always adds to the estimate.`, x => p(x));
  });
  add('fi-eff', 'FI', 13, 'Effective duration from prices', () => {
    const P0 = rnd(95, 105, 0.01), dc = rnd(5, 25, 0.5) / 10000, eD = rnd(3, 9, 0.1);
    const Pm = +(P0 * (1 + eD * dc + 30 * dc * dc)).toFixed(3), Pp = +(P0 * (1 - eD * dc + 30 * dc * dc)).toFixed(3);
    const v = (Pm - Pp) / (2 * dc * P0);
    return mk(`A callable bond is priced at ${f(P0, 3)}. If the benchmark curve shifts down ${f(dc * 10000, 1)} bp the price is ${f(Pm, 3)}; up ${f(dc * 10000, 1)} bp → ${f(Pp, 3)}. What is its effective duration?`, v, [(Pm - Pp) / (dc * P0), (Pm - Pp) / (2 * dc * 100 * P0) * 100 / 2],
      `EffDur = (PV− − PV+)/(2 × ΔCurve × PV0) = (${f(Pm, 3)} − ${f(Pp, 3)})/(2 × ${f(dc, 4)} × ${f(P0, 3)}) = ${f(v, 3)}. Use effective duration for bonds with embedded options.`, x => f(x, 3));
  });
  add('fi-pvbp', 'FI', 11, 'Money duration and PVBP', () => {
    const md = rnd(3, 10, 0.1), P = rnd(95, 110, 0.5), par = pick([1, 5, 10, 20]) * 1e6;
    const val = P / 100 * par, mdur = md * val, pvbp = mdur * 0.0001;
    return mk(`A position of ${f(par / 1e6, 0)}m par trades at ${f(P, 1)} with modified duration ${f(md, 1)}. What is the PVBP (price value of a basis point) of the position?`, pvbp, [md * par * 0.0001, mdur * 0.01],
      `Market value = ${f(val, 0)}. Money duration = ModDur × MV = ${f(mdur, 0)}. PVBP = money duration × 0.0001 = ${f(pvbp, 0)}.`, x => f(x, 0));
  });
  add('fi-el', 'FI', 14, 'Expected loss', () => {
    const pd = rnd(0.005, 0.05, 0.0025), rr = rnd(0.2, 0.6, 0.05), ex = rnd(1, 20, 1) * 1e6;
    const v = pd * (1 - rr) * ex;
    return mk(`Exposure ${f(ex / 1e6, 0)}m, probability of default ${p(pd, 2)}, recovery rate ${p(rr, 0)}. What is the expected loss?`, v, [pd * rr * ex, pd * ex],
      `EL = PD × LGD; LGD = exposure × (1 − recovery) = ${f(ex * (1 - rr), 0)}. EL = ${f(v, 0)}. As a yield: EL ≈ ${p(pd * (1 - rr))} which approximates the credit spread.`, x => f(x, 0));
  });
  add('fi-portdur', 'FI', 12, 'Portfolio duration', () => {
    const v1 = rnd(2, 8, 1), v2 = rnd(2, 8, 1), v3 = rnd(2, 8, 1), d1 = rnd(1, 4, 0.1), d2 = rnd(4, 8, 0.1), d3 = rnd(8, 15, 0.1);
    const tot = v1 + v2 + v3, v = (v1 * d1 + v2 * d2 + v3 * d3) / tot;
    return mk(`A portfolio holds bonds with market values ${v1}m, ${v2}m and ${v3}m and modified durations ${f(d1, 1)}, ${f(d2, 1)}, ${f(d3, 1)}. What is the portfolio modified duration?`, v, [(d1 + d2 + d3) / 3, (v1 * d1 + v2 * d2 + v3 * d3) / 10],
      `Market-value weighted average = Σ w_i × D_i = ${f(v, 3)}. This assumes a parallel shift of the yield curve.`, x => f(x, 3));
  });

  /* ---------------- DERIVATIVES ---------------- */
  add('der-opt', 'DER', 2, 'Option payoff and profit', () => {
    const X = rnd(40, 80, 5), c = rnd(1, 6, 0.5), ST = X + rnd(-15, 15, 1), type = pick(['long call', 'short call', 'long put', 'short put']);
    const pay = { 'long call': Math.max(0, ST - X), 'short call': -Math.max(0, ST - X), 'long put': Math.max(0, X - ST), 'short put': -Math.max(0, X - ST) }[type];
    const prof = type.startsWith('long') ? pay - c : pay + c;
    return mk(`Strike ${X}, premium ${f(c, 1)}, underlying at expiry ${ST}. What is the profit for a ${type}?`, prof, [pay, -prof],
      `Payoff at expiry = ${f(pay, 1)}. Profit = payoff ${type.startsWith('long') ? '− premium paid' : '+ premium received'} = ${f(prof, 1)}. Breakeven for calls = X + c; for puts = X − p.`, x => f(x, 1));
  });
  add('der-fwd', 'DER', 4, 'Forward price with carry', () => {
    const S = rnd(50, 200, 1), r = rnd(0.02, 0.06, 0.0025), T = pick([0.25, 0.5, 1]), inc = pick([0, 0, rnd(0.5, 3, 0.25)]);
    const v = (S - inc / (1 + r) ** (T / 2)) * (1 + r) ** T;
    return mk(`Spot price ${S}, annual risk-free rate ${p(r, 2)} (annual compounding), contract term ${T} year(s)${inc ? `, the asset pays income of ${f(inc)} at the mid-point of the contract` : ', no income or costs'}. What is the no-arbitrage forward price?`, v, [S * (1 + r * T) - inc, S * (1 + r) ** T],
      `F0 = (S0 − PV(income) + PV(costs)) × (1 + r)^T = ${f(v, 3)}. Carry benefits (income, convenience yield) lower the forward price; carrying costs raise it.`, x => f(x, 3));
  });
  add('der-fwdval', 'DER', 5, 'Value of a forward during its life', () => {
    const F0 = rnd(90, 110, 0.5), St = rnd(85, 115, 0.5), r = rnd(0.02, 0.05, 0.005), T = 1, t = pick([0.25, 0.5, 0.75]);
    const v = St - F0 / (1 + r) ** (T - t);
    return mk(`A 1-year long forward was entered at F0 = ${f(F0, 1)}. After ${t} year, spot is ${f(St, 1)}; r = ${p(r, 1)} (annual compounding, no income). What is the value of the long position?`, v, [St - F0, F0 / (1 + r) ** (T - t) - St],
      `Vt = St − F0/(1 + r)^(T − t) = ${f(St, 1)} − ${f(F0, 1)}/(1+${f(r, 3)})^${T - t} = ${f(v, 3)}. At initiation the value is zero; at expiry it is ST − F0.`, x => f(x, 3));
  });
  add('der-pcp', 'DER', 9, 'Put–call parity', () => {
    const S = rnd(40, 100, 1), X = S + rnd(-10, 10, 1), r = rnd(0.02, 0.06, 0.005), T = pick([0.5, 1]), c = rnd(2, 12, 0.25);
    const pvx = X / (1 + r) ** T, v = c + pvx - S;
    if (v <= 0.05) return G.find(g => g.id === 'der-pcp').f();
    return mk(`European call (strike ${X}, ${T} year) costs ${f(c)}. Stock ${S}, risk-free ${p(r, 1)} (annual compounding). What should the European put with the same strike and expiry cost?`, v, [c + X - S, S + c - pvx],
      `S + p = c + PV(X) → p = c + X/(1+r)^T − S = ${f(c)} + ${f(pvx, 3)} − ${S} = ${f(v, 3)}. Fiduciary call = protective put.`, x => f(x, 3));
  });
  add('der-binom', 'DER', 10, 'One-period binomial call value', () => {
    const S = rnd(40, 100, 5), u = rnd(1.1, 1.3, 0.05), d = +(1 / u).toFixed(4), r = rnd(0.01, 0.06, 0.01), X = S + rnd(-5, 10, 1);
    const q = (1 + r - d) / (u - d), cu = Math.max(0, S * u - X), cd = Math.max(0, S * d - X), v = (q * cu + (1 - q) * cd) / (1 + r);
    if (cu === 0) return G.find(g => g.id === 'der-binom').f();
    return mk(`Stock ${S}; in one period it goes up by factor ${f(u)} or down by ${f(d, 4)}. Risk-free rate ${p(r, 0)} per period. Value a European call with strike ${X}.`, v, [0.5 * cu + 0.5 * cd, (q * cu + (1 - q) * cd)],
      `Risk-neutral q = (1 + r − d)/(u − d) = ${f(q, 4)}. Payoffs: up ${f(cu, 2)}, down ${f(cd, 2)}. c = [q·cu + (1−q)·cd]/(1+r) = ${f(v, 3)}. The real-world probability of an up move is irrelevant.`, x => f(x, 3));
  });
  add('der-fra', 'DER', 5, 'Implied forward rate for an FRA', () => {
    const r3 = rnd(0.02, 0.05, 0.0025), r9 = r3 + rnd(0, 0.01, 0.0025);
    const v = ((1 + r9 * 270 / 360) / (1 + r3 * 90 / 360) - 1) * 360 / 180;
    return mk(`90-day MRR is ${p(r3, 2)} and 270-day MRR is ${p(r9, 2)} (360-day year, simple interest). What is the fixed rate on a 3×9 FRA?`, v, [(r3 + r9) / 2, r9 - r3],
      `No-arbitrage: (1 + ${f(r9, 4)}×270/360)/(1 + ${f(r3, 4)}×90/360) = 1 + F×180/360 → F = ${p(v, 3)}.`, x => p(x, 3));
  });

  /* ---------------- ALTERNATIVES ---------------- */
  add('alt-fees', 'ALT', 2, 'Hedge fund fees (2 and 20)', () => {
    const A0 = 100, g = rnd(0.05, 0.3, 0.01), mf = pick([0.01, 0.015, 0.02]), inc = 0.2, hurdle = pick([0, 0.05]), basis = pick(['beginning', 'end']);
    const A1 = A0 * (1 + g), M = mf * (basis === 'beginning' ? A0 : A1);
    const incfee = inc * Math.max(0, A1 - A0 - (basis === 'beginning' ? 0 : M) - A0 * hurdle);
    const net = (A1 - M - incfee) / A0 - 1;
    return mk(`A fund starts the year with 100m and ends at ${f(A1, 1)}m before fees. Management fee ${p(mf, 1)} on ${basis}-of-year assets, incentive fee 20% ${hurdle ? `above a ${p(hurdle, 0)} hard hurdle` : 'with no hurdle'}, calculated ${basis === 'beginning' ? 'independently of' : 'net of'} the management fee. What is the investor's net return?`, net, [g - mf - inc * g, g * 0.8 - mf],
      `Mgmt fee = ${f(M, 2)}m. Incentive fee = 20% × ${f(incfee / inc, 2)}m = ${f(incfee, 2)}m. Net return = (${f(A1, 1)} − ${f(M, 2)} − ${f(incfee, 2)} − 100)/100 = ${p(net)}.`, x => p(x));
  });
  add('alt-cap', 'ALT', 4, 'Direct capitalisation of real estate', () => {
    const noi = rnd(1, 10, 0.1), cap = rnd(0.04, 0.09, 0.0025);
    const v = noi / cap;
    return mk(`A property is expected to generate net operating income of ${f(noi, 1)}m next year. Comparable cap rate ${p(cap, 2)}. What is its estimated value?`, v, [noi * cap * 100, noi / (cap + 0.02)],
      `Value = NOI/cap rate = ${f(noi, 1)}/${f(cap, 4)} = ${f(v, 1)}m. A lower cap rate means a higher value (cap rate ≈ discount rate − growth).`, x => f(x, 1) + 'm');
  });
  add('alt-comm', 'ALT', 5, 'Commodity futures return components', () => {
    const spot = rnd(-0.1, 0.15, 0.01), roll = rnd(-0.05, 0.04, 0.005), col = rnd(0.01, 0.05, 0.005);
    const v = spot + roll + col;
    return mk(`For a fully collateralised long commodity futures position: price (spot) return ${p(spot, 1)}, roll return ${p(roll, 1)}, collateral return ${p(col, 1)}. What is the total return?`, v, [spot + roll, spot + col],
      `Total return = price return + roll return + collateral return = ${p(v, 1)}. Roll return is positive in backwardation and negative in contango.`, x => p(x, 1));
  });

  /* ---------------- PORTFOLIO MANAGEMENT ---------------- */
  add('pm-util', 'PM', 1, 'Utility and risk aversion', () => {
    const A = pick([2, 3, 4, 5]), ports = [[rnd(0.04, 0.08, 0.005), rnd(0.05, 0.12, 0.01)], [rnd(0.07, 0.12, 0.005), rnd(0.12, 0.25, 0.01)], [rnd(0.1, 0.16, 0.005), rnd(0.2, 0.35, 0.01)]];
    const U = ports.map(x => x[0] - 0.5 * A * x[1] ** 2), best = U.indexOf(Math.max(...U));
    const lab = ['Portfolio 1', 'Portfolio 2', 'Portfolio 3'];
    return { q: `An investor with risk aversion A = ${A} chooses among: ${ports.map((x, i) => `${lab[i]}: E(R) ${p(x[0], 1)}, σ ${p(x[1], 0)}`).join('; ')}. Using U = E(R) − ½Aσ², which portfolio is chosen?`, o: [lab[best]].concat(lab.filter((_, i) => i !== best)), e: `Utilities: ${U.map((u, i) => `${lab[i]} ${f(u, 4)}`).join(', ')}. The highest utility wins: ${lab[best]}.` };
  });
  add('pm-beta', 'PM', 2, 'Beta', () => {
    const rho = rnd(0.3, 0.95, 0.05), si = rnd(0.15, 0.45, 0.01), sm = rnd(0.12, 0.22, 0.01);
    const v = rho * si / sm;
    return mk(`A stock has σ = ${p(si, 0)}, the market σ = ${p(sm, 0)}, correlation ${f(rho)}. What is the stock's beta?`, v, [si / sm, rho * sm / si],
      `β = Cov(i,m)/σm² = ρ·σi/σm = ${f(rho)}×${f(si)}/${f(sm)} = ${f(v, 3)}.`, x => f(x, 3));
  });
  add('pm-alpha', 'PM', 2, "Jensen's alpha", () => {
    const rf = rnd(0.02, 0.04, 0.005), rm = rnd(0.07, 0.12, 0.005), b = rnd(0.7, 1.4, 0.05), rp = rnd(0.06, 0.16, 0.005);
    const v = rp - (rf + b * (rm - rf));
    return mk(`A portfolio returned ${p(rp, 1)} with beta ${f(b)}. Market return ${p(rm, 1)}, risk-free ${p(rf, 1)}. What is Jensen's alpha?`, v, [rp - rm, rp - b * rm],
      `CAPM required = ${p(rf, 1)} + ${f(b)}×(${p(rm, 1)} − ${p(rf, 1)}) = ${p(rf + b * (rm - rf))}. α = ${p(rp, 1)} − that = ${p(v)}.`, x => p(x));
  });
  add('pm-ratios', 'PM', 2, 'Sharpe, Treynor and M²', () => {
    const rf = rnd(0.02, 0.04, 0.005), rp = rnd(0.07, 0.15, 0.005), sp = rnd(0.1, 0.25, 0.01), b = rnd(0.7, 1.4, 0.05), sm = rnd(0.12, 0.2, 0.01), rm = rnd(0.07, 0.11, 0.005);
    const sh = (rp - rf) / sp, tr = (rp - rf) / b, m2 = (rp - rf) * sm / sp + rf - rm;
    const which = pick(['Sharpe ratio', 'Treynor ratio', 'M² (relative to the market)']);
    const v = which === 'Sharpe ratio' ? sh : which === 'Treynor ratio' ? tr : m2;
    const fm = which === 'Sharpe ratio' ? (x => f(x, 3)) : (x => p(x));
    return mk(`Portfolio: return ${p(rp, 1)}, σ ${p(sp, 0)}, beta ${f(b)}. Market: return ${p(rm, 1)}, σ ${p(sm, 0)}. Risk-free ${p(rf, 1)}. What is the portfolio's ${which}?`, v, which === 'Sharpe ratio' ? [tr, rp / sp] : which === 'Treynor ratio' ? [sh, rp / b] : [sh * sm, (rp - rf) * sm / sp + rf],
      `Sharpe = (Rp − Rf)/σp = ${f(sh, 3)}. Treynor = (Rp − Rf)/β = ${p(tr)}. M² = (Rp − Rf)·σm/σp + Rf − Rm = ${p(m2)}. Sharpe/M² use total risk; Treynor/alpha use systematic risk.`, fm);
  });
  add('pm-cal', 'PM', 2, 'Capital allocation line', () => {
    const rf = rnd(0.02, 0.04, 0.005), er = rnd(0.08, 0.14, 0.005), s = rnd(0.15, 0.3, 0.01), w = rnd(0.3, 1.4, 0.1);
    const R = rf + w * (er - rf), S = w * s;
    const which = pick(['return', 'sd']);
    return which === 'return' ? mk(`You put ${p(w, 0)} of your wealth in the risky portfolio (E(R) ${p(er, 1)}, σ ${p(s, 0)}) and the rest in the risk-free asset (${p(rf, 1)})${w > 1 ? ', borrowing at the risk-free rate' : ''}. What is the expected return?`, R, [w * er, er - rf],
      `E(Rc) = Rf + w(E(Rp) − Rf) = ${p(R)}; σc = w × σp = ${p(S)}. The risk-free asset adds no variance.`, x => p(x))
      : mk(`You put ${p(w, 0)} of your wealth in the risky portfolio (σ ${p(s, 0)}) and the rest in the risk-free asset. What is the standard deviation of the complete portfolio?`, S, [Math.sqrt(w) * s, s],
        `σc = w × σp = ${p(S)} (risk-free asset has zero variance and zero covariance).`, x => p(x));
  });
  add('pm-capm', 'PM', 2, 'CAPM: over- or undervalued?', () => {
    const rf = rnd(0.02, 0.04, 0.005), rm = rnd(0.08, 0.11, 0.005), b = rnd(0.6, 1.6, 0.1), fc = rnd(0.05, 0.16, 0.005);
    const req = rf + b * (rm - rf), ans = fc > req + 0.0001 ? 'Undervalued (plots above the SML)' : fc < req - 0.0001 ? 'Overvalued (plots below the SML)' : 'Properly valued (on the SML)';
    const all = ['Undervalued (plots above the SML)', 'Overvalued (plots below the SML)', 'Properly valued (on the SML)'];
    return { q: `Your forecast return for a stock is ${p(fc, 1)}. Its beta is ${f(b, 1)}, the expected market return ${p(rm, 1)}, risk-free ${p(rf, 1)}. The stock is:`, o: [ans].concat(all.filter(x => x !== ans)), e: `Required return = ${p(rf, 1)} + ${f(b, 1)}×(${p(rm, 1)} − ${p(rf, 1)}) = ${p(req)}. Forecast ${fc > req ? '>' : '<'} required → ${ans.toLowerCase()}.` };
  });

  window.GENS = G;
})();

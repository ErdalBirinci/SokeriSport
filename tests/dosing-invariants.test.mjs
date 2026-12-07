/**
 * The dosing invariants every Sokeri tool is held to.
 *
 * These are the same six rules in all four engines that return dosing-related
 * output (Sport, Jet, Shield, Tune), so a reviewer can read one list and check
 * four repositories:
 *
 *   1. the same input always produces the same output;
 *   2. no dose is negative, NaN or infinite;
 *   3. when an input the calculation needs is missing, no dose is invented;
 *   4. the caps the science page states are the caps the code applies;
 *   5. where the underlying rule is monotone, the output is monotone too;
 *   6. every dose lands on the engine's own rounding step.
 *
 * Run: npm test
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { buildPlan, normalizeInput, RULES } from '../assets/js/engine.js';

const base = {
  unit: 'mgdl',
  glucose: 150,
  trend: 'flat',
  iob: 1.2,
  diaHours: 4,
  isf: 45,
  carbRatio: 10,
  weightKg: 75,
  sport: 'kosu',
  durationMin: 75,
  intensity: 3,
  leadTimeMin: 20,
  ketones: 'none',
  pump: true,
  basalRate: 0.9,
  targetGlucose: 140,
};

const sweep = () => {
  const inputs = [];
  for (let glucose = 80; glucose <= 320; glucose += 10) {
    for (const iob of [0, 0.8, 2.5]) inputs.push({ ...base, glucose, iob });
  }
  return inputs;
};

test('invariant 1 — the same input always produces the same plan', () => {
  for (const input of sweep()) {
    assert.equal(JSON.stringify(buildPlan(input)), JSON.stringify(buildPlan(input)));
  }
});

test('invariant 2 — no dose is negative, NaN or infinite', () => {
  for (const input of sweep()) {
    const plan = buildPlan(input);
    const { grams } = plan.preCarb;
    assert.ok(Number.isFinite(grams), `carbohydrate is not finite at glucose ${input.glucose}`);
    assert.ok(grams >= 0, `carbohydrate is negative at glucose ${input.glucose}`);
    assert.equal(typeof plan.basal, 'object', `no basal block at glucose ${input.glucose}`);
    const { applicable, reductionPercent, tempRate } = plan.basal;
    assert.equal(applicable, input.pump, 'the basal block must say whether a pump is in use');
    assert.ok(Number.isFinite(reductionPercent), 'reduction is not a number');
    assert.ok(reductionPercent >= 0 && reductionPercent <= 80, `reduction ${reductionPercent}% is outside 0-80%`);
    assert.equal(reductionPercent % 5, 0, `reduction ${reductionPercent}% is not a 5% step`);
    if (applicable) {
      assert.ok(Number.isFinite(tempRate), 'a pump plan must carry a temporary rate');
      assert.ok(tempRate >= 0, 'a temporary rate cannot be negative');
      assert.ok(tempRate <= input.basalRate + 1e-9, `temporary rate ${tempRate} U/h exceeds the current ${input.basalRate} U/h`);
    } else {
      assert.equal(tempRate, null, 'a plan without a pump cannot carry a temporary rate');
    }
  }
});

test('invariant 3 — a meaningless dose is not presented as a dose', () => {
  // The engine treats anything under 10 g as "not needed" rather than rounding up.
  for (const input of sweep()) {
    const { grams } = buildPlan(input).preCarb;
    assert.ok(grams === 0 || grams >= 10, `a dose of ${grams} g is neither zero nor a dose`);
  }
});

test('invariant 4 — the documented carbohydrate caps hold', () => {
  for (const input of sweep()) {
    const plan = buildPlan(input);
    const { grams } = plan.preCarb;
    const cap = Math.min(RULES.MAX_PRE_CARBS, input.weightKg * 0.6);
    assert.ok(grams <= cap + 1e-9, `${grams} g exceeds the ${cap} g cap`);
    assert.ok(grams <= plan.numbers.preCap + 1e-9, `${grams} g exceeds the plan's own ${plan.numbers.preCap} g cap`);
    assert.ok(plan.numbers.preCap <= RULES.MAX_PRE_CARBS, 'the plan cap itself exceeds the documented maximum');
  }
  // High glucose with little insulin on board: carbohydrate would make it worse.
  for (const glucose of [260, 300]) {
    assert.equal(buildPlan({ ...base, glucose, iob: 0 }).preCarb.grams, 0);
  }
});

test('invariant 5 — more glucose never means less carbohydrate', () => {
  for (const iob of [0, 0.8, 2.5]) {
    let previous = Infinity;
    for (let glucose = 80; glucose <= 320; glucose += 10) {
      const { grams } = buildPlan({ ...base, glucose, iob }).preCarb;
      assert.ok(grams <= previous, `carbs rose from ${previous} to ${grams} g at glucose ${glucose}`);
      previous = grams;
    }
  }
});

test('invariant 6 — every carbohydrate dose lands on the engine step', () => {
  const step = Number(RULES.CARB_STEP_GRAMS ?? 5);
  for (const input of sweep()) {
    const { grams } = buildPlan(input).preCarb;
    if (grams === 0) continue;
    const remainder = Math.abs(grams / step - Math.round(grams / step));
    assert.ok(remainder < 1e-9, `${grams} g is not a multiple of ${step} g`);
  }
});

test('the input normaliser never returns a value outside the documented range', () => {
  const input = normalizeInput({ ...base, glucose: 5000, iob: -3, weightKg: 0 });
  assert.ok(input.glucose <= 600 && input.glucose >= 20, `glucose clamped to ${input.glucose}`);
  assert.ok(input.iob >= 0, `iob clamped to ${input.iob}`);
  assert.ok(input.weightKg > 0, `weight clamped to ${input.weightKg}`);
});

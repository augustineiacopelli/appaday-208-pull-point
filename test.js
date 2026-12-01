'use strict';
// Pull Point test harness: extracts the CALC region from index.html and runs it in a Node vm.
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var assert = require('assert');

var html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
var a = html.indexOf('/* CALC-START */');
var b = html.indexOf('/* CALC-END */');
assert.ok(a >= 0 && b > a, 'CALC markers found');
var region = html.slice(a, b + '/* CALC-END */'.length);

// Empty sandbox: any DOM access would throw a ReferenceError.
var ctx = vm.createContext({});
vm.runInContext(region, ctx);
var P = vm.runInContext('PullCalc', ctx);

var passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok  ' + name); }
function near(x, y, tol, msg) { assert.ok(Math.abs(x - y) <= tol, (msg || '') + ' expected ' + y + ' got ' + x); }

test('PullCalc is frozen and has no DOM access', function () {
  assert.ok(Object.isFrozen(P));
  assert.ok(!/document\.|window\.|localStorage|getElementById|querySelector/.test(region.replace(/\/\*[\s\S]*?\*\//g, '')), 'no DOM names in region');
});

test('solveRatio solves yield from dose and ratio', function () {
  var r = P.solveRatio({ dose: 18, ratio: 2 });
  assert.strictEqual(r.yield, 36); assert.strictEqual(r.solved, 'yield');
  assert.strictEqual(r.dose, 18); assert.strictEqual(r.ratio, 2);
});
test('solveRatio solves dose from yield and ratio', function () {
  var r = P.solveRatio({ yield: 40, ratio: 2.2 });
  near(r.dose, 18.18, 0.005); assert.strictEqual(r.solved, 'dose');
});
test('solveRatio solves ratio from dose and yield', function () {
  var r = P.solveRatio({ dose: 18, yield: 45 });
  assert.strictEqual(r.ratio, 2.5); assert.strictEqual(r.solved, 'ratio');
});
test('solveRatio rejects too little or invalid input', function () {
  assert.strictEqual(P.solveRatio({ dose: 18 }), null);
  assert.strictEqual(P.solveRatio({}), null);
  assert.strictEqual(P.solveRatio(), null);
  assert.strictEqual(P.solveRatio({ dose: 0, yield: 36 }), null);
  assert.strictEqual(P.solveRatio({ dose: -1, ratio: 2 }), null);
  assert.strictEqual(P.solveRatio({ dose: NaN, ratio: 2 }), null);
});

test('presets are ristretto 1.5, espresso 2, lungo 3', function () {
  assert.strictEqual(P.PRESETS.ristretto, 1.5);
  assert.strictEqual(P.PRESETS.espresso, 2);
  assert.strictEqual(P.PRESETS.lungo, 3);
  assert.strictEqual(P.presetYield('ristretto', 18), 27);
  assert.strictEqual(P.presetYield('espresso', 18), 36);
  assert.strictEqual(P.presetYield('lungo', 18), 54);
  assert.strictEqual(P.presetYield('nope', 18), null);
});

test('gToOz and mlToFlOz use the manifest constants and round trip', function () {
  near(P.gToOz(28.3495), 1, 1e-9);
  near(P.mlToFlOz(29.5735), 1, 1e-9);
  near(P.gToOz(18), 0.6349, 0.0001);
  [0.5, 18, 36, 250, 1000].forEach(function (g) { near(P.ozToG(P.gToOz(g)), g, 1e-9, 'g ' + g); });
  [5, 60, 240, 500].forEach(function (ml) { near(P.flOzToMl(P.mlToFlOz(ml)), ml, 1e-9, 'ml ' + ml); });
});

test('cToF and fToC', function () {
  assert.strictEqual(P.cToF(0), 32);
  assert.strictEqual(P.cToF(100), 212);
  assert.strictEqual(P.cToF(65), 149);
  assert.strictEqual(P.cToF(70), 158);
  assert.strictEqual(P.fToC(32), 0);
  assert.strictEqual(P.fToC(212), 100);
  near(P.fToC(P.cToF(93)), 93, 1e-9);
});

function drink(id) { return P.DRINKS.filter(function (d) { return d.id === id; })[0]; }

test('twelve drinks in the library with the manifest base values', function () {
  assert.strictEqual(P.DRINKS.length, 12);
  var m = { espresso: [1, 60], doppio: [2, 90], americano: [2, 240], longblack: [2, 180], macchiato: [1, 90], cortado: [2, 120], flatwhite: [2, 180], cappuccino: [2, 180], latte: [2, 300], mocha: [2, 300], affogato: [1, 150], redeye: [2, 360] };
  Object.keys(m).forEach(function (k) { assert.strictEqual(drink(k).shots, m[k][0], k + ' shots'); assert.strictEqual(drink(k).cup, m[k][1], k + ' cup'); });
  assert.strictEqual(drink('longblack').liquids[0].note, 'poured first');
  assert.strictEqual(drink('macchiato').foamMl, 15);
  assert.strictEqual(drink('affogato').liquids[0].unit, 'g');
});

test('scaleDrink medium is the base recipe', function () {
  var s = P.scaleDrink(drink('latte'), 'medium');
  assert.strictEqual(s.shots, 2); assert.strictEqual(s.liquids[0].amount, 180); assert.strictEqual(s.cup, 300); assert.strictEqual(s.scale, 1);
  var m = P.scaleDrink(drink('mocha'), 'medium');
  assert.strictEqual(m.liquids[0].amount, 150); assert.strictEqual(m.liquids[1].amount, 20);
});
test('scaleDrink small and large scale every liquid', function () {
  var sm = P.scaleDrink(drink('latte'), 'small');
  assert.strictEqual(sm.scale, 0.75); assert.strictEqual(sm.liquids[0].amount, 135); assert.strictEqual(sm.cup, 225); assert.strictEqual(sm.shots, 2);
  var lg = P.scaleDrink(drink('latte'), 'large');
  assert.strictEqual(lg.scale, 1.33); assert.strictEqual(lg.liquids[0].amount, 239); assert.strictEqual(lg.cup, 399); assert.strictEqual(lg.shots, 3);
  var mo = P.scaleDrink(drink('mocha'), 'large');
  assert.strictEqual(mo.liquids[0].amount, 200); assert.strictEqual(mo.liquids[1].amount, 27);
  var af = P.scaleDrink(drink('affogato'), 'small');
  assert.strictEqual(af.liquids[0].amount, 45); assert.strictEqual(af.liquids[0].unit, 'g');
  var ma = P.scaleDrink(drink('macchiato'), 'large');
  assert.strictEqual(ma.foamMl, 20);
  var lb = P.scaleDrink(drink('longblack'), 'small');
  assert.strictEqual(lb.liquids[0].amount, 75); assert.strictEqual(lb.liquids[0].note, 'poured first');
});
test('scaleDrink shots floor at 1 and every drink has at least one shot at every size', function () {
  assert.strictEqual(P.scaleDrink(drink('espresso'), 'small').shots, 1);
  assert.strictEqual(P.scaleDrink(drink('espresso'), 'large').shots, 1);
  assert.strictEqual(P.scaleDrink(drink('macchiato'), 'small').shots, 1);
  assert.strictEqual(P.scaleDrink(drink('affogato'), 'small').shots, 1);
  assert.strictEqual(P.scaleDrink(drink('doppio'), 'small').shots, 2);
  assert.strictEqual(P.scaleDrink(drink('doppio'), 'large').shots, 3);
  P.DRINKS.forEach(function (d) { ['small', 'medium', 'large'].forEach(function (z) { assert.ok(P.scaleDrink(d, z).shots >= 1); }); });
  assert.strictEqual(P.scaleDrink(drink('latte'), 'huge'), null);
  assert.strictEqual(P.scaleDrink(null, 'small'), null);
});

function ids(sym, mach) { return Array.from(P.rankFixes(sym, mach).map(function (f) { return f.id; })); }

test('rankFixes semiautomatic order for each symptom', function () {
  assert.deepStrictEqual(ids('sour', 'semi'), ['grind-finer', 'dose-up', 'yield-up', 'temp-up', 'tamp-level']);
  assert.deepStrictEqual(ids('bitter', 'semi'), ['grind-coarser', 'dose-down', 'yield-down', 'temp-down']);
  assert.deepStrictEqual(ids('watery', 'semi'), ['grind-finer', 'dose-up', 'yield-down', 'fresh-beans']);
  assert.deepStrictEqual(ids('fast', 'semi'), ['grind-finer', 'dose-up', 'tamp-firm']);
  assert.deepStrictEqual(ids('slow', 'semi'), ['grind-coarser', 'dose-down', 'distribution']);
  assert.deepStrictEqual(ids('channeling', 'semi'), ['grind-spurt', 'dose-down', 'wdt', 'tamp-level', 'basket']);
});
test('rankFixes lever swaps temperature for surfing and adds the pressure ramp', function () {
  assert.deepStrictEqual(ids('sour', 'lever'), ['grind-finer', 'dose-up', 'yield-up', 'surf-hotter', 'tamp-level', 'ramp-sooner']);
  assert.deepStrictEqual(ids('bitter', 'lever'), ['grind-coarser', 'dose-down', 'yield-down', 'surf-cooler', 'ramp-ease']);
  assert.deepStrictEqual(ids('watery', 'lever'), ['grind-finer', 'dose-up', 'yield-down', 'preinfuse-longer', 'fresh-beans']);
  assert.deepStrictEqual(ids('fast', 'lever'), ['grind-finer', 'dose-up', 'tamp-firm', 'ramp-slower']);
  assert.deepStrictEqual(ids('slow', 'lever'), ['grind-coarser', 'dose-down', 'distribution', 'ramp-lower']);
  assert.deepStrictEqual(ids('channeling', 'lever'), ['grind-spurt', 'dose-down', 'wdt', 'tamp-level', 'ramp-gentle', 'basket']);
  P.SYMPTOM_IDS.forEach(function (s) {
    var l = P.rankFixes(s, 'lever');
    assert.ok(!l.some(function (f) { return f.id === 'temp-up' || f.id === 'temp-down' || f.kind === 'temp'; }), s + ' has no temperature dial on a lever');
    assert.ok(l.some(function (f) { return f.kind === 'ramp'; }), s + ' has a ramp fix');
    assert.ok(l.some(function (f) { return f.kind === 'surf'; }) || ['watery', 'fast', 'slow', 'channeling'].indexOf(s) >= 0, s + ' surfing where temperature applied');
  });
});
test('rankFixes superautomatic shows only grind dial, strength and water volume', function () {
  assert.deepStrictEqual(ids('sour', 'super'), ['grind-finer', 'strength-up', 'water-more']);
  assert.deepStrictEqual(ids('bitter', 'super'), ['grind-coarser', 'strength-down', 'water-less']);
  assert.deepStrictEqual(ids('watery', 'super'), ['grind-finer', 'strength-up', 'water-less']);
  assert.deepStrictEqual(ids('fast', 'super'), ['grind-finer', 'strength-up']);
  assert.deepStrictEqual(ids('slow', 'super'), ['grind-coarser', 'strength-down']);
  assert.deepStrictEqual(ids('channeling', 'super'), ['grind-coarser', 'strength-down']);
  P.SYMPTOM_IDS.forEach(function (s) {
    P.rankFixes(s, 'super').forEach(function (f) { assert.ok(['grind', 'strength', 'water'].indexOf(f.kind) >= 0, s + ' ' + f.id); });
  });
});
test('rankFixes pod shows only capsule choice, water volume and descaling', function () {
  assert.deepStrictEqual(ids('sour', 'pod'), ['capsule-stronger', 'water-more', 'descale']);
  assert.deepStrictEqual(ids('bitter', 'pod'), ['capsule-milder', 'water-less']);
  assert.deepStrictEqual(ids('watery', 'pod'), ['capsule-stronger', 'water-less']);
  assert.deepStrictEqual(ids('fast', 'pod'), ['capsule-stronger', 'capsule-fresh']);
  assert.deepStrictEqual(ids('slow', 'pod'), ['capsule-check', 'descale']);
  assert.deepStrictEqual(ids('channeling', 'pod'), ['capsule-check', 'descale']);
  P.SYMPTOM_IDS.forEach(function (s) {
    P.rankFixes(s, 'pod').forEach(function (f) { assert.ok(['capsule', 'water', 'descale'].indexOf(f.kind) >= 0, s + ' ' + f.id); });
  });
});
test('rankFixes is always in the grind, dose, yield, temperature, tamp order', function () {
  P.MACHINE_IDS.forEach(function (m) {
    P.SYMPTOM_IDS.forEach(function (s) {
      var list = P.rankFixes(s, m);
      assert.ok(list.length >= 2, m + ' ' + s + ' has fixes');
      var last = -1;
      list.forEach(function (f) { var r = P.LEVER_ORDER.indexOf(f.lever); assert.ok(r >= 0 && r >= last, m + ' ' + s + ' ' + f.id); last = r; });
    });
  });
  assert.deepStrictEqual(Array.prototype.slice.call(P.LEVER_ORDER, 0, 5), ['grind', 'dose', 'yield', 'temp', 'tamp']);
  assert.strictEqual(P.rankFixes('nonsense', 'semi').length, 0);
  assert.strictEqual(P.rankFixes('sour', 'nonsense').length, 0);
});

test('fmtTokens fills grams and temperature changes for the chosen units', function () {
  assert.strictEqual(P.fmtTokens('Add {g:0.5} to the dose.', 'metric', 'C'), 'Add 0.5 g to the dose.');
  assert.strictEqual(P.fmtTokens('Add {g:0.5,1} more.', 'metric', 'C'), 'Add 0.5 to 1 g more.');
  assert.strictEqual(P.fmtTokens('Add {g:0.5} more.', 'imperial', 'C'), 'Add 0.02 oz more.');
  assert.strictEqual(P.fmtTokens('Raise {c:1,2}.', 'metric', 'C'), 'Raise 1 to 2 \u00B0C.');
  assert.strictEqual(P.fmtTokens('Raise {c:1,2}.', 'metric', 'F'), 'Raise 1.8 to 3.6 \u00B0F.');
  P.SYMPTOM_IDS.forEach(function (s) { P.MACHINE_IDS.forEach(function (m) { P.rankFixes(s, m).forEach(function (f) {
    assert.ok(!/\{[gc]:/.test(P.fmtTokens(f.text, 'metric', 'C')), 'tokens resolved in ' + f.id);
  }); }); });
});

console.log('\n' + passed + ' tests passed');

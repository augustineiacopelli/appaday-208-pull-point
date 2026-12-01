# Pull Point

AppADay Day 208. A pocket espresso companion for any machine. Pick how you make coffee, and every tab adapts: a guided shot with a timer, a recipe calculator, a twelve drink library, a milk guide, a dial in doctor, and a tasting journal.

**Live:** https://augustineiacopelli.github.io/appaday-208-pull-point/

Part of the AppADay portfolio: https://augustineiacopelli.github.io/appaday/

## Purpose

Most espresso help assumes a semiautomatic machine and a good grinder. Pull Point asks which machine you actually have, then shows only the steps, targets and fixes that machine lets you change. It is a single self contained file with no account, no server and no API key. Everything is saved in your browser on your own device.

## The four machine modes

Choose a machine on first launch, and change it any time from the chip in the header. Changing it re-renders every tab from the same data tables.

**Manual lever.** Seven guided steps ending in a pre-infusion and a manual pressure ramp. The timer shows the 25 to 30 second band. The dial in doctor swaps the temperature dial for temperature surfing (how long you wait between pulls) and adds pressure ramp fixes.

**Semiautomatic.** Six guided steps, including a reminder to warm up for 15 to 20 minutes. The timer shows the 25 to 30 second band, and the dial in doctor lists the full set of fixes.

**Superautomatic.** Five guided steps from checking the hopper to brewing. The timer shows elapsed time only, with a note, because the machine controls the brew. The dial in doctor shows only grind dial, strength and water volume.

**Pod or capsule.** Four guided steps. Elapsed time only. The dial in doctor shows only capsule choice, water volume and descaling.

## Features

- **Shot.** A tap to check list for the chosen machine. Start unlocks when every step is checked. A large numeral runs over a horizontal track scaled 0 to 45 seconds with the 25 to 30 second band shaded copper, driven by requestAnimationFrame and performance.now(). Cues at 25 s, 30 s and a 36 s overrun warning use a Web Audio beep (the audio context is created on the first tap) and vibration where supported. A screen wake lock is requested on Start, released on Stop and requested again when the page becomes visible, with a silent fallback when unsupported. Stop offers Log this shot, which pre-fills the journal form.
- **Calc.** Dose, yield and ratio fields. Edit any two and the third is calculated, with ristretto 1 to 1.5, espresso 1 to 2 and lungo 1 to 3 presets, a grams or ounces toggle, and a 25 to 30 second target time reminder for lever and semiautomatic.
- **Drinks.** Twelve recipes (espresso, doppio, americano, long black, macchiato, cortado, flat white, cappuccino, latte, mocha, affogato, red eye) with shots, liquid amounts, foam and base cup. Small is 0.75, medium is 1 and large is 1.33, applied to every liquid. Shots equal max(1, round(base shots times scale)). Metric or imperial.
- **Milk.** Target 55 to 65 C (130 to 150 F) with a hard stop at 70 C (160 F), and a method for a steam wand, a built in carafe, or a handheld frother, jar shake or microwave.
- **Fix.** Pick sour, bitter, watery, too fast, too slow or channeling and get a ranked list for your machine.
- **Journal.** Dose, yield, time, grind setting, beans, a 1 to 5 rating and notes, stamped with the machine and date. Newest first, delete behind an in app confirm step. Stats show average rating, average ratio and time, best rated beans and an inline SVG sparkline of the last ten ratings.
- **Settings.** Units, temperature unit, default machine, sound and haptics. Backup downloads a JSON file. Restore validates the file and merges it. Reset sits behind an in app confirm step.

## The dial in logic and ranking order

Pull Point ranks fixes by one fixed order of levers: **grind, dose, yield, temperature, tamp**. Grind comes first because it is the biggest and easiest change. Fixes that are not one of those five sort after them. For a lever machine, the pressure ramp comes after tamp, then anything else.

- **Sour** (under extracted): grind finer, add 0.5 g dose, raise yield toward 1 to 2.2, raise temperature 1 to 2 C, tamp level.
- **Bitter** (over extracted): grind coarser, trim dose 0.5 g, cut yield toward 1 to 1.8, lower temperature 1 to 2 C.
- **Watery**: grind finer, add 0.5 to 1 g dose, cut yield, check bean freshness.
- **Too fast** (under 20 s): grind finer, add dose, tamp level and firm.
- **Too slow** (over 35 s): grind coarser, trim dose, check puck distribution.
- **Channeling**: grind slightly coarser if the stream spurts, trim dose, distribute with a needle or WDT, tamp level, check the basket.

Machine filters apply on top of that. Superautomatic shows only grind dial, strength and water volume. Pod shows only capsule choice, water volume and descaling. Lever replaces the temperature dial with temperature surfing and adds pressure ramp fixes.

## Run the tests

`test.js` extracts the region of `index.html` between the CALC markers, runs it in a Node vm with an empty sandbox (so any DOM access would fail), and checks it with `assert`. It covers solveRatio in all three directions, the presets, gram and millilitre round trips, Celsius and Fahrenheit, scaleDrink at every size including the one shot floor, and rankFixes for every symptom on every machine.

```
node test.js
```

## Files

- `index.html`: the whole app, with inline CSS and JavaScript.
- `test.js`: the Node test harness for the CALC module.

Storage key: `appaday-208-pullpoint`, one JSON object with a version field. No Claude API, so there is no keys.js and no models.js.

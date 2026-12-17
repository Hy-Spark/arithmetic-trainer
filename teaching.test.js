const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

require("./math.js");
require("./sums.js");
require("./products.js");
require("./lessons.js");
require("./teaching.js");

const { families, key, problems } = globalThis.MathKit;
const { levels, build } = globalThis.Lessons;

const allLevels = () =>
  families.flatMap(({ id }) => levels[id].map((level, index) => ({ id, index, level })));

test("Teaching.intro covers all 19 procedural levels and rejects invalid arguments", () => {
  const entries = allLevels();
  assert.equal(entries.length, 19);
  assert.equal(typeof globalThis.Teaching?.intro, "function");

  for (const { id, level } of entries) {
    const [a, b] = level.example;
    const sample = problems(id).find((p) => p.a === a && p.b === b);
    assert.ok(sample, `${id} example ${a}, ${b}`);
    const result = globalThis.Teaching.intro(sample, level);
    assert.deepEqual(Object.keys(result).sort(), ["notice", "rule"]);
  }

  const valid = problems("add-bridge").find((p) => p.a === 47 && p.b === 35);
  const exactLevel = levels["add-bridge"][0];
  assert.throws(() => globalThis.Teaching.intro(null, exactLevel), TypeError);
  assert.throws(() => globalThis.Teaching.intro({ a: 47.5, b: 35 }, exactLevel), TypeError);
  assert.throws(() => globalThis.Teaching.intro({ a: 47 }, exactLevel), TypeError);
  assert.throws(() => globalThis.Teaching.intro(valid, null), TypeError);
  assert.throws(() => globalThis.Teaching.intro(valid, { ...exactLevel }), TypeError);
});

test("every problem in all 19 lesson pools gets clean, plain-text notice and rule strings", () => {
  for (const { id, level } of allLevels()) {
    const pool = problems(id).filter(level.accepts);
    assert.ok(pool.length >= 9, level.title);

    for (const p of pool) {
      const { notice, rule } = globalThis.Teaching.intro(p, level);
      const context = `${id} (${level.title}): ${key(p)}`;
      for (const [field, text] of [
        ["notice", notice],
        ["rule", rule],
      ]) {
        assert.equal(typeof text, "string", `${context} ${field}`);
        assert.equal(text, text.trim(), `${context} ${field} whitespace`);
        assert.ok(text.length >= 20 && text.length <= 165, `${context} ${field} length (${text.length}): ${text}`);
        assert.doesNotMatch(text, /undefined|NaN|null|  |[<>*_`#[\]]/, `${context} ${field}: ${text}`);
        assert.match(text, /[.!?]$/, `${context} ${field} ending punctuation: ${text}`);
        assert.doesNotMatch(text, new RegExp(`=\\s*${p.answer}\\b`), `${context} ${field} restates equation: ${text}`);
      }
    }

    const signatures = new Set(
      pool.map((p) => {
        const { notice, rule } = globalThis.Teaching.intro(p, level);
        return `${notice}\n${rule}`;
      }),
    );
    const pairs = new Set(pool.map((p) => `${p.a}${p.op}${p.b}`));
    assert.equal(signatures.size, pairs.size, `${id} (${level.title}) had duplicate teaching text`);
  }
});

test("fresh problems from Lessons.build produce number-specific teaching", () => {
  for (const { id, index, level } of allLevels()) {
    const { sample, guided, checks } = build(id, index);
    const introSample = globalThis.Teaching.intro(sample, level);

    for (const fresh of [guided, ...checks]) {
      const introFresh = globalThis.Teaching.intro(fresh, level);
      assert.notDeepEqual(
        introFresh,
        introSample,
        `${id}[${index}] intro did not adapt from ${sample.a}${sample.op}${sample.b} to ${fresh.a}${fresh.op}${fresh.b}`,
      );
    }

    const distinctNotice = problems(id)
      .filter(level.accepts)
      .some((p) => globalThis.Teaching.intro(p, level).notice !== introSample.notice);
    assert.ok(distinctNotice, `${id}[${index}] notice never varied across fresh problems`);

    const distinctRule = problems(id)
      .filter(level.accepts)
      .some((p) => globalThis.Teaching.intro(p, level).rule !== introSample.rule);
    if (id !== "subtract-place") {
      assert.ok(distinctRule, `${id}[${index}] rule never varied across fresh problems`);
    }
  }
});

test("Teaching.intro works even with minimal {a, b} problem objects and regardless of script load order", () => {
  const { notice, rule } = globalThis.Teaching.intro({ a: 47, b: 35 }, levels["add-bridge"][0]);
  assert.equal(notice, "7 + 5 makes 12. Only the 2 fits in the ones place.");
  assert.equal(rule, "The 1 in 12 is a ten. Add it to 4 and 3 when you work out the tens.");

  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const file of ["teaching.js", "math.js", "sums.js", "products.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), sandbox);
  }
  const delayed = sandbox.Teaching.intro({ a: 185, b: 5 }, sandbox.ProductLessons["divide-by-five-ten"][0]);
  assert.match(delayed.notice, /185 ends in 5/);
  assert.match(delayed.rule, /half of 10/);
});

test("specific numbers, carry/no-carry variants, and boundary cases across all 19 methods", () => {
  const find = (id, a, b) => problems(id).find((p) => p.a === a && p.b === b);

  // 1. add-bridge[0]: Carry from ones to tens
  assert.deepEqual(globalThis.Teaching.intro(find("add-bridge", 47, 35), levels["add-bridge"][0]), {
    notice: "7 + 5 makes 12. Only the 2 fits in the ones place.",
    rule: "The 1 in 12 is a ten. Add it to 4 and 3 when you work out the tens.",
  });
  const ab0Zero = globalThis.Teaching.intro(find("add-bridge", 47, 33), levels["add-bridge"][0]);
  assert.match(ab0Zero.notice, /7 \+ 3 makes 10\. Only the 0 fits/);
  assert.match(ab0Zero.rule, /The 1 in 10 is a ten/);

  // 2. add-bridge[1]: Carry into the hundreds (rawTens === 9 vs >= 10)
  const ab1Nine = globalThis.Teaching.intro(find("add-bridge", 68, 39), levels["add-bridge"][1]);
  assert.match(ab1Nine.notice, /8 \+ 9 makes 17.*pushes 6 \+ 3 to 10 tens/);
  assert.match(ab1Nine.rule, /Keep 7.*carry 1 ten to 6 \+ 3.*1 hundred/);
  const ab1Over = globalThis.Teaching.intro(find("add-bridge", 87, 56), levels["add-bridge"][1]);
  assert.match(ab1Over.notice, /7 \+ 6 makes 13.*8 \+ 5 already reaches 13 tens/);
  assert.match(ab1Over.rule, /Keep 3.*8 \+ 5/);

  // 3. add-place[0]: Add matching digits (non-zero vs both ending in 0)
  const ap0 = globalThis.Teaching.intro(find("add-place", 42, 35), levels["add-place"][0]);
  assert.match(ap0.notice, /2 \+ 5 stays under 10 and 4 \+ 3 stays under 10/);
  assert.match(ap0.rule, /4 \+ 3 for the tens and 2 \+ 5 for the ones/);
  const ap0Zero = globalThis.Teaching.intro(find("add-place", 40, 30), levels["add-place"][0]);
  assert.match(ap0Zero.notice, /Both numbers end in 0 and 4 \+ 3 stays under 10/);
  assert.match(ap0Zero.rule, /4 \+ 3 for the tens and keep 0 in the ones/);

  // 4. add-place[1]: Add tens to make a hundred
  const ap1 = globalThis.Teaching.intro(find("add-place", 72, 53), levels["add-place"][1]);
  assert.match(ap1.notice, /2 \+ 3 stays under 10.*7 \+ 5 makes 12 tens/);
  assert.match(ap1.rule, /Trade 10 of those 12 tens for 1 hundred/);
  const ap1Zero = globalThis.Teaching.intro(find("add-place", 60, 40), levels["add-place"][1]);
  assert.match(ap1Zero.notice, /Both numbers end in 0.*6 \+ 4 makes 10 tens/);

  // 5. subtract-facts[0]: Count up through ten
  const sf0 = globalThis.Teaching.intro(find("subtract-facts", 13, 8), levels["subtract-facts"][0]);
  assert.match(sf0.notice, /8 is 2 below 10, and 13 is 3 past 10/);
  assert.match(sf0.rule, /Hop 2 to reach 10, then add the 3 past 10/);

  // 6. subtract-bridge[0]: Borrow one ten (two-digit, nearly round and one-digit b)
  assert.deepEqual(globalThis.Teaching.intro(find("subtract-bridge", 72, 36), levels["subtract-bridge"][0]), {
    notice: "In 72 − 36, the top ones digit 2 is smaller than 6, so the ones column runs short.",
    rule: "Trade 1 of the 7 tens in 72 for 10 ones. Take 6 from 12 ones, then take 3 from the 6 tens left.",
  });
  const sb0Round = globalThis.Teaching.intro(find("subtract-bridge", 83, 49), levels["subtract-bridge"][0]);
  assert.match(sb0Round.rule, /Take 9 from 13 ones, then take 4 from the 7 tens left/);
  const sb0Small = globalThis.Teaching.intro(find("subtract-bridge", 23, 7), levels["subtract-bridge"][0]);
  assert.match(sb0Small.notice, /In 23 − 7, the top ones digit 3 is smaller than 7/);
  assert.match(sb0Small.rule, /Take 7 from 13 ones, then bring down the 1 ten left\.$/);
  const sb0Tens = globalThis.Teaching.intro(find("subtract-bridge", 41, 3), levels["subtract-bridge"][0]);
  assert.match(sb0Tens.rule, /bring down the 3 tens left/);

  // 7. subtract-bridge[1]: Count up to 100 (across 100, exactly 100, round and one-digit b)
  assert.deepEqual(globalThis.Teaching.intro(find("subtract-bridge", 144, 67), levels["subtract-bridge"][1]), {
    notice: "67 sits below 100 and 144 sits 44 above it, so the gap crosses 100.",
    rule: "Jump from 67 straight to 100, then on to 144, and add the two jumps. To make 100 from 67, the ones make 10 and the tens make 9.",
  });
  const sb1Hundred = globalThis.Teaching.intro(find("subtract-bridge", 100, 67), levels["subtract-bridge"][1]);
  assert.equal(sb1Hundred.notice, "100 − 67 asks how far 67 sits below 100.");
  assert.match(sb1Hundred.rule, /^The gap from 67 up to 100 is the answer, in one jump\./);
  const sb1Round = globalThis.Teaching.intro(find("subtract-bridge", 130, 40), levels["subtract-bridge"][1]);
  assert.match(sb1Round.rule, /40 is 4 tens, and 10 tens make 100\.$/);
  const sb1Small = globalThis.Teaching.intro(find("subtract-bridge", 104, 7), levels["subtract-bridge"][1]);
  assert.match(sb1Small.notice, /^7 sits below 100 and 104 sits 4 above it/);
  assert.match(sb1Small.rule, /the ones make 10 and 9 more tens fill the rest\.$/);
  // The notice is a practice cue shown before answering, so it only names the numbers in the
  // problem, 100 and the part above 100. It never works out the jump from b to 100.
  for (const p of problems("subtract-bridge").filter(levels["subtract-bridge"][1].accepts)) {
    const { notice } = globalThis.Teaching.intro(p, levels["subtract-bridge"][1]);
    const named = new Set([p.a, p.b, 100, p.a - 100].map(String));
    assert.ok(notice.match(/\d+/g).every((n) => named.has(n)), notice);
  }

  // 10. subtract-place[0]: Subtract matching digits (all distinct, ones match, tens match)
  const sp0 = globalThis.Teaching.intro(find("subtract-place", 86, 42), levels["subtract-place"][0]);
  assert.match(sp0.notice, /In 86 − 42, 8 covers 4 in the tens and 6 covers 2 in the ones/);
  const sp0Ones = globalThis.Teaching.intro(find("subtract-place", 80, 40), levels["subtract-place"][0]);
  assert.match(sp0Ones.notice, /ones match at 0 and 8 covers 4 in the tens/);
  const sp0Tens = globalThis.Teaching.intro(find("subtract-place", 47, 42), levels["subtract-place"][0]);
  assert.match(sp0Tens.notice, /tens match at 4 and 7 covers 2 in the ones/);

  // 11. multiply-by-ten[0]: Build ×11 and ×12 from ×10
  const m12 = globalThis.Teaching.intro(find("multiply-by-ten", 12, 38), levels["multiply-by-ten"][0]);
  assert.match(m12.notice, /12 is two groups past 10.*10 × 38 gives 380/);
  assert.match(m12.rule, /from 380 and add double 38/);
  const m11 = globalThis.Teaching.intro(find("multiply-by-ten", 11, 64), levels["multiply-by-ten"][0]);
  assert.match(m11.notice, /11 is one group past 10.*10 × 64 gives 640/);
  assert.match(m11.rule, /from 640 and add 64/);

  // 12. multiply-by-ten[1]: Build ×9 by subtracting one group
  const m9 = globalThis.Teaching.intro(find("multiply-by-ten", 9, 47), levels["multiply-by-ten"][1]);
  assert.match(m9.notice, /9 is one group short of 10.*10 × 47 gives 470/);
  assert.match(m9.rule, /Start at 470 and subtract 47/);

  // 13. multiply-round[0]: Round up when factor ends in 9
  const mr9 = globalThis.Teaching.intro(find("multiply-round", 7, 49), levels["multiply-round"][0]);
  assert.match(mr9.notice, /49 is just 1 short of the round ten 50/);
  assert.match(mr9.rule, /one extra group of 7.*7 × 50 first, then subtract 7/);
  const mr99 = globalThis.Teaching.intro(find("multiply-round", 6, 99), levels["multiply-round"][0]);
  assert.match(mr99.notice, /99 is just 1 short of the round number 100/);

  // 14. multiply-round[1]: Round down when factor ends in 1
  const mr1 = globalThis.Teaching.intro(find("multiply-round", 6, 41), levels["multiply-round"][1]);
  assert.match(mr1.notice, /41 is just 1 past the round ten 40/);
  assert.match(mr1.rule, /leaves out one group of 6.*6 × 40 first, then add 6/);

  // 15. multiply-place[0]: Multiply a whole number of tens
  const mp0 = globalThis.Teaching.intro(find("multiply-place", 7, 40), levels["multiply-place"][0]);
  assert.match(mp0.notice, /40 is 4 tens.*7 × 4 tens/);
  assert.match(mp0.rule, /7 × 4 first, then shift it one place left with a 0/);

  // 16. multiply-place[1]: Multiply from the ones (carry > 1, carry === 1, carry === 0)
  const mp1 = globalThis.Teaching.intro(find("multiply-place", 7, 46), levels["multiply-place"][1]);
  assert.match(mp1.notice, /7 × 6 makes 42, which carries 4 tens/);
  assert.match(mp1.rule, /Keep 2.*hold those 4 tens.*7 × 4.*add 4/);
  const mp1One = globalThis.Teaching.intro(find("multiply-place", 5, 42), levels["multiply-place"][1]);
  assert.match(mp1One.notice, /5 × 2 makes 10, which carries 1 ten/);
  assert.match(mp1One.rule, /Keep 0.*hold that 1 ten.*5 × 4.*add 1/);
  const mp1None = globalThis.Teaching.intro(find("multiply-place", 3, 23), levels["multiply-place"][1]);
  assert.match(mp1None.notice, /3 × 3 is 9.*nothing to carry/);
  assert.match(mp1None.rule, /keep 9.*multiply 3 × 2/);

  // 17. multiply-place[2]: Double a two-digit number
  const mp2 = globalThis.Teaching.intro(find("multiply-place", 2, 47), levels["multiply-place"][2]);
  assert.match(mp2.notice, /doubles 47.*40 and 7/);
  assert.match(mp2.rule, /double 40 plus double 7/);

  // 18. divide-by-five-ten[0]: Double, then divide by 10
  const df0 = globalThis.Teaching.intro(find("divide-by-five-ten", 185, 5), levels["divide-by-five-ten"][0]);
  assert.match(df0.notice, /185 ends in 5.*turns the last digit into 0/);
  assert.match(df0.rule, /5 is half of 10.*Double 185/);

  // 19. divide-by-five-ten[1]: Divide by 10, then double
  const df1 = globalThis.Teaching.intro(find("divide-by-five-ten", 240, 5), levels["divide-by-five-ten"][1]);
  assert.match(df1.notice, /240 ends in 0.*24 tens/);
  assert.match(df1.rule, /Each 10 holds two 5s.*24 tens/);

  // 20. divide-chunks[0]: Divide a whole number of tens
  const dc0 = globalThis.Teaching.intro(find("divide-chunks", 280, 7), levels["divide-chunks"][0]);
  assert.match(dc0.notice, /280 ends in 0.*28 tens divided by 7/);
  assert.match(dc0.rule, /28 ÷ 7.*put the 0 back/);

  // 21. divide-chunks[1]: Find the tens, then the ones
  const dc1 = globalThis.Teaching.intro(find("divide-chunks", 322, 7), levels["divide-chunks"][1]);
  assert.match(dc1.notice, /Ten 7s make 70, so 322 sits between 280 and 350/);
  assert.match(dc1.rule, /280 chunk first.*divide what's left over by 7/);
  const dc1Small = globalThis.Teaching.intro(find("divide-chunks", 91, 7), levels["divide-chunks"][1]);
  assert.match(dc1Small.notice, /Ten 7s make 70, so 91 sits between 70 and 140/);
});

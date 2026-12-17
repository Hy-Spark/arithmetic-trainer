const assert = require("node:assert/strict");
const { test } = require("node:test");
require("./math.js");

const { families, random, hint, key } = globalThis.MathKit;
const fractionFor = (index, count) => (index + 0.5) / count;

test("each operation offers several families with one small-fact family", () => {
  assert.equal(new Set(families.map(({ id }) => id)).size, families.length);
  for (const op of ["+", "−", "×", "÷"]) {
    const group = families.filter((family) => family.op === op);
    assert.ok(group.length >= 2 && group.length <= 4);
    assert.equal(group.filter(({ fact }) => fact === true).length, 1);
  }
  for (const { id, name, tip, example } of families) {
    for (const value of [id, name, tip, example]) {
      assert.equal(typeof value, "string");
      assert.ok(value.trim().length > 0);
    }
  }
});

test("sprints independently sample each operation and every inclusive source pair", (context) => {
  const operations = [
    { op: "+", firstMax: 100, expected: (a, b) => [a, b, a + b] },
    { op: "−", firstMax: 100, expected: (a, b) => [a + b, a, b] },
    { op: "×", firstMax: 12, expected: (a, b) => [a, b, a * b] },
    { op: "÷", firstMax: 12, expected: (a, b) => [a * b, a, b] },
  ];
  const familyById = new Map(families.map((family) => [family.id, family]));
  const problemsByFamily = new Map(families.map(({ id }) => [id, []]));
  let draws = [];
  context.mock.method(Math, "random", () => {
    assert.ok(draws.length > 0, "Unexpected random draw");
    return draws.shift();
  });

  for (const [index, { op, firstMax, expected }] of operations.entries()) {
    for (let first = 2; first <= firstMax; first++) {
      for (let second = 2; second <= 100; second++) {
        draws = [
          fractionFor(index, operations.length),
          fractionFor(first - 2, firstMax - 1),
          fractionFor(second - 2, 99),
        ];
        const problem = random();
        const { a, b, answer, family } = problem;
        assert.equal(draws.length, 0);
        assert.equal(problem.op, op);
        assert.deepEqual([a, b, answer], expected(first, second));
        assert.equal(familyById.get(family).op, op);
        assert.ok(hint(problem).match(/\d+/g).includes(String(answer)));
        problemsByFamily.get(family).push(problem);
      }
    }
  }

  // Every family independently samples its complete set of sprint expressions.
  for (const [family, problems] of problemsByFamily) {
    assert.ok(problems.length >= 25);
    for (const [index, problem] of problems.entries()) {
      draws = [fractionFor(index, problems.length)];
      assert.deepEqual(random(family), problem);
      assert.equal(draws.length, 0);
    }
  }
});

test("practice uses the teaching method matched to each expression", (context) => {
  const cases = [
    [0, 100, 8, 5, "add-facts", "Add 2 to 8 to make 10, then add 3 to get 13."],
    [0, 100, 47, 35, "add-bridge", "Move 3 from 35 to 47. 50 + 32 = 82."],
    [0, 100, 42, 35, "add-place", "42 + 30 = 72. Then 72 + 5 = 77."],
    [1, 100, 8, 5, "subtract-facts", "Think 8 + ? = 13. 8 + 5 = 13, so the difference is 5."],
    [1, 100, 47, 36, "subtract-bridge", "Add 3 to reach 50, then 33 to reach 83. 3 + 33 = 36."],
    [1, 100, 86, 26, "subtract-bridge", "Add 14 to reach 100, then 12 to reach 112. 14 + 12 = 26."],
    [1, 100, 65, 35, "subtract-bridge", "Count up 35 from 65 to 100."],
    [1, 100, 42, 44, "subtract-place", "86 − 40 = 46. Then 46 − 2 = 44."],
    [2, 12, 7, 8, "multiply-facts", "7 × 8 = (5 × 8) + (2 × 8) = 40 + 16 = 56."],
    [2, 12, 12, 38, "multiply-by-ten", "12 × 38 = (10 × 38) + (2 × 38) = 380 + 76 = 456."],
    [2, 12, 7, 49, "multiply-round", "49 × 7 = (50 × 7) − 7 = 350 − 7 = 343."],
    [2, 12, 7, 41, "multiply-round", "41 × 7 = (40 × 7) + 7 = 280 + 7 = 287."],
    [2, 12, 7, 46, "multiply-place", "7 × 40 = 280. 7 × 6 = 42. Add to get 322."],
    [3, 12, 7, 8, "divide-facts", "Think 7 × ? = 56. 7 × 8 = 56, so the quotient is 8."],
    [3, 12, 5, 37, "divide-by-five-ten", "Double 185 to get 370, then divide by 10 to get 37."],
    [3, 12, 7, 46, "divide-chunks", "280 ÷ 7 = 40. 42 ÷ 7 = 6. 40 + 6 = 46."],
  ];
  let draws = [];
  context.mock.method(Math, "random", () => draws.shift());
  for (const [opIndex, firstMax, first, second, family, example] of cases) {
    draws = [fractionFor(opIndex, 4), fractionFor(first - 2, firstMax - 1), fractionFor(second - 2, 99)];
    const problem = random(null);
    assert.equal(problem.family, family);
    assert.equal(hint(problem), example);
  }
});

test("practice samples can be changed without modifying future samples", (context) => {
  context.mock.method(Math, "random", () => 0);
  const original = random("multiply-facts");
  const changed = random("multiply-facts");
  changed.answer = 123;
  assert.deepEqual(random("multiply-facts"), original);
  assert.throws(() => random("unknown"), RangeError);
});

test("expression keys coalesce commutative pairs and preserve inverse operations", () => {
  assert.equal(key({ a: 8, b: 7, op: "+" }), "7+8");
  assert.equal(key({ a: 7, b: 8, op: "+" }), "7+8");
  assert.equal(key({ a: 8, b: 7, op: "×" }), "7×8");
  assert.equal(key({ a: 7, b: 8, op: "×" }), "7×8");
  assert.equal(key({ a: 15, b: 7, op: "−" }), "15−7");
  assert.equal(key({ a: 15, b: 8, op: "−" }), "15−8");
  assert.equal(key({ a: 56, b: 7, op: "÷" }), "56÷7");
  assert.equal(key({ a: 56, b: 8, op: "÷" }), "56÷8");
});

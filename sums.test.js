const assert = require("node:assert/strict");
const { test } = require("node:test");
require("./math.js");
require("./sums.js");

const { key, problems } = globalThis.MathKit;
const lessons = globalThis.SumLessons;

function value(expression) {
  const [first, ...rest] = expression.split(" ");
  let total = Number(first);
  for (let index = 0; index < rest.length; index += 2) {
    const operator = rest[index];
    const operand = Number(rest[index + 1]);
    total += operator === "+" ? operand : -operand;
  }
  return total;
}

test("each addition and subtraction lesson has a valid example and at least nine distinct problems", () => {
  const arithmeticFamilies = globalThis.MathKit.families.filter(({ op }) => op === "+" || op === "−");
  assert.deepEqual(Object.keys(lessons), arithmeticFamilies.map(({ id }) => id));
  assert.deepEqual(Object.values(lessons).map((levels) => levels.length), [0, 2, 2, 1, 2, 1]);

  for (const { id } of arithmeticFamilies) {
    const levels = lessons[id];
    assert.equal(new Set(levels.map(({ title }) => title)).size, levels.length);

    for (const level of levels) {
      const pool = problems(id).filter(level.accepts);
      const context = `${id}, ${level.title}`;
      assert.ok(new Set(pool.map(key)).size >= 9, context);
      assert.ok(pool.some(({ a, b }) => a === level.example[0] && b === level.example[1]), context);
      assert.ok(level.why.length > 0, context);

      for (const problem of pool) {
        const steps = level.steps(problem);
        assert.ok(steps.length >= 2 && steps.length <= 4, context);
        assert.equal(steps.at(-1).answer, problem.answer, context);
        for (const { prompt, answer, explanation } of steps) {
          assert.ok(prompt.endsWith("?"), context);
          assert.ok(Number.isInteger(answer) && answer >= 0, context);
          const equation = explanation.match(/\d+(?: [−+] \d+)*(?: = \d+(?: [−+] \d+)*)+/g);
          assert.ok(equation, explanation);
          for (const chain of equation) {
            const terms = chain.split(" = ").map(value);
            assert.ok(terms.every((term) => term === terms[0]), explanation);
          }
          assert.ok(equation.some((chain) => chain.match(/\d+/g).includes(String(answer))), explanation);
        }
      }
    }
  }
});

test("guided steps use columns or count up", () => {
  const cases = [
    ["add-bridge", 0, "columns", [47, 35], [12, 8, 82]],
    ["add-bridge", 0, "columns", [47, 33], [10, 8, 80]],
    ["add-bridge", 1, "columns", [68, 39], [17, 10, 107]],
    ["add-bridge", 1, "columns", [69, 31], [10, 10, 100]],
    ["add-place", 0, "columns", [42, 35], [7, 7, 77]],
    ["add-place", 1, "columns", [72, 53], [5, 12, 125]],
    ["add-place", 1, "columns", [60, 40], [0, 10, 100]],
    ["subtract-facts", 0, "jumps", [13, 8], [2, 3, 5]],
    ["subtract-bridge", 0, "columns", [72, 36], [6, 3, 36]],
    ["subtract-bridge", 0, "columns", [83, 47], [6, 3, 36]],
    ["subtract-bridge", 0, "columns", [83, 49], [4, 3, 34]],
    ["subtract-bridge", 0, "columns", [23, 7], [6, 1, 16]],
    ["subtract-bridge", 0, "columns", [52, 47], [5, 0, 5]],
    ["subtract-bridge", 1, "jumps", [144, 67], [33, 44, 77]],
    ["subtract-bridge", 1, "jumps", [142, 67], [33, 42, 75]],
    ["subtract-bridge", 1, "jumps", [112, 98], [2, 12, 14]],
    ["subtract-bridge", 1, "jumps", [104, 7], [93, 4, 97]],
    ["subtract-bridge", 1, "jumps", [130, 40], [60, 30, 90]],
    ["subtract-bridge", 1, "jumps", [100, 67], [33, 33]],
    ["subtract-bridge", 1, "jumps", [100, 2], [98, 98]],
    ["subtract-place", 0, "columns", [86, 42], [4, 4, 44]],
    ["subtract-place", 0, "columns", [80, 40], [0, 4, 40]],
  ];

  for (const [id, index, visual, [a, b], answers] of cases) {
    const problem = problems(id).find((problem) => problem.a === a && problem.b === b);
    assert.ok(problem, `${id} ${a}, ${b}`);
    const level = lessons[id][index];
    assert.ok(level.accepts(problem), level.title);
    assert.equal(level.visual, visual);
    assert.deepEqual(level.steps(problem).map(({ answer }) => answer), answers, level.title);
  }
});

test("carry and no-carry lessons distinguish the ones total and the hundreds boundary", () => {
  const levels = [...lessons["add-bridge"], ...lessons["add-place"]];
  const cases = [
    { a: 47, b: 33 },
    { a: 69, b: 31 },
    { a: 40, b: 59 },
    { a: 40, b: 60 },
  ];
  for (const [index, problem] of cases.entries()) {
    assert.deepEqual(levels.map((level) => level.accepts(problem)), levels.map((_, n) => n === index));
  }
  assert.ok(levels.every((level) => !level.accepts({ a: 100, b: 3 })));
});

test("small differences count up through ten only for a teen minus a digit", () => {
  const [level] = lessons["subtract-facts"];
  assert.ok(level.accepts({ a: 11, b: 9 }));
  assert.ok(!level.accepts({ a: 10, b: 6 }));
  assert.ok(!level.accepts({ a: 15, b: 11 }));
});

test("subtraction across a ten or hundred has one method per expression: borrow below 100, count up to 100 from there", () => {
  const [borrow, countUp] = lessons["subtract-bridge"];
  const pool = problems("subtract-bridge");
  for (const problem of pool) {
    const { a, b } = problem;
    const context = `${a} − ${b}`;
    assert.equal(borrow.accepts(problem), a < 100, context);
    assert.equal(countUp.accepts(problem), a >= 100, context);
    if (a < 100) {
      // Every expression below 100 in this family runs short in the ones column.
      assert.ok(a % 10 < b % 10, context);
      const [ones, tens] = borrow.steps(problem);
      assert.equal(ones.answer, (a % 10) + 10 - (b % 10), context);
      assert.equal(tens.answer, Math.floor(a / 10) - 1 - Math.floor(b / 10), context);
    } else {
      // Straight to 100 in one jump, then on to a only when a is past 100. No zero jumps.
      assert.ok(b < 100, context);
      const jumps = countUp.steps(problem).slice(0, -1).map(({ answer }) => answer);
      assert.deepEqual(jumps, a === 100 ? [100 - b] : [100 - b, a - 100], context);
    }
  }
  // Single-digit and nearly round subtrahends are taught by the same two methods.
  for (const [a, b, level] of [[23, 7, borrow], [91, 8, borrow], [83, 49, borrow], [104, 7, countUp], [112, 98, countUp], [100, 98, countUp]])
    assert.ok(pool.some((p) => p.a === a && p.b === b && level.accepts(p)), `${a} − ${b}`);
  // A teen minus a digit stays with the count through ten lesson in Foundations.
  assert.ok(pool.filter(({ a, b }) => b < 10 && a < 100).every(({ a }) => a >= 20));
  assert.ok(lessons["subtract-facts"][0].accepts({ a: 13, b: 8 }));
});

test("borrowing with a one-digit subtrahend still shows the ten that was traded", () => {
  const [borrow] = lessons["subtract-bridge"];
  const problem = problems("subtract-bridge").find(({ a, b }) => a === 23 && b === 7);
  assert.deepEqual(
    borrow.steps(problem).map(({ prompt, explanation }) => [prompt, explanation]),
    [
      ["Borrow a ten. What is the difference in the ones column?", "Borrow 1 ten. 13 − 7 = 6."],
      ["One ten went to the ones. How many tens are left to bring down?", "2 − 1 = 1, so bring down 1 ten."],
      ["Put the digits together. What is 23 − 7?", "23 − 7 = 16."],
    ],
  );
  const wide = problems("subtract-bridge").find(({ a, b }) => a === 41 && b === 3);
  assert.equal(borrow.steps(wide)[1].explanation, "4 − 1 = 3, so bring down 3 tens.");
});

test("counting up to 100 takes one jump at exactly 100 and two jumps above it", () => {
  const [, countUp] = lessons["subtract-bridge"];
  const find = (a, b) => problems("subtract-bridge").find((p) => p.a === a && p.b === b);
  assert.deepEqual(
    countUp.steps(find(144, 67)).map(({ prompt, explanation }) => [prompt, explanation]),
    [
      ["How much do you add to 67 to reach 100?", "67 + 33 = 100."],
      ["How much do you add to 100 to reach 144?", "100 + 44 = 144."],
      ["Add the jumps. What is 144 − 67?", "33 + 44 = 77, so 144 − 67 = 77."],
    ],
  );
  assert.deepEqual(
    countUp.steps(find(100, 67)).map(({ prompt, explanation }) => [prompt, explanation]),
    [
      ["How much do you add to 67 to reach 100?", "67 + 33 = 100."],
      ["So what is 100 − 67?", "So 100 − 67 = 33."],
    ],
  );
  // Subtracting exactly 100 never needs borrowing or counting, so it stays out of this family.
  assert.ok(!problems("subtract-bridge").some(({ b }) => b === 100));
});

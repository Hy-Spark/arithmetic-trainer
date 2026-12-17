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
  assert.deepEqual(Object.values(lessons).map((levels) => levels.length), [0, 2, 2, 1, 4, 1]);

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

test("guided steps use columns, count up, or shift both numbers", () => {
  const cases = [
    ["add-bridge", 0, "columns", [47, 35], [12, 8, 82]],
    ["add-bridge", 0, "columns", [47, 33], [10, 8, 80]],
    ["add-bridge", 1, "columns", [68, 39], [17, 10, 107]],
    ["add-bridge", 1, "columns", [69, 31], [10, 10, 100]],
    ["add-place", 0, "columns", [42, 35], [7, 7, 77]],
    ["add-place", 1, "columns", [72, 53], [5, 12, 125]],
    ["add-place", 1, "columns", [60, 40], [0, 10, 100]],
    ["subtract-facts", 0, "jumps", [13, 8], [2, 3, 5]],
    ["subtract-bridge", 0, "jumps", [83, 47], [3, 33, 36]],
    ["subtract-bridge", 1, "jumps", [142, 67], [3, 30, 42, 75]],
    ["subtract-place", 0, "columns", [86, 42], [4, 4, 44]],
    ["subtract-place", 0, "columns", [80, 40], [0, 4, 40]],
    ["subtract-bridge", 2, "shift", [83, 49], [1, 84, 34]],
    ["subtract-bridge", 2, "shift", [112, 98], [2, 114, 14]],
    ["subtract-bridge", 3, "columns", [72, 36], [6, 3, 36]],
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

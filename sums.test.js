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

test("each addition and subtraction level has a valid example and at least six distinct problems", () => {
  const arithmeticFamilies = globalThis.MathKit.families.filter(({ op }) => op === "+" || op === "−");
  assert.deepEqual(Object.keys(lessons), arithmeticFamilies.map(({ id }) => id));

  for (const { id } of arithmeticFamilies) {
    const levels = lessons[id];
    assert.equal(levels.length, 2);
    assert.notEqual(levels[0].title, levels[1].title);

    for (const level of levels) {
      const pool = problems(id).filter(level.accepts);
      const context = `${id}, ${level.title}`;
      assert.ok(new Set(pool.map(key)).size >= 6, context);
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

test("guided steps use counting, place value, and compensation before solving the original problem", () => {
  const cases = [
    ["add-facts", 0, [3, 6], [6, 9]],
    ["add-facts", 1, [5, 8], [2, 3, 13]],
    ["add-bridge", 0, [47, 33], [3, 30, 80]],
    ["add-bridge", 1, [68, 39], [1, 108, 107]],
    ["add-place", 0, [42, 35], [30, 72, 77]],
    ["add-place", 1, [61, 42], [100, 0, 3, 103]],
    ["subtract-facts", 0, [8, 3], [2, 3, 5]],
    ["subtract-facts", 1, [13, 8], [2, 3, 5]],
    ["subtract-bridge", 0, [83, 47], [3, 33, 36]],
    ["subtract-bridge", 1, [142, 67], [3, 30, 42, 75]],
    ["subtract-place", 0, [86, 42], [40, 46, 44]],
    ["subtract-place", 1, [198, 98], [2, 98, 100]],
  ];

  for (const [id, index, [a, b], answers] of cases) {
    const problem = problems(id).find((problem) => problem.a === a && problem.b === b);
    assert.ok(problem, `${id} ${a}, ${b}`);
    const level = lessons[id][index];
    assert.ok(level.accepts(problem), level.title);
    assert.deepEqual(level.steps(problem).map(({ answer }) => answer), answers, level.title);
  }
});

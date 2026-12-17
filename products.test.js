const assert = require("node:assert/strict");
const { test } = require("node:test");
require("./math.js");
require("./products.js");

const { families, key, problems } = globalThis.MathKit;
const lessons = globalThis.ProductLessons;
const productFamilies = families.filter(({ op }) => op === "×" || op === "÷");
const pool = (id, level) => problems(id).filter((problem) => level.accepts(problem));
const find = (id, a, b) => problems(id).find((problem) => problem.a === a && problem.b === b);

// Evaluates "7 × 40 + 6" style expressions with × and ÷ before + and −.
function value(expression) {
  const tokens = expression.trim().split(" ");
  const terms = [Number(tokens[0])];
  const signs = [];
  for (let index = 1; index < tokens.length; index += 2) {
    const operator = tokens[index];
    const operand = Number(tokens[index + 1]);
    if (operator === "×") terms.push(terms.pop() * operand);
    else if (operator === "÷") {
      const quotient = terms.pop() / operand;
      assert.ok(Number.isInteger(quotient), `inexact division in ${expression}`);
      terms.push(quotient);
    } else {
      signs.push(operator);
      terms.push(operand);
    }
  }
  return terms.reduce((total, term, index) => (index === 0 ? term : signs[index - 1] === "+" ? total + term : total - term));
}
const chains = (text) => text.match(/\d+(?: [−+×÷] \d+)*(?: = \d+(?: [−+×÷] \d+)*)+/g) ?? [];
const numbers = (text) => (text.match(/\d+/g) ?? []).map(Number);

test("larger products and quotients have guided levels and table facts have none", () => {
  assert.deepEqual(Object.keys(lessons), productFamilies.map(({ id }) => id));
  for (const { id, fact } of productFamilies) {
    const levels = lessons[id];
    assert.equal(levels.length, fact ? 0 : id === "multiply-place" ? 3 : 2, id);
    assert.equal(new Set(levels.map(({ title }) => title)).size, levels.length, id);
    assert.equal(new Set(levels.map(({ example }) => example.join(","))).size, levels.length, id);
    for (const level of levels) {
      const context = `${id}: ${level.title}`;
      assert.ok(level.title.length > 0 && level.title.length <= 40, context);
      const sentences = level.why.match(/[.!?](?=\s|$)/g) ?? [];
      assert.ok(sentences.length >= 1 && sentences.length <= 2, context);
      for (const text of [level.title, level.why]) assert.doesNotMatch(text, /[<>*_`#[\]]/, context);
      const [a, b] = level.example;
      const example = find(id, a, b);
      assert.ok(example, `${context} example ${a}, ${b} is not in the family`);
      assert.ok(level.accepts(example), context);
      assert.ok(new Set(pool(id, level).map(key)).size >= 6, context);
    }
  }
});

test("every accepted problem gets two to four correct steps ending in the full answer", () => {
  for (const { id } of productFamilies) {
    for (const level of lessons[id]) {
      for (const problem of pool(id, level)) {
        const context = `${id}: ${level.title}: ${key(problem)}`;
        const steps = level.steps(problem);
        assert.ok(steps.length >= 2 && steps.length <= 4, context);
        assert.equal(steps.at(-1).answer, problem.answer, context);
        const finalQuestion = `What is ${problem.a} ${problem.op} ${problem.b}?`;
        assert.ok(steps.at(-1).prompt.endsWith(finalQuestion), context);

        for (const [index, { prompt, answer, explanation }] of steps.entries()) {
          assert.ok(Number.isInteger(answer) && answer >= 0, context);
          assert.ok(prompt.endsWith("?"), context);
          for (const text of [prompt, explanation]) {
            assert.doesNotMatch(text, /undefined|NaN|[<>*_`#[\]]/, context);
          }

          // A "What is <expression>?" prompt must evaluate to the expected answer.
          const asked = prompt.match(/What is (\d+(?: [−+×÷] \d+)+)\?$/);
          if (asked) assert.equal(value(asked[1]), answer, `${context}: ${prompt}`);

          // Every worked equation is true and one of them reaches this step's answer.
          const worked = chains(explanation);
          assert.ok(worked.length > 0, `${context}: ${explanation}`);
          for (const chain of worked) {
            const sides = chain.split(" = ").map(value);
            assert.ok(sides.every((side) => side === sides[0]), `${context}: ${chain}`);
          }
          assert.ok(worked.some((chain) => numbers(chain).includes(answer)), `${context}: ${explanation}`);

          // The prompt never hands over its own answer, apart from restating the original operands.
          const given = numbers(prompt).filter((number) => number !== problem.a && number !== problem.b);
          assert.ok(!given.includes(answer), `${context}: ${prompt}`);
          assert.doesNotMatch(prompt, /=/, context);
          if (index < steps.length - 1) {
            assert.notEqual(answer, problem.answer, `${context}: step ${index + 1} already reaches the answer`);
            assert.ok(!numbers(prompt).includes(problem.answer) || [problem.a, problem.b].includes(problem.answer), context);
          }
        }
      }
    }
  }
});

test("each problem is covered by at most one guided level within a family", () => {
  for (const { id } of productFamilies) {
    for (const problem of problems(id)) {
      assert.ok(lessons[id].filter((level) => level.accepts(problem)).length <= 1, `${id}: ${key(problem)}`);
    }
  }
});

test("levels leave out table facts, one-step place-value problems and leftovers that look like the answer", () => {
  const leftOut = {
    "multiply-facts": () => true,
    "multiply-by-ten": ({ a }) => a === 10,
    "multiply-round": () => false,
    "multiply-place": ({ b }) => b === 100,
    "divide-facts": () => true,
    "divide-by-five-ten": ({ b }) => b === 10,
    "divide-chunks": ({ a, b, answer }) => a - (answer - answer % 10) * b === answer,
  };
  const tricky = problems("divide-chunks").filter((problem) => leftOut["divide-chunks"](problem)).map(key);
  assert.deepEqual(tricky.slice(0, 4), ["45÷3", "144÷6", "216÷6", "288÷6"]);
  assert.ok(tricky.length < 20);
  for (const { id } of productFamilies) {
    for (const problem of problems(id)) {
      const covered = lessons[id].some((level) => level.accepts(problem));
      assert.equal(covered, !leftOut[id](problem), `${id}: ${key(problem)}`);
    }
  }
});

test("levels reject problems from other families", () => {
  for (const { id } of productFamilies) {
    const others = productFamilies.filter((family) => family.id !== id).flatMap((family) => problems(family.id));
    for (const level of lessons[id]) {
      assert.ok(others.every((problem) => !level.accepts(problem)), `${id}: ${level.title}`);
    }
  }
});

test("guided steps follow each method on representative problems", () => {
  const cases = [
    ["multiply-by-ten", 0, [12, 38], [380, 76, 456]],
    ["multiply-by-ten", 0, [11, 64], [640, 704]],
    ["multiply-by-ten", 1, [9, 47], [470, 423]],
    ["multiply-round", 0, [7, 49], [350, 343]],
    ["multiply-round", 0, [6, 99], [600, 594]],
    ["multiply-round", 1, [6, 41], [240, 246]],
    ["multiply-place", 0, [7, 40], [28, 280]],
    ["multiply-place", 1, [7, 46], [42, 32, 322]],
    ["multiply-place", 2, [2, 47], [80, 14, 94]],
    ["multiply-place", 2, [2, 68], [120, 16, 136]],
    ["divide-by-five-ten", 0, [185, 5], [370, 37]],
    ["divide-by-five-ten", 1, [240, 5], [24, 48]],
    ["divide-chunks", 0, [280, 7], [4, 40]],
    ["divide-chunks", 0, [1200, 12], [10, 100]],
    ["divide-chunks", 1, [322, 7], [4, 42, 46]],
    ["divide-chunks", 1, [91, 7], [1, 21, 13]],
  ];
  for (const [id, index, [a, b], answers] of cases) {
    const problem = find(id, a, b);
    assert.ok(problem, `${id} ${a}, ${b}`);
    const level = lessons[id][index];
    assert.ok(level.accepts(problem), `${level.title}: ${a}, ${b}`);
    assert.deepEqual(level.steps(problem).map(({ answer }) => answer), answers, `${level.title}: ${a}, ${b}`);
  }
});

test("each level's steps carry the method's defining relationship throughout its range", () => {
  const answersFor = (id, index) => pool(id, lessons[id][index]).map((problem) => [problem, lessons[id][index].steps(problem).map(({ answer }) => answer)]);
  const check = (id, index, rule) => {
    for (const [problem, answers] of answersFor(id, index)) assert.ok(rule(problem, answers), `${id} level ${index + 1}: ${key(problem)} → ${answers}`);
  };

  // Ten groups first, then adjust up for 11 and 12 or down for 9.
  check("multiply-by-ten", 0, ({ a, b, answer }, answers) => answers[0] === 10 * b && answer > answers[0] && answers.length === a - 9);
  check("multiply-by-ten", 1, ({ b, answer }, [ten]) => ten === 10 * b && ten - answer === b);

  // Rounding: the round product is exactly one group away, above for 9s and below for 1s.
  check("multiply-round", 0, ({ a, b, answer }, [round]) => round === a * (b + 1) && round - answer === a && (b + 1) % 10 === 0);
  check("multiply-round", 1, ({ a, b, answer }, [round]) => round === a * (b - 1) && answer - round === a && (b - 1) % 10 === 0);

  // Round tens, a column product, and doubling by parts.
  check("multiply-place", 0, ({ a, b }, [digits, answer]) => digits === a * (b / 10) && answer === 10 * digits);
  check("multiply-place", 1, ({ a, b }, [ones, tens, answer]) => ones === a * (b % 10) && tens === a * Math.floor(b / 10) + Math.floor(ones / 10) && tens * 10 + ones % 10 === answer);
  check("multiply-place", 2, ({ a, b }, [tens, ones, answer]) =>
    a === 2 && b > 12 && tens === 2 * (b - b % 10) && ones === 2 * (b % 10) && tens + ones === answer);

  // Fives: doubling and dividing by ten in either order.
  check("divide-by-five-ten", 0, ({ a, answer }, [doubled]) => doubled === 2 * a && doubled === 10 * answer);
  check("divide-by-five-ten", 1, ({ a, answer }, [tens]) => tens === a / 10 && answer === 2 * tens);

  // Chunks: the biggest whole number of tens of the divisor, then a leftover smaller than one chunk.
  check("divide-chunks", 0, ({ a, b, answer }, [chunks]) => chunks * 10 * b === a && answer === 10 * chunks);
  check("divide-chunks", 1, ({ a, b, answer }, [chunks, rest]) =>
    chunks * 10 * b <= a && a < (chunks + 1) * 10 * b && rest === a - chunks * 10 * b && rest === b * (answer - 10 * chunks));
});

test("each level asks the same kind of question for every problem it accepts", () => {
  for (const { id } of productFamilies) {
    for (const level of lessons[id]) {
      const shapes = new Set(pool(id, level).map((problem) => level.steps(problem).map(({ prompt }) => prompt.replace(/\d+/g, "#")).join(" | ")));
      assert.ok(shapes.size <= 3, `${id}: ${level.title} has ${shapes.size} step patterns`);
    }
  }
});

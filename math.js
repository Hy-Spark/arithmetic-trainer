(() => {
  const tensPart = (number) => number - number % 10;

  function addOrSubtractByPlace({ a, b, op, answer }) {
    const tens = tensPart(b);
    const ones = b % 10;
    if (tens === 0) {
      return `${op === "+" ? "Add" : "Subtract"} ${ones} in the ones place. ${a} ${op} ${ones} = ${answer}.`;
    }
    if (ones === 0) {
      return `${op === "+" ? "Add" : "Subtract"} ${tens} first. ${a} ${op} ${tens} = ${answer}.`;
    }
    const firstStep = op === "+" ? a + tens : a - tens;
    return `${a} ${op} ${tens} = ${firstStep}. Then ${firstStep} ${op} ${ones} = ${answer}.`;
  }

  function countUp({ a, b, answer }) {
    const place = a % 100 < b % 100 ? 100 : 10;
    const bridge = Math.ceil(b / place) * place;
    const firstStep = bridge - b;
    const secondStep = a - bridge;
    if (secondStep === 0) return `Count up ${firstStep} from ${b} to ${a}.`;
    return `Add ${firstStep} to reach ${bridge}, then ${secondStep} to reach ${a}. ${firstStep} + ${secondStep} = ${answer}.`;
  }

  function multiplyFromAnchor(factor, otherFactor, anchor, answer) {
    const offset = factor - anchor;
    const baseProduct = anchor * otherFactor;
    if (offset === 0) return `${factor} × ${otherFactor} = ${baseProduct}.`;
    const adjustment = Math.abs(offset) * otherFactor;
    const op = offset < 0 ? "−" : "+";
    const delta = Math.abs(offset) === 1 ? otherFactor : `(${Math.abs(offset)} × ${otherFactor})`;
    return `${factor} × ${otherFactor} = (${anchor} × ${otherFactor}) ${op} ${delta} = ${baseProduct} ${op} ${adjustment} = ${answer}.`;
  }

  function multiplyFact({ a, b, answer }) {
    if (a === 2) return `Double ${b}. ${b} + ${b} = ${answer}.`;
    if (a === 5) return `Ten groups make ${b * 10}. Half of that is ${answer}.`;
    if (a === 10) return `Move each digit of ${b} one place left. ${a} × ${b} = ${answer}.`;
    const anchor = a < 5 ? 2 : a < 8 ? 5 : 10;
    return multiplyFromAnchor(a, b, anchor, answer);
  }

  function multiplyByPlace({ a, b, answer }) {
    const tens = tensPart(b);
    const ones = b % 10;
    if (ones === 0) return `${a} × ${b / 10} = ${answer / 10}, then multiply by 10 to get ${answer}.`;
    return `${a} × ${tens} = ${a * tens}. ${a} × ${ones} = ${a * ones}. Add to get ${answer}.`;
  }

  function divideInChunks({ a, b, answer }) {
    const tens = tensPart(answer);
    const ones = answer % 10;
    const largeChunk = tens * b;
    if (ones === 0) return `${a / 10} ÷ ${b} = ${answer / 10}, so ${a} ÷ ${b} = ${answer}.`;
    return `${largeChunk} ÷ ${b} = ${tens}. ${a - largeChunk} ÷ ${b} = ${ones}. ${tens} + ${ones} = ${answer}.`;
  }

  const methods = {
    "+": [
      {
        id: "add-facts",
        name: "Small sums",
        tip: "Start with the larger number. Count on or make ten.",
        example: "8 + 5 = 8 + 2 + 3 = 13",
        fact: true,
        matches: ({ a, b }) => a < 10 && b < 10,
        explain: ({ a, b, answer }) => {
          const start = Math.max(a, b);
          const rest = Math.min(a, b);
          return answer > 10
            ? `Add ${10 - start} to ${start} to make 10, then add ${answer - 10} to get ${answer}.`
            : `Start at ${start} and count up ${rest} to reach ${answer}.`;
        },
      },
      {
        id: "add-bridge",
        name: "Add across a ten",
        tip: "Move enough from one number to bring the other to the next ten.",
        example: "47 + 35 = 50 + 32 = 82",
        matches: ({ a, b }) => a % 10 + b % 10 >= 10,
        explain: ({ a, b, answer }) => {
          const moved = 10 - a % 10;
          return `Move ${moved} from ${b} to ${a}. ${a + moved} + ${b - moved} = ${answer}.`;
        },
      },
      {
        id: "add-place",
        name: "Add tens and ones",
        tip: "Add the tens from the second number, then add its ones.",
        example: "42 + 35 = 72 + 5 = 77",
        explain: addOrSubtractByPlace,
      },
    ],
    "−": [
      {
        id: "subtract-facts",
        name: "Small differences",
        tip: "Think of the missing addend. What do you add to reach the first number?",
        example: "13 − 8 = 5 because 8 + 5 = 13",
        fact: true,
        matches: ({ b, answer }) => b < 10 && answer < 10,
        explain: ({ a, b, answer }) => `Think ${b} + ? = ${a}. ${b} + ${answer} = ${a}, so the difference is ${answer}.`,
      },
      {
        id: "subtract-bridge",
        name: "Subtract across a ten or hundred",
        tip: "Count up from the smaller number through a round ten or hundred.",
        example: "83 − 47 = 3 + 33 = 36. Count from 47 to 50, then to 83.",
        matches: ({ a, b }) => a % 10 < b % 10 || a % 100 < b % 100,
        explain: countUp,
      },
      {
        id: "subtract-place",
        name: "Subtract tens and ones",
        tip: "Subtract the tens from the second number, then subtract its ones.",
        example: "86 − 42 = 46 − 2 = 44",
        explain: addOrSubtractByPlace,
      },
    ],
    "×": [
      {
        id: "multiply-facts",
        name: "Times-table facts",
        tip: "If a fact stalls, build it from a fact you know, such as ×2, ×5 or ×10.",
        example: "7 × 8 = (5 × 8) + (2 × 8) = 40 + 16 = 56",
        fact: true,
        matches: ({ b }) => b <= 12,
        explain: multiplyFact,
      },
      {
        id: "multiply-by-ten",
        name: "Multiply by 9, 10, 11 or 12",
        tip: "Start with ten groups, then subtract or add groups to match the factor.",
        example: "12 × 38 = 380 + 76 = 456",
        matches: ({ a }) => a >= 9,
        explain: ({ a, b, answer }) => multiplyFromAnchor(a, b, 10, answer),
      },
      {
        id: "multiply-round",
        name: "Round a factor and adjust",
        tip: "For a number ending in 9 or 1, use the nearest ten and adjust by one group.",
        example: "7 × 49 = 350 − 7 = 343",
        matches: ({ b }) => b % 10 === 9 || b % 10 === 1,
        explain: ({ a, b, answer }) => multiplyFromAnchor(b, a, Math.round(b / 10) * 10, answer),
      },
      {
        id: "multiply-place",
        name: "Multiply tens and ones",
        tip: "Multiply the tens and the ones separately, then add the products.",
        example: "7 × 46 = (7 × 40) + (7 × 6) = 280 + 42 = 322",
        explain: multiplyByPlace,
      },
    ],
    "÷": [
      {
        id: "divide-facts",
        name: "Division facts",
        tip: "Ask how many groups of the divisor make the dividend.",
        example: "56 ÷ 7 = 8 because 7 × 8 = 56",
        fact: true,
        matches: ({ answer }) => answer <= 12,
        explain: ({ a, b, answer }) => `Think ${b} × ? = ${a}. ${b} × ${answer} = ${a}, so the quotient is ${answer}.`,
      },
      {
        id: "divide-by-five-ten",
        name: "Divide by 5 or 10",
        tip: "For ÷5, double first, then divide by ten. For ÷10, shift one place right.",
        example: "185 ÷ 5 = 370 ÷ 10 = 37",
        matches: ({ b }) => b === 5 || b === 10,
        explain: ({ a, b, answer }) => b === 5
          ? `Double ${a} to get ${a * 2}, then divide by 10 to get ${answer}.`
          : `Move each digit one place right. ${a} ÷ 10 = ${answer}.`,
      },
      {
        id: "divide-chunks",
        name: "Divide in chunks",
        tip: "Split the dividend into a multiple you know and the amount left over.",
        example: "322 ÷ 7 = 40 + 6 because 322 = 280 + 42",
        explain: divideInChunks,
      },
    ],
  };

  const operations = [
    { op: "+", firstMax: 100, values: (a, b) => [a, b, a + b] },
    { op: "−", firstMax: 100, values: (a, b) => [a + b, a, b] },
    { op: "×", firstMax: 12, values: (a, b) => [a, b, a * b] },
    { op: "÷", firstMax: 12, values: (a, b) => [a * b, a, b] },
  ];
  const families = operations.flatMap(({ op }) => methods[op].map(({ id, name, tip, example, fact }) => ({
    id, op, name, tip, example, ...(fact ? { fact } : {}),
  })));
  const methodById = new Map(Object.values(methods).flat().map((method) => [method.id, method]));

  function problemFromPair({ op, values }, first, second) {
    const [a, b, answer] = values(first, second);
    const problem = { a, b, op, answer };
    const method = methods[op].find((candidate) => !candidate.matches || candidate.matches(problem));
    return { ...problem, family: method.id };
  }

  const practiceByFamily = new Map(families.map(({ id }) => [id, []]));
  for (const operation of operations) {
    for (let first = 2; first <= operation.firstMax; first++) {
      for (let second = 2; second <= 100; second++) {
        const problem = problemFromPair(operation, first, second);
        practiceByFamily.get(problem.family).push(problem);
      }
    }
  }

  const randomInteger = (minimum, maximum) => minimum + Math.floor(Math.random() * (maximum - minimum + 1));

  function random(familyId = null) {
    if (familyId === null) {
      const operation = operations[randomInteger(0, operations.length - 1)];
      return problemFromPair(operation, randomInteger(2, operation.firstMax), randomInteger(2, 100));
    }

    const practice = practiceByFamily.get(familyId);
    if (!practice) throw new RangeError(`Unknown arithmetic family: ${familyId}`);
    return { ...practice[randomInteger(0, practice.length - 1)] };
  }

  function hint(problem) {
    return methodById.get(problem.family).explain(problem);
  }

  function key({ a, b, op }) {
    if (op === "+" || op === "×") return `${Math.min(a, b)}${op}${Math.max(a, b)}`;
    return `${a}${op}${b}`;
  }

  function problems(id) {
    const pool = practiceByFamily.get(id);
    if (!pool) throw new RangeError(`Unknown arithmetic family: ${id}`);
    return pool.map((p) => ({ ...p }));
  }

  globalThis.MathKit = { families, random, hint, key, problems };
})();

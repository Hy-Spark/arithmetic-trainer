(() => {
  const tensPart = (number) => number - number % 10;

  const recall = ({ a, b, op, answer }) => `${a} ${op} ${b} = ${answer}.`;
  // Leave every official expression in the sprint distribution.
  const trainable = p => p.family !== "subtract-facts" || p.a > 10;

  function columns({ a, b, op, answer }) {
    const add = op === "+";
    const ones = a % 10 + (add ? 1 : -1) * (b % 10);
    const carry = Number(ones >= 10);
    const left = Math.floor(a / 10), right = Math.floor(b / 10);
    const tens = Math.floor(answer / 10);
    return `${a % 10} ${op} ${b % 10} = ${ones}. ${left} ${op} ${right}${carry ? " + 1" : ""} = ${tens}. ${a} ${op} ${b} = ${answer}.`;
  }

  // Count up from b to the landmark (10 for small facts, 100 for larger gaps), then on to a.
  function countUp({ a, b, answer }, landmark) {
    if (a === landmark) return `Count up ${answer} from ${b} to ${a}.`;
    const firstStep = landmark - b;
    const secondStep = a - landmark;
    return `Add ${firstStep} to reach ${landmark}, then ${secondStep} to reach ${a}. ${firstStep} + ${secondStep} = ${answer}.`;
  }

  // Below 100, regroup one ten into ones. The tens line still shows the lost ten for a one-digit b.
  function borrow({ a, b, answer }) {
    const ones = a % 10 + 10;
    const left = Math.floor(a / 10) - 1;
    const bTens = Math.floor(b / 10);
    const tens = bTens ? `${left} − ${bTens} = ${left - bTens}` : `${left + 1} − 1 = ${left}`;
    return `Borrow 1 ten. ${ones} − ${b % 10} = ${ones - b % 10}. ${tens}. ${a} − ${b} = ${answer}.`;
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

  function multiplyByPlace({ a, b, answer }) {
    const tens = tensPart(b);
    const ones = b % 10;
    if (ones === 0) return `${a} × ${b / 10} = ${answer / 10}, then multiply by 10 to get ${answer}.`;
    if (a !== 2) {
      const carry = Math.floor(a * ones / 10);
      return `${a} × ${ones} = ${a * ones}. ${a} × ${tens / 10}${carry ? " + " + carry : ""} = ${Math.floor(answer / 10)}. ${a} × ${b} = ${answer}.`;
    }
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
        tip: "Recall the sum directly.",
        example: "8 + 9 = 17",
        fact: true,
        matches: ({ a, b }) => a < 10 && b < 10,
        explain: recall,
      },
      {
        id: "add-bridge",
        name: "Add with a carry",
        tip: "Add the ones. Keep the last digit and carry one ten if the sum is 10 or more.",
        example: "68 + 39 = 107",
        matches: ({ a, b }) => a % 10 + b % 10 >= 10,
        explain: columns,
      },
      {
        id: "add-place",
        name: "Add without a ones carry",
        tip: "Add the matching digits in each column.",
        example: "42 + 35 = 77",
        explain: columns,
      },
    ],
    "−": [
      {
        id: "subtract-facts",
        name: "Count up through ten",
        tip: "Think of the missing addend. What do you add to reach the first number?",
        example: "13 − 8 = 5 because 8 + 5 = 13",
        fact: true,
        matches: ({ b, answer }) => b < 10 && answer < 10,
        explain: (p) => trainable(p) ? countUp(p, 10) : recall(p),
      },
      {
        id: "subtract-bridge",
        name: "Borrow or count to 100",
        tip: "Below 100, borrow one ten. From 100 up, count up to 100 and then on to the first number.",
        example: "144 − 67 = 33 + 44 = 77. Count from 67 to 100, then to 144.",
        matches: ({ a, b }) => (a >= 100 && b < 100) || a % 10 < b % 10,
        explain: (p) => p.a < 100 ? borrow(p) : countUp(p, 100),
      },
      {
        id: "subtract-place",
        name: "Subtract without borrowing",
        tip: "Take the difference in each column.",
        example: "86 − 42 = 44",
        explain: columns,
      },
    ],
    "×": [
      {
        id: "multiply-facts",
        name: "Times-table facts",
        tip: "Recall the product directly.",
        example: "7 × 8 = 56",
        fact: true,
        matches: ({ b }) => b <= 12,
        explain: recall,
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
        tip: "Multiply the ones. Add any carry to the product of the tens.",
        example: "7 × 6 = 42. Keep 2. Then 7 × 4 + 4 = 32, giving 322.",
        explain: multiplyByPlace,
      },
    ],
    "÷": [
      {
        id: "divide-facts",
        name: "Division facts",
        tip: "Recall the quotient directly.",
        example: "56 ÷ 7 = 8",
        fact: true,
        matches: ({ answer }) => answer <= 12,
        explain: recall,
      },
      {
        id: "divide-by-five-ten",
        name: "Divide by 5 or 10",
        tip: "For ÷5, double and divide by ten in the easier order. For ÷10, drop the final zero.",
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
    return { ...problem, family: classify(problem) };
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

  // Today's family for a problem, which may differ from an older record's.
  function classify(problem) {
    return methods[problem.op]?.find((m) => !m.matches || m.matches(problem))?.id;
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

  globalThis.MathKit = { families, random, hint, key, problems, trainable, classify };
})();

// Guided multiplication and division lessons, two levels per sprint family.
(() => {
  const tensPart = (number) => number - number % 10;
  const step = (prompt, answer, explanation) => ({ prompt, answer, explanation });
  const signed = (offset) => (offset > 0 ? "+" : "−");
  // ×2, ×5 and ×10 are the anchor facts the other levels build from.
  const anchorFacts = new Set([2, 5, 10]);

  // Multiply by 4 or 8 through repeated doubling of the other factor.
  function doubling({ a, b }) {
    const times = a === 4 || b === 4 ? 4 : a === 8 || b === 8 ? 8 : 0;
    return { times, size: a === times ? b : a };
  }

  // Count of groups to build from 5 or 10 groups: the factor closest to an
  // anchor, preferring the larger factor on a tie.
  const anchorFor = (factor) => (factor < 8 ? 5 : 10);
  function nearAnchor({ a, b }) {
    const candidates = [a, b].filter((factor) => [6, 7, 9, 11, 12].includes(factor));
    if (candidates.length === 0) return null;
    const distance = (factor) => Math.abs(factor - anchorFor(factor));
    const count = candidates.reduce((best, factor) =>
      distance(factor) < distance(best) || (distance(factor) === distance(best) && factor > best) ? factor : best);
    return { count, size: count === a ? b : a, anchor: anchorFor(count) };
  }

  globalThis.ProductLessons = {
    "multiply-facts": [
      {
        title: "Double to multiply by 4 or 8",
        why: "Multiplying by 4 is doubling twice, and multiplying by 8 is doubling three times. A hard fact becomes a few easy doubles.",
        example: [8, 7],
        accepts: (p) => p.family === "multiply-facts" && doubling(p).times > 0 && !anchorFacts.has(doubling(p).size),
        steps({ a, b, answer }) {
          const { times, size } = doubling({ a, b });
          const steps = [];
          for (let groups = 2, total = size; groups <= times; groups *= 2) {
            const doubled = total * 2;
            steps.push(groups < times
              ? step(`What is double ${total}?`, doubled, `${total} + ${total} = ${doubled}${groups > 2 ? `, so ${groups} × ${size} = ${doubled}` : ""}.`)
              : step(`Double ${total}. What is ${a} × ${b}?`, doubled, `${total} + ${total} = ${doubled}, so ${a} × ${b} = ${answer}.`));
            total = doubled;
          }
          return steps;
        },
      },
      {
        title: "Start from 5 or 10 groups",
        why: "Five groups and ten groups are easy to find. Start from whichever is nearer, then add or take away the one or two groups left over.",
        example: [6, 7],
        accepts: (p) => {
          if (p.family !== "multiply-facts" || p.a === 4 || p.b === 4 || p.a === 8 || p.b === 8) return false;
          const near = nearAnchor(p);
          return near !== null && !anchorFacts.has(near.size);
        },
        steps({ a, b, answer }) {
          const { count, size, anchor } = nearAnchor({ a, b });
          const offset = count - anchor;
          const start = anchor * size;
          const op = signed(offset);
          const first = step(
            `Use ${anchor} groups of ${size}. What is ${anchor} × ${size}?`,
            start,
            `${count} = ${anchor} ${op} ${Math.abs(offset)}, so start with ${anchor} × ${size} = ${start}.`,
          );
          const finish = `${a} × ${b} = ${answer}`;
          if (Math.abs(offset) === 1) {
            return [first, step(
              `${offset > 0 ? "Add one more" : "Take away one"} ${size}. What is ${a} × ${b}?`,
              answer,
              `${start} ${op} ${size} = ${answer}, so ${finish}.`,
            )];
          }
          const extra = Math.abs(offset) * size;
          return [
            first,
            step(`What is ${Math.abs(offset)} × ${size}?`, extra, `${size} + ${size} = ${extra}.`),
            step(
              `${offset > 0 ? "Add" : "Take away"} those ${Math.abs(offset)} groups. What is ${a} × ${b}?`,
              answer,
              `${start} ${op} ${extra} = ${answer}, so ${finish}.`,
            ),
          ];
        },
      },
    ],
    "multiply-by-ten": [
      {
        title: "Build ×11 and ×12 from ×10",
        why: "Multiply a whole number by ten by appending a zero. For eleven groups, add one more group, and for twelve, add two.",
        example: [12, 38],
        accepts: (p) => p.family === "multiply-by-ten" && (p.a === 11 || p.a === 12),
        steps({ a, b, answer }) {
          const ten = 10 * b;
          const first = step(`What is 10 × ${b}?`, ten, `10 × ${b} = ${ten}.`);
          if (a === 11) {
            return [first, step(`Add one more ${b}. What is 11 × ${b}?`, answer, `${ten} + ${b} = ${answer}, so 11 × ${b} = ${answer}.`)];
          }
          return [
            first,
            step(`What is 2 × ${b}?`, 2 * b, `${b} + ${b} = ${2 * b}.`),
            step(`Add those two groups to ${ten}. What is 12 × ${b}?`, answer, `${ten} + ${2 * b} = ${answer}, so 12 × ${b} = ${answer}.`),
          ];
        },
      },
      {
        title: "Build ×9 by subtracting one group",
        why: "Nine groups are one group fewer than ten groups. Find ten groups, then subtract one group instead of adding.",
        example: [9, 47],
        accepts: (p) => p.family === "multiply-by-ten" && p.a === 9,
        steps({ b, answer }) {
          const ten = 10 * b;
          const tens = tensPart(b);
          const ones = b % 10;
          const subtract = ones === 0
            ? `${ten} − ${b} = ${answer}`
            : `${ten} − ${tens} = ${ten - tens} and ${ten - tens} − ${ones} = ${answer}`;
          return [
            step(`What is 10 × ${b}?`, ten, `10 × ${b} = ${ten}.`),
            step(`Take away one ${b}. What is 9 × ${b}?`, answer, `${subtract}, so 9 × ${b} = ${answer}.`),
          ];
        },
      },
    ],
    "multiply-round": [
      {
        title: "Round up when the factor ends in 9",
        why: "A number ending in 9 is one less than a round ten. Multiply by the round ten, then take away the one extra group.",
        example: [7, 49],
        accepts: (p) => p.family === "multiply-round" && p.b % 10 === 9,
        steps({ a, b, answer }) {
          const round = b + 1;
          const product = a * round;
          return [
            step(`Round ${b} up to ${round}. What is ${a} × ${round}?`, product, `${a} × ${round / 10} = ${product / 10}, so ${a} × ${round} = ${product}.`),
            step(`${round} is one more than ${b}, so take away one ${a}. What is ${a} × ${b}?`, answer, `${product} − ${a} = ${answer}, so ${a} × ${b} = ${answer}.`),
          ];
        },
      },
      {
        title: "Round down when the factor ends in 1",
        why: "A number ending in 1 is one more than a round ten. Multiply by the round ten, then add the missing group, the reverse of the 9 rule.",
        example: [6, 41],
        accepts: (p) => p.family === "multiply-round" && p.b % 10 === 1,
        steps({ a, b, answer }) {
          const round = b - 1;
          const product = a * round;
          return [
            step(`Round ${b} down to ${round}. What is ${a} × ${round}?`, product, `${a} × ${round / 10} = ${product / 10}, so ${a} × ${round} = ${product}.`),
            step(`${round} is one less than ${b}, so add one more ${a}. What is ${a} × ${b}?`, answer, `${product} + ${a} = ${answer}, so ${a} × ${b} = ${answer}.`),
          ];
        },
      },
    ],
    "multiply-place": [
      {
        title: "Multiply a whole number of tens",
        why: "A round number such as 40 is 4 tens, so 7 × 40 is 7 × 4 tens. Multiply the digits, then turn the result back into tens.",
        example: [7, 40],
        accepts: (p) => p.family === "multiply-place" && p.b % 10 === 0 && p.b < 100,
        steps({ a, b, answer }) {
          const tens = b / 10;
          return [
            step(`${b} is ${tens} tens. What is ${a} × ${tens}?`, a * tens, `${a} × ${tens} = ${a * tens}.`),
            step(`So ${a} × ${b} is ${a * tens} tens. What is ${a} × ${b}?`, answer, `${a * tens} × 10 = ${answer}, so ${a} × ${b} = ${answer}.`),
          ];
        },
      },
      {
        title: "Split into tens and ones",
        why: "Break the larger number into tens and ones, multiply each part, then add the two products. The tens part uses the round-ten move from level 1.",
        example: [7, 46],
        accepts: (p) => p.family === "multiply-place" && p.b % 10 !== 0,
        steps({ a, b, answer }) {
          const tens = tensPart(b);
          const ones = b % 10;
          return [
            step(`Split ${b} into ${tens} + ${ones}. What is ${a} × ${tens}?`, a * tens, `${a} × ${tens / 10} = ${a * tens / 10}, so ${a} × ${tens} = ${a * tens}.`),
            step(`What is ${a} × ${ones}?`, a * ones, `${a} × ${ones} = ${a * ones}.`),
            step(`Add the two parts. What is ${a} × ${b}?`, answer, `${a * tens} + ${a * ones} = ${answer}, so ${a} × ${b} = ${answer}.`),
          ];
        },
      },
    ],
    "divide-facts": [
      {
        title: "Halve to divide by 4 or 8",
        why: "Dividing by 4 is halving twice, and dividing by 8 is halving three times. Each half is easier than the whole fact.",
        example: [56, 8],
        accepts: (p) => p.family === "divide-facts" && (p.b === 4 || p.b === 8) && !anchorFacts.has(p.answer),
        steps({ a, b, answer }) {
          const steps = [];
          for (let divisor = 2, total = a; divisor <= b; divisor *= 2) {
            const half = total / 2;
            steps.push(divisor < b
              ? step(`What is half of ${total}?`, half, `${total} ÷ 2 = ${half}${divisor > 2 ? `, so ${a} ÷ ${divisor} = ${half}` : ""}.`)
              : step(`Halve ${total}. What is ${a} ÷ ${b}?`, half, `${total} ÷ 2 = ${half}, so ${a} ÷ ${b} = ${answer}.`));
            total = half;
          }
          return steps;
        },
      },
      {
        title: "Count groups from 5 or 10",
        why: "Find 5 or 10 groups of the divisor, whichever is closer to the number you are dividing. The gap is one or two groups, so add or take them away.",
        example: [42, 7],
        accepts: (p) => p.family === "divide-facts" && [3, 6, 7, 9, 11, 12].includes(p.b) && !anchorFacts.has(p.answer),
        steps({ a, b, answer }) {
          const anchor = anchorFor(answer);
          const other = anchor === 5 ? 10 : 5;
          const start = anchor * b;
          const over = start > a;
          const gap = Math.abs(a - start);
          const groups = gap / b;
          return [
            step(
              `Start from ${anchor} groups. What is ${anchor} × ${b}?`,
              start,
              `${anchor} × ${b} = ${start}, closer to ${a} than ${other} × ${b} = ${other * b}.`,
            ),
            step(
              over
                ? `${start} is too much. How many groups of ${b} are in ${start} − ${a}?`
                : `How many more groups of ${b} are in ${a} − ${start}?`,
              groups,
              `${over ? `${start} − ${a}` : `${a} − ${start}`} = ${gap} and ${gap} ÷ ${b} = ${groups}.`,
            ),
            step(
              `${over ? "Take those groups from" : "Add those groups to"} ${anchor}. What is ${a} ÷ ${b}?`,
              answer,
              `${anchor} ${over ? "−" : "+"} ${groups} = ${answer}, so ${a} ÷ ${b} = ${answer}.`,
            ),
          ];
        },
      },
    ],
    "divide-by-five-ten": [
      {
        title: "Double, then divide by 10",
        why: "Dividing by 5 gives twice as many groups as dividing by 10. When the number ends in 5, double it first so it ends in 0.",
        example: [185, 5],
        accepts: (p) => p.family === "divide-by-five-ten" && p.b === 5 && p.a % 10 === 5,
        steps({ a, answer }) {
          const doubled = 2 * a;
          return [
            step(`What is double ${a}?`, doubled, `${a} + ${a} = ${doubled}.`),
            step(`Divide the double by 10. What is ${a} ÷ 5?`, answer, `${doubled} ÷ 10 = ${answer}, so ${a} ÷ 5 = ${answer}.`),
          ];
        },
      },
      {
        title: "Divide by 10, then double",
        why: "When a whole number ends in 0, drop the final zero to divide by 10. For ÷5, double that result because each ten holds two fives.",
        example: [240, 5],
        accepts: (p) => p.family === "divide-by-five-ten" && p.b === 5 && p.a % 10 === 0,
        steps({ a, answer }) {
          const tens = a / 10;
          return [
            step(`How many tens are in ${a}?`, tens, `${a} ÷ 10 = ${tens}.`),
            step(`Each ten holds two fives. What is ${a} ÷ 5?`, answer, `${tens} × 2 = ${answer}, so ${a} ÷ 5 = ${answer}.`),
          ];
        },
      },
    ],
    "divide-chunks": [
      {
        title: "Divide a whole number of tens",
        why: "Divide the tens as if they were ones, then keep the answer in tens. 280 is 28 tens, and 28 tens ÷ 7 is 4 tens, or 40.",
        example: [280, 7],
        accepts: (p) => p.family === "divide-chunks" && p.answer % 10 === 0,
        steps({ a, b, answer }) {
          const tens = a / 10;
          const quotientTens = answer / 10;
          return [
            step(`${a} is ${tens} tens. What is ${tens} ÷ ${b}?`, quotientTens, `${tens} ÷ ${b} = ${quotientTens}, so ${quotientTens} × ${10 * b} = ${a}.`),
            step(`So ${a} ÷ ${b} is ${quotientTens} tens. What is ${a} ÷ ${b}?`, answer, `${quotientTens} × 10 = ${answer}, so ${a} ÷ ${b} = ${answer}.`),
          ];
        },
      },
      {
        title: "Take out a tens chunk, then the rest",
        why: "Take out as many tens of the divisor as fit, divide what is left, then add the two quotients. The tens chunk divides just like level 1.",
        example: [322, 7],
        // Skip quotients equal to their own leftover (45 ÷ 3 leaves 15), which
        // would make the middle step look like the answer.
        accepts: (p) => p.family === "divide-chunks" && p.answer % 10 !== 0 && p.a - tensPart(p.answer) * p.b !== p.answer,
        steps({ a, b, answer }) {
          const big = 10 * b;
          const tens = tensPart(answer);
          const chunks = tens / 10;
          const chunk = tens * b;
          const rest = a - chunk;
          return [
            step(
              `How many ${big}s fit in ${a}?`,
              chunks,
              `${chunks} × ${big} = ${chunk} fits, but ${chunks + 1} × ${big} = ${chunk + big} is more than ${a}.`,
            ),
            step(`Take away those ${big}s. What is ${a} − ${chunk}?`, rest, `${a} − ${chunk} = ${rest}.`),
            step(
              `Those ${big}s are ${tens} groups of ${b}. What is ${a} ÷ ${b}?`,
              answer,
              `${rest} ÷ ${b} = ${answer - tens} and ${tens} + ${answer - tens} = ${answer}, so ${a} ÷ ${b} = ${answer}.`,
            ),
          ];
        },
      },
    ],
  };
})();

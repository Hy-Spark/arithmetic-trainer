// Guided methods for multiplication and division beyond the times table.
(() => {
  const tensPart = (number) => number - number % 10;
  const step = (prompt, answer, explanation) => ({ prompt, answer, explanation });
  globalThis.ProductLessons = {
    "multiply-facts": [],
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
        accepts: (p) => p.family === "multiply-place" && p.a !== 2 && p.b % 10 !== 0,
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
      {
        title: "Double a two-digit number",
        why: "Use the doubles you know from the times table. Double the tens and the ones separately, then add the results.",
        example: [2, 47],
        accepts: (p) => p.family === "multiply-place" && p.a === 2 && p.b % 10 !== 0,
        steps({ b, answer }) {
          const tens = tensPart(b);
          const ones = b % 10;
          const doubledTens = 2 * tens;
          const doubledOnes = 2 * ones;
          return [
            step(`Split ${b} into ${tens} + ${ones}. What is double ${tens}?`, doubledTens, `Double ${tens / 10} tens to get ${doubledTens / 10} tens. ${tens} + ${tens} = ${doubledTens}.`),
            step(`What is double ${ones}?`, doubledOnes, `${ones} + ${ones} = ${doubledOnes}.`),
            step(`Add the two doubles. What is 2 × ${b}?`, answer, `${doubledTens} + ${doubledOnes} = ${answer}, so 2 × ${b} = ${answer}.`),
          ];
        },
      },
    ],
    "divide-facts": [],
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

(() => {
  const onesDigit = (number) => number % 10;
  const tensDigit = (number) => Math.floor(number / 10);
  const nextTen = (number) => (tensDigit(number) + 1) * 10;
  const twoDigit = (number) => number >= 10 && number < 100;
  const twoDigitAddends = ({ a, b }) => twoDigit(a) && twoDigit(b);
  const carriesOne = ({ a, b }) => onesDigit(a) + onesDigit(b) >= 10;

  function jump(start, end) {
    const distance = end - start;
    return {
      prompt: `How much do you add to ${start} to reach ${end}?`,
      answer: distance,
      explanation: `${start} + ${distance} = ${end}.`,
    };
  }

  function countUpThrough({ a, b, answer }, ...bridges) {
    const stops = [b, ...bridges, a];
    const jumps = stops.slice(1).map((end, index) => jump(stops[index], end));
    return [
      ...jumps,
      {
        prompt: `Add the jumps. What is ${a} − ${b}?`,
        answer,
        explanation: `${jumps.map(({ answer: distance }) => distance).join(" + ")} = ${answer}, so ${a} − ${b} = ${answer}.`,
      },
    ];
  }

  function addColumns({ a, b, answer }) {
    const aOnes = onesDigit(a);
    const bOnes = onesDigit(b);
    const aTens = tensDigit(a);
    const bTens = tensDigit(b);
    const ones = aOnes + bOnes;
    const carry = Math.floor(ones / 10);
    const tens = aTens + bTens + carry;
    const keptOnes = onesDigit(ones);
    const keptTens = onesDigit(tens);
    const carryOnes = carry ? ` Keep ${keptOnes} in the ones place and carry 1 ten.` : "";
    const carryTens = tens >= 10 ? ` Regroup 10 tens as 1 hundred and keep ${keptTens} in the tens place.` : "";

    return [
      {
        prompt: "What do the ones digits add to?",
        answer: ones,
        explanation: `${aOnes} + ${bOnes} = ${ones}.${carryOnes}`,
      },
      {
        prompt: carry
          ? "Include the carried ten. How many tens do you have?"
          : "What do the tens digits add to?",
        answer: tens,
        explanation: `${aTens} + ${bTens}${carry ? " + 1" : ""} = ${tens}.${carryTens}`,
      },
      {
        prompt: `Put the digits together. What is ${a} + ${b}?`,
        answer,
        explanation: `${a} + ${b} = ${tens * 10} + ${keptOnes} = ${answer}.`,
      },
    ];
  }

  globalThis.SumLessons = {
    "add-facts": [],
    "add-bridge": [
      {
        title: "Carry from ones to tens",
        why: "Add the ones first. Keep the ones digit of that total and carry 1 to the tens column.",
        example: [47, 35],
        visual: "columns",
        accepts: (problem) => twoDigitAddends(problem) && carriesOne(problem) && problem.a + problem.b < 100,
        steps: addColumns,
      },
      {
        title: "Carry into the hundreds",
        why: "Add the ones first and carry 1 ten. If the tens total reaches 10, carry 1 hundred and keep the remaining tens.",
        example: [68, 39],
        visual: "columns",
        accepts: (problem) => twoDigitAddends(problem) && carriesOne(problem) && problem.a + problem.b >= 100,
        steps: addColumns,
      },
    ],
    "add-place": [
      {
        title: "Add matching digits",
        why: "Add the ones digits together and the tens digits together. Each total fits in its own place.",
        example: [42, 35],
        visual: "columns",
        accepts: (problem) => twoDigitAddends(problem) && !carriesOne(problem) && problem.a + problem.b < 100,
        steps: addColumns,
      },
      {
        title: "Add tens to make a hundred",
        why: "Add the ones and tens separately. Trade 10 tens for 1 hundred, then put the hundreds, remaining tens, and ones together.",
        example: [72, 53],
        visual: "columns",
        accepts: (problem) => twoDigitAddends(problem) && !carriesOne(problem) && problem.a + problem.b >= 100,
        steps: addColumns,
      },
    ],
    "subtract-facts": [
      {
        title: "Count up through ten",
        why: "Count up from the number you subtract. Jump to 10, then to the teen number, and add the distances.",
        example: [13, 8],
        visual: "jumps",
        accepts: ({ a, b }) => a > 10 && a < 20 && b < 10,
        steps: (problem) => countUpThrough(problem, 10),
      },
    ],
    "subtract-bridge": [
      {
        title: "Count up through the next ten",
        why: "Count up from the number you subtract. Jump to the next multiple of ten and then to the first number, and add the two distances.",
        example: [83, 47],
        visual: "jumps",
        accepts: ({ a, b }) => a < 100 && onesDigit(b) > 0 && a > nextTen(b),
        steps: (problem) => countUpThrough(problem, nextTen(problem.b)),
      },
      {
        title: "Count up through a hundred",
        why: "For a difference across 100, jump to a round ten first. Then count by tens to reach 100 and add the distance above 100.",
        example: [142, 67],
        visual: "jumps",
        accepts: ({ a, b }) => a > 100 && b >= 10 && b < 90 && onesDigit(b) > 0,
        steps: (problem) => countUpThrough(problem, nextTen(problem.b), 100),
      },
      {
        title: "Shift both numbers equally",
        why: "Adding the same amount to both numbers keeps the difference the same. Add just enough to round the number you subtract up to a multiple of ten.",
        example: [83, 49],
        visual: "shift",
        accepts: ({ b }) => twoDigit(b) && onesDigit(b) >= 8,
        steps({ a, b, answer }) {
          const rounded = nextTen(b);
          const shift = rounded - b;
          const shifted = a + shift;
          return [
            {
              prompt: `How much do you add to both numbers to bring ${b} to the next ten?`,
              answer: shift,
              explanation: `${b} + ${shift} = ${rounded}.`,
            },
            {
              prompt: `Add ${shift} to ${a}. What is the new first number?`,
              answer: shifted,
              explanation: `${a} + ${shift} = ${shifted}.`,
            },
            {
              prompt: `What is ${shifted} − ${rounded}?`,
              answer,
              explanation: `${a} − ${b} = ${shifted} − ${rounded} = ${answer}.`,
            },
          ];
        },
      },
      {
        title: "Borrow one ten",
        why: "When the top ones digit is too small, borrow a ten. Add 10 to the ones and remember there’s one less ten above.",
        example: [72, 36],
        visual: "columns",
        accepts: ({ a, b }) => twoDigit(a) && twoDigit(b) && a - b >= 20 && onesDigit(a) < onesDigit(b) && onesDigit(b) < 8,
        steps({ a, b, answer }) {
          const ones = onesDigit(a) + 10;
          const tens = tensDigit(a) - 1;
          return [
            {
              prompt: "Borrow a ten. What is the difference in the ones column?",
              answer: ones - onesDigit(b),
              explanation: `Borrow 1 ten. ${ones} − ${onesDigit(b)} = ${ones - onesDigit(b)}.`,
            },
            {
              prompt: "With one less ten on top, what is the tens difference?",
              answer: tens - tensDigit(b),
              explanation: `There are ${tens} tens left. ${tens} − ${tensDigit(b)} = ${tens - tensDigit(b)}.`,
            },
            {
              prompt: `Put the digits together. What is ${a} − ${b}?`,
              answer,
              explanation: `${a} − ${b} = ${answer}.`,
            },
          ];
        },
      },
    ],
    "subtract-place": [
      {
        title: "Subtract matching digits",
        why: "When there are enough ones and tens in the first number, subtract the matching digits in each column.",
        example: [86, 42],
        visual: "columns",
        accepts: ({ a, b }) => twoDigit(a) && twoDigit(b) && onesDigit(a) >= onesDigit(b) && tensDigit(a) >= tensDigit(b),
        steps({ a, b, answer }) {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const aTens = tensDigit(a);
          const bTens = tensDigit(b);
          const ones = aOnes - bOnes;
          const tens = aTens - bTens;
          return [
            {
              prompt: "What is the difference between the ones digits?",
              answer: ones,
              explanation: `${aOnes} − ${bOnes} = ${ones}.`,
            },
            {
              prompt: "What is the difference between the tens digits?",
              answer: tens,
              explanation: `${aTens} − ${bTens} = ${tens}.`,
            },
            {
              prompt: `Put the digits together. What is ${a} − ${b}?`,
              answer,
              explanation: `${a} − ${b} = ${tens * 10} + ${ones} = ${answer}.`,
            },
          ];
        },
      },
    ],
  };
})();

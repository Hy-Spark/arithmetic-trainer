(() => {
  const onesDigit = (number) => number % 10;
  const tensDigit = (number) => Math.floor(number / 10);
  const twoDigit = (number) => number >= 10 && number < 100;
  const twoDigitAddends = ({ a, b }) => twoDigit(a) && twoDigit(b);
  const carriesOne = ({ a, b }) => onesDigit(a) + onesDigit(b) >= 10;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function jump(start, end) {
    const distance = end - start;
    return {
      prompt: `How much do you add to ${start} to reach ${end}?`,
      answer: distance,
      explanation: `${start} + ${distance} = ${end}.`,
    };
  }

  // Jumps from b through each landmark to a. A landmark equal to a adds no jump,
  // so 100 − 67 is a single jump with nothing left to add.
  function countUpThrough({ a, b, answer }, ...landmarks) {
    const stops = [b, ...landmarks.filter((stop) => stop > b && stop < a), a];
    const jumps = stops.slice(1).map((end, index) => jump(stops[index], end));
    const distances = jumps.map(({ answer: distance }) => distance);
    return [
      ...jumps,
      jumps.length === 1
        ? {
            prompt: `So what is ${a} − ${b}?`,
            answer,
            explanation: `So ${a} − ${b} = ${answer}.`,
          }
        : {
            prompt: `Add the jumps. What is ${a} − ${b}?`,
            answer,
            explanation: `${distances.join(" + ")} = ${answer}, so ${a} − ${b} = ${answer}.`,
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
        title: "Borrow one ten",
        why: "Below 100, when the top ones digit is too small, trade one ten for 10 ones. Subtract the ones, then subtract the tens from the tens that are left.",
        example: [72, 36],
        visual: "columns",
        accepts: ({ a, b }) => a < 100 && onesDigit(a) < onesDigit(b),
        steps({ a, b, answer }) {
          const aOnes = onesDigit(a) + 10;
          const bOnes = onesDigit(b);
          const left = tensDigit(a) - 1;
          const bTens = tensDigit(b);
          // The tens step stays even for a one-digit b, because forgetting the
          // borrowed ten is the error to catch and the column diagram has that step.
          return [
            {
              prompt: "Borrow a ten. What is the difference in the ones column?",
              answer: aOnes - bOnes,
              explanation: `Borrow 1 ten. ${aOnes} − ${bOnes} = ${aOnes - bOnes}.`,
            },
            bTens
              ? {
                  prompt: "With one less ten on top, what is the tens difference?",
                  answer: left - bTens,
                  explanation: `${left + 1} − 1 = ${left} tens are left. ${left} − ${bTens} = ${left - bTens}.`,
                }
              : {
                  prompt: "One ten went to the ones. How many tens are left to bring down?",
                  answer: left,
                  explanation: `${left + 1} − 1 = ${left}, so bring down ${plural(left, "ten")}.`,
                },
            {
              prompt: `Put the digits together. What is ${a} − ${b}?`,
              answer,
              explanation: `${a} − ${b} = ${answer}.`,
            },
          ];
        },
      },
      {
        title: "Count up to 100",
        why: "From 100 up, count up from the number you subtract. Jump straight to 100, then on to the first number, and add the two jumps.",
        example: [144, 67],
        visual: "jumps",
        accepts: ({ a, b }) => a >= 100 && b < 100,
        steps: (problem) => countUpThrough(problem, 100),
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

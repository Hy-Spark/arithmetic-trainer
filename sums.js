(() => {
  const tensPart = (number) => number - number % 10;
  const nextTen = (number) => tensPart(number) + 10;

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

  globalThis.SumLessons = {
    "add-facts": [
      {
        title: "Start with the larger addend",
        why: "You can add the numbers in either order. Starting with the larger number gives you fewer steps to count.",
        example: [3, 6],
        accepts: ({ a, b }) => Math.min(a, b) <= 4 && a !== b && a + b <= 10,
        steps({ a, b, answer }) {
          const start = Math.max(a, b);
          const count = Math.min(a, b);
          const counts = Array.from({ length: count }, (_, index) => start + index + 1);
          return [
            {
              prompt: "Which addend should you start counting from?",
              answer: start,
              explanation: `${count} + ${start} = ${start} + ${count}. Start at ${start} and take ${count} steps.`,
            },
            {
              prompt: `Count up ${count} from ${start}. What is ${a} + ${b}?`,
              answer,
              explanation: `Count ${counts.join(", ")}. ${start} + ${count} = ${answer}.`,
            },
          ];
        },
      },
      {
        title: "Make ten, then add the rest",
        why: "Use part of the smaller addend to bring the larger addend up to 10. The remaining ones tell you how far past 10 the sum goes.",
        example: [8, 5],
        accepts: ({ a, b }) => a + b > 10,
        steps({ a, b, answer }) {
          const start = Math.max(a, b);
          const other = Math.min(a, b);
          const gap = 10 - start;
          const left = other - gap;
          return [
            jump(start, 10),
            {
              prompt: `After using ${gap} from the other addend, how much of that addend is left?`,
              answer: left,
              explanation: `${other} − ${gap} = ${left}.`,
            },
            {
              prompt: `Add the amount left to 10. What is ${a} + ${b}?`,
              answer,
              explanation: `${a} + ${b} = ${start} + ${gap} + ${left} = 10 + ${left} = ${answer}.`,
            },
          ];
        },
      },
    ],
    "add-bridge": [
      {
        title: "Move ones to reach the next ten",
        why: "Move enough ones from the second addend to bring the first addend to the next multiple of ten. The sum stays the same because one addend gains exactly what the other loses.",
        example: [47, 35],
        accepts: ({ a, b }) => a >= 10 && b >= 10,
        steps({ a, b, answer }) {
          const rounded = nextTen(a);
          const moved = rounded - a;
          const left = b - moved;
          return [
            {
              prompt: `How many ones should you move to ${a} to reach the next multiple of ten?`,
              answer: moved,
              explanation: `${a} + ${moved} = ${rounded}.`,
            },
            {
              prompt: `After moving those ${moved} ones, how much of ${b} is left?`,
              answer: left,
              explanation: `${b} − ${moved} = ${left}.`,
            },
            {
              prompt: `Add the rounded addend and the amount left. What is ${a} + ${b}?`,
              answer,
              explanation: `${a} + ${b} = ${rounded} + ${left} = ${answer}.`,
            },
          ];
        },
      },
      {
        title: "Add a round ten and adjust",
        why: "An addend ending in 8 or 9 is close to a multiple of ten. Add the round number, then subtract the extra amount you added.",
        example: [68, 39],
        accepts: ({ a, b }) => a >= 10 && b >= 10 && b % 10 >= 8,
        steps({ a, b, answer }) {
          const rounded = nextTen(b);
          const extra = rounded - b;
          const roundSum = a + rounded;
          return [
            {
              prompt: `How much extra would you add by rounding ${b} up to the next multiple of ten?`,
              answer: extra,
              explanation: `${b} + ${extra} = ${rounded}.`,
            },
            {
              prompt: `What is ${a} plus the rounded addend?`,
              answer: roundSum,
              explanation: `${a} + ${rounded} = ${roundSum}.`,
            },
            {
              prompt: `Take the extra ${extra} back out. What is ${a} + ${b}?`,
              answer,
              explanation: `${a} + ${b} = ${a} + ${rounded} − ${extra} = ${roundSum} − ${extra} = ${answer}.`,
            },
          ];
        },
      },
    ],
    "add-place": [
      {
        title: "Add tens, then ones",
        why: "Split the second addend by place value. Adding its tens keeps the ones digit in place, so only the extra ones remain to add.",
        example: [42, 35],
        accepts: ({ a, b }) => a >= 10 && b >= 10 && b % 10 > 0 && a + b < 100,
        steps({ a, b, answer }) {
          const tens = tensPart(b);
          const ones = b % 10;
          const afterTens = a + tens;
          return [
            {
              prompt: `What is the value of the tens part of ${b}?`,
              answer: tens,
              explanation: `${b} = ${tens} + ${ones}.`,
            },
            {
              prompt: `What is ${a} plus the tens part?`,
              answer: afterTens,
              explanation: `${a} + ${tens} = ${afterTens}.`,
            },
            {
              prompt: `Add the remaining ${ones} ones. What is ${a} + ${b}?`,
              answer,
              explanation: `${a} + ${b} = ${afterTens} + ${ones} = ${answer}.`,
            },
          ];
        },
      },
      {
        title: "Group enough tens to make a hundred",
        why: "Add the tens parts and the ones parts separately. When the tens total reaches 100, regroup ten tens as one hundred before combining with the ones.",
        example: [72, 53],
        accepts: ({ a, b }) => a < 100 && b < 100 && a % 10 > 0 && b % 10 > 0 && a + b >= 100,
        steps({ a, b, answer }) {
          const aTens = tensPart(a);
          const bTens = tensPart(b);
          const tens = aTens + bTens;
          const aOnes = a % 10;
          const bOnes = b % 10;
          const ones = aOnes + bOnes;
          return [
            {
              prompt: "What is the total value of the two tens parts?",
              answer: tens,
              explanation: `${aTens} + ${bTens} = ${tens}.`,
            },
            {
              prompt: "Set aside 100. What value is left from the tens total?",
              answer: tens - 100,
              explanation: `${tens} = 100 + ${tens - 100}.`,
            },
            {
              prompt: "What do the two ones digits add to?",
              answer: ones,
              explanation: `${aOnes} + ${bOnes} = ${ones}.`,
            },
            {
              prompt: `Combine the hundred, remaining tens, and ones. What is ${a} + ${b}?`,
              answer,
              explanation: `${a} + ${b} = 100 + ${tens - 100} + ${ones} = ${answer}.`,
            },
          ];
        },
      },
    ],
    "subtract-facts": [
      {
        title: "Count up through five",
        why: "A difference is how far you count up from the number you subtract to the number you start with. Add the jumps to 5 and from 5 to find that distance.",
        example: [8, 3],
        accepts: ({ a, b }) => b < 5 && a > 5 && a < 10,
        steps: (problem) => countUpThrough(problem, 5),
      },
      {
        title: "Count up through ten",
        why: "For a teen number minus a single digit, think about the missing addend. Jump up to 10, then add the jump from 10 to the teen number.",
        example: [13, 8],
        accepts: ({ a }) => a > 10,
        steps: (problem) => countUpThrough(problem, 10),
      },
    ],
    "subtract-bridge": [
      {
        title: "Count up through the next ten",
        why: "Count up from the number you subtract. Jump to the next multiple of ten and then to the first number, and add the two distances.",
        example: [83, 47],
        accepts: ({ a, b }) => a < 100 && b % 10 > 0 && a > nextTen(b),
        steps: (problem) => countUpThrough(problem, nextTen(problem.b)),
      },
      {
        title: "Count up through a hundred",
        why: "For a difference across 100, jump to a round ten first. Then count by tens to reach 100 and add the distance above 100.",
        example: [142, 67],
        accepts: ({ a, b }) => a > 100 && b >= 10 && b < 90 && b % 10 > 0,
        steps: (problem) => countUpThrough(problem, nextTen(problem.b), 100),
      },
    ],
    "subtract-place": [
      {
        title: "Subtract tens, then ones",
        why: "Split the second number into its tens and its ones. Subtracting the tens leaves the ones digit in place, so you can take away the remaining ones next.",
        example: [86, 42],
        accepts: ({ a, b }) => a < 100 && b >= 10 && b % 10 > 0,
        steps({ a, b, answer }) {
          const tens = tensPart(b);
          const ones = b % 10;
          const afterTens = a - tens;
          return [
            {
              prompt: `What is the value of the tens part of ${b}?`,
              answer: tens,
              explanation: `${b} = ${tens} + ${ones}.`,
            },
            {
              prompt: `What is ${a} minus the tens part?`,
              answer: afterTens,
              explanation: `${a} − ${tens} = ${afterTens}.`,
            },
            {
              prompt: `Take away the remaining ${ones} ones. What is ${a} − ${b}?`,
              answer,
              explanation: `${a} − ${b} = ${afterTens} − ${ones} = ${answer}.`,
            },
          ];
        },
      },
      {
        title: "Subtract a round ten and adjust",
        why: "A number ending in 8 or 9 is close to a multiple of ten. Subtract the round number, then add back the extra amount you took away.",
        example: [79, 38],
        accepts: ({ b }) => b >= 10 && b % 10 >= 8,
        steps({ a, b, answer }) {
          const rounded = nextTen(b);
          const extra = rounded - b;
          const roundDifference = a - rounded;
          return [
            {
              prompt: `How much extra would you subtract by rounding ${b} up to the next multiple of ten?`,
              answer: extra,
              explanation: `${b} + ${extra} = ${rounded}.`,
            },
            {
              prompt: `What is ${a} minus the rounded number?`,
              answer: roundDifference,
              explanation: `${a} − ${rounded} = ${roundDifference}.`,
            },
            {
              prompt: `Add back the extra ${extra}. What is ${a} − ${b}?`,
              answer,
              explanation: `${a} − ${b} = ${a} − ${rounded} + ${extra} = ${roundDifference} + ${extra} = ${answer}.`,
            },
          ];
        },
      },
    ],
  };
})();

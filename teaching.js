// Dynamic per-problem teaching notes (what to spot and why the rule works)
// for every procedural lesson in SumLessons and ProductLessons.
(() => {
  const onesDigit = (n) => n % 10;
  const tensDigit = (n) => Math.floor(n / 10);
  const tensPart = (n) => n - (n % 10);
  const nextTen = (n) => (tensDigit(n) + 1) * 10;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function buildRegistry() {
    const sum = globalThis.SumLessons;
    const prod = globalThis.ProductLessons;
    if (!sum || !prod) {
      throw new Error("SumLessons and ProductLessons must be loaded before Teaching.intro");
    }

    return new Map([
      // Addition
      [
        sum["add-bridge"][0],
        ({ a, b }) => {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const ones = aOnes + bOnes;
          const keptOnes = onesDigit(ones);
          return {
            notice: `${aOnes} + ${bOnes} makes ${ones}. Only the ${keptOnes} fits in the ones place.`,
            rule: `The 1 in ${ones} is a ten. Add it to ${tensDigit(a)} and ${tensDigit(b)} when you work out the tens.`,
          };
        },
      ],
      [
        sum["add-bridge"][1],
        ({ a, b }) => {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const aTens = tensDigit(a);
          const bTens = tensDigit(b);
          const ones = aOnes + bOnes;
          const keptOnes = onesDigit(ones);
          const rawTens = aTens + bTens;
          return {
            notice:
              rawTens === 9
                ? `${aOnes} + ${bOnes} makes ${ones}, and the carried ten pushes ${aTens} + ${bTens} to 10 tens.`
                : `${aOnes} + ${bOnes} makes ${ones}, and ${aTens} + ${bTens} already reaches ${rawTens} tens before the carry.`,
            rule: `Keep ${keptOnes} in the ones and carry 1 ten to ${aTens} + ${bTens}. Ten tens trade up for 1 hundred, leaving only the extra tens in the tens place.`,
          };
        },
      ],
      [
        sum["add-place"][0],
        ({ a, b }) => {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const aTens = tensDigit(a);
          const bTens = tensDigit(b);
          if (aOnes === 0 && bOnes === 0) {
            return {
              notice: `Both numbers end in 0 and ${aTens} + ${bTens} stays under 10, so neither column carries.`,
              rule: `Without a carry, the columns don't affect each other. Add ${aTens} + ${bTens} for the tens and keep 0 in the ones.`,
            };
          }
          return {
            notice: `${aOnes} + ${bOnes} stays under 10 and ${aTens} + ${bTens} stays under 10, so neither column carries.`,
            rule: `Without a carry, the columns don't affect each other. Add ${aTens} + ${bTens} for the tens and ${aOnes} + ${bOnes} for the ones.`,
          };
        },
      ],
      [
        sum["add-place"][1],
        ({ a, b }) => {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const aTens = tensDigit(a);
          const bTens = tensDigit(b);
          const tens = aTens + bTens;
          const onesText =
            aOnes === 0 && bOnes === 0
              ? "Both numbers end in 0"
              : `${aOnes} + ${bOnes} stays under 10`;
          return {
            notice: `${onesText}, so nothing carries, while ${aTens} + ${bTens} makes ${tens} tens.`,
            rule: `With no carry from the ones, ${aTens} + ${bTens} works on its own. Trade 10 of those ${tens} tens for 1 hundred, and keep the remaining tens.`,
          };
        },
      ],

      // Subtraction
      [
        sum["subtract-facts"][0],
        ({ a, b }) => {
          const toTen = 10 - b;
          const above = a - 10;
          return {
            notice: `${b} is ${toTen} below 10, and ${a} is ${above} past 10.`,
            rule: `Subtraction is the gap from ${b} up to ${a}. Hop ${toTen} to reach 10, then add the ${above} past 10.`,
          };
        },
      ],
      [
        sum["subtract-bridge"][0],
        ({ a, b }) => {
          const bridge = nextTen(b);
          const toBridge = bridge - b;
          return {
            notice: `${b} needs ${toBridge} to reach the next ten at ${bridge}, and ${a} sits above ${bridge}.`,
            rule: `Counting up turns subtraction into two easy hops. Reach ${bridge} first, then add the distance from ${bridge} up to ${a}.`,
          };
        },
      ],
      [
        sum["subtract-bridge"][1],
        ({ a, b }) => {
          const bridge = nextTen(b);
          const toBridge = bridge - b;
          const above = a - 100;
          return {
            notice: `${b} is ${toBridge} below ${bridge}, while ${a} sits ${above} above 100.`,
            rule: `Use 100 as a landmark across the hundreds line. Step from ${b} to ${bridge}, jump from ${bridge} to 100, then add the ${above} above 100.`,
          };
        },
      ],
      [
        sum["subtract-bridge"][2],
        ({ a, b }) => {
          const rounded = nextTen(b);
          const shift = rounded - b;
          return {
            notice: `${b} is just ${shift} shy of ${rounded}, a clean round number to subtract.`,
            rule: `Shifting both ${a} and ${b} up by ${shift} keeps the gap between them unchanged, turning ${b} into ${rounded}.`,
          };
        },
      ],
      [
        sum["subtract-bridge"][3],
        ({ a, b }) => {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const aTens = tensDigit(a);
          const bTens = tensDigit(b);
          return {
            notice: `In the ones place, ${aOnes} is smaller than ${bOnes}, so you can't take ${bOnes} directly from ${aOnes}.`,
            rule: `Trade 1 of the ${aTens} tens in ${a} for 10 ones. That gives ${aOnes + 10} ones to subtract ${bOnes} from, leaving ${aTens - 1} tens to take ${bTens} from.`,
          };
        },
      ],
      [
        sum["subtract-place"][0],
        ({ a, b }) => {
          const aOnes = onesDigit(a);
          const bOnes = onesDigit(b);
          const aTens = tensDigit(a);
          const bTens = tensDigit(b);
          let notice;
          if (aOnes === bOnes && aTens === bTens) {
            notice = `Both numbers are ${a}, with matching tens and ones digits.`;
          } else if (aOnes === bOnes) {
            notice = `In ${a} − ${b}, the ones match at ${aOnes} and ${aTens} covers ${bTens} in the tens.`;
          } else if (aTens === bTens) {
            notice = `In ${a} − ${b}, the tens match at ${aTens} and ${aOnes} covers ${bOnes} in the ones.`;
          } else {
            notice = `In ${a} − ${b}, ${aTens} covers ${bTens} in the tens and ${aOnes} covers ${bOnes} in the ones.`;
          }
          return {
            notice,
            rule: `Neither column runs short, so no borrowing is needed. Subtract the tens digits and the ones digits independently.`,
          };
        },
      ],

      // Multiplication
      [
        prod["multiply-by-ten"][0],
        ({ a, b }) => {
          const ten = 10 * b;
          if (a === 11) {
            return {
              notice: `11 is one group past 10, and 10 × ${b} gives ${ten} right away.`,
              rule: `Eleven groups of ${b} is ten groups plus one more. Start from ${ten} and add ${b}.`,
            };
          }
          return {
            notice: `12 is two groups past 10, and 10 × ${b} gives ${ten} right away.`,
            rule: `Twelve groups of ${b} splits into ten groups and two more. Start from ${ten} and add double ${b}.`,
          };
        },
      ],
      [
        prod["multiply-by-ten"][1],
        ({ b }) => {
          const ten = 10 * b;
          return {
            notice: `9 is one group short of 10, and 10 × ${b} gives ${ten} right away.`,
            rule: `Nine groups of ${b} is ten groups with one taken away. Start at ${ten} and subtract ${b} instead of multiplying by 9.`,
          };
        },
      ],
      [
        prod["multiply-round"][0],
        ({ a, b }) => {
          const round = b + 1;
          const label = round === 100 ? "round number 100" : `round ten ${round}`;
          return {
            notice: `${b} is just 1 short of the ${label}.`,
            rule: `Multiplying ${a} by ${round} gives one extra group of ${a} compared to ${a} × ${b}. Find ${a} × ${round} first, then subtract ${a}.`,
          };
        },
      ],
      [
        prod["multiply-round"][1],
        ({ a, b }) => {
          const round = b - 1;
          return {
            notice: `${b} is just 1 past the round ten ${round}.`,
            rule: `Multiplying ${a} by ${round} leaves out one group of ${a}. Find ${a} × ${round} first, then add ${a} back in.`,
          };
        },
      ],
      [
        prod["multiply-place"][0],
        ({ a, b }) => {
          const tens = b / 10;
          return {
            notice: `${b} is ${tens} tens, so ${a} × ${b} turns into the table fact ${a} × ${tens} tens.`,
            rule: `Multiplying by tens scales a times-table fact by 10. Work out ${a} × ${tens} first, then shift it one place left with a 0.`,
          };
        },
      ],
      [
        prod["multiply-place"][1],
        ({ a, b }) => {
          const ones = onesDigit(b);
          const tens = tensDigit(b);
          const onesProd = a * ones;
          const carry = Math.floor(onesProd / 10);
          const kept = onesDigit(onesProd);
          if (carry > 0) {
            return {
              notice: `Start at the ones: ${a} × ${ones} makes ${onesProd}, which carries ${plural(carry, "ten")} into the tens place.`,
              rule: `Keep ${kept} in the ones place and hold ${carry === 1 ? "that 1 ten" : `those ${carry} tens`}. Multiply ${a} × ${tens} for the tens, then add ${carry}.`,
            };
          }
          return {
            notice: `Start at the ones: ${a} × ${ones} is ${onesProd}, which stays under 10 with nothing to carry.`,
            rule: `With nothing to carry from the ones, keep ${kept} in the ones place and multiply ${a} × ${tens} for the tens.`,
          };
        },
      ],
      [
        prod["multiply-place"][2],
        ({ b }) => {
          const tens = tensPart(b);
          const ones = onesDigit(b);
          return {
            notice: `Multiplying by 2 just doubles ${b}, which splits cleanly into ${tens} and ${ones}.`,
            rule: `Because ${b} is ${tens} + ${ones}, doubling ${b} is double ${tens} plus double ${ones}. Find both doubles, then combine them.`,
          };
        },
      ],

      // Division
      [
        prod["divide-by-five-ten"][0],
        ({ a }) => ({
          notice: `${a} ends in 5, so doubling it turns the last digit into 0.`,
          rule: `Since 5 is half of 10, dividing by 5 is the same as doubling and dividing by 10. Double ${a} to get a trailing 0, then drop it.`,
        }),
      ],
      [
        prod["divide-by-five-ten"][1],
        ({ a }) => {
          const tens = a / 10;
          return {
            notice: `${a} ends in 0, which makes it ${tens} tens right away.`,
            rule: `Each 10 holds two 5s, so ${tens} tens give twice as many fives. Drop the 0 to divide by 10 first, then double.`,
          };
        },
      ],
      [
        prod["divide-chunks"][0],
        ({ a, b }) => {
          const tens = a / 10;
          return {
            notice: `${a} ends in 0, so you can read it as ${tens} tens divided by ${b}.`,
            rule: `Treat the ${tens} tens like the table fact ${tens} ÷ ${b}. The quotient counts tens, so put the 0 back at the end.`,
          };
        },
      ],
      [
        prod["divide-chunks"][1],
        ({ a, b, answer }) => {
          const q = answer ?? a / b;
          const big = 10 * b;
          const chunk = tensPart(q) * b;
          return {
            notice: `Ten ${b}s make ${big}, so ${a} sits between ${chunk} and ${chunk + big}.`,
            rule: `Take out the ${chunk} chunk first to get the tens, then divide what's left over by ${b} and add the two parts.`,
          };
        },
      ],
    ]);
  }

  let registry = null;

  function intro(p, level) {
    if (!p || typeof p !== "object" || !Number.isInteger(p.a) || !Number.isInteger(p.b)) {
      throw new TypeError("Teaching.intro expects a problem object with integer a and b");
    }
    if (!registry) registry = buildRegistry();
    const build = registry.get(level);
    if (!build) {
      throw new TypeError("Teaching.intro expects an exact lesson instance from SumLessons or ProductLessons");
    }
    return build(p);
  }

  globalThis.Teaching = { intro };
})();

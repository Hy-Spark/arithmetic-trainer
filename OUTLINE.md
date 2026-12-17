# Arithmetic trainer: research and design outline

**Goal:** raise a learner's speed and accuracy on Zetamac-style mental arithmetic as efficiently as possible, and make the gains last.

**Assumed user:** an adult who already knows how to do arithmetic but is slow or uneven at it.

**The idea in one line:** diagnose which small skill is costing the most time, teach it or drill it depending on why it is slow, bring it back on a spaced schedule, and use the timed sprint only as the test.

---

## 1. What the skill is made of

Zetamac's default game is 120 seconds of:

| Operation | Default range |
|---|---|
| Addition | (2 to 100) + (2 to 100) |
| Subtraction | the addition problems in reverse |
| Multiplication | (2 to 12) × (2 to 100) |
| Division | the multiplication problems in reverse |

I enumerated every possible problem in those ranges, counting each equally. What stands out:

- **Only 11% of multiplication problems fall inside the 12 × 12 table.** The other 89% look like 7 × 48. Memorizing tables is necessary but nowhere near sufficient; the bottleneck is combining table facts while holding a partial result.
- **46% of additions carry, and 46% of subtractions borrow.** These need their own tracking.
- **27% of multiplications use 10, 11 or 12** as the small factor, and another 18% use 2 or 5. Shortcuts cover a lot of ground.
- **Time is tight.** A score of 40 is 3.0 s per problem, 55 is 2.2 s and 70 is 1.7 s, including reading and typing 2 to 3 digits. Typing speed is therefore a real part of the skill.

So there are four layers, and each needs different practice:

| Layer | Example | How it improves |
|---|---|---|
| 1. Facts | 7 × 8, 8 + 5, 56 ÷ 7 | Retrieval practice, spaced |
| 2. Procedures | 7 × 48 = 280 + 56 | Short teaching, then varied practice |
| 3. Strategy choice | 83 − 79: count up, don't subtract | Mixed practice |
| 4. Input | Typing 336 without looking | Separate typing calibration |

---

## 2. What the research says

Confidence is my judgment of how well each finding supports *this* app. Most studies used children or beginners, so even good evidence is often indirect for adults chasing speed.

| Finding | Confidence | What the app should do |
|---|---|---|
| **Transfer between related facts is narrow.** In trained adults, practice carries over from 4 × 7 to 7 × 4, but largely not to the matching division ([Rickard & Bourne 1996](https://rickardlab.ucsd.edu/pdf/Rickard-Bourne1996.pdf)). The same pattern appears in addition and subtraction: 15 − 9 helps 15 − 6 much less than itself ([follow-up study](https://link.springer.com/article/10.3758/BF03193585)). | High for facts | Treat 7 × 8 and 8 × 7 as one item. Treat 56 ÷ 7 and 56 ÷ 8 as two more. Never assume division is learned because multiplication is. |
| **Spacing helps in math, modestly.** g = 0.28 across 27 studies ([Murray et al. 2025](https://eprints.whiterose.ac.uk/id/eprint/229807)). | High | Schedule short sessions across days and bring skills back later. |
| **Relearning across days beats overdrilling in one.** One correct recall in each of three sessions gave 68% retention a week later, versus 26% for three in one session ([review](https://journals.sagepub.com/doi/full/10.1177/09637214221100484)). This was verbal material, not arithmetic, and I saw these two figures only in a search excerpt, not in the paper itself. | Medium | Stop drilling an item once it is right today. Mastery must be shown on several days. |
| **Response time is a useful scheduling signal.** The ARTS system brings back slow and missed items sooner. It beat an older adaptive method by a wide margin on geography facts. Third graders then covered tables to 12 × 12 in about two hours, beating a group given normal lessons ([Mettler et al. 2011](https://kellmanlab.psych.ucla.edu/files/mettler_massey_kellman_2011.pdf)). | Medium: the authors tested their own system, and the math control was ordinary lessons | Choose problems using speed *and* accuracy. |
| **Similar facts learned together interfere.** Children learned better when each week's facts were dissimilar, and the difference was still there 7 weeks later ([Dotan & Zviran-Ginat 2022](https://doi.org/10.1186/s41235-022-00451-0)). | Medium | Don't introduce a whole times table at once. Spread out look-alikes. |
| **Small batches suit the learner's capacity.** Children's average limit was about 4 new facts per session, and matching the batch to that limit was more efficient ([2015 study](https://doi.org/10.1177/1534508415593529)). | Medium | Start with 3 to 4 weak items at a time, then adapt. |
| **Speeded practice builds speed.** In a large randomized trial it beat non-speeded practice on arithmetic ([Fuchs et al. 2013](https://doi.org/10.1037/a0030127)). | Medium: at-risk first graders, alongside tutoring | Add time pressure, but only after accuracy is there. |
| **Strategies plus timed drills generalize better.** Both that mix and drills alone built automatic facts, but the mix did better at applying them to larger numbers ([Woodward 2006](https://doi.org/10.2307/30035554)). | Medium | This is exactly the 7 × 8 → 7 × 48 jump, so teach strategies as well as facts. |
| **Mixed practice helps in math.** The pooled effect is g = 0.34 ([Brunmair & Richter 2019](https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf)), though a year-long field study in Nigerian primary schools found no effect on end-of-year tests and little benefit for stronger students ([working paper](https://www.nber.org/papers/w31853)). | Medium | Drill a new strategy briefly on its own, then mix it in. |
| **About 75% success is a workable target.** Math Garden, a large adaptive system, aims for this using speed and accuracy together ([overview](https://pmc.ncbi.nlm.nih.gov/articles/PMC6480732)). | Low as an *optimum*: it is a design choice, not a proven best | Use "right and within target time" as success. Plain accuracy should stay much higher. |

### Smaller findings

- **Recall beats repetition for multiplication facts.** With 48 second graders, flashcard recall improved fluency more than chanting the facts, including a week later ([2023 study](https://doi.org/10.1002/acp.4141)).
- **Mixing a few new facts into many known ones** ("incremental rehearsal") helped struggling students retain more facts, but was about equal to plain drill per minute spent ([Burns et al. 2019](https://pubmed.ncbi.nlm.nih.gov/31045406/)). A later meta-analysis rates the evidence as mixed ([2026 review](https://eric.ed.gov/?id=EJ1478558), seen in a search excerpt). So the app doesn't pad sessions with easy problems.
- **Many people don't switch subtraction methods on their own.** Only a third of fourth graders switched between subtracting and counting up to suit the numbers ([2020 study](https://doi.org/10.1016/j.learninstruc.2020.101311)). This is why counting up is its own skill (S4).
- **Timed practice and anxiety:** findings are mixed. One 2024 study found timed fluency exercises didn't appear to worsen math anxiety ([Education Week](https://www.edweek.org/teaching-learning/do-timed-tasks-really-worsen-math-anxiety/2024/08), seen in a search excerpt). Keeping the clock out of Learn mode is a cautious choice.

### What we borrow from Google's Morse trainer

From its [source code](https://github.com/googlecreativelab/morse-learn):

| Morse trainer | This app |
|---|---|
| Starts with 3 letters and adds one at a time | 3 to 4 weak items at a time |
| A new letter unlocks once the newest is learned and you have 3 correct in a row | Skills unlock by prerequisite and mastery |
| Every word includes the newest letter until it is learned | Half of each Learn session goes to the focus skill |
| Picture-and-sound hints vanish once a letter is learned | Worked steps fade in four stages |
| On learned letters, help returns after 3 to 4 misses | Help returns one level at a time |
| Scores fall after mistakes, so letters can be "unlearned" | Mastery can move down |

It lacks two things this app needs: response-time tracking and review spaced across days.

### Where the evidence is thin

- I found no controlled study of adults training for Zetamac or trading-firm tests. Community score bands and "15 to 20 points in a few weeks" claims are self-reported.
- Testing yourself beats rereading in many fields, but the math-specific evidence is inconclusive (g = 0.18, not statistically reliable). It matters little here, since the target task *is* answering problems.
- No source gives an ideal new-to-review ratio. The ratios below are starting guesses.

---

## 3. What already exists

| Tool | Does well | Leaves open |
|---|---|---|
| [Zetamac](https://arithmetic.zetamac.com/) | Simple, and the standard benchmark | No diagnosis, teaching or memory of you |
| [Zetamac Tracker](https://github.com/paarth-r/zetamac-tracker) | Excellent diagnosis: think time, carry/borrow, heatmap | Tells you what to drill but doesn't train you |
| [mentalmath](https://github.com/KrishivGubba/mentalmath) | Worked steps plus weak-spot drills | Its README mentions no spacing across days or mastery gates |
| [QuantVault](https://quantvault.org/zetamac-practice.html) | Per-operation timing, percentiles, firm-test formats | Drills at the level of a whole operation |

This is from their public descriptions; I haven't used the apps.

**Conclusion:** stats and weak-spot drills are no longer distinctive. The gap is the full loop: find the cause → apply the right kind of practice → confirm it lasted days later → show it moved the sprint score.

---

## 4. The learning loop

### 4.1 Diagnose (first run, about 5 minutes)

1. **Typing calibration:** type displayed numbers for 30 seconds. This gives a personal baseline for 1, 2 and 3 digits.
2. **Placement:** about 60 problems sampled evenly across skills, not at random.
3. **Result:** a skill map and the three skills costing the most sprint time.

### 4.2 Find the cause

The same slow answer can need opposite treatments:

| Pattern | Likely cause | Treatment |
|---|---|---|
| Accurate but slow on a fact | Calculating, not recalling | Retrieval practice with a tightening time target |
| Slow on 7 × 48, fast on 7 × 4 and 7 × 8 | Combining the parts | Strategy lesson plus partial-step drills |
| Slow on 7 × 48 *and* 7 × 8 | Missing fact | Fix the fact first |
| Fast but often wrong | Rushing | Accuracy round with no clock |
| Slow only in mixed practice | Choosing or switching strategy | Mixed sets and "which method?" prompts |
| Quick first digit, slow finish | Typing or carrying late | Input practice, left-to-right work |

### 4.3 Teach, then fade the help

Each strategy gets one short screen and 3 to 5 examples, with help fading as in Google's Morse trainer:

1. Full steps: 7 × 48 = 7 × 40 + 7 × 8 = 280 + 56
2. Partly filled: 280 + __
3. First cue only: "split 48"
4. Nothing

If the learner stalls for about twice their target time, or misses, go back **one** level. A missed problem must be answered correctly before moving on, and returns a few problems later.

### 4.4 Mastery is a ladder, and it can go down

| State | Requirement |
|---|---|
| New | Not yet seen |
| Learning | Being practiced, hints available |
| Accurate | At least 90% correct without hints |
| Fluent | 4 of the last 5 correct within target time |
| Durable | Fluent again on 3 separate days |

The "4 of 5 within a time limit" rule comes from the ARTS study, which used 6.5 seconds for children. Here the target is personal:

> target time = typing time for that many digits + thinking allowance for that skill

Starting allowances: 0.8 s for facts, 1.5 s for two-digit addition and subtraction, 2.0 s for 7 × 48-type problems. They tighten as the learner improves.

---

## 5. Skill map

Skills unlock by prerequisite, but placement lets an adult skip whatever they already do well.

**Addition**
- A1 Single-digit sums
- A2 Two-digit, no carry (34 + 25)
- A3 Two-digit, with carry (47 + 38), working left to right
- A4 Near-tens shortcut (68 + 29 = 68 + 30 − 1)

**Subtraction**
- S1 Single-digit differences and teens (15 − 8)
- S2 Two-digit, no borrow
- S3 Two-digit, with borrow (83 − 47)
- S4 Count up when numbers are close (83 − 79)
- S5 From above 100 (142 − 67)

**Multiplication**
- M1 Table facts to 12 × 12
- M2 Multiples of ten (7 × 40)
- M3 Split and add (7 × 48)
- M4 Round and adjust (7 × 49 = 350 − 7)
- M5 Shortcuts: ×5 as half of ×10; ×9 as ×10 minus one; ×11; ×12 as ×10 plus ×2

**Division**
- D1 Table facts, each direction tracked separately
- D2 Two-digit answers (336 ÷ 7: take 280, leaving 56)
- D3 Shortcuts: ÷5 as double then ÷10; last-digit checks

**Input**
- I1 Number entry without looking
- I2 Typing early digits while finishing the rest

Track **individual facts** for the small sets (A1, S1, M1, D1). Track **skills** for everything else, with fresh numbers each time so the learner practices the method and not the specific problem.

---

## 6. Choosing the next problem

**Step 1: pick a category.** Starting mix for a Learn session:

- 50% current focus skill
- 30% reviews that are due
- 20% mixed problems from skills already accurate

**Step 2: within the category, pick the highest priority.** Adapted from the ARTS formula:

- Missed: high priority, after a gap of at least 3 problems
- Slow but correct: priority rises with the log of time ÷ target
- Fast and correct: low priority, with a growing gap
- Just seen: blocked

**Step 3: avoid look-alikes.** Don't introduce facts together that share digits or the same table, such as 7 × 8 and 6 × 8.

**Choosing the focus skill.** Rank by what it is worth in the sprint:

> value = how often the skill appears × seconds over target

This stops the app from perfecting a rare skill while a common one leaks time.

**Across days:** review at about 1, 3, 7, 16 and 35 days. A slow or wrong review moves the item back one step rather than to the start.

---

## 7. Modes

| Mode | Clock | Help | Purpose |
|---|---|---|---|
| **Learn** | Hidden, time recorded | Fading hints | Build accuracy and strategies |
| **Push** | Soft personal target per problem | None | Turn accurate skills into fast ones |
| **Sprint** | 120 s, Zetamac defaults | None | Measure only |

Sprint must never adapt. A fixed mix is what keeps scores comparable.

### A 12-minute daily session

1. **Warm-up, 2 min:** due reviews
2. **Focus, 5 min:** the top-value skill in Learn or Push
3. **Mix, 3 min:** focus skill blended with others
4. **Sprint, 2 min:** scored, then a one-line takeaway

Make the sprint optional on some days. The session length is a practical choice; what the research supports is spreading practice out.

---

## 8. Feedback and motivation

- **After each problem:** instant right/wrong. Show a faster method only when the answer was slow or wrong.
- **After each sprint:** one finding and one action. "Borrowing cost you 14 s more than target. Practice it for 5 minutes?"
- **Skill map:** table heatmap plus skill states, so progress shows even when the score is flat.
- **Score trend:** rolling average of the last 5 sprints, because single scores are noisy.
- **Compare with yourself only.** No leaderboard in the first version.
- **Streaks:** reward practice days per week, not unbroken chains.

---

## 9. How we'll know it works

1. **Main measure:** rolling sprint average on default settings.
2. **Lasting learning:** speed and accuracy on the first attempt after 7 or more days away.
3. **Transfer:** performance on number combinations never shown in Learn mode.
4. **A fair self-test:** pick two equally slow skills, train one for a week, and compare both. If the untrained one improves just as much, the adaptive training isn't adding anything.

For each problem, save: numbers, operation, skill, mode, hint level, time to first key, total time, every wrong entry, backspaces and timestamp. Rules can then be retuned from real data.

---

## 10. Build order

**Version 1: prove the loop**
- Typing calibration and placement
- Sprint with Zetamac defaults and a per-skill breakdown
- Learn mode: fading hints, priority scheduler, mastery states
- Skill map and daily session
- Saved in the browser, with export and import

**Version 2: sharpen it**
- Push mode with tightening targets
- Automatic cause-finding (section 4.2)
- The trained-versus-untrained self-test

**Version 3: make it convenient**
- Phone layout and sync

**Out of scope:** trading-firm test formats (decimals, fractions, missing numbers, penalty scoring).

**Leave out for now:** accounts, leaderboards, badges and AI tutoring. None of them fixes the main bottleneck.

---

## 11. Decisions

**Decided:** the app trains for Zetamac only.

| Still open | Suggested default |
|---|---|
| Just you, or other people too? | Just you, no accounts |
| Keyboard or phone? | Keyboard and number pad |
| What is your current Zetamac score? | Unknown; it sets where placement starts |

The numbers I'd expect to change after real use are the 50/30/20 mix, the thinking allowances, the review gaps and the 3-problem delay. They should live in one settings file.

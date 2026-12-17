# Quickstudy

Open **index.html** in Edge or Chrome. Everything runs locally, including the font and illustration. Keep the file in the same place and use the same browser profile. Local file storage can be specific to the file path. Private browsing, clearing site data or moving the folder can leave you without your history. Progress offers a JSON export for analysis. There is no sync or import.

## First week

1. Start with a two-minute sprint. Type the number and the next question appears. Backspace corrects a digit. Enter selects an unfinished answer. Esc abandons the set.
2. Open **Methods** for 21 interactive lessons. Worked examples animate all four operations. Use **New example** to change the numbers, or **Replay** to watch the same calculation. With reduced motion enabled, use **Play animation** for a single playback. Small sums and table facts have direct recall sets under **Train**. Each level shows a worked example, guides you through a different problem and checks three new examples. Type each response and press Enter to check. Press Enter again to continue. You can reveal a guided step or skip to the check. Only first submissions on the three independent problems count toward your latest lesson result. Lessons do not change sprint scores or review dates. See [the methods overview](METHODS.md) for selection advice and sources.
3. Pick **Start practice** for 12 problems in a single skill. From a sprint's **Problem breakdown**, choose **Practice this fact** to meet the exact fact again in your next focused set, or **Practice with new numbers** for more practice on the same skill. Use **?** for a worked solution in practice or to reveal the answer in a recall set. Only Mixed set and Sprint mix operations.
4. On later days, do the due review before refreshing the method. Use the same keyboard and similar conditions for sprints. Compare the last five scores and delayed checks over several days. A single fast set says little about retention.

## How to read the numbers

- A clean response used no hint, initial cue, incompatible prefix or deletion. A correction can be a typo. Timing includes reading and entry. The sprint score includes every problem completed before the deadline, even after corrections.
- The app looks for facts that needed corrections or took unusually long in at least two of the last ten uninterrupted sprints, more often than they went smoothly. It needs five timed examples in the family to count a slowdown. The response must take at least 1.5 times the family median and at least half a second longer. These are starting thresholds. A single typo never triggers a fact suggestion on its own.
- Up to three recurring facts join a focused set. A clean unguided practice response clears old sprint evidence. The app still schedules a next-day check, with priority for missed facts if more than five are waiting. Review results show how each targeted fact went previously. When multiple reviews are due, press Enter on the results screen to continue to the next one.
- When there are no recurring facts to practice, the suggestion uses up to five uninterrupted sprints. It ranks families with four or more examples by their count times the difference between their median time and the pooled median. This favors recurring slow problems. It cannot establish why a problem took longer or how much time you could save.
- Focused sets schedule a check tomorrow. At least 80% clean unguided focus answers on a due review lengthens the interval through 3, 7, 14 and 30 days. Weaker results shorten it one step. Up to five unresolved small facts return tomorrow. These thresholds are adjustable guesses.
- The app excludes sessions that lose window focus or visibility from trends and scheduling. It records them in history. The clock keeps running.

## Development

No build step. Run `node --test` for arithmetic, curriculum and scheduling tests. For browser tests, make `playwright-core` available to Node and run `node checks/edge.cjs`, `node checks/lessons.cjs` and `node checks/diagrams.cjs` with Microsoft Edge installed. The last check renders every multiplication and division problem at a 320px viewport and checks for clipped text. All use temporary browser profiles.

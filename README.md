# Quickstudy

[Open Quickstudy](https://hy-spark.github.io/arithmetic-trainer/) in Edge or Chrome. The site saves your progress in the current browser profile. Private browsing or clearing site data can leave you without your history. **Progress** offers a JSON export for analysis. There is no sync or import.

To use Quickstudy offline, open **index.html** from the project folder. Everything runs locally, including the font and illustration. The local file keeps a separate history from the hosted site. Use the same browser profile and keep the folder in place because storage can depend on the file path.

Quickstudy saves from one tab at a time. Other tabs show **Quickstudy is open in another tab** until you choose **Use here** or close the active tab. The active tab keeps an unfinished set and refuses to hand over until you finish or end it. A tab opened before this change can't take part, so close old Quickstudy tabs after an update. If the browser runs out of storage, a banner offers an export and the app tries again on each save. Nothing is deleted to make room.

## Learning path

**Train** opens at your first unfinished step. **Path** shows all 13 skills across foundations, addition and subtraction, multiplication, and division. Select a skill name to start practice immediately. Each method has its own worked example and practice set. Choose a method to learn it or practice just that method. Use the back arrow or Esc to return to your place. You can work ahead. The path uses saved lesson checks and focused sets, including existing results where available.

- Pass each lesson with three correct first answers. On a first visit, work through the guided example before the check. On a replay, you can retry just the check. Small sums, table products and table quotients go straight to recall practice.
- Complete the skill with a focused set. Get 7 of 10 unguided problems clean, or 9 of 12 in recall practice. Use at most one hint on counted questions. A qualifying review can also earn practice credit.
- Confirm the skill on a later day with 10 of 12 clean in a review, using at most one hint. This separate milestone records a successful delayed check. You can keep moving through the path while reviews are pending.
- Replays keep your best check and earned milestones. Due dates still adjust after a weaker set. These thresholds are training targets. Measure speed in sprints.

## First week

1. Follow the next step on **Train**. Try a two-minute sprint whenever you want to benchmark speed. Type the number and the next question appears. Backspace corrects a digit. Enter selects an unfinished answer. Esc abandons the set.
2. Open **Methods** for 19 interactive lessons. Worked examples play one step at a time. Use **Next step** or the right arrow key to continue and the circular arrow to repeat that step. Reduced motion keeps the same sequence with discrete transitions. In guided practice, **Show this step** plays the part you are working on. Type your answer or advance directly after seeing it. Small sums and table facts have direct recall sets under **Train**. Each level shows a worked example, guides you through a different problem and checks three new examples. Type each response and press Enter to check. Press Enter again to continue. You can skip to the check when revisiting a lesson. Only first submissions on the three independent problems count toward your latest lesson result. Lessons do not change sprint scores or review dates. See [the methods overview](METHODS.md) for selection advice and sources.
3. Pick **Start practice** for 12 problems in a single skill. From a sprint's **Problem breakdown**, choose **Practice this fact** to meet the exact fact again in your next focused set, or **Practice with new numbers** for more practice on the same skill. Choose **12 more like this** after a lesson to practice that exact method. In focused and mixed practice, six seconds without typing starts the worked solution. Under **Progress**, choose 3, 6, 10 or 15 seconds or turn it off. Press **?** to start immediately. Recall sets reveal the fact directly. Automatic and manual help both count as hints. Reviews use manual hints only. Only Mixed set and Sprint mix operations.
4. On later days, do the due review before refreshing the method. Use the same keyboard and similar conditions for sprints. Compare the last five scores and delayed checks over several days. A single fast set says little about retention.

## How to read the numbers

- A clean response used no hint, initial cue, incompatible prefix or deletion. A correction can be a typo. Timing includes reading and entry. The sprint score includes every problem completed before the deadline, even after corrections.
- The app looks for facts that needed corrections or took unusually long in at least two of the last ten uninterrupted sprints, more often than they went smoothly. It needs five timed examples in the family to count a slowdown. The response must take at least 1.5 times the family median and at least half a second longer. These are starting thresholds. A single typo never triggers a fact suggestion on its own.
- Up to three recurring facts join a focused set. A clean unguided practice response clears old sprint evidence. The app still schedules a next-day check, with priority for missed facts if more than five are waiting. Review results show how each targeted fact went previously. When multiple reviews are due, press Enter on the results screen to continue to the next one.
- When there are no recurring facts to practice, the suggestion uses up to five uninterrupted sprints. It ranks families with four or more examples by their count times the difference between their median time and the pooled median. This favors recurring slow problems. It cannot establish why a problem took longer or how much time you could save.
- Focused sets schedule a check tomorrow. At least 80% clean unguided focus answers on a due review lengthens the interval through 3, 7, 14 and 30 days. Weaker results shorten it one step. Up to five unresolved small facts return tomorrow. These thresholds are adjustable guesses.
- The app excludes sessions that lose window focus or visibility from trends and scheduling. It records them in history. The clock keeps running.

## Development

No build step. Install Node.js 26 and Microsoft Edge, then run these commands from the project folder.

```sh
npm ci
npm test
npm run check
```

`npm test` covers arithmetic, curriculum, scheduling and the saved format. `npm run check` runs the browser checks one at a time with temporary Edge profiles and stops at the first failure.

`checks/timing.cjs` verifies where each lesson step stops, including paused frames and reduced motion. `checks/motion.cjs` samples frames for overlapping digits. `checks/diagrams.cjs` checks every larger multiplication and division problem for clipping at a 320px viewport.

Progress lives in one `localStorage` record, `quickstudy.1`. `store.js` holds its format version and the list of migrations. Data without a version is version 1. Data from a newer version is shown but never written back. `tabs.js` elects the tab that writes with the Web Locks API and falls back to a BroadcastChannel where locks are missing. `checks/state.cjs` covers both on file:// and https, plus focus, full storage and versions.

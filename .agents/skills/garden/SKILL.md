---
name: garden
description: Finds the problems that occur again in many pull requests, turns each one into a check, a script, a rule, or a skill, and corrects old notes. Use it for an issue with the title "garden", or when a person corrects the same thing a second time.
---

# Find what occurs again, and stop it

One Builder sees only its own session. You read many, and only you write their lessons into the shared notes.

1. Read the last 10 to 20 pull requests: `.forge/bin/gh pr list --state merged --limit 20 --json number,title,body,comments`. Read "Friction", the reviews, and the rejected findings.
2. Read the red runs: `.forge/bin/gh run list --status failure --limit 30`.
3. Put the problems into groups by their cause. A group counts when it has two cases or more. Give the pull requests of each case. A way that worked and that was not obvious needs only one case: write it where the next session looks for it.
4. For the largest groups, select the first solution that works:
   1. Make it impossible: a type, one owner for a value, or the removal of the old way.
   2. A lint rule or a test. Its message says what to do.
   3. A script.
   4. One line in `AGENTS.md`.
   5. A skill, through `add-skill`.
5. Make one pull request for each solution, at most three together with the one of step 6. Show that a new check fails on a real past case.
6. Correct the old notes: `AGENTS.md`, `docs/`, and the skills of this project. Compare the lines that these pull requests, issues, and red runs touch with what really happened. In one pull request, correct or remove each line that is false or old, and give the proof. Do not check everything: start with what changes often and what many sessions read.
7. Then remove something: a rule that a check now enforces, or a skill of this project whose problem a check or a script now prevents. The skills of the kit stay: `kit-check` refuses their removal.
8. Write the groups that you did not solve into one issue, so that the next gardener can count them.

"No group has two cases, and no note is false" is a correct result.

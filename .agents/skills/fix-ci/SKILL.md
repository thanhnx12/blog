---
name: fix-ci
description: Finds and repairs the cause of a red CI run. Use it when the gate ci of a pull request is red, or when an issue says that main is red.
---

# Repair a red CI run

1. `.forge/bin/pr status <number>` shows `failure at <step>`? Then the checks run in local mode. The log is on the machine that ran `pr check`, in `~/.local/state/forge-pr-check/`, and its name has the number of the pull request. With no log, go to step 3: merge `origin/main` into your branch first, because the check does so.
   Else find the run and its failed step: `.forge/bin/gh run list --branch <branch> --limit 5`, then `.forge/bin/gh run view <id> --log-failed`.
   Is the failed step `check-secrets`? Stop here, and do the section "A secret in a commit" of `.forge/WORKFLOW.md`. The commit is on GitHub already, so a real key needs a person first. A new commit on the same branch cannot make this step green.
   `gate`, and a job that only collects results, show no cause: read the other failed jobs.
2. Name the first error, not the last one.
3. Reproduce it here with the same command, or with the one test that failed. The failed step shows its command. For all tests of a pull request, the command is `scripts/check --changed origin/main`. For a red `main`, claim the issue "main is red" (in local mode, write it first if there is none), as `.forge/WORKFLOW.md` says. The command is `scripts/check` with no option, because `--changed` selects nothing there.
4. If it fails here, find the root cause and repair it.
5. If it passes here, find the difference: the number of processors, the time zone, the network, a file that is not in git, or the order of the tests. Make the test independent of it.
6. To see if a test is flaky, run it 10 times here. One pass after a new start is not a repair.
   In local mode, the fault can also be a machine with too much work. If you find no fault, change nothing. Give your proof in a comment, and do step 7 with no new commit: `pr ready` then asks for a new `pr check`.
7. Commit. Run `/code-review` one time on the new commits, only if the repair changed much. Then ask for the review:
   - For a pull request, use the last two steps of the skill `address-review`: `pr body`, then `pr ready`.
   - For a red `main`, use the skill `open-pr`. Write `Closes #<number>` of the issue "main is red" into "Why".

Do not add a retry, a sleep, or a longer time limit, and do not skip a test, without the agreement of the person who gave the work.

If the failure is not from your change, look at `main`: `.forge/bin/gh run list --branch main --limit 3`, or in local mode run `scripts/check` on `origin/main`. If `main` is red, repair `main` in its own pull request first.

If this type of failure occurred before, write it into "Friction".

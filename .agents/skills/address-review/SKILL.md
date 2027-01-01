---
name: address-review
description: Answers a review of your pull request, repairs the faults, and asks for the next review. Use it when the gate agent-review of `.forge/bin/pr status` shows failure. The label waiting-on-author alone is not enough, because `pr status` names the correct skill.
---

# Answer a review

1. Read all comments: `.forge/bin/gh pr view <number> --comments`. Also read the comments on lines: `.forge/bin/gh api --paginate repos/{owner}/{repo}/pulls/<number>/comments`.
2. Reproduce each fault before you change code.
3. For each fault, do one of these:
   - Repair its root cause. Look for the same fault in other places.
   - Reject it with proof: a command and its output. "I do not agree" is not proof.
4. If a fault can occur again, add the lint rule or the test that finds it. See it fail on the old code.
5. Commit. Run `/code-review` on the new commits only if the repairs changed much, and only one time. Name a rare case in "Rejected", and stop. If you rejected each fault, there is no new commit: go to step 6.
6. Write one comment that answers each fault, with the commit of its repair: `.forge/bin/gh pr comment <number> --body-file <file>`.
7. Get the description with `.forge/bin/pr body <number> > <file>`. Put the file out of the repository. Correct "Evidence", "Self-review", and "Friction". "Commit" is the new last commit.
8. Run `.forge/bin/pr ready <number> --body-file <file>`, then do step 7 of the skill `open-pr`. With no new commit, `pr ready` asks the Reviewer for a new verdict on the same commit.

Run `pr ready` one time for each round, after all repairs. After three rounds on the same fault, stop. Write what you tried, and ask the person who gave the work: the issue or the design is possibly wrong.

---
name: open-pr
description: Opens a pull request for completed work, with a self-review and evidence. Use it when the code of an issue is complete and in a commit, before anyone else reviews it. Do not use it to answer a review, because address-review does that.
---

# Open a pull request

1. Put `main` into your branch if it moved: `git fetch origin && git merge origin/main`. Repair each conflict.
2. Read the full diff: `git diff origin/main...HEAD`. Remove each line that the issue does not need.
3. Run each command of "Done when" yourself, and keep its real output. For a screen, use the product, take a picture, and look at it. No command puts a picture into a description. Write what the picture shows, and the command that makes it again.
4. Run `/code-review` on the diff one time. Repair each correct finding, and commit. Run it a second time only if the repairs changed much, and only on the new commits. There is no third run. Write each finding that you reject into "Rejected", with the reason. A rare case is a sufficient reason: name it there, and stop.
5. Copy `.github/pull_request_template.md` to a file out of the repository. Fill each section. If the issue is on GitHub, "Why" has the line `Closes #<number>`. "Commit" is the output of `git rev-parse HEAD`, after your last commit.
6. Run `.forge/bin/pr open --title "<what changes for the user>" --body-file <file>`. It runs the fast checks, pushes the branch, and sets the label.
7. Run `.forge/bin/pr status <number>`. If "Next" says `CI: pr wait`, run `.forge/bin/pr wait <number>`. If CI is red, use the skill `fix-ci`. If "Next" names the Reviewer, your work is complete. In local mode this is so immediately: do not run `pr check` yourself.

Write in "Friction" what cost time: a wrong command in the docs, a fault that you repaired two times, or steps that you did by hand again and again. Also write a way that worked and that was not obvious. "None" is a correct answer.

Your work on this issue ends when "Next" names the Reviewer. A different session does the review.

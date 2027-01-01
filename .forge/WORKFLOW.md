# How a change moves

This file is a copy from the repository `forge`. Do not change it here. The rules of this project are in `AGENTS.md`. If the two do not agree, `AGENTS.md` is correct.

You need only this repository and your issue. The pull request holds the state of the work. When you do not know what to do next, run:

```
.forge/bin/pr status <number>
```

It shows each gate, and it names the next step and its skill.

Use `.forge/bin/gh` in place of `gh`. It takes the correct account and repository of this project.

## The steps

| Step | Who | What |
|---|---|---|
| 1. Issue | Planner | Write it from `.forge/issue.md`. Use the skill `add-skill` for the section "Skills". |
| 2. Code | Builder | Claim the issue first, see below. Work on its branch. Run `scripts/check --fast` before each commit. |
| 3. Self-review | Builder | Run `/code-review` one time. Repair what is correct. Run it a second time only if the repairs changed much. Name rare cases in "Rejected", and stop. |
| 4. Pull request | Builder | Use the skill `open-pr`. |
| 5. CI | GitHub | It starts on each push. If it is red, use the skill `fix-ci`. In local mode, step 6 does it, see "Where the checks run". |
| 6. Review | Reviewer | A different session. Use the skill `review-pr`. |
| 7. Repair | Builder | Use the skill `address-review`. Then go to step 5. |
| 8. Merge | Reviewer | After a PASS: `.forge/bin/pr merge <number>`. If the person who gave the work keeps the merge, stop and tell them. |
| 9. After the merge | GitHub | The full check runs on `main`. If it fails, GitHub opens the issue "main is red". In local mode nothing does this: the person or the session that finds a red `main` writes this issue first, with the command and its output. Repair `main` before new work, with the skill `fix-ci`. |
| 10. Release | The person who gave the work decides | See "Release" below. |

## Where the checks run

`.forge/project.json` says it. With no `"checks"`, or with `"checks": "github"`, they run on GitHub. With `"checks": "local"`, they run on the machine of the person or the agent who starts them. This is the local mode. The kit then has no workflow for GitHub, and nothing starts there on a push, a pull request, a comment, or a tag.

In local mode, the Reviewer or the person who gave the work runs `.forge/bin/pr check <number>`, and not the Builder. It can take up to 90 minutes, so an agent runs it in the background. It does this:

1. It merges the last commit of the pull request with the `main` of now, in a clean temporary checkout. A file of your folder that is not in a commit has no influence.
2. It looks at the description, and runs `kit-check`, `check-secrets`, and `scripts/check --changed <main>`. Only one `pr check` runs on a machine at a time.
3. It writes the result to the commit, as the status `forge/local-checks`. It prints the path of the log, which stays on this machine.

A signal or a closed terminal ends the check with no result, and the gate stays red. Do not use `kill -9`: the tests then go on, the status says `running` for up to 100 minutes, and the temporary folder `pr-check-...` stays. The next `pr check` waits until these tests end. To go on earlier, stop the old `scripts/check` and its containers, if they are yours. Then run `pr check` again.

The gate `ci` reads this status. It is green only for the last commit, and only while `main` is the commit that the check used. When `main` moved, run `pr check` again. The review stays valid. Thus check directly before the merge, and merge one pull request after the other. The changed files do not matter for this rule: two changes in different files can break each other.

After the merge, `pr merge` compares `main` with the tree that `pr check` tested. If it finds no proof that they are equal, it says so and gives exit code 1. The pull request is merged then: do what the message says before the next merge. This replaces the run on `main`, but not fully: `--changed` runs only the tests that the change needs. Nothing runs all tests before a release.

**What a local check does not prove.** Each agent uses the same login of GitHub. So a session that builds can also write a false status, and GitHub does not show the difference. `pr check` refuses a session that the description names as a Builder. This stops a mistake, and not a lie. The status names only the tool, and no person confirmed it. The checks run the code of the pull request with the rights of your user on this machine: `pr check` hides the variables of GitHub from it, but not your files and logins. It refuses a branch of a different repository.

A person changes the mode: write `"checks"` into `.forge/project.json`, then run `tools/kit-sync update <folder>` in `forge`. It removes the workflows of the kit, or brings them back. `pr merge` needs `--kit-checked` for this change. A workflow of the project itself, other than `checks.yml`, stays: look at what starts it. After the merge, the Builder of each open pull request merges `main` into its branch, because the branch still has the old mode.

## Claim an issue

Two Builders must not do the same issue. The branch `issue-<id>` on GitHub is the claim, for example `issue-FRG-12` or `issue-7`. GitHub makes it only one time.

1. Run `git branch --list issue-<id> 'issue-<id>-*'`. If it prints a branch with a `+`, a session in a different worktree has the issue: stop. If it prints one with no `+`, an earlier session in this folder claimed the issue: switch to the one with the highest number, and go on. Is its pull request merged already? Then claim the next number, for example `issue-<id>-2`: run `git fetch origin`, the `api` command below, and step 4, with the new name. A branch `origin/issue-<id>` is the claim of a different session.
2. If it prints nothing, run `git ls-remote origin 'refs/heads/issue-<id>-*'`. If this prints a branch, do step 3. If not, run `git fetch origin`, and then:

```
.forge/bin/gh api repos/{owner}/{repo}/git/refs -f ref=refs/heads/issue-<id> -f sha=$(git rev-parse origin/main)
```

3. Such a branch, or "Reference already exists", means that a different session has the issue. Stop, and tell the person who gave the work. Do not take a different branch name.
4. If the command passes, run `git switch --no-track -c issue-<id> origin/main`.

Only the session that has the claim can take a next number, `issue-<id>-2` or `issue-<id>-3`: for one more pull request of the same issue, or for "A secret in a commit". It claims this name too.

`pr merge` removes the branch on GitHub. The person who gave the work removes a claim that nobody uses, and an old branch with a secret.

## The files of an issue

The section "Files" of the issue names what the change touches. Two issues that name the same file do not run at the same time. The issue "main is red" has no sections: it is done when `scripts/check` passes on `main`, and step 8 of the table says who merges. If the work needs a different file, change it, and give the reason in "Changes" of the pull request.

One strong Builder does one issue. More Builders help only when the "Files" of their issues do not overlap. Look first for what all of them wait for: CI, one machine, or the person who merges. In a session, use subagents only for parts that do not depend on each other.

## "Not possible"

Before you say that something is not possible, or stop because of it:

1. Try two ways that are really different.
2. Write an issue on GitHub from `.forge/issue.md`, with the title `not possible: <what>`. "Context" has the full need, because the next session possibly cannot read your issue. For each way, give the command and its real output, or the sentence of the official documentation with its version. "Done when" is: "A way works, or a different session repeated each proof and found no third way."
3. Stop, and name the issue. The person who gave the work gives it to a different session. If that session finds a way, it opens a pull request. If it agrees, it writes its own commands and their output into a comment on the issue, and stops.

Until that session agrees, say "I found no way", and not "it is not possible".

## The gates

`pr merge` is the only way into `main`. It refuses when one gate is red. All gates are about the **last commit**. A new commit makes the old review and the old CI run invalid.

- **self-review:** the description is complete, and it names the last commit.
- **ci:** the job `gate` is green, or in local mode the status of `pr check`. It also looks for a secret in each commit, and for a changed file of the kit. `pr open` and `pr ready` look for both before the push.
- **agent-review:** a session that is not the Builder gave PASS.
- **conflicts:** the branch has no conflict with `main`. With a conflict, no CI starts.

`pr merge` also refuses in three cases that `pr status` does not show:

- The pull request changes a file in `.forge/` other than `project.json`, or a file that `.forge/kit.lock` names. The person who gave the work runs `tools/kit-sync check <folder>` in `forge`, with the folder at the last commit. Only after exit code 0, this person merges, with `.forge/bin/pr merge <number> --kit-checked <full commit id>`.
- `.forge/bin/pr` of your folder is not the one of `main`. Run `git restore .forge/bin/pr` if you changed it there. Then run `git fetch origin && git switch --detach origin/main`, and merge from there. Only when the pull request changes this file, the checked file of its last commit is correct too.
- Your folder and `main` do not agree where the checks run.

These gates stop mistakes, and not a session that wants to go around them, for example with a different session id or a changed tool.

GitHub does not enforce these gates in a private repository with a free plan. Thus do not merge with `gh pr merge`, with the web page, or with a push to `main`.

The label says whose turn it is: `waiting-on-review` or `waiting-on-author`. The tool sets it. A person can also write the comment `/review ready` or `/review author`, but not in local mode.

## How many checks

A change gets CI and one Reviewer that did not build it. That is sufficient for a text or a simple removal too: add no extra round, no second run of all tests, and no extra plan.

A second check is only for a change where a fault would be silent, or where nobody could undo it:

- a secret, a login, or a permission;
- a gate or a check that judges other work: `.github/`, `.forge/`, `scripts/check` and the scripts that select its tests, or a hook;
- something that becomes public, a loss of data, or money.

A pull request that only copies a new version of the kit needs no second check: `forge` reviewed these files. The Reviewer sees that the diff has only `.forge/kit.lock` and files that its old or new version names, and writes "copy of the kit" into its review. Before the merge, the person who gave the work compares the files with `forge`, as "The gates" says.

The second check is a review by one more session, and it uses a different method. The tool counts only one verdict. Thus the first Reviewer writes its result as a comment, gives no PASS, and stops. The person who gave the work starts the second Reviewer, which gives the verdict. The skill `review-pr` has the details.

## One command for the checks

`scripts/check` belongs to the project. CI and agents use the same command.

`.github/workflows/checks.yml` also belongs to the project. It says how GitHub divides the checks between jobs. Local mode does not use it. `ci.yml`, `main.yml`, and `release.yml` call it, and they are green only when it is green. A job that is cancelled or skipped by a failure must make it red.

- `scripts/check --fast`: less than one or two minutes.
- `scripts/check --changed <commit>`: the fast checks, and the tests that the changed files need. It compares `<commit>` with the working folder: files that are changed or new, but not in a commit, also count. A file that the script does not know starts all tests.
- `scripts/check`: all tests.

Exit code 0 means that each test that was necessary ran and passed. A test that did not run must give a different exit code, because `pr check` sees only the exit code. `pr check` also refuses a `scripts/check` that prints nothing.

## Release

Only a person decides that there is a release. Then an agent makes the tag on a commit of `main` with a green full check:

```
.forge/bin/gh api repos/{owner}/{repo}/git/refs -f ref=refs/tags/v<version> -f sha=<full commit id>
```

GitHub runs all checks on the tag and makes a draft. In local mode, nothing does this. So before the tag, run all checks on this commit in a clean checkout:

```
git fetch origin && git worktree add --detach <new folder> <full commit id> && (cd <new folder> && scripts/check)
```

Only after exit code 0, make the tag with the command above, and then the draft:

```
.forge/bin/gh release create v<version> --draft --verify-tag --generate-notes
```

In the two modes, a person publishes the first release. An agent publishes a later one only when `AGENTS.md` permits it: `.forge/bin/gh release edit v<version> --draft=false`.

## Decisions

Decide yourself when a later commit can undo the result. Write the reason into the pull request. Ask the person who gave the work before you:

- spend money, make an account, or accept terms;
- publish, send, or delete something that cannot come back;
- change a "Done when" line, or remove a test from `main`.

## What a session learned

Write it into "Friction" of the pull request: what cost time, and also a way that worked and that was not obvious. Do not add a lesson to `AGENTS.md`, `docs/`, or a skill yourself. Only the session of the issue "garden" does this, because many writers lose facts. But if your change makes a line there false, correct that line in the same pull request.

When a problem occurs the second time, the gardener makes it impossible. It uses the first of these that works:

1. a type, a lint rule, or a test;
2. a script;
3. one line in `AGENTS.md`;
4. a skill, only when the work has many steps and needs judgment.

Before a Planner writes new issues, it looks for the date of the last issue "garden", and it counts the merged pull requests after it:

```
.forge/bin/gh pr list --state merged --search "merged:>=<date>" --limit 100 --json number --jq length
```

If the number is 10 or more, the Planner first writes an issue with the title "garden". If there was no such issue, count from the first pull request.

Do not install a public skill during a different task. Use the skill `add-skill` in an issue of its own.

## Where a file goes

| The content | The place |
|---|---|
| A rule or a fact of this project | `AGENTS.md`, or `docs/` when it is long |
| A decision that is hard to change | `docs/decisions/` |
| A skill of this project | `.agents/skills/` |
| A change of this workflow or of a copied skill | An issue for `forge`, see below |
| A secret | Never in the repository, a description, or a comment, see below |

## A secret in a commit

`pr open` and `pr ready` look for a secret in each commit of the branch, in its name, in the title, and in the description. `.forge/bin/gh` looks in its arguments and in the text files of a comment, an issue, and an `api` call. It refuses a text from standard input, and `-F` in a group of short options: write `-c -F <file>`, not `-cF <file>`. It refuses `gist` and `pr create --template`, and it does not read a file of `release upload`. They refuse before anything goes to GitHub. A new commit that removes the secret is not enough, because the old commit still has it.

**A real key is on GitHub already?** Stop, and tell the person who gave the work immediately. They make the key invalid. Only then do the steps.

Bring your change to a new branch, without the old commits:

1. Commit all your files, then `git fetch origin`. If your branch is on GitHub, also run `git merge origin/<your branch>`: a different session can have a commit there.
2. `git switch --no-track -c <new branch> origin/main`, then `git merge --squash <your old branch>`. Solve a conflict in the usual way.
3. Remove the secret, or change a false key so that it does not have the form of a key. Look at `git diff HEAD`: it is your full change without the secret. Then `git add` the files, and commit with a new message: Git proposes the old messages, and the secret can be there.
4. Do the self-review and the pull request (steps 3 and 4 of the table) with the new branch. If the old branch has a pull request, close it, and name the new one in a comment there. A session that worked on the old branch does not review the new one.

Do not push the old branch again. Do not use `git reset` for this: it can remove the work of other people.

The check finds only known forms of keys. It is no proof that there is no secret.

## An issue for `forge`

You possibly have no access to the repository `forge`, and you do not need it. Write the issue in this project, with a title that starts with `kit:`

```
.forge/bin/gh issue create --title "kit: <what goes wrong>" --body-file <file>
```

Give the file, the line, what goes wrong, and what must be true after the repair. The person who updates the kit reads these issues first. Do not change the copied file here.

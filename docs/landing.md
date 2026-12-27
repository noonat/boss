# Landing

Landing brings a workspace's approved changes to their target. This is where
Boss changes branches that other people use. The document covers how a
repository lands, what an approval is, the landing command, pull requests, and
work based on other work. The overview gives the model, in
[Approval](overview.md#approval) and [The path of a
workspace](overview.md#the-path-of-a-workspace).

## How a repository lands

### LAND-1. A repository lands by a merge or by a pull request

**Requirement.** The `land` object of a repository in the list (REPO-1) has two
keys:

| Key | Meaning |
| --- | --- |
| `method` | `pull_request`, or `merge`. The default is `pull_request`. |
| `target` | The branch to land on. The default is the remote's default branch (REPO-8). |

With `merge`, Boss rebases the workspace branch onto the target and pushes it
there, so the target gains the workspace's commits in a line, with no merge
commit. With `pull_request`, Boss pushes the workspace branch and opens a draft
pull request into the target. This needs a repository on GitHub and the `gh`
command. Boss checks for GitHub when it adds the repository to a workspace, so
that the problem is not found at the end of the work.

A workspace whose target is its project's branch (HOME-5) always lands on it
with `merge`. One whose target was chosen with `--target` uses the repository's
method. A plan repository has no `method`, because its changes are pushed
(HOME-4).

The method and the target are copied to the workspace's record when it is
created. A later change of the setting affects new workspaces only.

**Reason.** A user who works alone wants approved work on the default branch at
once. A team wants its own review and checks first. `pull_request` is the
default because it changes no shared branch, so a wrong setting does no harm.

The pull request is a draft so that nobody is asked to review it before the user
has looked at it on GitHub.

A project branch exists to collect work for one pull request at the end. A pull
request for each part would ask for the review twice.

**Acceptance.**
- With no `land` object, landing opens a draft pull request, and its target is
  the default branch.
- With `merge`, the target's history after a landing is a line.
- `merge` onto a branch that the remote protects fails with the remote's
  message, and the workspace branch is as it was.
- For a repository that is not on GitHub, creating a workspace is refused until
  its method is `merge`, and the error says so.

**Rejected.**
- **A merge commit for each workspace.** It keeps the commits of one piece of
  work together, and makes the history harder to read. A user who wants one can
  use a pull request.
- **Squashing the commits.** The user sees the commit messages before approving,
  and a squash would publish a different one.

## Approval

### LAND-2. An approval is checked against the changes at the moment of landing

**Requirement.** For each code repository with changes, Boss takes the starting
commit (WORK-4) and the branch's latest commit. The changes are approved when
either of these holds:

1. `eyeball check --base <starting commit> <latest commit>`, run in the
   worktree, exits 0.
2. The workspace's record holds a session approval with the same starting
   commit, whose files are the same as the latest commit's.

`boss workspace approve <ID>` writes a session approval for every code
repository with changes, with the time and both commits. The ID comes from `boss
workspace land --check` (LAND-3), and stands for exactly what that command
printed. When anything it covers has changed since, the approve command refuses,
and the agent has to show the user the new version. It also refuses while a
worktree has uncommitted files.

`boss install` adds rules to Claude Code's settings that make it ask the user
before `boss workspace approve` runs (INST-5). The agent's instructions say to
run it only when the user has agreed to land the changes.

**Reason.** Checking at the moment of landing, and not when the approval is
given, is what makes a later change void it. Nothing has to watch the branch.

The ID prevents an approval of something the user has not seen. Without it, a
commit made between the check and the approve command would be approved too.

The second rule compares files and not commit IDs, so an agent can correct a
commit message after the approval. The starting commit has to be the same,
because it decides which changes the user was shown.

Boss cannot prove that the user agreed. Ratchet has the same limit for acks and
gives the reasons for accepting it in its overview, under "The ack channel".

**Acceptance.**
- After a review of the exact changes is approved, landing goes ahead with no
  session approval.
- One more commit after either kind of approval stops the landing, and the
  message names the repository.
- Amending only a commit message keeps the approval.
- With a commit made after `--check`, approving the ID it printed is refused.
- A review of `api` does not approve changes in `web`.

## The landing command

### LAND-3. `--check` shows what would land, and changes nothing

**Requirement.** `boss workspace land --check` prints, for each repository with
changes:

- its method, its target, its starting commit, and whether the target has moved
- each commit that would be published, with its whole message
- the number of files and lines changed
- for a pull request, its title and description, and whether it would be opened
  or updated
- whether the changes are approved, and by which review or when in the session.

It then prints everything that would stop the landing, not only the first thing,
and an ID for the approve command (LAND-2). It fetches, so that the answer is
current. It exits 0 when a landing could start or only the approval is missing
(CMD-6).

The agent shows this to the user when it asks for approval.

**Reason.** Commit messages and the text of a pull request are published, and
they are not files, so a review does not show them. Before this, the user has no
place to see them.

Printing every problem at once saves an agent from fixing one, running the
command again, and finding the next.

**Acceptance.**
- With an uncommitted file in one repository and a missing approval in another,
  the output names both.
- No branch, file or record is different after the command.
- The title and description it prints are the ones the pull request gets when
  the landing follows with the same flags.

### LAND-4. Landing starts only when the work is finished and approved

**Requirement.** One command at a time can change a workspace
([state-and-locks.md](state-and-locks.md)), and a landing is one command from
start to end. `boss workspace land` refuses before it changes anything when:

- a worktree has uncommitted files, or an unfinished merge, rebase or
  cherry-pick
- a worktree is not on the workspace branch
- the workspace's plan is not ready to land (Ratchet's ORD-6), or a run is
  working on it (Ratchet's CON-8)
- a code repository's changes are not approved (LAND-2)
- the workspace is based on work that has not landed (LAND-9)
- the workspace is an assistant's (ASST-2).

The plan is the one the workspace was created with (HOME-3), which is in the
record. For a workspace created without one, `--plan <path>` names it, and
`--no-plan` says that there is none. With `--no-plan`, landing runs no gates,
and says so. When the workspace has a project and neither flag is given, Boss
refuses and prints both.

**Reason.** A plan that is ready to land has closed every step before landing,
so its gates passed and the user gave its acks. Landing earlier would publish
work that its own plan calls unfinished.

A project often holds several plans, and Boss cannot tell which one the changes
belong to. Choosing one could check the wrong plan and pass.

**Acceptance.**
- A plan with one open step before landing stops the landing, and the message
  names the step.
- A plan whose only open steps are after landing does not.
- In a workspace with a project and no recorded plan, landing without a flag is
  refused.

### LAND-5. Every repository is checked, rebased and tested before any is published

**Requirement.** Landing does these for all repositories before it starts the
next:

1. Checks everything in LAND-4, and writes each branch's approved commit to the
   record.
2. Fetches the targets. For each repository that step 3 will rebase, if a file
   that the approval covers differs between the starting commit and the target,
   it stops. The message names the file, and gives the git command that rebases
   the branch, for the agent to run before it asks for a new approval.
3. Moves each code repository's own commits onto its target (`git rebase
   --no-update-refs --onto <target> <starting commit>`), unless LAND-7 says to
   leave it. The plan repository's commits are rebased onto its target too.
4. Does what `ratchet plan verify` does for the plan (Ratchet's GATE-14),
   through Ratchet's library. That runs the gates of every closed step again,
   except those whose earlier pass still holds.
5. Checks that no worktree has changed since step 3.
6. Publishes the repositories one after another: the code repositories in the
   order they were added to the workspace, and the plan repository last.

This happens in the workspace's own worktrees. When any step fails or is
cancelled, Boss puts each branch that is not published back at its approved
commit with `git reset --keep`. It does this only when the branch is still at
the commit Boss moved it to (LOCK-7), so a commit made since stays. Git refuses
this when someone has edited a file that the rebase changed. Boss then leaves
that worktree as it is and names the file. After it is dealt with, `boss
workspace land --undo` puts the branch back. The same command does it after a
landing that was killed, and until then a new landing and a sync are refused.

A rebase that stops on a conflict is aborted. The message says that the agent
can rebase and resolve it, and that the result needs a new approval.

**Reason.** The approval covers the files the user saw, and the target may have
moved since. Step 2 finds the case where an approved file would have new
content. Step 4 finds the case where the approved files are the same and no
longer work with the rest.

`--onto` with the starting commit moves only the workspace's own commits. In a
test with git 2.56.1, a workspace was based on another one that was then
squash-merged. A plain `git rebase` onto the target stopped on a conflict,
because it tried to apply the base's old commits too. With `--onto`, it moved
the one commit that was the workspace's own.

The plan repository is rebased with the others because its commits can conflict
as well, and by step 6 the code is already published.

The gates run in the workspace because its packages are already installed there.
In return, the agent must not edit files during a landing, and step 5 detects it
when one does.

Plans are published last so that, after a failure, the shared copy of the plan
does not say more than the target holds.

**Acceptance.**
- When the target changed an approved file, nothing is pushed, and the message
  names the file.
- When a gate fails after the rebase, no repository is published, and every
  branch is at its approved commit.
- With two repositories, a gate that uses both runs on both rebased worktrees.
- When the target has not moved and every pass still holds, no gate runs.
- A file saved during the gates stops the landing before anything is published,
  and the file is still there.
- After `kill -9` during the gates, `boss workspace land --undo` puts every
  branch at its approved commit, and the approval holds.

**Rejected.** Landing in a separate scratch worktree. The agent could keep
working, and every landing would have to install the packages again.

### LAND-6. Publishing pushes the commit that was tested, and never overwrites

**Requirement.** Boss pushes the exact commit that the gates ran on, by its ID.
A push to a target is never forced. When it is refused because the target moved
again, Boss puts the unpublished branches back and starts again from step 2 of
LAND-5, up to three times in all.

Before each push, Boss records the commit it will push, and after it the target
and the time. When a landing was killed between the two, `boss workspace land
--undo` and the next landing ask the remote whether the commit arrived. When a
later repository fails, the ones already published stay. The output says which
landed, which did not, and why. The exit code is not zero. Running it again
skips a repository whose recorded commit is still the branch's latest one and,
with the pull request method, whose pull request exists. When the push worked
and opening the pull request failed, it only opens the pull request.

**Reason.** Between the gates and the push, another workspace can land. Git
refuses the push because it is not a fast-forward, and the gates then have to
run on the new combination. Three attempts are a judgment. On a target that
moves faster than the gates run, landing by pull request is the better method.

Boss does not undo a repository that is already published. It would need a
forced push or a commit that reverts the work, and other people may already have
fetched it.

**Acceptance.**
- Two workspaces that land on one target at the same moment both land, one after
  the other, and the gates of the second ran with the first one's changes.
- When the second of two repositories is refused by its remote, the first stays
  landed, and a second run publishes only the other.
- When `gh pr create` fails after the push, a second run opens the pull request.
- No landing uses a forced push on a target.

## Pull requests

### LAND-7. An open pull request is updated, and is overwritten only when nobody else changed it

**Requirement.** Boss opens the pull request with `gh pr create --draft`. The
title is `--title`, or the plan's title, or the first commit's subject. The
description is the text of `--body-file`, or a list of the commit subjects.

When the branch already has an open pull request, landing updates it:

- It leaves out the rebase when the branch contains the remote branch's latest
  commit and merges with the target without a conflict. The push is then a
  fast-forward.
- Otherwise it rebases, and replaces the remote's branch, using
  `--force-with-lease=<branch>:<commit>` with the remote branch's latest commit
  as Boss fetched it. This is allowed only when the remote's branch is at the
  commit Boss pushed last, or the workspace branch contained the remote's latest
  commit before the rebase.

In every other case, the remote has a commit that this workspace does not. Boss
refuses, and says to run `boss workspace sync`, which brings it in when the
workspace has no new commits of its own. When both have new commits, the message
says to rebase onto the remote's branch with git. The title and description of
an open pull request stay as they are, unless a flag gives new ones.

**Reason.** A reviewer on GitHub can see what is new since their last look only
when commits are added. A rebase takes that away, so Boss avoids it when it can.

A rebased branch can only be pushed by force, which would delete a commit that a
colleague added to the pull request. The lease makes git refuse when the remote
has moved. Tested with git 2.56.1, a push with a lease was refused after a
colleague's push, with `stale info`.

GitHub merges the pull request with whatever the target is at that time. So the
gates that Boss ran are not proof of the merged result, and the repository's own
checks on GitHub have to cover it.

**Acceptance.**
- Landing again after one more approved commit adds that commit to the pull
  request, and earlier commits keep their IDs.
- After a colleague pushes to the branch, landing is refused, and the
  colleague's commit is still there. After a sync and a new approval, the same
  landing works.
- A description edited on GitHub is unchanged after an update.
- With `gh` missing or not logged in, landing stops before the first push.

**Rejected.** Comparing the changes on both sides to decide whether a forced
push is safe. It would allow some pushes that the lease refuses, and the user
can get the same result with a sync.

### LAND-8. Boss records that work has landed when it first sees it

**Requirement.** A repository's changes have landed when one of these holds:

1. The record says so.
2. Boss pushed them to the target.
3. `gh` says that the pull request was merged, and its last commit is the one
   Boss pushed last or contains it.
4. Merging the branch into the target with `git merge-tree` gives the target's
   own files (WORK-5).

Boss checks this in a sync, in a landing, in a removal and in `boss workspace
show`. A sync, a landing or a removal that finds that work has landed writes it
to the record, with the branch's commit. `show` does not write.

When a pull request was merged and the branch has later commits, the last commit
in the pull request becomes the starting commit. The next sync rebases the later
commits onto the target, and the next landing opens a new pull request for them.
When a pull request was closed without a merge, `show` says so, and the next
landing opens a new one.

**Reason.** A pull request is merged on GitHub, by someone else, at any time,
and the core has no process that watches for it.

The fourth test needs no network and no GitHub, and finds a squash merge. It
does not hold forever. In a test with git 2.56.1, the check said yes after the
squash merge, and no after a later commit on the target changed the same line.
The record keeps the first answer.

**Acceptance.**
- After a pull request is squash-merged, a sync reports the work as landed. It
  still does after the target changes the same lines again.
- One commit made after the merge is the only commit in the next pull request.
- For a repository with no `gh`, a merge made by hand is found by the fourth
  test.

## Work based on other work

### LAND-9. A workspace lands after the work it is based on

**Requirement.** A workspace based on another one, or on a branch (WORK-4),
cannot land in a repository until its base has landed there. The base has landed
when:

- it is a workspace, and that workspace's changes have landed (LAND-8). When it
  has no changes in the repository, the base has not landed until the workspace
  is landed or removed
- it is a branch or a workspace that no longer exists, and the commit this
  workspace starts from passes the fourth test of LAND-8, or its pull request
  was merged. When a workspace is removed, Boss writes to the records of the
  workspaces based on it whether its work had landed.

Once the base has landed, the next sync or landing rebases the workspace's own
commits onto the target, as in step 3 of LAND-5, and the target becomes its
base. In a landing, this happens after the approval is checked.

`boss workspace base <repository> <new base>` changes the base, where the new
base is `--on <workspace>`, `--remote-branch <branch>` or `--default`, which
means the repository's target. It rebases the workspace's own commits onto the
new base's latest commit. The same command with the present base follows a base
that has new commits. A changed base voids an approval. Boss refuses a base that
would make two workspaces wait for each other.

**Reason.** If the workspace landed first, the base's unfinished commits would
land with it. In one measured case, a pull request had 14 commits, and 9 of them
were unfinished work from two others.

A base can be abandoned. Its commits then have to leave the branch or be
adopted, and only the user can say which. So Boss waits, and the command is how
the user answers.

**Acceptance.**
- While the base's pull request is open, landing is refused, and the message
  names the pull request.
- After the base is squash-merged, landing publishes only the workspace's own
  commits, and an approval given before still holds.
- After the base is removed without landing, landing is refused, and the message
  gives the `boss workspace base` command.
- `boss workspace base api --default` leaves only the workspace's own commits on
  the branch.

**Rejected.**
- **A pull request into the base's branch.** It lets a team review dependent
  work earlier. It has to be pointed at another branch when the base lands, and
  rebased and pushed by force at the same time. It can be added later without
  changing this requirement.
- **Finding a base from shared commits.** The overview gives the reason.

### LAND-10. After landing, the workspace stays until it is removed

**Requirement.** Landing does not remove the workspace. When the plan has steps
after landing (Ratchet's ORD-6), the output says that they can start once every
repository has landed. With a pull request, that is after it is merged.

Changes made in those steps are approved and landed like any others. In the plan
repository, they are pushed.

When nothing is left to do, the output gives the command that removes the
workspace ([destroying.md](destroying.md)).

**Reason.** Steps after landing, such as installing the merged version and
checking it, need the plan and often the code. A pull request can also need
another commit after its review.

**Acceptance.**
- After a landing by merge, a plan with a step after landing can be finished in
  the same workspace.
- A fix made in such a step needs its own approval, and lands by itself.

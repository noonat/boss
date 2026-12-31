# Boss: overview

Boss gives each piece of work its own folder and lands the work when it is
approved. The folder is a workspace: one git worktree for each repository the
work touches, all on one branch, and the plan that describes the work. An agent
works inside it, and nothing it does there affects another workspace or the
user's own checkouts.

This document defines the terms, who may do what, and the path of a workspace
from creation to removal. Every other document uses them. [README.md](README.md)
lists the other documents.

## Objectives

**O1. Boss prepares a workspace so that an agent can start at once.** One
command fetches the repositories, creates the worktrees, connects the plan and
writes instructions that tell an agent what is there.

**O2. Boss lands what the user approved, and nothing else.** An approval covers
exact file contents. Boss merges those contents or opens a pull request with
them, and a later change needs a new approval.

Four principles apply everywhere:

**P1. Work that exists in one place only is never discarded silently.** Boss
refuses, keeps the work, or records where it was, and says which. Uncommitted
files and unpushed commits are the common cases
([destroying.md](destroying.md)).

**P2. A check that cannot be made counts as a problem found.** When Boss cannot
tell whether a branch has unpushed commits, it reports that it does not know,
and treats the branch as if it had some. A guard that read "unknown" as "none"
would pass exactly where it is needed.

**P3. Boss never reads or changes the user's own checkouts.** It works from
clones of its own. A commit in one of those checkouts reaches Boss only after it
is pushed.

**P4. Git holds the facts about the work.** Branches, commits and trees are read
from git each time. Boss stores only what git cannot say: which workspaces
exist, what each was based on, and what was approved.

## What Boss builds on

| Tool | What it does for Boss | How Boss uses it |
| --- | --- | --- |
| Ratchet | Plans, gates, acks and runs | Imported as a Go library (Ratchet's ENG-2) |
| Eyeball | The user's review of files | Through its commands |
| git | Clones, worktrees, branches and merges | Through its command line |
| `gh` | Pull requests on GitHub | Through its command line, and only for a repository that lands by pull request |

Ratchet and Eyeball work without Boss, and neither knows about it. Boss does not
have its own idea of a plan, a gate or a review.

**Boss has two layers.** The core, which these documents describe, creates
workspaces, lands them and removes them. It starts no agent. The task runner is
a later layer that starts agents, follows many tasks at once and shows what is
waiting for the user. The runner depends on the core, and the core never depends
on the runner, so the core is complete for a user or an agent who works from a
terminal.

One layer was rejected. In one tool, merging was approved through the server
that ran agents, and no command could do it. A user who worked from a terminal
could create a workspace and could not land it.

An external delegate ([external-assistant.md](external-assistant.md)) belongs to
the runner. It has no commands of the core and no access to a workspace. The
table below is about the core, and a delegate is not in it because it can do
none of these things.

## The nouns

| Noun | What it is |
| --- | --- |
| repository | A git remote that Boss knows by name. |
| clone | Boss's one bare copy of a repository on this machine. Every workspace's worktrees come from it. |
| workspace | A folder for one piece of work, with one worktree for each repository in it. |
| workspace branch | The branch every worktree of a workspace is on. It has the same name in each repository. |
| plan repository | A repository that holds plans and no code. A workspace's plan home (Ratchet's term) is usually a folder in one, and can also be a folder in a code repository. |
| project | A folder in a plan repository, such as one for each product. |
| project branch | An optional branch, named for a project, that collects the work of several workspaces before it reaches the default branch. |
| target | The branch a repository's work lands on: its default branch or a project branch. |
| base | What a workspace's branch was cut from: the target, a branch on the remote, or another workspace. |
| approval | A user's agreement to land one exact version of a workspace's changes. |
| landing | Bringing approved changes to the target, by merging or through a pull request. |
| landed | The target contains the changes. With a pull request, this is after it is merged, not when it is opened. |

A **task** is the runner's unit of work, and each task has one workspace. The
core has no tasks. [runner-overview.md](runner-overview.md) defines the runner's
terms.

## A workspace

A workspace with two code repositories and a plan repository looks like this:

```
export-invoices/
├── AGENTS.md        what an agent needs to know about this workspace
├── ratchet.json     which folder each repository is in, and where the plans are
├── api/             a worktree of api, on branch export-invoices
├── web/             a worktree of web, on branch export-invoices
└── specs/           a worktree of the plan repository, on branch export-invoices
```

A workspace with one repository has the same shape. Boss writes its own files
only at the top level, which is never a git worktree, so everything `git status`
shows in a worktree was changed by a user or an agent.

A layout where a single repository's worktree was the workspace folder itself
was rejected. In one tool that had it, the tool's files had to be hidden from
the check for uncommitted work, and the filter also hid real changes to files
with the same names. Removing the workspace then deleted them without a warning.

`ratchet.json` is Ratchet's workspace file (Ratchet's DIS-4). With it, Ratchet's
commands find the plans and the repositories from anywhere in the workspace.

## Where plans live

Plans live in a plan repository, apart from the code, for the reasons Ratchet's
overview gives. A workspace gets a worktree of it like any other repository.

**Plan changes go to the plan repository's default branch, and need no landing
approval.** An agent writes to a plan at every step: a checkbox, a gate result,
a close. A user cannot approve each of those, and the plan has a check of its
own. Ratchet ties the approval of a plan to the parts a run trusts, and a change
to those parts voids it, on whatever branch the plan is. The cost is that an
edit to a plan's prose reaches the default branch before anyone has reviewed it,
where Ratchet shows it as edited since approval.

**A project branch is optional.** With one, the plans and the code of several
workspaces collect on a branch named for the project, and the project reaches
the default branch as one pull request. Without one, each workspace lands by
itself. The default is none, because a project branch adds a merge that someone
has to remember.

Plans beside the code are supported too. They are then part of the code's
changes, and are approved and landed with them.

## Who may do what

| Action | User | Agent | Boss |
| --- | --- | --- | --- |
| Add, change or remove a repository | yes | yes | no |
| Create, grow, shrink or sync a workspace | yes | yes | no |
| Commit in a workspace | yes | yes, as Ratchet's `commits` setting says | no |
| Push plan changes | yes | yes | no |
| Push or merge a code branch | yes | only through Boss, once it is approved | when asked, and approved |
| Approve a landing | yes | only to pass on the user's word | records it |
| Land an approved workspace | yes | yes | no |
| Remove a workspace when no file would be lost | yes | yes | no |
| Discard uncommitted files | yes | only to pass on the user's word | no |

Two of these rules decide most of the design.

**An agent may land work, and may not approve it.** Approval is the judgment
only the user can make, and landing is what follows from it. If only a user
could run the landing command, every agent would stop at the end and wait for a
command that adds no judgment. If an agent could land without approval, the
user's review would be advice.

**Boss cannot stop an agent from running `git push` itself.** An agent has a
shell and the user's credentials. In one tool, no git setting tried in the clone
overrode a user's global setting that publishes new branches, and a hook in the
clone is skipped when the user has set a global hooks folder. So the agent's
instructions say not to push code, and Boss's own commands never push code that
is not approved. A repository that needs more has to protect its branches on the
remote.

## Approval

An approval covers the exact changes on the workspace branch: the content of
every changed file, measured from the commit the branch starts at on its target
or base. Each code repository with changes needs its own approval, and landing
needs all of them. In the core, an approval comes from one of two places:

- **An approved review in Eyeball.** Boss runs `eyeball check` with the starting
  commit and the branch's latest commit. The check passes when an approved
  review started from the same commit and holds the same files. A review covers
  one repository, so changes in two code repositories need two reviews. The
  agent opens each with `--base` set to the starting commit, because Eyeball
  otherwise measures from the latest commit and the check would never pass.
- **The session.** The agent shows the user what will land, the user agrees, and
  the agent runs Boss's approve command, which records the starting commit and
  the latest commit. Boss installs an `ask` rule for that command, so that
  Claude Code prompts the user before it runs. Ratchet installs the same kind of
  rule for acks (Ratchet's AGC-18). The prompt has not been tested yet, and
  other harnesses do not have it.

The runner adds a third place, its own page, because the agents it starts have
no session where Claude Code could ask
([runner-overview.md](runner-overview.md)).

**A change after the approval voids it.** That includes a rebase, because the
branch then starts at a different commit.

**Landing checks the approval before it rebases.** The target has usually moved
since the review. In one command, Boss does each of these for every repository
before it starts the next:

1. Check the approval, on the branch as the user approved it.
2. Fetch the target, and stop if any approved file differs between the starting
   commit and the target, because the combined file would be new to the user.
3. Rebase the branch onto the target.
4. Run the plan's gates on the rebased repositories together.
5. Merge the branch, or push it and open a draft pull request.

After a failure, Boss puts each branch that was not merged or pushed back at its
approved commit, so its approval still holds for the next attempt. The next
attempt skips a repository whose changes are already on the target or in an open
pull request.

The gates run again because the target may have changed other files that the
work depends on. Every approved file is then as the user saw it, and the result
can still be broken.

The cost is that a rebase outside the landing command needs a new approval, even
when no approved file changed. This mostly affects a workspace based on another
one, when a sync rebases it after its base has landed. The alternative was for
Boss to store the content hash, mode and deletion of every approved file, and
compare them after any rebase. It was rejected because it adds a second record
of the approval to save a review in a less common case.

**The user sees the text that will be published.** Commit messages, and the
title and description of a pull request, are not files, so a review does not
show them. The landing command prints them with `--check`, which changes
nothing, and the agent shows them to the user when it asks for approval. The
approval check does not cover them.

## The path of a workspace

1. **Create.** Boss fetches each repository and adds a worktree on the workspace
   branch, cut from the base. If any repository fails, nothing is left behind. A
   branch that already exists with work on it is continued, and Boss says so
   ([workspaces.md](workspaces.md)).
2. **Work.** An agent or a user works through the plan with Ratchet, and commits
   as the project's settings say. Repositories can be added and removed.
3. **Sync.** On request, Boss fetches and moves each branch forward where that
   loses nothing. It also rebases a workspace whose base has landed. It never
   pushes.
4. **Approve.** The user approves the changes, in Eyeball or in the session.
5. **Land.** Boss checks that the plan is ready to land (Ratchet's term), that
   the changes in every code repository are approved and that nothing is
   uncommitted. It then rebases onto the target, runs the gates, and merges or
   opens a draft pull request. A repository's setting says which. With a pull
   request, the work has landed once the pull request is merged. The core does
   not poll for that. It checks when a sync, a landing, a removal or `boss
   workspace show` runs.
6. **Remove.** Boss removes the worktrees and the folder. It refuses when a file
   would be lost, and keeps commits that are nowhere else in its clone.

Boss stores no status for a workspace. Its state is what git, the plan and the
approvals say when it is read. A stored status in one tool was removed again,
because the plan already said how far the work was.

**A workspace can be based on another one.** Work that depends on unfinished
work is cut from that workspace's branch. It lands after its base. Once the base
has landed, the next sync or landing command rebases it onto the target. A sync
does this without checking an approval, so an approval given earlier no longer
holds. The landing command checks first, and keeps it. An open pull request is
not enough, because the target does not have the base's changes yet. Boss
follows only a base it was told about. Detecting a stack that an agent built by
hand was rejected, because Boss would have to guess the base from the commits
two branches share.

**Landing several repositories is not atomic.** Git has no transaction across
remotes. Boss checks all of them before it changes the first, lands them in a
fixed order, and after a failure says which landed and which did not. Running
the command again continues with the rest.

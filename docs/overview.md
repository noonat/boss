# Boss: overview

Boss gives each piece of work its own folder and lands the work when it is
approved. The folder is a workspace: one git worktree for each repository the
work touches, all on one branch, and the plan that describes the work. An agent
works inside it, and nothing it does there affects another workspace or the
user's own checkouts.

This document defines the terms, who may do what, and the path of a workspace
from creation to removal. Every other document uses them.
[README.md](README.md) lists the other documents.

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
(destroying.md).

**P2. A check that cannot be made counts as a problem found.** When Boss cannot
tell whether a branch has unpushed commits, it reports that it does not know,
and treats the branch as if it had some. A guard that read "unknown" as "none"
would pass exactly where it is needed.

**P3. Boss never reads or changes the user's own checkouts.** It works from
clones of its own. A commit in one of those checkouts
reaches Boss only after it is pushed.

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

One layer was rejected. In one tool, the rules for merging and for stacked work
were in the server that ran agents, so its command line could create a workspace
and could not land it.

## The nouns

| Noun | What it is |
| --- | --- |
| repository | A git remote that Boss knows by name. |
| clone | Boss's one bare copy of a repository on this machine. Every workspace's worktrees come from it. |
| workspace | A folder for one piece of work, with one worktree for each repository in it. |
| workspace branch | The branch every worktree of a workspace is on. It has the same name in each repository. |
| plan repository | A repository that holds plans. A workspace's plan home (Ratchet's term) is a folder in one. |
| project | A folder in a plan repository, such as one for each product. |
| project branch | An optional branch, named for a project, that collects the work of several workspaces before it reaches the default branch. |
| target | The branch a repository's work lands on: its default branch or a project branch. |
| base | What a workspace's branch was cut from: the target, a branch on the remote, or another workspace. |
| approval | A user's agreement to land one exact version of a workspace's changes. |
| landing | Putting approved changes on the target, by merging or through a pull request. |

A **task** is the runner's unit of work, and each task has one workspace. The
core has no tasks.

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
| Remove a workspace whose work is all safe | yes | yes | no |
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

An approval names, for each code repository in the workspace, the commit the
changes are measured from and the exact content of every file they change. It
comes from one of two places:

- **An approved review in Eyeball.** Boss asks Eyeball whether an approved
  review covers the changes (`eyeball check`). It compares every changed file.
- **The session.** The agent shows the user what will land, the user agrees, and
  the agent records it with Boss's approve command. Claude Code asks the user
  before that command runs, as it does for an ack (Ratchet's STA-3).

**A change after the approval voids it.** Boss compares contents, not commit
IDs, so a rebase that leaves every changed file with its approved content keeps
the approval. When the target has changed one of those files, the rebased file
is new content, and the user has to see it.

**The accepted risk:** the target may have changed other files that the work
depends on. The approved files are then the same, and the result may still be
broken. So Boss runs the plan's gates again on the rebased tree before it lands
it (landing.md).

Tying an approval to a commit ID was rejected. Work on a busy repository is
rebased often, and most rebases change nothing the user looked at, so the user
would approve the same files again each time.

## The path of a workspace

1. **Create.** Boss fetches each repository and adds a worktree on the workspace
   branch, cut from the base. If any repository fails, nothing is left behind. A
   branch that already exists with work on it is continued, and Boss says so
   (workspaces.md).
2. **Work.** An agent or a user works through the plan with Ratchet, and commits
   as the project's settings say. Repositories can be added and removed.
3. **Sync.** On request, Boss fetches and moves each branch forward where that
   loses nothing. It never pushes.
4. **Approve.** The user approves the changes, in Eyeball or in the session.
5. **Land.** Boss checks that the plan is ready to land (Ratchet's term), that
   the approval covers the changes and that nothing is uncommitted. It then
   rebases onto the target, runs the gates, and merges or opens a draft pull
   request. A repository's setting says which.
6. **Remove.** Boss removes the worktrees and the folder once their work is safe
   elsewhere.

Boss stores no status for a workspace. Its state is what git, the plan and the
approvals say when it is read. A stored status in one tool was removed again,
because the plan already said how far the work was.

**A workspace can be based on another one.** Work that depends on unfinished
work is cut from that workspace's branch. It lands after its base, and when the
base lands, Boss rebases it onto the target. Boss follows only a base it was
told about. Detecting a stack that an agent built by hand was rejected, because
Boss would have to guess the base from the commits two branches share.

**Landing several repositories is not atomic.** Git has no transaction across
remotes. Boss checks all of them before it changes the first, lands them in a
fixed order, and after a failure says which landed and which did not. Running
the command again lands the rest.
# Out of scope

This document lists what Boss's core does not do, with the reason for each and
where to look instead. The reasons let a later reader tell a decision from an
omission. Options that were rejected inside one requirement are listed there,
and questions that are still open are in [open-questions.md](open-questions.md).

## Belongs to the task runner

**Starting agents and following tasks.** The core prepares a workspace, and a
user or a program starts the agent in it. The runner is a later layer that uses
the core, and the core never depends on it (see
[runner-overview.md](runner-overview.md)).

**Checking pull requests on a timer.** The core has no process that keeps
running. It finds out that a pull request was merged when a sync, a landing, a
removal or `boss workspace show` looks (LAND-8). A workspace based on that work
moves only when its own sync or landing runs (WORK-9, LAND-9).

**Notifying the user.** A command prints its result and exits. Eyeball notifies
the user of its own reviews, and the runner of everything else that waits for
the user.

**A server.** Each command runs, prints and ends. A server is needed once
something has to follow many agents at once, which is the runner's work
([server.md](server.md)).

**Choosing what to work on next.** `boss project show` lists the plans and their
status (HOME-6). The user decides which one to start, and the runner's
assistants can help. A delegate can propose what to work on next on a card
(EXT-3). The user still decides.

## Belongs to another tool

**A user interface.** The core's interface is its commands and their JSON.
Interfaces are designed separately and use the same engine (BLD-2).

**Plans, gates and acks.** Ratchet defines them, and Boss calls its library
(BLD-3). Boss has no command that changes a plan. The runner's page can change a
plan's priority, through that library.

**Reviewing.** Eyeball holds the reviews, and Boss asks it whether one covers a
change (LAND-2). Boss does not open reviews. The agent does, because it writes
the note that explains the change.

**Merging a pull request.** Boss opens it as a draft, and pushes later changes
to it (LAND-7). Marking it ready, answering comments and merging it happen on
GitHub, where the team's own rules apply.

**Resolving conflicts.** Boss aborts a rebase that conflicts, and names the
files. The agent resolves it with git, because that needs an understanding of
both changes. In a code repository, the result needs a new approval.

**Installing tools and packages.** A repository's own setup commands do this
(WORK-7). Boss has no rules for any language or package manager.

## Left out on purpose

**Work in the user's own checkout.** Boss does not read it, so it cannot move
uncommitted work from there to a workspace (P3). The user commits and pushes a
branch, and `boss workspace create <name> --branch <branch>` continues it
(WORK-5).

**Stopping an agent from pushing by itself.** An agent has a shell and the
user's credentials, and no setting tried in the clone was enough (see
[overview.md](overview.md), "Who may do what"). A repository that needs this
protects its branches on the remote.

**Taking over worktrees that Boss did not make.** Boss has no command that
imports a worktree, a workspace or a clone from another tool, because it could
not know what each one was based on or what was approved. The user pushes the
branch, and creates a workspace that continues it.

**The approval prompt in other harnesses.** `boss install` adds a skill and
`ask` rules to Claude Code only (INST-5). In another harness, an agent that
ignores its instructions can run the approve command, and nothing prompts the
user. Support for another harness is added when a user needs it.

**Isolation from the rest of the machine.** A workspace separates files and
branches. Agents in two workspaces still share the user's rights, network ports,
databases and package caches. A repository whose tests use a fixed port can fail
when two workspaces run them at once, and has to choose the port itself. A
container for each workspace would separate these, and every repository would
then need an image that builds and tests it.

**Landing several repositories at once or not at all.** Git has no transaction
across remotes. Boss checks all of them before it publishes the first, and
reports which ones landed (LAND-5).

**Finding a stack that was made with git.** Boss follows only a base that it was
told about (WORK-4), because it would otherwise have to guess from shared
commits.

**Several branches of one repository in a workspace.** A workspace has one
branch, with the same name in each repository (WORK-1). Work that needs two
branches uses two workspaces, and one can be based on the other.

**Pull requests outside GitHub.** Other hosts have other commands and other
rules for a merge. A repository on another host uses the landing method `merge`
(LAND-1). Another host can be added behind the interface of BLD-2.

**Pull requests from a fork.** Boss pushes to the repository's one remote, and
opens the pull request there. A user who cannot push to a repository cannot land
work in it with Boss. Supporting this would need a second remote for each
repository, and every check for unpushed work would have to ask both.

**Partial and shallow clones.** Boss always fetches the whole history (REPO-5),
because finding a starting commit and checking what has landed can need any part
of it. A very large repository is slow to clone once, and all its workspaces
share the result.

**Moving a workspace, or using it from two machines.** A worktree is tied to its
folder and to the clone on that machine (WORK-2). To continue somewhere else,
the user pushes the branch and creates a workspace with the same name there
(WORK-5). Uncommitted files do not go with it, and neither does an approval that
was given in the session.

**Backups.** Until a branch is pushed or landed, its commits are only in Boss's
clone on one disk, and uncommitted files are only in the workspace. Boss
protects them from its own commands, and not from the loss of the disk. `boss
workspace show` prints how many commits no remote has.

**Undoing a landing that was published.** `boss workspace land --undo` puts back
only what was not published (LAND-5). After that, a revert is a new change, with
its own approval.

**A command for the settings in `settings.json`.** The user edits the file, and
there are few settings in it (WORK-1). The runner's page has a form for them.
Repositories have commands because agents add them too.

**Windows, and network file systems.** Boss needs `flock` and process groups
(LOCK-5, LOCK-7). It is built for Linux and macOS, with its state on a local
disk.

**Telemetry.** Boss reports nothing about its own use to anyone. The evaluation
record for a delegate (EXT-9) stays in the state folder, holds no text, and is
read, exported and deleted by the user alone.

**The delegate, and the user's context outside Boss.** Boss specifies the
operations a delegate may use and the measures for them
([external-assistant.md](external-assistant.md)). The assistant itself, its
memory, its schedule and what it knows about the user's life belong to another
tool. Boss stores only the marked fields that an operation carries (EXT-8).

**Signing users in.** Sarge does that, for the user and for a delegate's
service account. Boss decides who is asking in one place (SERV-4) and checks
what that principal may do.

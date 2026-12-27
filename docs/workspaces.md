# Workspaces

A workspace is a folder with one git worktree for each repository a piece of
work touches. This document covers creating, changing, syncing and inspecting
one. [overview.md](overview.md) defines the terms and shows the layout. Landing
and removal have their own documents, [landing.md](landing.md) and
[destroying.md](destroying.md).

## What a workspace is

### WORK-1. A workspace has a name, a folder and one branch name

**Requirement.** `boss workspace create <name>` creates a workspace. Its name is
unique on the machine. Its folder is `<name>` in the user's workspace folder,
which is `~/workspaces` unless the user's settings give another one, and `--at
<folder>` puts it anywhere else. Every command that works on a workspace is
under `boss workspace`, as those for the list of repositories are under `boss
repo`. `boss ws` is a short form of `boss workspace`, and these documents and
Boss's own messages use the long one. Boss refuses a folder that exists and is
not empty, and one inside a git work tree.

Every worktree is on a branch with the same name, the workspace branch. It is
the workspace's name, with the prefix from the user's settings if there is one,
or the name `--branch` gives. Boss checks it with `git check-ref-format` before
it creates anything, and refuses a branch that is the target or the default
branch of a repository in the workspace.

The user's settings are in `settings.json`, beside `repositories.json` (REPO-1):

| Key | Meaning |
| --- | --- |
| `version` | Required. 1 |
| `workspaces` | The folder new workspaces are created in |
| `branch_prefix` | Text put before the name to make the branch, such as `sam/` |
| `server` | The runner's server: its `port`, and the `address` of a proxy in front of it (SERV-3) |
| `models`, `limits`, `runs`, `notify` | The runner's settings (SET-2) |

**Reason.** With one branch name, a user who sees a branch or a pull request in
one repository can find the related ones in the others. A prefix is common in
shared repositories, and typing it for every workspace is easy to forget.

With a group for each kind of thing, `boss workspace repo add` and `boss repo
add` say what they change, and `boss workspace --help` lists only the commands
that apply. Messages use one form so that a user or an agent who searches for a
command finds it.

A folder inside another git work tree would appear there as untracked files.

**Acceptance.**
- With the prefix `sam/`, `boss workspace create export` creates the branch
  `sam/export` in every repository.
- A second `boss workspace create export` is refused, and names the first one's
  folder.
- `boss ws list` and `boss workspace list` print the same.
- A name that makes an invalid branch, such as `a..b`, is refused before any
  fetch.

**Rejected.** A branch name for each repository. No case was found that needed
it, and every command and message would have to say which name it means.

### WORK-2. Boss keeps a small record of each workspace, outside it

**Requirement.** For each workspace, Boss stores its name, its folder, its
branch, when it was created, the plan it was created for (HOME-3), whether it
belongs to the user, a task or an assistant, and for each repository the target,
the landing method, whether it is a plan repository (HOME-1), the base and the
starting commit (WORK-4). Landing adds what it published
([landing.md](landing.md)). The record is one file for each workspace in Boss's
state folder ([state-and-locks.md](state-and-locks.md)). Everything else that
Boss says about a workspace is read from git, the plan and the files when it is
asked (P4).

A command run inside a workspace, at any depth, applies to that workspace.
`--workspace <name>` chooses another.

When a recorded folder is missing, Boss keeps the record and lists the workspace
as missing. It says where the folder was, that moving it back restores the
workspace, and which command removes the record (SAFE-7). Boss has no command to
move a workspace.

**Reason.** An agent works in the folder and could delete or change a file
there. A record elsewhere still says which branches the workspace used, which is
what the user needs after its folder is deleted by mistake.

The branches of a missing folder are still in the clone with any unpushed
commits. If Boss dropped the record, nothing would say so.

**Acceptance.**
- `boss workspace show` works from a subfolder of a worktree without a name.
- After a workspace's folder is deleted with `rm -rf`, `boss workspace list`
  shows it as missing, and names the command that removes its record.
- After a folder is moved by hand and moved back, git and Boss work in it as
  before, even when another workspace with the same repositories was created in
  between.

**Rejected.** A command that moves a workspace. Git can repair its links to a
moved worktree with `git worktree repair`. Tested with git 2.56.1, the
submodules in the worktree were still broken afterwards, and git could not even
show the worktree's status.

## Creating one

### WORK-3. Creating a workspace either works or leaves nothing

**Requirement.** `boss workspace create <name>`, with one `--repo <repository>`
for each repository, does this in order ([plan-homes.md](plan-homes.md) adds the
option that chooses the plans):

1. checks the name, the branch, the folder and each repository, and stops at the
   first problem
2. writes the record, marked as being created
3. fetches what REPO-9 says to fetch
4. adds one worktree for each repository, in parallel
5. writes `AGENTS.md` and `ratchet.json`, and marks the record complete
6. prepares each worktree (WORK-7).

When step 3, 4 or 5 fails or is cancelled, Boss removes every worktree, every
branch it created, the folder and the record. A branch it moved or continued
(WORK-5) goes back to the commit it was at. This cleanup is not stopped by the
cancellation that caused it, and it has a time limit of its own. If part of it
fails, the error gives the command that finishes it. A creation that was killed
leaves its record, and the next `boss workspace create` with that name cleans up
before it starts. While the first creation is still running, a second one with
the same name is refused.

A repository that is not in the list is refused, and the error gives the `boss
repo add` command.

**Reason.** Half a workspace looks like a whole one to an agent, which then
works without a repository it needs. It also holds the name and the branches, so
the same command fails when it is run again.

A cleanup that used the cancelled operation's own cancellation would not start
any git command, and it would leave everything in place.

**Acceptance.**
- With the third of three repositories unreachable, the command fails, and no
  folder, branch or record is left. The same command succeeds once the
  repository can be reached.
- Ctrl-C while worktrees are added leaves nothing behind.
- After `kill -9` while worktrees are added, the same command succeeds.
- Of two `boss workspace create export` commands started together, one succeeds
  and one is refused.
- An existing branch that had work on it before a failed creation has the same
  commit afterwards.

### WORK-4. A worktree starts from the target, a branch on the remote, or another workspace

**Requirement.** By default, a new workspace branch starts at the latest fetched
commit of the repository's target ([landing.md](landing.md)). Two flags change
that:

- `--base <repository>=<branch>` starts one repository from a branch on the
  remote, such as a colleague's open pull request.
- `--on <workspace>` starts every repository the two workspaces share from the
  other one's branch. Boss refuses when they share no code repository.

Boss records the base and the starting commit for each repository. The starting
commit is where the workspace's own changes begin, and approval and landing
measure from it. Boss updates it whenever it moves the branch.

An agent may also rebase the branch, or merge the target into it, with git. So
Boss does not trust the record alone. It takes the recorded commit, the newest
commit the branch shares with its base, and the newest it shares with the
target. It ignores any that the branch does not contain, and uses the one with
the fewest commits between it and the branch's latest commit.

A branch whose latest commit is the recorded starting commit has **no changes**.
That is a state of its own, and Boss never reports it as landed. A branch that
has commits after the recorded one, and whose changes are all on the target, has
landed.

The new branch has no upstream (`git worktree add --no-track`).

**Reason.** Work can depend on changes that have not landed, in the user's own
workspace or in someone else's pull request. With the base recorded, Boss knows
what to wait for, and does not count the base's commits as this workspace's
changes.

By default, git makes a branch that starts at `origin/main` track `main`.
Measured with git 2.56.1, a plain `git push` in such a worktree is then refused
because the names differ. Every count of unpushed commits against the upstream
is also wrong, because it compares with `main`. Without an upstream, git asks
for one at the first push.

**Acceptance.**
- With `--on export`, the new branch contains the unpushed commits of `export`,
  and `boss workspace show` counts none of them as its own.
- After an agent rebases the branch onto a newer target by hand, its own commits
  are counted, and none of the target's are.
- A branch that was merged with a merge commit is shown as landed, not as having
  no changes.
- When `export` has no commits yet in a repository, a workspace based on it
  still waits for it.
- `--base api=fix/login` is refused when the remote has no such branch after a
  fetch.
- `git rev-parse @{upstream}` fails in a new code worktree.

### WORK-5. A branch that already has work on it is continued, never reset

**Requirement.** The workspace branch may already exist, in the clone or on the
remote. Boss then does the first of these that applies:

| What exists | What Boss does |
| --- | --- |
| Another worktree is on the branch | Refuses, and names the workspace or the folder |
| A branch in the clone, on the remote or in both, and every copy's changes are on the target already | Starts it again from the base, and prints the old commit |
| A branch in the clone that the remote's branch contains | Moves it to the remote's commit, and continues it |
| Any other branch in the clone | Continues it as it is |
| A branch on the remote only | Creates it at the remote's commit, and continues it |

"Continues" means that Boss checks the branch out and says so, with its latest
commit and how many commits it has that the target lacks. It also says when the
branch and the remote's branch each have commits the other lacks. The starting
commit is found as WORK-4 describes. When the branch is also on the remote, it
tracks the remote's branch. In a plan repository, it tracks the target instead
(HOME-4).

When Boss cannot tell whether the changes are on the target, it continues the
branch (P2). `--fresh` refuses instead of continuing, for a user who expects a
new branch.

**Reason.** Removing a workspace keeps a branch that has unpushed commits
([destroying.md](destroying.md)), and creating the workspace again is how the
user gets back to them. Resetting the branch would remove those commits from it
with no warning. In one tool, `git worktree add -B` did exactly that, and the
user had to find the lost commits in the reflog.

Continuing every old branch would be wrong too. A short name such as `fix` is
used again after its first work has landed, and the second workspace would start
from old code.

A branch that was squash-merged is not an ancestor of the target, so ancestry
does not show that it landed. Boss tests this by merging the branch into the
target in memory with `git merge-tree`. When the result has the same files as
the target, there is nothing left to land. Tested with git 2.56.1, the ancestry
check said no for a squash-merged branch, and this check found that all its
changes were there.

The remote's branch may belong to someone else. Boss continues it because a user
who names an existing branch usually means it, and the message shows what
happened.

**Acceptance.**
- A workspace removed with two unpushed commits and created again has both
  commits, and the output says that the branch was continued.
- After a squash merge, a new workspace with the same name starts from the
  target, and the output shows the old commit. When a colleague has pushed one
  more commit to the old branch, it is continued instead.
- A branch pushed from another machine is continued from the remote.
- A second workspace with the branch of an existing one is refused, and names
  it.
- With `--fresh`, the command stops when the branch has work on it.

**Rejected.** Refusing whenever the branch exists. The user would have to delete
the work or choose another name, and continuing is what they usually want.

### WORK-6. A worktree that git has lost track of does not block a new one

**Requirement.** When git has the workspace branch registered to a worktree
whose folder is missing, and no Boss record covers that worktree, Boss clears
that one registration with `git worktree remove <path>`. When a record covers
it, the workspace is missing, and Boss refuses and says so (WORK-2).

**Reason.** When a workspace folder is deleted by hand, git still has the
worktree registered. Tested with git 2.56.1, adding a worktree for its branch
then failed with `already used by worktree`, and `git worktree remove` on the
missing path cleared it. The branch and its commits stay.

**Acceptance.** After `rm -rf` of a workspace's folder and the removal of its
record, `boss workspace create` with the same name works and continues the
branch.

**Rejected.** `git worktree prune`. It clears every registration whose folder is
missing, including another workspace's whose folder was only moved. In the same
test, a worktree that was moved and then pruned could not be repaired.

### WORK-7. A new worktree is prepared by the repository's own setup commands

**Requirement.** After a worktree is added, Boss initializes its submodules, if
it has any. It then runs the `setup` commands from the repository's
`ratchet.json` (Ratchet's GATE-15) in order, from the worktree's root.
Repositories are prepared in parallel.

The output of each command goes to a log file, and Boss prints where it is. When
a command fails, the workspace stays, the other repositories are still prepared,
and `boss workspace create` exits non-zero and names the command and the log.
`boss workspace setup [<repository>]` runs the commands again. `--no-setup`
skips them.

**Reason.** A new worktree has no installed packages or other ignored files, so
its gates fail until someone installs them. The commands belong to the
repository, and Ratchet already defines where they are written.

The workspace is kept after a failed setup because the user or the agent needs
the worktree to find the cause.

These commands run with the user's rights, as they would if the user ran them in
a checkout. A repository in the list is one the user chose to work in. With
`--base`, they come from the branch it names, which may be a colleague's. The
workspace's gates would run that code too, and `--no-setup` is there for a
branch the user has not read.

**Acceptance.**
- A repository with `"setup": ["npm ci"]` has `node_modules` when `boss
  workspace create` returns.
- A failing setup leaves the workspace in place, and `boss workspace setup`
  finishes it after the cause is fixed.
- A repository with no `ratchet.json` is ready as soon as its worktree is added.

**Rejected.** Copying `node_modules` from another worktree. It is faster where
the file system can share the blocks, and it is a rule about one package
manager. A repository that needs the speed can do this in its own setup command.

## Changing one

### WORK-8. Repositories can be added to a workspace and removed from it

**Requirement.** `boss workspace repo add <repository>...` adds worktrees by the
rules of WORK-3 to WORK-7. When it fails, the workspace is as it was before.

`boss workspace repo remove <repository>...` removes worktrees. It refuses when
one has uncommitted files, by the rules in [destroying.md](destroying.md), and
checks all of them before it removes any. A branch with work is kept in the
clone, so adding the repository again continues it. The last repository cannot
be removed this way, because that is removing the workspace.

Both commands update Boss's part of `AGENTS.md`
([agent-instructions.md](agent-instructions.md)), and the repositories and plan
folders in `ratchet.json`. Every other setting in `ratchet.json` stays, and Boss
writes the file under Ratchet's lock (Ratchet's CON-1).

**Reason.** An agent often finds during the work that another repository has to
change. Creating a second workspace would split one piece of work into two that
have to land separately.

`ratchet.json` also holds settings that the user can change, such as whether a
run checks the plan's approval. Writing the whole file again would turn that
check off.

**Acceptance.**
- Adding an unreachable repository changes no file in the workspace.
- `"approval": "eyeball"` in `ratchet.json` is still there after a repository is
  added.
- Removing a repository with an uncommitted file is refused, and the file is
  still there.
- Removing a repository with an unpushed commit and adding it again brings the
  commit back.

### WORK-9. Sync moves a branch only when nothing can be lost, and never pushes

**Requirement.** `boss workspace sync` first checks every worktree. If one has
uncommitted files, or an unfinished merge, rebase or cherry-pick, it stops
before it uses the network and changes nothing. It then fetches every
repository, and for each one does the first of these that applies:

| State of the branch | What sync does |
| --- | --- |
| A code repository whose base has landed | Rebases it onto the target ([landing.md](landing.md)), and says so when that voids an approval |
| A plan repository | Brings in the other changes to the plans ([plan-homes.md](plan-homes.md)) |
| It has no changes, and the remote has no copy of it | Moves it to the latest commit of its base |
| Its changes are all on the target, and so are the remote copy's | Moves it to the target, and prints the old commit |
| The remote's copy of the branch has everything on it, and more | Moves it forward to the remote's commit |
| Anything else | Leaves it, and says how many commits it is ahead and behind |

A worktree that is on another branch, or on none, is left alone, and the output
says which branch it is on. A rebase that stops on a conflict is aborted, so the
branch is as it was, and the output lists the files in conflict. Boss gives
every rebase the option `--no-update-refs`. Tested with git 2.56.1 and the user
setting `rebase.updateRefs`, a rebase without the option also moved another
branch that pointed at one of the commits.

Sync does not rebase a code branch onto a target that has only moved. Its output
says how far behind the branch is.

**Reason.** A sync that is always safe can be run at any time, by a user or an
agent. The check comes first for all repositories, because stopping after half
of them have moved is harder to understand than not starting.

Rebasing onto a moved target is left out because it voids an approval, and it
can cause conflicts that someone has to resolve. Landing does it when it is
needed.

**Acceptance.**
- With an uncommitted file in one of three worktrees, no branch moves and no
  fetch runs.
- A branch with two unpushed commits has the same latest commit after a sync.
- After its pull request is squash-merged, a branch is at the target, and the
  output shows its old commit.
- A conflict in one repository leaves that branch as it was, and the others are
  synced.

**Rejected.** Stashing uncommitted files and restoring them afterwards.
Restoring can conflict, and the agent's work is then in a stash that it does not
know about.

## Looking at one

### WORK-10. Show and list read, and change nothing

**Requirement.** `boss workspace show` prints one workspace, and for each
repository:

- the branch its worktree is on, and a note when it is not the workspace branch
- how many files are uncommitted
- how many commits the branch has that no remote has
- how far it is ahead of and behind its base
- whether it has no changes, or its changes have landed, are in a pull request,
  or neither, and whether they are approved
- when the clone was last fetched.

It also prints the workspace's base and the state of its plan, which it gets
from Ratchet.

`boss workspace list` prints one line for each workspace: its name, whether it
is a task's or an assistant's, its plan's state, whether any file is
uncommitted, and whether any commit exists only on this machine. It uses only
local information. `boss workspace show` asks GitHub about pull requests, and
prints the rest with the reason when it cannot.

A number that cannot be read is printed as unknown, never as 0 (P2).

**Reason.** These commands answer whether anything would be lost and what is
left to do. "Commits that no remote has" is counted with `git rev-list <branch>
--not --remotes`. Counting against the upstream was rejected, because a branch
can have no upstream, or one that is not where its work goes.

An agent runs both often, so they must not take a lock, change git's index or
start a program that stays running. Boss sets `EYEBALL_NO_START` when it asks
Eyeball about an approval, and prints the approval as unknown when Eyeball is
not running. Boss sets `GIT_OPTIONAL_LOCKS=0` when it runs git for them.
Otherwise `git status` can hold the index lock while an agent's commit needs it,
and the commit fails.

**Acceptance.**
- Neither command changes a file in the workspace or the clone.
- With the network down, `boss workspace list` works and `boss workspace show`
  prints everything except pull requests.
- A worktree that the agent moved to another branch shows that branch and the
  workspace branch.
- With `gh` missing, `boss workspace show` exits 0 and says why pull requests
  are not shown.

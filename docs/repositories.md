# Repositories

Boss works with a list of repositories the user has added, and keeps one clone
of each on the machine. Every workspace's worktrees come from those clones. This
document covers the list, the clones and fetching. [overview.md](overview.md)
defines the terms.

## The list

### REPO-1. The list is one file that the user can copy to another machine

**Requirement.** The list is `repositories.json` in `$XDG_CONFIG_HOME/boss/`, or
`~/.config/boss/` when that variable is unset. It holds a `version`, which is 1,
and `repositories`, an object that maps each repository's name to its settings:

| Key | Meaning |
| --- | --- |
| `remote` | Required. The git remote. |
| `description` | One line that tells an agent what the repository is for |
| `plans` | Present when the repository holds plans ([plan-homes.md](plan-homes.md)) |
| `land` | How approved changes reach the target ([landing.md](landing.md)) |

The file holds only what the user chose. Which workspaces exist, when a clone
was last fetched and everything else that belongs to one machine is kept
elsewhere ([state-and-locks.md](state-and-locks.md)).

An unknown key, or a version higher than the running Boss supports, is an error
that names it. Boss then refuses every command that needs the list, and changes
nothing.

**Reason.** A user with two machines wants the same repositories on both. If the
file also held the paths of workspaces, a copy would name folders the second
machine does not have.

**Acceptance.**
- A list copied to a machine with no other Boss files works there, and the first
  workspace makes the clones it needs.
- Creating a workspace or fetching a repository leaves the file's bytes
  unchanged.
- A file with the key `remotes` where `remote` belongs is refused, and the error
  names both keys.

**Rejected.** One file for the list and the machine's state. It would change on
every workspace, so it could not be shared or kept in version control.

### REPO-2. Adding a repository clones it

**Requirement.** `boss repo add <remote>` adds one entry. The name is the last
part of the remote's path without `.git`, and `--name` sets another one. Boss
then makes the clone (REPO-6). When that fails, the entry stays in the list, and
the command exits with git's error and says how to try again. A command that
needs a missing clone makes it too, such as after an import (REPO-4). Boss
releases the lock on the list (LOCK-2) before it starts the clone.

Adding the same name and remote again, while there is no clone, only tries to
make it. A flag that would change a setting is then refused, and the error names
`boss repo edit`.

The command refuses:

- a name already in the list, except to try the clone again, or a remote already
  in the list under another name
- a name that cannot be a subfolder of a workspace: one that starts with a dot,
  contains a slash, or is `AGENTS.md` or `ratchet.json`
- two names that differ only in case
- an HTTP or HTTPS remote with a user name or password in its URL, since either
  can be a token, and an ssh remote with a password
- a local path that is not an absolute path to a bare repository.

A repository with no remote cannot be added. The error for a checkout says how
to give it one on the same machine: create a bare repository in another folder,
add it to the checkout as `origin`, and push.

**Reason.** A mistyped remote or a missing sign-in is found while the user is
still adding the repository, and not when the first workspace needs it. The
entry stays after a failure because its settings are right in most cases, and
the user would have to give them again. Twenty repositories of which three are
used are better imported, because an import clones nothing.

The name becomes a folder beside the files Boss writes, so it must not be one of
theirs. Names that differ only in case would be the same folder on a file system
that ignores case, which is the default on macOS.

The list is meant to be copied and is printed by commands, so a token in it
would leak. Git's credential helpers keep credentials out of the URL.

A checkout is refused as a remote because landing would push to a branch the
user may have checked out (P3). The bare repository costs one extra copy of the
history, and it gives a project that has never been published the same path as
any other.

**Acceptance.**
- Adding a repository with the network down exits with git's error, and the
  repository is in the list without a clone. After the network returns, the same
  command makes the clone, and so does the first workspace that needs it.
- `git@github.com:org/api.git`, `https://github.com/org/api` and
  `ssh://git@github.com/org/api.git/` all give the name `api`.
- `https://user:token@host/x` and `https://token@host/x` are refused, and the
  error does not print the token. `ssh://git@host/x` is accepted.
- An absolute path to a bare repository is accepted, and a path to a normal
  checkout is refused.

**Rejected.**
- **Cloning when a workspace first needs the repository.** It saves time and
  disk space for a repository that is never used, and shows a wrong remote only
  when the user wants to start work.
- **Checking the remote with `git ls-remote` and cloning later.** It finds the
  same mistakes, and the first workspace then still waits for the clone.

### REPO-3. Changing or removing a repository never strands a workspace or its commits

**Requirement.** `boss repo edit <name>` changes settings. `--remote` is for a
repository that moved. Boss changes the list, and changes the clone's remote too
when a clone exists. A name cannot be changed. The user removes the repository
and adds it again.

`boss repo remove <name>` removes the entry and deletes the clone. It refuses
while a workspace uses the repository, and names those workspaces. It also
refuses while the clone has a worktree whose folder exists, even one Boss has no
record of, and names the folder. Last, it refuses while a branch in the clone
has work that is not safe (SAFE-3), while the clone has a stash or a kept commit
(SAFE-4), or when it cannot tell (P2), and names each one with its commits.

This last refusal prints an ID that stands for the branches, stashes and refs it
listed, and the commit that each is at. `boss repo remove <name> --discard <ID>`
deletes them with the clone. When any of them has changed since, it refuses and
prints the new list. It does not skip the other checks. When Boss could not
tell, there is no ID.

A command that finds a clone whose remote differs from the list stops and prints
both, with the `boss repo edit` command that makes them agree.

**Reason.** Removing a workspace can leave a branch with unpushed commits in the
clone, on purpose ([destroying.md](destroying.md)). The clone is then the only
place that has them, so deleting it would lose work that Boss promised to keep.
The user can still decide that the work is not wanted. The ID limits that
decision to what the user has seen, as for files (SAFE-2).

The remotes can differ when the user edits the file or copies one from another
machine. Boss cannot tell a repository that moved from a different repository
with the same name, and fetching the wrong one would mix two histories.

**Acceptance.**
- Removing a repository used by two workspaces is refused, and names both.
- Removing a repository whose clone has one unpushed branch is refused, and
  names the branch and its commits. After the branch is pushed, the same command
  succeeds.
- `--discard` with the printed ID removes the repository. After one more commit
  on the branch, the same command is refused.
- After `boss repo edit api --remote <new>`, a fetch in the existing clone uses
  the new remote.
- When `remote` is edited by hand, the next command that needs the clone stops
  before it uses the network.

**Rejected.** Renaming in place. The name is a folder in every workspace that
uses the repository, and appears in each `ratchet.json` and in plans, which Boss
would have to rewrite.

### REPO-4. A list can be imported from another file

**Requirement.** `boss repo import <file>` adds the entries of another
`repositories.json`, or of standard input with `-`. It checks every entry by the
rules of REPO-1 and REPO-2 before it writes anything. An entry whose name and
remote are both in the list already is skipped, and the user's settings for it
stay. Any other clash refuses the whole import and names each clashing entry.

The output lists what was added and what was skipped. An import clones nothing
and uses no network.

**Reason.** A team can keep a shared list in a repository, and a user can import
it again after it grows. Skipping known entries makes the second import safe.
Writing all or nothing means a failed import leaves nothing to undo.

**Acceptance.**
- Importing the same file twice adds nothing the second time and exits 0.
- A file with nine valid entries and one bad remote adds none, and the error
  names the bad entry.
- A changed description in the user's list is still there after an import that
  has the original one.

**Rejected.** A list built into Boss. Which repositories a team uses is the
team's configuration.

## The clones

### REPO-5. Each repository has one bare clone, and its local branches belong to workspaces

**Requirement.** The clone is `<name>.git` in `$XDG_DATA_HOME/boss/clones/`, or
in `~/.local/share/boss/clones/` when that variable is unset. Boss makes it with
`git init --bare` and `git remote add origin`, then sets the options below and
fetches.

| Option | Value | Why |
| --- | --- | --- |
| `remote.origin.followRemoteHEAD` | `always` | A change of the remote's default branch reaches the clone with the next fetch (REPO-8) |
| `gc.reflogExpire` and `gc.reflogExpireUnreachable` | `never` | Removing a workspace reads its worktrees' reflogs to find branches an agent used ([destroying.md](destroying.md)), and git's cleanup would delete the old entries |
| `gc.worktreePruneExpire` | `never` | Git's cleanup would forget a worktree whose folder is missing, and a folder that was moved by hand could not be moved back (WORK-2) |

Remote branches are fetched to `refs/remotes/origin/`. `refs/heads/` holds only
the branches Boss made for workspaces.

**Reason.** One clone for all workspaces means that history is downloaded and
stored once, and a new worktree takes no network time after a fetch.

A branch in `refs/heads/` can hold work, so Boss has to be able to tell which
ones do. When only workspaces have branches there, every one of them matters.

The reflog settings were tested with git 2.56.1. With git's defaults, `git gc`
deleted all four entries of a worktree's reflog that were 100 days old, and with
both settings it kept them. Git can start this cleanup by itself after a fetch.
The cost is a reflog that grows by one short line for each commit or checkout.

`git clone --bare` does not give this layout. Measured with git 2.56.1, it
copies every remote branch into `refs/heads/` and sets no refspec, so a later
`git fetch` updates none of them. In one tool built on it, the copies went out
of date and looked like workspace branches, and it needed code to find and
delete them. With `git init --bare` and `git remote add`, the same git version
set the right refspec, and `refs/heads/` was empty after the fetch.

**Acceptance.**
- After a clone is made from a remote with 30 branches, `refs/heads/` is empty
  and `refs/remotes/origin/` has all 30.
- A commit pushed to the remote is at `origin/<branch>` after the next fetch,
  and no branch in `refs/heads/` moved.
- Two workspaces with the same repository share one clone.

**Rejected.**
- **Worktrees of the user's own checkout.** The user's branch list would fill
  with workspace branches, and Boss would change the configuration of a
  repository it does not own (P3).
- **A full clone for each workspace.** It needs no lock, and downloads and
  stores the whole history each time.

### REPO-6. A clone exists only once it is complete

**Requirement.** Boss makes the clone in a temporary folder beside its final
place, and renames it into place after the first fetch succeeds. It does this
under the repository's lock (REPO-7). The next command that needs the clone
takes the lock and deletes any temporary folder that a killed process left.

**Reason.** The first fetch of a large repository can take minutes, and it can
fail or be interrupted. With the rename, a clone that is in place is always
usable, so no command has to check for a half-made one.

**Acceptance.**
- A process killed during the first fetch leaves no `<name>.git`. The next
  command deletes what is left and makes the clone.
- Two processes that need the same missing clone at once make it once, and both
  succeed.

### REPO-7. One process at a time changes a clone

**Requirement.** Boss holds a lock for the repository while git changes the
clone: a fetch, adding or removing a worktree, creating or deleting a branch or
another ref, changing the clone's configuration, and a push. It takes the lock
for each git command, or for a short group that must not be separated, and never
for a whole Boss command. Waiting prints which repository is waited for. The
lock's form is defined in [state-and-locks.md](state-and-locks.md).

Git commands that an agent runs in a worktree do not take this lock.

**Reason.** Git commands that change one clone at the same time can fail, and
git does not retry them. Measured with git 2.56.1 on one bare clone, with 30
pairs of fetches started together after a new commit on the remote, one fetch of
every pair failed, with the error `cannot lock ref`. The ref had changed between
the moment git read it and the moment it wrote it. Of 80 `git worktree add`
commands, started 40 at a time, one failed because it read another's unfinished
files.

A lock held for a whole command would make every other workspace with the
repository wait while a large one is created.

An agent's own `git fetch` can still collide with Boss's. One of the two then
fails with git's error, and running it again works. Boss runs its own fetch once
more when the error is a ref lock.

**Acceptance.**
- Two workspaces with the same repository, synced at the same moment 30 times,
  succeed every time.
- 40 workspaces created at once from one repository all succeed.
- While one workspace is being created from three repositories, a command that
  needs only the first is not delayed until the whole creation ends.

**Rejected.** Retrying without a lock. A retry can collide again, and the
failure above in `git worktree add` has an error message that does not say it
was a collision.

### REPO-8. The default branch is the one the remote names

**Requirement.** Boss reads a repository's default branch from `origin/HEAD` and
never assumes a name such as `main`. When that does not lead to a commit, Boss
asks the remote once, with `git remote set-head origin --auto`, and reads it
again. If that fails too, the command stops with git's error. Boss needs git
2.48 or later, and refuses to run with an older one.

**Reason.** Repositories use different names, and a remote can change its
default. By default, git sets `origin/HEAD` once and does not change it.
Measured with git 2.56.1, after the remote changed its default branch, a fetch
left `origin/HEAD` on the old one, and with `followRemoteHEAD` set to `always`
it followed. The option was added in git 2.48. An older git ignores it, and a
new workspace would then start from the old default branch with no error, for as
long as that branch exists.

A target set by the user ([landing.md](landing.md)) is used as written.

**Acceptance.**
- A repository whose default branch is `trunk` works with no setting.
- After the remote's default branch changes from `main` to `trunk`, the next
  fetch makes new workspaces start from `trunk`, whether `main` was deleted or
  kept.
- With git 2.47, a command stops and names the version it needs.

## Fetching

### REPO-9. A fetch happens when a command needs one, and at most four run at once

**Requirement.** Boss fetches as part of a command: creating a workspace, adding
a repository to one, syncing, landing (with `--check` too) and removing. `boss
repo remove` fetches too. Each repository is fetched once in a command, and
again when a landing starts over (LAND-6). At most four fetches run at a time in
one command.

Creating a workspace, or adding a repository to one, does not fetch a code
repository again within five minutes of its last fetch, unless the branch it
should start from is not in the clone. A plan repository is always fetched. The
other three always fetch. A command that only shows information does not fetch
unless it is given `--fetch`, where it has that flag (HOME-6), and says when
each repository was last fetched.

A fetch uses `--prune`, so a branch deleted on the remote is deleted from
`refs/remotes/origin/`.

When a fetch fails while a workspace is created, Boss stops the others and
creates nothing. When one fails during a sync, the other repositories are still
synced, and the command reports the failure and exits non-zero. A landing stops
before it changes anything. A removal goes on and keeps the branches (SAFE-3),
and `boss repo remove` is refused.

The runner's server also fetches by itself (SERV-7).

**Reason.** A fetch with nothing new is almost all connection time. In one
measured case, five of them took 7.5 seconds one after another and 1.75 seconds
together. In the same case, about 20 connections to GitHub within 12 seconds
made it refuse the machine for about four minutes. Five at once caused no
refusal. Four is below that, and leaves room for a fetch by an agent. It has not
been tested against other hosts.

Code that is five minutes old is a fair start, because landing fetches and
rebases anyway. A plan is different: a user often pushes one and creates its
workspace at once, and an old copy would not have it. Landing has to fetch,
since it compares the approved files with the target as it is now.

Without `--prune`, a deleted branch `fix` stays in the clone, and git then
cannot fetch a new branch named `fix/login`, because one name would have to be
both a file and a folder.

**Acceptance.**
- Creating a workspace with six repositories never has more than four fetches
  running.
- Creating two workspaces from one repository within a minute fetches it once.
- A plan pushed one minute after the last fetch is in a workspace created right
  after the push.
- A command that shows a workspace works with the network down.
- With one of three repositories unreachable, creating a workspace leaves no
  folder and no branch, and a sync updates the other two.

**Rejected.**
- **Fetching on a timer.** It needs a process that is always running, and the
  core has none.
- **One limit for the whole machine.** Several commands at once can open more
  than four connections together. A shared limit would need another lock, and
  the refusal was seen only at about 20.

### REPO-10. Git never waits for input, and always ends

**Requirement.** Every git command Boss starts:

- runs in its own session with `GIT_TERMINAL_PROMPT=0`, an empty `GIT_ASKPASS`
  and `SSH_ASKPASS_REQUIRE=never`, so git and ssh cannot ask for a password on a
  terminal or in a window
- has a time limit: 30 minutes for one that uses the network, and 5 minutes for
  any other
- ends within about a minute when the remote no longer answers, through these
  settings: `ConnectTimeout=30`, `ServerAliveInterval=15` and
  `ServerAliveCountMax=4` for ssh, and `http.keepAliveIdle=15` and
  `http.keepAliveInterval=5` for HTTPS. Boss leaves out the ones for ssh when
  the user has set `core.sshCommand`, `GIT_SSH_COMMAND` or `GIT_SSH`, and the
  ones for HTTPS when the user has set either of the two.
- gets SIGTERM, sent to its whole process group, when it is cancelled or runs
  out of time, and SIGKILL only if it is still running 5 seconds later.

Boss handles SIGINT and SIGTERM itself and cancels the git commands it started,
because Ctrl-C in a terminal does not reach a process in another session.

When a remote refuses the user's credentials, the error names the fix: a git
credential helper for HTTPS, or the key added to the ssh agent.

**Reason.** An agent often runs Boss, and nobody would see a prompt. The command
would wait while it holds a lock. Turning off the terminal prompt is not enough:
with only `GIT_TERMINAL_PROMPT=0`, git 2.56.1 still ran the password program
that `GIT_ASKPASS` named, and with an empty `GIT_ASKPASS` it ran none, even when
`core.askPass` or `SSH_ASKPASS` named one. The ssh setting comes from ssh's
manual and was not tested. The time limit is the last resort for a connection
that has stopped responding.

A command that waits for a dead connection holds the repository's lock (LOCK-4),
so for 30 minutes no other command could use the clone. Both kinds of ssh
setting are needed. Tested with OpenSSH 10.6 and shorter times, against a server
that never answers: `ConnectTimeout` alone ended the wait when the server sent
nothing at all, and not when it stopped after its first line. With the keepalive
settings too, that ended as well. The minute for HTTPS is calculated from the
settings and the system's nine attempts, and was not tested.

SIGTERM lets git delete its lock files. After SIGKILL they stay, and a later
command that needs the same lock fails until someone deletes the file.

The cost is that a user with a passphrase on an ssh key has to add it to the
agent first. The two limits are assumed to be long enough, not measured.

**Acceptance.**
- With no credentials available, a fetch of a private repository over HTTPS
  fails without waiting, and so does one over ssh with a locked key.
- Pressing Ctrl-C during a fetch leaves no `.lock` file in the clone.
- A remote that accepts a connection and never answers ends in an error within
  90 seconds, and the lock is free afterwards.

**Rejected.** Setting `GIT_SSH_COMMAND` always, with ssh's batch
mode. It would replace an ssh command that the user has configured in git.

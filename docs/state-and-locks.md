# State and locks

Boss's core has no process that runs all the time. Each command reads its files,
does its work and ends, and several can run at once: two agents, or an agent and
the user. The runner's server uses the same files and locks. This document says
where the files are, how they are written, and which commands wait for each
other.

## Files

### LOCK-1. Settings, clones and state are in three folders

**Requirement.** Boss keeps its files in three folders, and follows the XDG
variables where they are set:

| Folder | Default | What it holds |
| --- | --- | --- |
| Settings | `~/.config/boss/` | `repositories.json` (REPO-1) and `settings.json` (WORK-1) |
| Clones | `~/.local/share/boss/clones/` | One bare clone for each repository (REPO-6) |
| State | `~/.local/state/boss/` | Everything below |

The state folder holds:

| Path | What it is |
| --- | --- |
| `workspaces/<name>.json` | The record of one workspace (WORK-2) |
| `removed.jsonl` | One line for each removed workspace (SAFE-6) |
| `kept/<name>-<time>/` | What is kept of a removed workspace for 30 days: copies of ignored files (SAFE-5) and its logs |
| `logs/<name>/` | Gate logs (INST-3) and setup logs (WORK-7). A removal moves them into the folder above |
| `fetched/<repository>.json` | When a clone was last fetched (REPO-9). Deleted when the remote changes or the clone is deleted |
| `locks/` | Lock files (LOCK-3, LOCK-4, AGENT-3, TASK-7, SERV-1) |
| `conversations/<ID>/` | The record of one conversation of the runner (AGENT-2) |
| `tasks/<ID>.json`, `tasks/<ID>/` | The record of one task of the runner (TASK-1), and the events of its runs (TASK-7) |
| `assistant/` | The folder in which Boss's assistant runs, with its notes (ASST-6) |
| `devices.json` | The devices that get notifications, and the keys for them (SET-6). Its mode is 0600 |
| `durations.json` | The last five durations of each command (SCR-4). It can be deleted at any time |
| `server.json` | The address on the tailnet (SERV-3) |
| `server.log`, `server.log.1` | The log of the runner's server (SERV-9), and on macOS `service.log` (SERV-2) |
| `sockets/` | One Unix socket for each running agent (AGENT-2) |

Boss creates the state folder with mode 0700. It writes nothing into a
repository's worktree, apart from what git writes there.

**Reason.** The user edits and copies the settings, so nothing in that folder
changes by itself. The clones can hold the only copy of a commit, so they are
not in a cache folder, which a cleanup program may empty.

The mode is there because logs and copied files can contain passwords.

**Acceptance.**
- With the three XDG variables set to a test's own folders, no command reads or
  writes a Boss file anywhere else.
- Another user cannot list the state folder.
- After a workspace is created with `--no-setup`, `git status` in each worktree
  shows nothing.

### LOCK-2. A file is replaced whole, after it is read again under a lock

**Requirement.** Boss changes its own JSON files the way Ratchet changes a plan
(Ratchet's CON-1), with the same code: it locks the file's folder, reads the
file, makes the change, writes a new temporary file, and renames it over the old
one. It takes that lock only for the read and the write, never while git or a
gate runs. A reader takes no lock.

Only the command that is meant to create a file creates it, and it fails when
the file is there already. For any other command, a file that is missing is an
error (Ratchet's CON-5). A line is added to `removed.jsonl` under the same lock.
A last line that a crash left unfinished is ignored when the file is read, and
is cut off before the next line is added.

Each file has a `version`. A file with a higher version than the running Boss
supports is refused, and nothing is changed. So is a file that cannot be read,
and the error gives its path. Boss never replaces such a file with an empty one.

When one workspace's record cannot be read, `boss workspace list` shows it with
the error and lists the others.

**Reason.** Without the lock, two commands can both read the list, each add a
repository, and write it back, and one of the additions is lost. In one measured
case, 30 processes each added a repository at once. Between 15 and 22 succeeded
in each of three runs, and in one run a repository was missing although its
command had reported success.

A record that Boss cannot read still says that a workspace exists. Treating it
as missing would leave the worktrees and branches with nothing that lists them.

**Acceptance.**
- 30 separate `boss repo add` processes started at once all succeed, and the
  list has 30 more entries.
- With one damaged record, the other workspaces can be listed, synced and
  removed.
- After `kill -9` during a write, the file is either the old one or the new one.

## Locks

### LOCK-3. One command at a time changes a workspace

**Requirement.** A command that changes a workspace locks
`locks/workspace-<name>.lock` from its start to its end. These are create,
setup, adding and removing repositories, changing the project or the base, sync,
approve, land and remove. The commands that only show something, including `land
--check`, take no workspace lock.

The holder writes its command, its process ID and its start time into the file.
A second command tries for 5 seconds, and is then refused with those three.

A command never holds two workspace locks. When it has to write something in
another workspace's record, such as whether a base has landed (LAND-9), it uses
only the lock of LOCK-2, and changes only that key. `boss workspace base` checks
under that lock that no two workspaces would wait for each other (LAND-9), so
two commands started together cannot create such a pair.

`boss workspace create --on` and `boss workspace base --on` are refused while
the other workspace has an unfinished operation or its lock stays held for 5
seconds, because its branch may be about to move back.

**Reason.** A landing rebases the worktrees and runs gates in them for minutes.
A sync or a second landing in the same folders would change what is being
tested.

The second command is refused and does not wait, because the first can take as
long as the gates. An agent that waits looks as if it had stopped, and the
message tells it what to wait for.

If a command could hold two workspace locks, two workspaces based on each
other's work could each wait for the other.

**Acceptance.**
- A sync during a landing in the same workspace is refused within 6 seconds, and
  names the landing's process ID.
- `boss workspace show` answers during a landing.
- Creating a workspace on one that is landing is refused, and works when the
  landing is over.
- A workspace can be removed while another one that is based on it is landing,
  and the other's record then says whether the base had landed.
- Two `boss workspace create export` commands started together do not both
  create it.

### LOCK-4. A repository's lock is held for one git command

**Requirement.** The lock of REPO-7 is `locks/repository-<name>.lock`. A command
waits for it until the command is cancelled. After 2 seconds it prints which
repository it waits for, and which process has the lock.

Under this lock, Boss reads again whatever the change depends on:

- before it deletes a branch, whether another workspace uses the branch or is
  based on it
- before it deletes a clone, whether a workspace uses the repository
- before it adds a worktree, whether the repository is still in the list.

A command that starts to use a repository or a branch (`create`, `repo add` and
`base`) writes that to its record before it takes this lock, so a command that
deletes something sees it.

**Reason.** This lock is held for one git command, which ends or reaches its
time limit (REPO-10), so waiting is right here. A fetch of a large repository
can still take minutes, and the message shows that the command has not stopped.

Reading again closes a gap. Without it, `boss repo remove api` could find that
no workspace uses `api`, a new workspace could then be recorded, and the clone
would be deleted under it.

**Acceptance.**
- `boss repo remove api` and `boss workspace create export --repo api`, started
  together many times, never leave a workspace without its clone.
- A branch that a new workspace was just based on is not deleted by a removal
  that started earlier.

### LOCK-5. Locks are taken in one order, and end with the process

**Requirement.** Every lock is a `flock` on an open file. A process takes them
in this order and never the other way: the server's lock (SERV-1), the lock of
one conversation's agent or of one task's run (AGENT-3, TASK-7), the workspace
lock, the lock that says an agent uses the workspace (AGENT-3), one repository
lock, the lock of LOCK-2. It holds at most one repository lock. Ratchet's locks
come last, and Boss holds none of its own file locks (LOCK-2) while it calls
Ratchet.

Boss never deletes a file in `locks/`. It closes the descriptors when it starts
another program.

The state folder has to be on a local disk. On a network file system where
`flock` fails, Boss refuses to run and says why.

**Reason.** Two commands that take the same two locks in opposite orders can
wait for each other forever.

The kernel releases a `flock` when its process ends for any reason, so a killed
command leaves nothing to clean up. A file with a process ID in it would need
someone to decide whether that process is still the same one.

Deleting a lock file breaks the lock. In a test, one process held a lock, the
file was deleted, and a second process made a new file with the same name and
got the lock as well.

*The cost.* When Boss is killed with SIGKILL, a git command it started can go on
without the lock. In a test, the lock was free while the child process was still
running. The next command may then fail with git's own lock error, and succeeds
when it is run again. If the child kept the lock, any program that git leaves in
the background would hold it too, and other workspaces would wait for something
they cannot see.

**Acceptance.**
- A test records the order in which each command and each process of the runner
  takes its locks, and fails on any other order.
- After `kill -9` of a landing, the next command in that workspace gets the lock
  at once.

**Rejected.** One lock for everything. A landing would stop every other
workspace for as long as its gates run.

### LOCK-6. Boss never deletes a lock file that git made

**Requirement.** A command that will change a worktree first looks for git's own
lock files in it, such as `index.lock`, and waits up to 5 seconds for them to
go. When git fails on such a file later, Boss tries again for the same time, and
aborts a rebase that stopped on it before it starts the rebase again. If the
file is still there, the command fails, and the message gives the file's path
and its age. It says to check that no git command is running in that worktree
and then to delete the file.

**Reason.** An agent's `git commit` takes the same lock for a moment, so a short
wait solves the common case. A file that stays was left by a git command that
was killed. Boss cannot tell that from a slow command that is still running, and
deleting the lock of a running command can damage the index.

**Acceptance.**
- A sync that starts during an agent's commit succeeds.
- With an old `index.lock` in a worktree, a landing fails before it changes
  anything, and names the file.

## After a crash

### LOCK-7. The record says what a command was doing

**Requirement.** Before a command makes a change that takes several steps, it
writes an entry into the workspace's record: the operation, and for each branch
it will move, the commit the branch is at, the base and the starting commit it
will have afterwards, and later the commit Boss moved it to. The entry also has
an ID for the operation, and the process group and start time of the git command
that is running. Every program that Boss or Ratchet starts for the operation,
gates included, gets the ID in the environment variable `BOSS_OPERATION`. The
command removes the entry when it has finished or has put everything back.

A later command that gets the workspace lock and finds an entry knows that the
first one was killed. It then recovers by these rules:

1. When the process group in the entry still runs, it waits up to 5 seconds, and
   is then refused with the group's ID. The start time shows that the group's ID
   was not given to another program since. On Linux it does the same for any
   process that has the operation's ID in its environment
   (`/proc/<pid>/environ`), and prints each one's process ID and command.
2. It moves a branch back only when the branch is at the commit Boss moved it
   to, or is inside a rebase that Boss started. A branch that has any other
   commit stays where it is, and the output names the branch and both commits.
3. A rebase that had finished counts as done, and its base and starting commit
   are written to the record.

| Operation | What happens next |
| --- | --- |
| Creating (WORK-3) | The next `create` with that name cleans up and starts again. `remove` cleans up and stops there. |
| Adding repositories (WORK-8) | The next command that changes the workspace takes out the ones that were not finished, after the checks of SAFE-1 |
| Rebasing in a sync, or changing a base (WORK-9, LAND-9) | The next command that changes the workspace aborts an unfinished rebase. Repositories that were finished stay as they are. |
| Landing (LAND-5) | Every command that changes the workspace is refused until `boss workspace land --undo` |
| Removing a workspace or repositories (SAFE-6) | Before any worktree was deleted, the entry is cleared. After that, only the same removal continues it. |

`boss workspace show` and `boss workspace list` print an operation as
unfinished, with the command that continues, when no process has the lock. They
test that with a shared `flock` that does not wait, and then read the record
again.

**Reason.** The lock says that a command is running, and the record says that
one was. Together they tell a crash from a command that is still at work.

An agent may not notice that a command was killed, and keep working. Tested with
git 2.56.1, `git reset --keep` to the old commit removed a commit that was made
afterwards, with no message. So Boss moves only what it can show is its own.

The starting commit has to change together with the branch. In a test, a
finished rebase was run again with the old starting commit, and git put two of
the target's own commits on the branch.

Git goes on when Boss is killed. In a test, a rebase was still running after its
parent process was gone. A gate can go on too, and could write files while a
landing is undone, or run beside the gates of the next one. On macOS, Boss does
not find a gate that was left running, because reading another process's
environment there has not been tested.

Landing is not put back automatically, because a part of it may be published
already. The user should see that before anything moves.

**Acceptance.**
- On Linux, after a kill during a gate that sleeps, `land --undo` is refused and
  names the gate's process, and works when the gate has ended.
- For each row, a test kills Boss in the middle, runs the next command, and
  finds no lost commit or file.
- A commit made after a killed landing is still on its branch after `land
  --undo`, and the output names it.
- After a kill between a rebase and the write that follows, the next landing
  publishes only the workspace's own commits.
- While a landing runs, `boss workspace show` prints it as running and not as
  unfinished.

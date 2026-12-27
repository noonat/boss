# Commands

Boss is one program, `boss`, used by the user in a terminal, by agents in a
shell, and by other programs through its JSON output. This document lists its
commands and defines what they have in common: flags, refusals, JSON and exit
codes. What each command does is in the document that the tables name.

## The commands

### CMD-1. Commands are grouped by what they act on

**Requirement.** The first word after `boss` names the kind of thing, and the
next one says what to do with it. `boss ws` is the same as `boss workspace`.
There are no other aliases.

Repositories:

| Command | What it does | Defined in |
| --- | --- | --- |
| `boss repo list` | Prints each repository with its settings, and whether it has a clone | below |
| `boss repo add <remote>` | Adds one to the list and clones it | REPO-2 |
| `boss repo edit <name>` | Changes its settings | REPO-3 |
| `boss repo remove <name>` | Removes it and its clone | REPO-3 |
| `boss repo import <file>` | Adds the entries of another list | REPO-4 |

Projects:

| Command | What it does | Defined in |
| --- | --- | --- |
| `boss project list` | Prints the projects that have been pushed | HOME-6 |
| `boss project show <repository>:<project>` | Prints a project's plans and their status | HOME-6 |
| `boss project branch <repository>:<project> <branch>` | Sets a project branch. `--none` in place of the branch removes it | HOME-5 |

Workspaces:

| Command | What it does | Defined in |
| --- | --- | --- |
| `boss workspace list` | Prints one line for each. `--removed` prints the removed ones | WORK-10, SAFE-6 |
| `boss workspace show` | Prints one in detail | WORK-10 |
| `boss workspace create <name>` | Creates one | WORK-3 |
| `boss workspace setup [<repository>]` | Runs the setup commands again | WORK-7 |
| `boss workspace repo add <repository>...` | Adds repositories | WORK-8 |
| `boss workspace repo remove <repository>...` | Removes repositories | WORK-8 |
| `boss workspace project <repository>:<project>` | Changes the project. `--none` in its place removes it | HOME-2 |
| `boss workspace base <repository>` | Changes what the work is based on | LAND-9 |
| `boss workspace sync` | Fetches, and moves branches where nothing can be lost | WORK-9 |
| `boss workspace approve <ID>` | Records the user's approval | LAND-2 |
| `boss workspace land` | Lands the approved changes. `--check` only shows them, and `--undo` puts back a landing that stopped | LAND-3 to LAND-6 |
| `boss workspace remove <name>` | Removes one | SAFE-1 |

The runner's server:

| Command | What it does | Defined in |
| --- | --- | --- |
| `boss server run` | Runs it in the terminal | SERV-1 |
| `boss server install` | Sets it up as a service, and restarts it. `--tailnet` also serves the page on the tailnet | SERV-2, SERV-3 |
| `boss server uninstall` | Removes the service | SERV-1 |
| `boss server status` | Says whether it runs, and where | SERV-1 |

The program itself:

| Command | What it does | Defined in |
| --- | --- | --- |
| `boss install` | Sets up Claude Code | INST-5 |
| `boss doc` | Prints the rules for an agent. `boss doc json` prints the JSON shapes | INST-4 |
| `boss version` | Prints the version, and the version of Ratchet it was built with | below |

`boss repo list` uses only local information. Boss checks a remote by the rules
of REPO-2 each time it reads the list, because the user can edit the file, and
an error about a remote with a password does not print the remote.

`boss version` prints both versions from the program itself, and needs no
settings file and no git.

`create` and `remove` take the workspace's name as an argument. The other
workspace commands act on the workspace the shell is in, or on the one that
`--workspace <name>` names (WORK-2).

**Reason.** With the kind of thing first, `boss repo remove` and `boss workspace
repo remove` cannot be mistaken for each other, and `boss workspace --help`
lists everything that can be done with a workspace.

`remove` always needs a name, because it is the command where the wrong folder
costs the most.

**Acceptance.**
- `boss ws list` and `boss workspace list` print the same.
- `boss workspace remove` with no name is refused, also inside a workspace.
- A test compares these tables with the program's own list of commands, and
  fails on a difference in either direction.

### CMD-2. Flags come after the command words

**Requirement.** A flag is accepted only after the last command word. `boss
workspace land --workspace export` works, and `boss --workspace export workspace
land` is refused with the form that works (INST-5). Flags and arguments after
that can be in any order. The one exception is `--help`, which also works after
`boss` and after a group, such as `boss workspace --help`.

A flag is written with two dashes and its whole name. `-discard` and `--disc`
are refused. A flag with a value takes exactly one, and a flag marked "repeats"
can be given more than once.

`--json` prints JSON in place of text (CMD-5), and is on every command. `--help`
prints the command's use, its flags and one example. `--workspace <name>` is on
every workspace command except `list`, `create` and `remove`. The others are:

| Command | Flags |
| --- | --- |
| `repo add`, `repo edit` | `--description <text>`, `--plans <folder>`, `--with-code <yes or no>`, `--no-plans`, `--land <merge or pull_request>`, `--target <branch>` |
| `repo add` | `--name <name>` |
| `repo edit` | `--remote <remote>` |
| `repo remove` | `--discard <ID>` |
| `project list`, `project show` | `--fetch` |
| `project branch` | `--none` |
| `workspace list` | `--removed` |
| `workspace create` | `--repo <repository>` (repeats), `--project <repository>:<project>`, `--also <project>` (repeats), `--plan <repository>:<path>`, `--target <branch>`, `--base <repository>=<branch>` (repeats), `--on <workspace>`, `--branch <name>`, `--fresh`, `--at <folder>`, `--no-setup` |
| `workspace project` | `--also <project>` (repeats), `--none` |
| `workspace repo add` | `--base <repository>=<branch>` (repeats), `--on <workspace>`, `--fresh`, `--no-setup` |
| `workspace base` | one of `--on <workspace>`, `--remote-branch <branch>` and `--default` |
| `workspace land` | `--check`, `--undo`, `--plan <path>`, `--no-plan`, `--title <text>`, `--body-file <file>` |
| `workspace remove`, `workspace repo remove` | `--discard <ID>`, `--missing`, `--no-copies` |

`--plans .` means the repository's root. `--plans` without `--with-code` is
refused for a repository that has no `plans` setting yet, because Boss does not
guess the answer (HOME-1). `--title` and `--body-file` apply to every pull
request of the landing.

Claude Code asks the user before `--with-code` or `--land` is used (INST-5).
With `--with-code no`, changes are pushed with no approval, and with `--land
merge`, they go to the target with no pull request.

An unknown command, an unknown flag, a missing argument and an extra argument
are refused, and the message names the closest one that exists. Boss never runs
a command that is only close to what was typed.

**Reason.** Claude Code matches an `ask` rule with the start of the command, so
a flag before the command words would get past it (INST-5). A single dash or a
shortened name would get past a rule for the whole flag in the same way. An
agent can also add a flag to the end of a command that Boss printed.

**Acceptance.**
- `boss workspace shwo` is refused and names `show`.
- Each flag in the table is in its command's `--help`, and no other flag is.
- `boss workspace remove export -discard <ID>` is refused, and removes nothing.
- `boss repo add <remote> --plans .` is refused, and the message names both
  values of `--with-code`.

## Output

### CMD-3. A command ends by saying what to do next

**Requirement.** Results go to standard output. Progress, warnings and the live
output of gates go to standard error.

A command that changes something ends its text with a line that starts with
`next:`, and gives the next command in full, or says what the user has to
decide. For example, `create` names the folder to start an agent in. When only
the approval is missing, `land --check` says to show its output to the user and
stop, and gives the approve command as the one to run after the user agrees. The
line is in the text only, and not in JSON.

A command that waits for more than 2 seconds says what it waits for: a lock, a
fetch or a gate.

Color is used only on a terminal, and not when `NO_COLOR` is set. No information
is given by color alone.

**Reason.** An agent reads the end of the output to decide what to do. When it
has to work out the next command itself, it can choose a git command that skips
Boss's checks.

**Acceptance.**
- A test runs each command that a `next:` line prints, and it is accepted.
- `boss workspace show --json 2>/dev/null` prints one JSON document and nothing
  else.

### CMD-4. A refusal has a code, and says how to fix it

**Requirement.** A refusal says what stopped the command and names each
repository, branch or file involved. When a command fixes it, that command is
printed in full.

A command that skips a check, with `--discard`, `--missing`, `--no-copies` or
`--no-plan`, is printed on a line that starts with `only if the user decides:`.
It is never printed as the fix (INST-4). The refusal `not-approved` says to ask
the user, and does not print the approve command as a fix either.

Each refusal has one code from this table:

| Code | When | Defined in |
| --- | --- | --- |
| `usage` | The command line is wrong | CMD-2 |
| `bad-settings` | One of Boss's settings files or records cannot be read, has an unknown key, or is newer than this Boss | REPO-1, LOCK-2 |
| `unknown-name` | No repository, project, workspace or branch has the name | REPO-1, HOME-2, WORK-2, WORK-4 |
| `ambiguous` | A project was named without its repository, and several repositories hold plans | HOME-2 |
| `no-workspace` | The shell is in no workspace, and none was named | WORK-2 |
| `bad-name` | A name or a branch name is not allowed | REPO-2, WORK-1 |
| `bad-folder` | The workspace folder would be inside a git work tree | WORK-1 |
| `name-taken` | The name, the remote or the folder is in use | REPO-2, WORK-1 |
| `bad-remote` | The remote contains a password, or is not a form Boss accepts | REPO-2 |
| `remote-differs` | The clone's remote is not the one in the list | REPO-3 |
| `in-use` | A workspace, or a worktree that Boss has no record of, uses the repository | REPO-3 |
| `last-repository` | The workspace's only repository would be removed | WORK-8 |
| `not-github` | The method is `pull_request` and the repository is not on GitHub | LAND-1 |
| `git-too-old` | Git is older than Boss needs | REPO-8 |
| `missing-program` | `git`, `gh`, `eyeball` or `claude` is needed and not found, or is not logged in | LAND-7, INST-5 |
| `fetch-failed` | A repository could not be fetched or cloned | REPO-2, REPO-9 |
| `not-pushed` | The plan or project is not on the target | HOME-3 |
| `no-plans-setting` | The repository has no `plans` setting | HOME-1 |
| `unpushed-plans` | The project cannot change while plan changes are not on the target | HOME-2 |
| `different-target` | The new project has another target than the workspace | HOME-2 |
| `branch-in-use` | Another worktree has the branch | WORK-5 |
| `branch-exists` | `--fresh` was given and the branch has work | WORK-5 |
| `nothing-shared` | `--on` names a workspace that has no code repository in common | WORK-4 |
| `workspace-missing` | The workspace's folder, or a worktree in it, is missing | WORK-2, SAFE-7 |
| `nothing-missing` | `--missing` was given and no folder is missing | SAFE-7 |
| `busy` | Another command is changing the workspace | LOCK-3 |
| `unfinished` | An earlier command was killed, and has to be continued or put back first | LOCK-7 |
| `git-lock` | A lock file of git's is in the way | LOCK-6 |
| `uncommitted` | A worktree has uncommitted files or an unfinished git operation | LAND-4, WORK-9 |
| `wrong-branch` | A worktree is not on the workspace branch | LAND-4 |
| `would-lose` | A removal would delete something that is nowhere else | SAFE-1, REPO-3 |
| `run-active` | A Ratchet run is working on the plan | LAND-4, SAFE-1 |
| `agent-active` | An agent of the runner is working in the workspace | SAFE-1, AGENT-3 |
| `plan-not-ready` | The plan is not ready to land, or it is not clear which plan it is | LAND-4 |
| `not-approved` | A repository's changes are not approved | LAND-2 |
| `nothing-to-land` | No repository has changes that have not landed | LAND-4 |
| `changed-since` | What an ID stands for has changed | LAND-2, SAFE-2, REPO-3 |
| `base-not-landed` | The work that this is based on has not landed | LAND-9 |
| `base-cycle` | Two workspaces would wait for each other | LAND-9 |
| `target-changed` | The target changed a file that the approval covers | LAND-5 |
| `conflict` | A rebase stopped on a conflict and was aborted | LAND-5, WORK-9 |
| `gate-failed` | A gate failed during a landing | LAND-5 |
| `changed-during` | A worktree changed while the landing ran | LAND-5 |
| `setup-failed` | A setup command failed. The workspace was created | WORK-7 |
| `skill-conflict` | Claude Code has a skill or a marketplace named `boss` that Boss did not install | INST-5 |
| `bad-markers` | The markers in `AGENTS.md` are damaged. The change to the workspace was made | INST-1 |
| `push-refused` | The remote refused a push | LAND-6 |
| `remote-ahead` | The remote's branch has a commit that this workspace does not | LAND-7 |
| `pull-request-failed` | The branch was pushed, and `gh` could not open or update the pull request | LAND-6 |
| `cancelled` | The command was interrupted, or a git command ran out of time | REPO-10 |
| `git-failed` | Git failed in any other way. The message contains git's own | REPO-10 |
| `io` | A file or folder could not be read or written | LOCK-1 |

A code is never renamed, and never used for something else. A refusal by
Ratchet's library keeps Ratchet's code, and the field `tool` says `ratchet`.

**Reason.** A refusal that ends with a command tells an agent what to do. One
that only describes the problem leaves it to guess.

The commands that skip a check are kept apart, because an agent runs what a
refusal gives as the fix.

A program that uses Boss needs something to test that does not change when the
wording is improved.

**Acceptance.**
- One test for each row causes the refusal and checks the code. Where a fix is
  printed, it runs the fix.
- A test fails when Boss can return a code that is not in the table.
- The `fix` of a refusal never contains one of the four flags or `approve`.

### CMD-5. Every command can print JSON

**Requirement.** With `--json`, a command prints one JSON document that has
every fact the text has. The rules are Ratchet's (AGC-13): field names in
`snake_case`, a field without a value is left out, times are in RFC 3339 with an
offset, and later versions only add fields. There is one exception: a number or
an answer that Boss could not find out is left out, even where the field is
required, and its name is in the list `unknown` of the same object.

| Commands | Document |
| --- | --- |
| `repo list` | `{"repositories": [...]}` |
| `project list` | `{"projects": [...]}` |
| `project show` | `{"project": {...}}` |
| `workspace list` | `{"workspaces": [...]}`, or `{"removed": [...]}` with `--removed` |
| `workspace show` | `{"workspace": {...}}` |
| `workspace land --check` | `{"check": {...}}`, also when it exits 1 |
| A command that changes repositories, a project or a workspace, and `install` | `{"results": [...]}`, one result for each repository or entry |
| `doc` | `{"text": "..."}` |
| `server status`, `server install` and `server uninstall` | `{"server": {...}}`. `server run` has no `--json`. |
| `version` | `{"version": "...", "ratchet": "..."}` |
| Any command that was refused before it changed anything | `{"error": {...}}` |

A command that fails after it has begun prints `results`, with the `error` in
each result that did not succeed.

An error has the fields of Ratchet's error object, with `tool` when Ratchet
refused, and `ask_user`: the commands that skip a check, which the text prints
as `only if the user decides:`.

A repository in the list has `name`, `remote`, `description`, `plans` and `land`
as in the settings file (REPO-1), and `cloned` and `fetched`. A project has
`repository`, `name`, `branch` when it has a project branch, `workspaces`
(names, and for each whether it has changes that are not pushed), and in
`project show`, `plans`: each with its path, title, ID, and approval and work
status from Ratchet. A removed workspace has `name`, `removed` (the time),
`copies` (the folder), and `branches`: each with its repository, name, latest
commit and whether it was kept.

A workspace has `name`, `folder`, `missing` when the folder is, `error` when its
record cannot be read, `branch`, `created`, `project`, `plan` (its path, and the
approval and work status from Ratchet), `unfinished` when a command was killed,
`running` when one is at work, and `repositories`. Each repository in it has:

| Field | Type | Holds |
| --- | --- | --- |
| `name`, `folder` | string | |
| `missing` | boolean, optional | The worktree's folder is missing |
| `branch` | string, optional | The branch the worktree is on |
| `target`, `method` | string | Where and how it lands |
| `base` | object | `kind` (`target`, `workspace` or `branch`) and `name` |
| `starting_commit`, `latest_commit` | string | Full commit IDs |
| `uncommitted` | integer | Files changed or untracked |
| `only_here` | integer | Commits that no remote has |
| `ahead`, `behind` | integer | Compared with the base |
| `state` | string | `no-changes`, `changed`, `in-pull-request` or `landed` |
| `approved` | object, optional | `by` (`eyeball` or `session`), and `review` or `time` |
| `pull_request` | object, optional | `url` and `state` |
| `fetched` | string, optional | When the clone was last fetched |

A check has `id`, `ready`, `problems` (a list of errors), `plan`, and
`repositories`, each with the fields above and `target_moved`, `commits` (ID and
whole message), `files`, `added`, `removed`, and `title`, `description` and
`action` (`open` or `update`) for a pull request.

A result has `repository` or `name`, `ok`, `action` (what was done, in one
word), `before` and `after` where a commit moved, `kept` for branches, refs and
copies that a removal kept, and `error` when it did not succeed.

`workspace list` uses only local information, so it leaves out `pull_request`
and `approved` without naming them in `unknown`.

`boss doc json` prints every document with every field.

**Reason.** The runner and other programs read these documents. Rules that
differ from Ratchet's would make a program that reads both handle two styles.

A missing number that is written as 0 says that nothing would be lost (P2). A
list of what is unknown cannot be read that way by mistake.

**Acceptance.**
- A test compares each document with its text output, and finds each fact in
  both.
- With one unreadable repository, `workspace show --json` has no `only_here` for
  it, and `unknown` contains `only_here`.
- `boss workspace land --json` that fails in its second repository prints a
  result for both.

### CMD-6. Exit codes mean the same on every command

**Requirement.**

| Code | Meaning |
| --- | --- |
| 0 | The command did all that was asked |
| 1 | It was refused, or something in it failed, even when another part was done |
| 2 | The command line was wrong |

`land --check` exits 0 when a landing could start, and also when only the user's
approval is missing. Then `ready` is `false`. It exits 1 when anything else is
in the way. `list` and `show` exit 0 when they can print, whatever they show. A
removal that keeps branches exits 0. `server status` exits 1 when no server
answers.

**Reason.** These are Ratchet's codes (AGC-14), so an agent that uses both tools
learns one set. Waiting for the user is the normal state after `--check`, and an
agent that saw it as an error would look for a way around it. A script that sees
1 can read `results` to find out what was done.

**Acceptance.** A test runs each case above and checks the code.

# What an agent is told

An agent learns about its workspace from a file in the workspace folder, and
about Boss from a text that the `boss` command prints. This document says what
each contains, and how Claude Code is set up to ask the user before an agent
approves or discards anything.

## The workspace's files

### INST-1. Boss writes an `AGENTS.md` in every workspace folder

**Requirement.** Boss writes `AGENTS.md` in the workspace folder, beside the
worktrees. Its part of the file lies between two marker lines, `<!-- boss:begin
-->` and `<!-- boss:end -->`, and Boss changes nothing outside them.

| What is there | What Boss does |
| --- | --- |
| No file | Writes one |
| A file with both markers | Replaces the text between them |
| A file with no markers | Puts its part first, and leaves the text below it |
| A file with one marker, or with the markers in the wrong order | Changes nothing, and reports it |

Boss writes its part again whenever it changes the workspace: when it creates
it, adds or removes a repository, changes the project or a base, or syncs. When
the text is the same, it does not write the file. The user's text there counts
as a file of the user's when the workspace is removed (SAFE-1), and so does the
whole file when its markers are damaged.

Boss writes no `CLAUDE.md`. A `CLAUDE.md`, `.claude/CLAUDE.md` or
`CLAUDE.local.md` in the workspace folder, or a `CLAUDE.md` in a folder above
it, stops Claude Code from reading `AGENTS.md`. `boss workspace show` and every
command that writes `AGENTS.md` name such a file when there is one.

**Reason.** The file is in the workspace folder and not in a repository, so it
cannot become part of a commit.

An agent or the user can write notes in the same file, and the markers keep them
when Boss writes its part again.

Tested with Claude Code 2.1.357, in a workspace folder with two repositories:

| Where the session started | What it had read |
| --- | --- |
| The workspace folder | The folder's `AGENTS.md` |
| The same, with a `CLAUDE.md` added there | Only `CLAUDE.md` |
| A repository with its own `AGENTS.md` | Both `AGENTS.md` files |
| A repository with its own `CLAUDE.md` | Only that `CLAUDE.md` |

A `.claude/CLAUDE.md` or a `CLAUDE.local.md` in the workspace folder, and a
`CLAUDE.md` in its parent folder, had the same effect as the second row. The
user's own `~/.claude/CLAUDE.md` did not.

So an agent should be started in the workspace folder, and Boss prints that when
it creates a workspace.

**Acceptance.**
- Notes below the end marker are the same, byte for byte, after a repository is
  added.
- With only the first marker, the file is unchanged and the command says why.
- A sync that changes nothing leaves the file's modification time as it was.
- With a `CLAUDE.md` in the workspace folder or in its parent, `boss workspace
  show` names it.

**Rejected.** A `CLAUDE.md` that imports `AGENTS.md`. Claude Code would read it
from the workspace folder, and there would be a second file to own and to merge
with the user's text. It is the way out if a later version stops reading
`AGENTS.md`.

### INST-2. Boss's part says where things are and points to the rules

**Requirement.** Boss's part contains, in this order:

1. the workspace's name, and that its folder is where work happens
2. each repository, with its folder, its description from the list (REPO-1) and
   its target, and its base when it has one
3. where the plans are, the plan the workspace was created for, and how plan
   changes are shared: by a pull and a push in a plan repository, or with the
   code when the repository also holds code (HOME-1)
4. that each repository's own `AGENTS.md` or `CLAUDE.md` is to be read before
   anything in it is changed
5. that files beside the worktrees are in no repository, and have to be moved or
   discarded before the workspace can be removed
6. the rules of INST-4 in one line each
7. that `boss doc` and `ratchet doc` print the full rules.

A part with nothing to say is left out. In a workspace of a task or an assistant
(WORK-2), so are how plan changes are shared, part 6 and the mention of `boss
doc`, because the runner tells its agents other rules (ASST-9). It contains no
state, such as which step is open, whether a branch is pushed or whether an
approval exists, and says that `boss workspace show` prints it.

For a workspace with two repositories, it looks like this:

```markdown
<!-- boss:begin -->
# Workspace `export`

Boss made this folder. Do all the work inside it. `boss workspace show` prints
its current state.

| Repository | Folder | What it is | Lands on |
| --- | --- | --- | --- |
| api | `api/` | HTTP API and its database | `main` |
| web | `web/` | Browser client | `main` |
| plans | `plans/` | Plans for every project | `main`, by `git push` |

Plans are in `plans/billing/`. This workspace is for
`plans/billing/014-export.md`.

Before changing a repository, read its own `AGENTS.md` or `CLAUDE.md`.

Files beside the repository folders are in no repository. Move or discard them
before the workspace is removed.

- Never push a code branch or open a pull request with git or gh. Ask the user
  to approve, then run `boss workspace land`.
- After each commit in `plans/`, run `git pull` and `git push` there.
- Approve or discard only when the user has said so.

`boss doc` prints the rules for working here, and `ratchet doc` those for plans.
<!-- boss:end -->
```

**Reason.** An agent that starts in the folder needs to know which folders are
its own and what they are for. State would be wrong soon after it was written,
and an agent would believe it.

The rules are in the file as well as in `boss doc` because an agent may never
run that command. In the test above, the file was read without the agent doing
anything.

A changed description in the list reaches a workspace at its next sync. Writing
to every workspace at once would touch folders that other agents are using, for
a small gain.

**Acceptance.**
- The part for a fixed workspace is the same text each time it is written.
- A workspace with no plans has no line about plans.
- In a task's workspace, the part does not say to push, approve or land.
- When the plans are in a repository with `with_code` set to `true`, nothing in
  the part says to push them.
- Every command in the part exists, checked by a test.
- After a repository's base has landed and a sync has run, its row names the
  target only.

### INST-3. Boss writes the workspace's `ratchet.json`

**Requirement.** Boss writes a `ratchet.json` with a `workspace` object in the
workspace folder (Ratchet's DIS-4). In that object the core sets `name`,
`repos`, `plans` and `logs`, and no other key. `logs` is a folder in Boss's
state folder ([state-and-locks.md](state-and-locks.md)). When the file exists,
Boss changes those keys only, under Ratchet's lock (Ratchet's CON-1).

**Reason.** With this file, a gate in a plan runs in the workspace's own
worktrees, and `ratchet` works in any folder of the workspace without a flag.

The logs are outside the workspace because they would be lost with it, and a
failed gate's log can be needed later. Ratchet deletes old logs only when it
runs with this file, so Boss deletes those of a removed workspace, with the
copies of SAFE-5.

The core does not set `commits` or `approval`. Those say what an agent may do
without the user, and the user's own defaults decide them (Ratchet's AGC-21).
The runner does set them in the workspaces of its tasks, with the limits in
`run`, because the user chose them in Boss's settings
([runner-overview.md](runner-overview.md)).

**Acceptance.**
- `ratchet list` works in the workspace folder and in every worktree.
- `"commits": "user"` added by the user is still there after a sync.
- A gate's log can be read after the workspace is removed.

## The rules

### INST-4. `boss doc` prints the rules an agent follows

**Requirement.** `boss doc` prints what an agent needs to work with Boss, in at
most 29,000 bytes: what a workspace is, the path from creation to removal, these
rules with their reasons, and every command with its flags. `boss doc json`
prints the shapes of the JSON output ([commands.md](commands.md)). The text says
that an agent of the runner follows its own instructions where they differ
(ASST-9).

1. **Work only inside the workspace.** Do not change the user's own checkouts,
   and read them only when the user asks. They can contain work that was never
   pushed.
2. **Stay on the workspace branch.** Landing refuses a worktree on another
   branch (LAND-4).
3. **Never push a code branch, and never open or merge a pull request.** `boss
   workspace land` pushes and opens the pull request after the approval, and the
   user merges it on GitHub.
4. **Pull and push plan changes after each commit in a plan repository**
   (HOME-4). A step that is closed only in this workspace looks open everywhere
   else. When the pull says that the branch does not exist on the remote, push
   first (HOME-5). Plans in a repository that also holds code are never pushed
   this way.
5. **Before asking for approval, commit, and show the user what `boss workspace
   land --check` prints.** In Eyeball, ask for one review for each code
   repository, from its worktree, with `--base` set to the starting commit that
   `--check` prints.
6. **Run `boss workspace approve` only when the user has said to land these
   changes.** "Looks good" about one part is not that. When it is not clear,
   ask. When nobody can answer Claude Code's question, ask for a review in
   Eyeball instead.
7. **Do not commit to a code repository after the approval.** A new commit voids
   it (LAND-2). Do not edit files while a landing runs (LAND-5).
8. **Discard only what the user has said to discard.** Show the list from the
   refusal first (SAFE-2).
9. **When Boss refuses, fix what the refusal names.** Do not reach the same
   result with git, and do not delete a workspace with `rm`. A flag that skips a
   check is the user's choice, even when the refusal prints it: `--discard`,
   `--missing`, `--no-copies` and `--no-plan`.
10. **Base work on other work with `--on`** and not by branching by hand,
    because Boss does not detect a stack made with git (WORK-4).

**Reason.** Boss cannot enforce most of these. An agent has a shell and the
user's credentials, and can run any git command. The rules say which commands to
use, and each reason lets an agent apply its rule to a case the rule does not
mention.

The command prints the text so that it describes the version that is installed.
The size limit is the one Ratchet measured for text that a Claude Code skill
prints (Ratchet's AGC-17).

**Acceptance.**
- A test fails when the text is over 29,000 bytes, or names a command or flag
  that does not exist.
- Each of the ten rules is in the text.

## Setting up Claude Code

### INST-5. `boss install` adds a skill and the rules that ask the user

**Requirement.** `boss install` sets up Claude Code for the user:

- It installs a skill that prints `boss doc` when it loads, in the way Ratchet
  installs its own (Ratchet's AGC-18), with the name `boss`.
- It adds these `ask` rules to the user's settings, and says which ones it
  added:

```
Bash(boss workspace approve *)
Bash(boss ws approve *)
Bash(boss workspace *--discard*)
Bash(boss ws *--discard*)
Bash(boss repo *--discard*)
Bash(boss repo *--with-code*)
Bash(boss repo *--land*)
```

For workspaces, the same two forms are added for `--missing`, `--no-copies` and
`--no-plan`. Boss adds only what is missing, so a second run changes nothing. A
test reads the command table and fails when a command that needs a rule can be
written, with an alias, in a way that no rule matches.

These commands accept their flags only after the last command word. `boss
--workspace export workspace approve <ID>` is refused, and the message gives the
form that works.

The skill's description is:

> Boss workspaces: git worktrees for one or more repositories, made for an
> agent to work in. Use when asked to create, sync, land or remove a workspace,
> or before running any `boss` command.

**Reason.** A session outside a workspace has no `AGENTS.md` from Boss, and may
be asked to create one. The skill covers that case.

An `ask` rule shows the user the exact command, with the ID, and the model
cannot answer for them. The other three flags have rules because each one skips
a check: whether files are lost (SAFE-7), whether ignored files are copied
(SAFE-5), and whether gates run (LAND-4). The two for `boss repo` are there
because these settings decide whether changes need an approval or a pull request
(CMD-2).

This was tested with Claude Code 2.1.357 in `claude -p`, where nobody can
answer, so a command that has to be asked about does not run. Except where the
table says otherwise, permission checks were turned off with
`--dangerously-skip-permissions`, so only an `ask` rule could stop a command.
The question itself, in an interactive session, was not tested.

| Command | Result |
| --- | --- |
| `boss workspace approve <ID>` | Stopped, and also in the modes `default`, `acceptEdits` and `auto` |
| `cd /tmp && boss workspace approve <ID>` | Stopped |
| The same with a full path to `boss`, a variable in front, or `env` | Stopped |
| `boss ws approve <ID>`, with both forms of the rule | Stopped |
| `boss ws approve <ID>`, with the `workspace` form only, in `default` mode with `boss` allowed | Ran |
| `boss --workspace export workspace approve <ID>`, in the same mode | Ran |
| `boss workspace --workspace export approve <ID>`, in the same mode | Ran |
| `sh -c 'boss workspace approve <ID>'` | Ran |

The rules match the text of the command, so each alias needs its own, and a flag
before or between the command words gets past them. That is why Boss refuses
those forms.

An agent that wants to get past the rules still can, with `sh -c` or a script.
The rules stop an agent that misunderstood, which is the case Boss is built for.

**Acceptance.**
- After `boss install`, the settings have a rule in both forms for `approve` and
  for each of the four flags, and the two for `boss repo`, and a second run
  reports nothing to add.
- `boss --workspace export workspace approve <ID>` and `boss workspace
  --workspace export approve <ID>` are refused and approve nothing.
- Adding an alias for `workspace` without its rules fails a test.
- The tests use a Claude Code configuration folder of their own.

**Rejected.** Having Boss ask in the terminal. An agent's shell has no terminal
to answer in, and an agent could send the answer itself.

# Boss

Boss is where tasks are started, agents are talked to, and what needs the user
is visible across all of them. Underneath, it builds each task's workspace: one
folder with a worktree per repo, all on one branch, plus the plan that
describes the work, and it lands the work when the task is done.

Boss uses two standalone tools and is not part of either: Ratchet drives plans
and their gates, and Eyeball is where the user reviews an agent's work.

The requirements in `docs/` are being written first, so that a fresh agent can
implement Boss from this repository alone. The only code is `web/`, the mockups
of the runner's screens.

**This file is an index.** It holds pointers, and rules short enough for one
line.

## Read this before

| Doing                     | Read                                                |
| ------------------------- | --------------------------------------------------- |
| anything                  | this file; [docs/README.md](docs/README.md)         |
| picking up work           | [specs/boss/TODO.md](../specs/boss/TODO.md)         |
| noting an idea, not doing | [specs/boss/TODO.md](../specs/boss/TODO.md)         |

## Voice

The machine's global writing voice applies (`~/.claude/CLAUDE.md`). Copy it
into `docs/voice.md` before this repository is published, so it travels.

## Terms

A **task** is the unit an agent works, with one workspace. A **plan** is
Ratchet's file of **steps** and **todos**. A **subagent** is a worker an agent
starts. Never call it a task.

## Rules that fit on one line

- Write every requirement in new words. Quote no earlier tool's code, identifiers or text.
- Cite the measurement, not the file path: paths outside this repository break.
- A rejected alternative is the only form a past failure takes in these documents.
- Read only this repository, its plan folder `../specs/boss/`, Ratchet, Eyeball and public sources. For the screens, also Backpack and Sarge. An uncommitted `.claude/settings.local.json` denies the rest on this machine.
- Open questions live in one file, `docs/open-questions.md`, and nowhere else.

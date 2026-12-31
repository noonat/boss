# Boss

Boss is where tasks are started, agents are talked to, and what needs the user
is visible across all of them. Underneath, it builds each task's workspace: one
folder with a worktree per repository, all on one branch, plus the plan that
describes the work. It lands the work when the task is done and the user has
approved the exact contents.

Boss has two layers. The core creates workspaces, lands them, and removes
them. It starts no agent. The task runner starts agents, follows many tasks at
once, and shows what is waiting for the user. The core is complete for a user
or an agent who works from a terminal, and the runner depends on the core.

Boss builds on two standalone tools. Ratchet drives plans and their gates.
Eyeball is where the user reviews an agent's work. Ratchet and Eyeball work
without Boss, and neither knows about it.

## Status

Boss is a personal project under active development. The requirements in
`docs/` were written first, so that a fresh agent can implement Boss from this
repository alone. The only code in the repository is `web/`, the mockups of
the runner's screens.

Boss is licensed under the GNU Affero General Public License, version 3 or
later. See [LICENSE](LICENSE).

## Documentation

The [requirements index](docs/README.md) lists the documents in reading
order. [Overview](docs/overview.md) comes first, because every other document
uses its terms. [Runner overview](docs/runner-overview.md) covers tasks,
assistants, cards, and the states of a task.

## Repository

The GitHub repository is a public mirror of `master`. Development happens in
a private repository, and merged changes appear on GitHub after they
land there.

# Boss's requirements

These documents specify Boss's core. Together with Ratchet's requirements, they
are meant to be enough to build it from.

## Reading order

[overview.md](overview.md) comes first, because every other document uses its
terms. The rest are listed so that each one mostly relies on the documents above
it. A document without a link is not written yet.

| Document | IDs | Covers |
| --- | --- | --- |
| [overview.md](overview.md) | O1, O2, P1 to P4 | What Boss is for, its terms, who may do what, and a workspace from creation to removal |
| [repositories.md](repositories.md) | REPO | The list of repositories, the shared clones, and fetching |
| [workspaces.md](workspaces.md) | WORK | Creating, changing, syncing and inspecting a workspace |
| [plan-homes.md](plan-homes.md) | HOME | Plan repositories, projects, and how a workspace gets its plans |
| [landing.md](landing.md) | LAND | Approval, merging, pull requests, and work based on other work |
| [destroying.md](destroying.md) | SAFE | Removing a workspace without losing work |
| [agent-instructions.md](agent-instructions.md) | INST | What an agent is told, and when Claude Code asks the user |
| [state-and-locks.md](state-and-locks.md) | LOCK | What Boss stores, and how several processes share it |
| [commands.md](commands.md) | CMD | Commands, flags, refusals and JSON output |
| [engineering.md](engineering.md) | BLD | How the code is built and tested |
| out-of-scope.md | | What the core leaves out, and why |
| [open-questions.md](open-questions.md) | | Every question that is not decided |

## How a requirement is written

Requirements have the form Ratchet's have: an ID that is never renumbered or
reused, then Requirement, Reason, Acceptance and Rejected. A requirement of
Ratchet's is cited with its tool, as in "Ratchet's GATE-7".

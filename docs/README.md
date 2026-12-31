# Boss's requirements

These documents specify Boss's core and its runner. Together with Ratchet's
requirements, and the mockups in `web/`, they are meant to be enough to build
Boss from.

## Reading order

[overview.md](overview.md) comes first, because every other document uses its
terms. The rest are listed so that each one mostly relies on the documents above
it.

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
| [out-of-scope.md](out-of-scope.md) | | What the core leaves out, and why |
| [runner-overview.md](runner-overview.md) | O3 to O5, P5 to P8 | The runner's terms, its tasks and assistants, who may do what, and the states of a task |
| [agents.md](agents.md) | AGENT | How the runner starts an agent, talks to it, stops it, and reads what Claude Code reports |
| [conversations.md](conversations.md) | CONV | What happens to a message, what a conversation records, and when a new session starts |
| [tasks.md](tasks.md) | TASK | How a task starts, what Boss does next at each point of a draft and of a build, and how a task ends |
| [cards.md](cards.md) | CARD | Where a card comes from, what each kind shows and does, and what happens to an answer |
| [assistants.md](assistants.md) | ASST | Where an assistant works and what it can do, how a project's queue is kept, and what every kind of agent is told |
| [server.md](server.md) | SERV | How the server runs, who can reach it, and how the page stays current |
| [external-assistant.md](external-assistant.md) | EXT | The external delegate: its identity and scopes, what it may do, how it learns what changed, and how its value is measured |
| [model-use.md](model-use.md) | MODEL | What Boss records about model use, routing between local and allowance-limited models, escalation, local slots, and pricing a role hosted |
| [settings.md](settings.md) | SET | Where the settings are stored, what each one is, and how Boss notifies the user |
| [screens.md](screens.md) | SCR | What the mockups cannot show: where the values on the page come from, addresses, lists, and use on a phone or with a keyboard |
| [open-questions.md](open-questions.md) | | Every question that is not decided |
| [voice.md](voice.md) | | How to write the documents, code comments and commit messages |

## How a requirement is written

Requirements have the form Ratchet's have: an ID that is never renumbered or
reused, then Requirement, Reason, Acceptance and Rejected. A requirement of
Ratchet's is cited with its tool, as in "Ratchet's GATE-7".

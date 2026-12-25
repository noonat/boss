# The runner: overview

The runner starts agents, follows many tasks at once, and shows the user what is
waiting for them. It is Boss's second layer. It uses the core for workspaces and
landing, Ratchet for runs, and Eyeball for reviews.

This document defines the runner's terms, its kinds of task, its assistants, who
may do what, and the states that its screens show. The terms in
[overview.md](overview.md) apply here too. The rest of the runner's requirements
will be written after its screens are designed, and the screens may change this
document.

## Objectives

**O3. The user can see everything that is waiting for them in one place.** This
covers every task of every project. Each thing that waits is a card, and the
user answers it there.

**O4. Work continues while the user is away.** A build works through its plan
until it needs a decision that only the user can make. Restarting Boss's server
does not stop it.

Three principles apply, after the four in [overview.md](overview.md):

**P5. An agent asks, and the user decides.** An agent may not approve a plan or
a landing, give an ack, discard files or answer another agent's question to the
user. This holds for assistants too.

**P6. A state is computed when it is read.** Boss works out a task's state from
the plan, what Ratchet reports about its run, git, Eyeball and the processes
that are running. It stores only what none of them can say, such as a task's
goal, how its last run ended, or a question that an agent asked.

**P7. Everything works on a phone and on a laptop.** A laptop may show two
things side by side where a phone shows one at a time. Neither lacks an action
that the other has.

## The nouns

| Noun | What it is |
| --- | --- |
| task | One piece of work with a goal, a kind and one workspace. Its kind is draft or build. |
| draft task | A task that writes or revises one plan. |
| build task | A task that works through one approved plan and lands the result. |
| assistant | A long-lived agent that explores, plans and creates tasks. There is one for each project, and one for all of Boss. An assistant is not a task. |
| conversation | The messages between the user and one agent. Each task has one, and so does each assistant. |
| card | One request to the user, with what is asked and the ways to answer it ([Cards](#cards)). |
| backend | The program that runs an agent, behind an interface of Boss's ([Backends](#backends)). Claude Code is the first. |
| session | One session of a backend. A conversation can use several, one after another. |
| handoff | What an agent writes at the end of a session, for the session that follows it. |
| notes | An assistant's file of what it has to remember between sessions. |
| build agent | The agent of a build task's conversation. |
| review agent | An agent that checks a build once, before the user reviews it. |
| queue | The work of a project that has not started: ideas in `TODO.md`, and plans with no build task. |

## The two kinds of task

Drafting and building are separate tasks. A draft takes more of the user's
attention, and a build mostly works alone. Each kind has its own default model
and effort, which a task can override. A project is long-lived and has a queue
of work, so a plan may wait a long time between its draft and its build.

One task for both was rejected. It would save creating a second workspace, but
it would keep one open for as long as the plan waits.

A third kind, for exploring, was rejected as well. Exploring has no result to
finish and no point at which to close it. The assistants do that work.

### A draft task

1. **Start.** The user or an assistant gives a goal. Boss creates a workspace
   with the project's plans and code, and starts the agent.
2. **Work.** The user and the agent work on the plan together. The agent reads
   the code, and can change it to try something. It undoes these changes before
   it asks for the review, because a draft never lands code.
3. **Review.** The agent marks the plan ready and asks for a review in Eyeball.
   Requested changes come back as the agent's next message.
4. **End.** The user's approval ends the task. Boss pushes any plan commit that
   is not on the target yet, and removes the workspace when no file would be
   lost.

**A plan is approved only when the user approved it in a review.** The mark that
Ratchet calls ready is written by the agent before the review, so it does not
show what the user decided. Boss keeps the review's ID, and starts every run
with Ratchet's check of that review (`approval: eyeball`, Ratchet's EYE-4). The
queue shows whether a plan is a draft, in review or approved.

Approving a plan does not start its build. The user starts it, or asks an
assistant to.

When plans are kept beside the code, a plan is a change to a code repository and
has to land like one. The review of the plan is then also the approval to land
it.

### A build task

A build task needs an approved plan. This means that a small fix needs a small
plan. In return, every build has gates that say when it is finished.

1. **Start.** Boss creates the workspace from the plan (HOME-3).
2. **Run.** Ratchet works through the plan's steps. The run pauses for a
   question or an ack, and continues once the user has answered.
3. **Agent review.** After the last step before landing, the review agent reads
   the plan and all the changes, and reports what it found. It changes nothing.
4. **Fixes.** The build agent fixes what was found, or says why it did not, and
   the plan's gates run again. The review agent does not look a second time.
5. **User review.** The build agent asks for one review in Eyeball for each code
   repository with changes. The review's note holds the findings that were not
   fixed, and the text that will be published: commit messages, and the title
   and description of a pull request.
6. **Land.** When every review is approved, Boss lands the work as
   [landing.md](landing.md) says. It does not ask again, because the user has
   approved both the files and the text. A pull request is opened as a draft,
   and the user marks it ready and merges it on GitHub. Boss checks for the
   merge on a timer.
7. **After landing.** If the plan has after-landing steps, a second run works
   through them once every repository has landed.
8. **End.** Boss removes the workspace when no file would be lost, and keeps the
   task's record.

The review agent runs once for each build, not once for each step. A mistake in
an early step can therefore be built on before anyone sees it. A review of each
step would find it sooner, but costs more, and Ratchet would need a way to hold
a step open for it.

### Who the user talks to during a build

A build has two workers that take turns in the workspace: Ratchet's run, which
works the steps, and the build agent, which does the rest.

**The user answers a run on its card.** A run that asks a question, or waits for
an ack, has stopped. The answer on the card starts it again. Boss also writes
the question and the answer to the plan's Decisions section, because Ratchet
gives an answer only to the next attempt, and a later step may need it. That
section is not part of what the user approved, so the approval still holds.

**A message in the conversation goes to the build agent.** It has an ordinary
conversation, and starts with the plan, the changes and the run's summary. It
helps when a run is blocked or has failed, works a step that Ratchet says needs
a session, fixes findings, asks for reviews, answers their comments and resolves
a conflict with the target. The user continues a run that is blocked or has
failed, or tells the build agent to. When the build agent changes the parts of
the plan that a run trusts, the plan needs a new approval first.

**While a run works, a message waits.** Ratchet starts a new session for each
attempt, and an attempt takes no messages from outside. The user can wait until
the run stops, or stop it and have it continue with the message.

Building without Ratchet's runs, in one long conversation, was rejected. The
runner would need its own rules for retries, limits and closing a step, and
Ratchet already has them.

Ratchet's `commits` setting applies. When it is `user`, the build agent asks the
user before it commits the finished work.

## Assistants

**A project's assistant** knows one project. It answers questions about the
code, works through ideas with the user, keeps the queue in order and creates
tasks. It does not write plans, because a plan needs a review, and a draft task
has one.

**Boss's assistant** sees the tasks and the queue of every project. It helps the
user decide what to work on, and has no code.

An assistant acts only when the user writes to it. It is not woken when a task
ends, and does not start the next build by itself. That would keep the queue
moving while the user is away, but it would also spend money unattended and
finish work faster than the user can review it. It may be added later as a
setting for each project.

**An assistant uses many sessions, one after another.** A session's context
fills up, and every call then costs more. When a session gets long, the
assistant updates its notes, and Boss starts a new session from them. The user
still sees one conversation. The notes of a project's assistant are a file in
the project's folder, pushed with the plans, so that the user can read and
correct them. The notes of Boss's assistant stay on the machine.

**A project's assistant has a workspace of its own.** It is made by the core
like any other, but it never lands and is not removed. The assistant changes
`TODO.md`, its notes and the priority of plans there, and pushes them as HOME-4
says. It only reads the code. Boss denies it the tools that edit code files. A
shell command can still change one, and Boss reports any code file that differs
from the target. Boss syncs the workspace when a conversation continues after a
break, so that the assistant does not read old code.

The core does not record which code repositories a project uses. The runner adds
that as a setting of each project. The assistant's workspace and new draft tasks
use it.

**An assistant can read a task's state and conversation, and send it a
message.** Boss marks the message as the assistant's. It is never taken as the
user's answer, ack or approval. Tasks do not send messages to each other, or to
an assistant.

## Cards

**A card is the one way that Boss and its agents ask the user for something.**
It says who asks, what is asked, what the user needs to know to decide, and
which answers there are. A card appears in the conversation it belongs to, and
in the list of everything that waits. It is the same card in both, so an answer
in one place closes it in the other.

| Kind | When | What the user does |
| --- | --- | --- |
| `reply` | A task's agent ended its turn, and nothing it started is still running | Answers, or closes the task |
| `question` | An agent or a run asks something | Picks an answer, or writes one |
| `ack` | A step waits for acks | Gives them, or says what is wrong |
| `plan-review` | A plan is in review, or a run needs one that is not approved | Reviews it in Eyeball |
| `code-review` | A build is in review | Reviews it in Eyeball |
| `approval` | A landing needs an approval that it does not have | Approves it, or says what is wrong |
| `pull-request` | A pull request is a draft, or was closed without a merge | Merges it on GitHub, or says what to do instead |
| `blocked` | A step cannot be done, or is not needed | Changes the plan, or unblocks the step |
| `limit` | The task reached its cost limit | Raises the limit, or stops |
| `files` | Removing the workspace would lose files | Keeps or discards them |
| `failure` | A task failed | Continues it, tells its agent what to do, or stops it |

An assistant that has answered, and asks nothing, is `idle` and marked as
unread. It has no card.

**An agent can ask with a card at any time.** It gives the question, and can add
choices and say which one it recommends. Asking ends its turn, and the answer is
its next message. The user can also ignore the choices and write an answer. An
assistant uses the same card, for example to offer a list of tasks to create.

**A card that approves something shows facts that Boss read itself.** For a
landing, these are the files, the commits and the target. An agent can add its
own words, and they are marked as the agent's. An agent can create only a
`question`, and an answer to one is never an approval or an ack. Otherwise an
agent could describe a change wrongly and get it approved.

**An answer applies to what the card showed.** When that has changed, such as a
new commit on a branch to be landed, Boss refuses the answer and shows the card
as it is now. A card is closed when it is answered, or when what it asked for is
no longer needed.

A new use is a new kind of card, and the list, the conversation and the
notifications need no change for it. Prose questions alone were rejected. In one
tool, an agent asked seven questions as text, and the user's short reply had to
be interpreted by the agent.

## Who may do what

For the runner and its agents, this table replaces the one in
[overview.md](overview.md) where they differ:

| Action | User | Assistant | Task's agent | Review agent | Boss |
| --- | --- | --- | --- | --- | --- |
| Create a workspace, and remove one when no file would be lost | yes | no | no | no | for a task |
| Change `TODO.md` | yes | yes | yes | no | no |
| Create a draft task | yes | when the user asks | no | no | no |
| Start a build of an approved plan | yes | when the user asks | no | no | no |
| Continue a run that is blocked or failed | yes | no | when the user asks | no | no |
| Send a task a message | yes | yes | no | no | no |
| Change code | yes | no | yes, and a draft undoes it | no | no |
| Approve a plan or a landing | yes | no | no | no | no |
| Ask the user with a card | no | yes | yes | no | yes |
| Give an ack, or answer a question | yes | no | no | no | no |
| Discard files | yes | no | no | no | no |
| Land approved work | yes | no | yes | no | yes |
| Raise a limit on cost or on agents | yes | no | no | no | no |
| Stop or close a task | yes | when the user asks | no | no | no |

**The user decides in Boss or in Eyeball, and not through an agent.** In a
session at a terminal, Claude Code asks the user before it runs an approve
command (INST-5). The runner's agents have no terminal, and Claude Code then
refuses such a command (measured, see INST-5). So the user gives an ack,
approves a landing that has no review, or discards files on a card.

**In the first version, any device on the user's tailnet can act as the user.**
There is no login. Two risks are accepted. Someone holding an unlocked device
could approve a landing or tell an agent to run commands. An agent on the
machine could reach the page and approve its own work, which its instructions
forbid and nothing prevents. Sarge, a proxy that signs users in, is meant to
replace this. Boss therefore decides who is asking in one place, so that no
screen or action has to change.

## The states

A task or an assistant is in one of these states:

| State | Meaning |
| --- | --- |
| `queued` | It waits until fewer agents are working. |
| `working` | An agent, a run or a landing is working, or the workspace is being created. |
| `needs-user` | Only the user can continue it. |
| `failed` | Something stopped that was not meant to. The user decides what happens next. |
| `waiting` | It waits for other work: a pull request that is ready to merge, the task that it is based on, or a plan that its plan depends on. |
| `paused` | The user stopped it, or parked its plan. |
| `idle` | An assistant that has nothing to do. |
| `done` | It has ended. |

A task in `needs-user` or `failed` has a card that says why. An assistant is in
`needs-user` while a question of its own is open.

The endings of a run (Ratchet's RUN-1) become these states:

| Ending | State, and kind of card |
| --- | --- |
| `finished`, `ready-to-land` | `working`: the build goes to its next part |
| `question` | `needs-user`, `question` |
| `waiting-for-acks` | `needs-user`, `ack` |
| `blocked` | `needs-user`, `blocked` |
| `no-files` | `working`: the build agent works the step |
| `not-approved` | `needs-user`, `plan-review` |
| `before-landing` | `needs-user`, `reply`: a step was reopened after the work landed, and the build agent explains it |
| `parked`, `canceled` | `paused` |
| `contract-changed`, `out-of-attempts`, `host`, `plan-changed`, `head-moved`, `tools`, `commit-failed`, `log-failed`, `setup-failed`, `refused` | `failed` |

A run that Ratchet refuses to start becomes `needs-user` with a `plan-review`
card when the plan is not approved, `waiting` when it depends on another plan,
and `failed` otherwise. A workspace that could not be created, an agent whose
process ended early, and a landing that stopped are `failed` too. When a landing
stops on a conflict or a failed gate, the build agent works on it first, and the
task fails only when that does not help.

**Only a build continues by itself**, because its plan says what comes next. A
draft waits for the user after each turn. In one tool, every agent had to
declare at the end of each turn whether it would continue, wait or stop, and a
missing declaration had to be asked for again. Leaving the continuing to Ratchet
makes that unnecessary.

## Limits and notifications

**A limit on agents** sets how many tasks work at once. A task over the limit is
`queued`. A message that the user writes never waits for this, because the user
is there to read the answer.

**A limit on cost** is set for each task. The cost of a Claude Code turn is
known only when the turn ends, so a task can go over its limit by one turn. At
the limit, Boss starts nothing new for the task. An agent whose backend reports
no cost, such as a model on the user's own machine, is not limited.

This needs two additions to Ratchet: the cost of each attempt in what a run
reports, which is only in its log today, and a way to end a run after its
current attempt that does not change the plan.

**A notification** is sent when a card appears. It goes one way, and opens the
card in Boss. Boss sends none for a review, because Eyeball does, and none for a
conversation that the user has open on a screen. How it is sent is an open
question ([open-questions.md](open-questions.md)).

## Backends

**Conversations reach an agent only through an interface, so that another
backend can be added later.** The first version has one backend, Claude Code.
The interface covers starting and continuing a session, sending a message,
stopping a turn, limiting the agent's tools, letting it ask with a card, and
reporting what it says, what it does, when its turn ends and what it cost.

Tasks, cards, states and screens use only this interface. What is specific to
Claude Code, such as its flags and its output, stays behind it. A backend says
which optional parts it has, such as reporting a cost, and a screen leaves out
what is missing. A backend that cannot limit an agent's tools cannot be used for
an assistant or a review agent, because Boss could not keep them from editing
code.

An interface designed from one backend may not fit the next. Building a second
one now was rejected, because nobody needs it yet. The tests use a scripted
backend, which shows that nothing outside depends on Claude Code.

Ratchet has its own executors for a run, and they are separate from this.

## The server

Boss's server follows the agents, serves the page and accepts commands. Each
agent and each run has a process of its own, which continues when the server
stops. A server that starts finds them again. In one tool, agents ran inside the
server, and each restart ended the work in progress.

The commands of the core do not need the server.

## What the runner leaves out

- **Going back to an earlier point of a conversation, or splitting one in two.**
  The user can start a new session with a handoff.
- **A review tool of its own.** Eyeball has that job.
- **A second backend in the first version.** Conversations use Claude Code. A
  build can still run with Ratchet's `local` executor.

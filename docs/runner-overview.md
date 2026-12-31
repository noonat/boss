# The runner: overview

The runner starts agents, follows many tasks at once, and shows the user what is
waiting for them. It is Boss's second layer. It uses the core for workspaces and
landing, Ratchet for runs, and Eyeball for reviews.

This document defines the runner's terms, its kinds of task, its assistants, who
may do what, and the states that its screens show. The terms in
[overview.md](overview.md) apply here too. The mockups in `web/` show how the
screens look and behave ([The screens](#the-screens)). Their data is invented,
and so are the default models, effort levels, limits and the share of the
context at which a session ends. The runner's requirements are in the documents
after this one ([README.md](README.md)).

## Objectives

**O3. The user can see everything that is waiting for them in one place.** This
covers every task of every project. Each thing that waits is a card, and the
user answers it there.

**O4. Work continues while the user is away.** A build works through its plan
until it needs a decision that only the user can make. Restarting Boss's server
does not stop it.

**O5. The user can work through an assistant outside Boss.** The goal is that
about 90 percent of the user's actions in Boss happen by talking to a delegate,
away from a desk, and the page is for focused sessions with a project. Work
that needs the user accumulates between those sessions, and clearing it in a
sit-down session is expected. The failure is detail work that demands the user
outside such a session, at work, away or driving. A delegate keeps background
work moving between sessions, proposes work and carries the user's answers,
without becoming the user and without replacing the assistants inside Boss
([external-assistant.md](external-assistant.md)).

Four principles apply, after the four in [overview.md](overview.md):

**P5. An agent asks, and the user decides.** An agent may not approve a plan or
a landing, give an ack, discard files or answer another agent's question to the
user. This holds for assistants too, and for an external delegate.

**P6. A state is computed when it is read.** Boss works out a task's state from
the plan, what Ratchet reports about its run, git, Eyeball and the processes
that are running. It stores only what none of them can say, such as a task's
goal, how its last run ended, or a question that an agent asked.

**P7. Everything works on a phone and on a laptop.** A laptop may show two
things side by side where a phone shows one at a time. Neither lacks an action
that the other has.

**P8. Regular work needs no terminal.** The user can add repositories, create
projects, start tasks and change settings in the page. Installing Boss and
signing in to Claude Code and GitHub on the machine are the exceptions.

## The nouns

| Noun | What it is |
| --- | --- |
| task | One piece of work with a goal, a kind and one workspace. Its kind is draft or build. |
| draft task | A task that writes or revises one plan. |
| build task | A task that works through one approved plan and lands the result. |
| assistant | A long-lived agent that explores, plans and creates tasks. There is one for each project, and one for all of Boss. An assistant is not a task. |
| delegate | A long-lived assistant outside Boss that the user talks to in another place. It reaches Boss through Sarge, with scopes, and is not the user, an assistant or a task ([external-assistant.md](external-assistant.md)). |
| conversation | The messages between the user and one agent. Each task has one, and so does each assistant. A delegate's messages to a task or an assistant are in that conversation, marked as the delegate's. |
| card | One request to the user, with what is asked and the ways to answer it ([Cards](#cards)). |
| backend | The program that runs an agent, behind an interface of Boss's ([Backends](#backends)). Claude Code is the first. |
| keeper | The small process that runs one agent and records what it does ([agents.md](agents.md)). |
| session | One session of a backend. A conversation can use several, one after another. |
| handoff | What an agent writes at the end of a session, for the session that follows it. |
| notes | An assistant's file of what it has to remember between sessions. |
| build agent | The agent of a build task's conversation. |
| review agent | An agent that checks a build once, before the user reviews it. |
| step agent | The agent that Ratchet starts for one attempt at a step. |
| queue | The work of a project that has not landed: its plans, and the ideas in `TODO.md` (ASST-4). |
| slot | Room for one working task under the limit on agents ([Limits](#limits-and-notifications)). |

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

1. **Start.** The user or an assistant gives a goal, or chooses an idea from
   `TODO.md`. Boss creates a workspace with the project's plans and code, and
   starts the agent.
2. **Work.** The user and the agent work on the plan together. The agent reads
   the code, and can change it to try something. It undoes these changes before
   it asks for the review, because a draft never lands code.
3. **Review.** The agent marks the plan ready and asks for a review in Eyeball.
   Requested changes come back as the agent's next message.
4. **End.** The user's approval ends the task. Boss pushes any plan commit that
   is not on the target yet, and removes the workspace when no file would be
   lost.

The agent names the task once it knows what the task is about. Until then, the
first words of the goal are the name, and the screen says that it is
provisional. Only the displayed name changes. The workspace, its folder and its
branch keep the name they were created with (WORK-1).

An idea stays in `TODO.md` while its plan is written. The agent removes it in
the commit that first pushes the plan, so the queue never lists the work twice.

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

1. **Start.** Boss creates the workspace from the plan (HOME-3). A plan that
   depends on others can wait first
   ([below](#a-plan-that-depends-on-another-one)).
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

### A plan that depends on another one

The user can start the build before the other plan is done. The task is then
`waiting`, and Boss creates its workspace once the pushed copy of the other plan
is ready to land (Ratchet's ORD-9). Refusing the start was rejected, because the
user would have to come back for it.

When the other plan's work has not landed yet, the new workspace is based on
that task's workspace (WORK-4). When the two share no code repository, there is
nothing to base it on, and it starts from the target. A workspace can be based
on only one other, so a plan that depends on several waits until all but one
have landed.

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

**By default, each step is committed when it closes.** Boss sets Ratchet's
`commits` to `agent` in the workspaces of its tasks. The user can then undo a
single step, and still reviews everything before it lands. Boss writes it to the
workspace's `ratchet.json` before each run, with `approval` and the limits of a
run (INST-3), so a change in the settings applies to the next run. A run that
the user starts elsewhere follows Ratchet's own setting.

The user can choose `user` in Boss's settings, and the build agent then asks
before it commits the finished work.

## Assistants

**A project's assistant** knows one project. It answers questions about the
code, works through ideas with the user, keeps the queue in order and proposes
tasks. It does not write plans, because a plan needs a review, and a draft task
has one.

**Boss's assistant** sees the tasks and the queue of every project. It helps the
user decide what to work on, and has no code.

An assistant acts only when the user writes to it. It is not woken when a task
ends, and does not start the next build by itself. That would keep the queue
moving while the user is away, but it would also spend money unattended and
finish work faster than the user can review it. A delegate is the exception: it
checks Boss on its own schedule, under a wake policy and budgets that the user
sets for each project (EXT-5). A proposal from a delegate still needs the
user's answer on a card before it spends anything, so the reason for the rule
holds while the rule itself is changed for the delegate alone.

**An assistant uses many sessions, one after another.** A session's context
fills up, and every call then costs more. When a session gets long, the
assistant updates its notes, and Boss starts a new session from them. The user
still sees one conversation. The notes of a project's assistant are a file in
the project's folder, pushed with the plans, so that the user can read and
correct them. The notes of Boss's assistant stay on the machine.

**A project's assistant has a workspace of its own.** It is made by the core
like any other, but it never lands and is not removed. The assistant changes
`TODO.md`, its notes and the priority of plans there, and Boss commits and
pushes these changes after each turn (ASST-3). A project whose plans are beside
its code has no assistant (ASST-1). When the user changes a priority on the
project's page, Boss makes the same change in this workspace through Ratchet's
library, and commits and pushes only that plan.

The assistant only reads the code. Boss denies it the tools that edit code
files. A shell command can still change one, and Boss reports any code file that
differs from the target. Boss syncs the workspace before a turn when the last
sync was more than 10 minutes ago, so that the assistant does not read old code.

The core does not record which code repositories a project uses. The runner adds
that as a setting of each project. The assistant's workspace and new draft tasks
use it.

**An assistant can read a task's state and conversation, and send it a
message.** Boss marks the message as the assistant's. It is never taken as the
user's answer, ack or approval. Tasks do not send messages to each other, or to
an assistant.

**A delegate stands outside this.** It has no workspace and no code. It reads
tasks, queues and cards, proposes tasks on a card, and presents cards to the
user in another place. Boss's assistant remains the assistant inside Boss that
sees every project, and a project's assistant remains the keeper of its queue.
The delegate adds context and timing from outside Boss. It does not take over
either assistant, and Boss works without it.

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
| `start-tasks` | An assistant or a delegate proposes tasks | Starts them, or says what to change |
| `create-project` | A delegate proposes a project | Creates it, or says what to change |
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
its next message. The user can also ignore the choices and write an answer. When
an assistant proposes tasks, Boss fills in their details on the card, and the
user's answer creates them.

**A card that approves something shows facts that Boss read itself.** For a
landing, these are the files, the commits and the target. An agent can add its
own words, and they are marked as the agent's. An agent can create only a
`question`, and an assistant or a delegate also `start-tasks`. An answer to a
question is never an approval or an ack. Otherwise an agent could describe a change wrongly
and get it approved.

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

| Action | User | Assistant | Delegate | Task's agent | Review agent | Boss |
| --- | --- | --- | --- | --- | --- | --- |
| Create a workspace, and remove one when no file would be lost | yes | no | no | no | no | for a task |
| Change `TODO.md` | yes | a project's | no, asks the project's assistant | yes | no | no |
| Change a plan's priority | yes | a project's | no, asks the project's assistant | yes | no | no |
| Add, change or remove a repository | yes | no | no | no | no | no |
| Create a project | yes | no | proposes it on a card | no | no | no |
| Change or remove a project | yes | no | no | no | no | no |
| Change Boss's settings, or install and stop the server | yes | no | no | no | no | no |
| Create a draft task | yes | proposes it on a card | proposes it on a card | no | no | no |
| Start a build of an approved plan | yes | proposes it on a card | proposes it on a card | no | no | no |
| Continue a run that is blocked or failed | yes | no | no | when the user asks | no | no |
| Send a task a message | yes | yes | yes, marked as the delegate's | no | no | no |
| Change code | yes | no | no | yes, and a draft undoes it | no | no |
| Approve a plan or a landing | yes | no | no | no | no | no |
| Ask the user with a card | no | yes | proposes tasks on a card | yes | no | yes |
| Give an ack, or answer a question | yes | no | no, carries the user's answer (EXT-7) | no | no | no |
| Discard files, or commits that are nowhere else | yes | no | no, carries the user's answer (EXT-7) | no | no | no |
| Land approved work | yes | no | no | yes | no | yes |
| Raise a limit on cost or on agents | yes | no | no, carries the user's answer (EXT-7) | no | no | no |
| Stop or close a task | yes | when the user asks | when the user asks | no | no | no |

**The user decides in Boss or in Eyeball, and not through an agent.** In a
session at a terminal, Claude Code asks the user before it runs an approve
command (INST-5). The runner's agents have no terminal, and Claude Code then
refuses such a command (measured, see INST-5). So the user gives an ack,
approves a landing that has no review, or discards files in the page. A
delegate may present the card elsewhere and carry the user's answer back,
bound to the version of the card that was shown, for the kinds the user has
allowed (EXT-7). The decision is still the user's, and the record says who
carried it and on which channel.

Only the user adds or changes a repository in the runner, because its settings
decide which changes need an approval.

**In the first version, any device on the user's tailnet can act as the user.**
There is no login. Three risks are accepted. Someone holding an unlocked device
could approve a landing or tell an agent to run commands. Another account on the
machine could do the same through the server's port. An agent on the machine
could reach the page and approve its own work, which its instructions forbid and
nothing prevents. Sarge, a proxy that signs users in, is meant to replace this.
Boss therefore decides who is asking in one place, so that no screen or action
has to change. A delegate is identified through Sarge from the start, as its
own principal with scopes (EXT-1), and never through the page.

## The states

A task or an assistant is in one of these states:

| State | Meaning |
| --- | --- |
| `queued` | It waits for a slot. |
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
| `cost-limit` | `needs-user`, `limit` |
| `no-files` | `working`: the build agent works the step |
| `not-approved` | `working`: the build agent asks for the review, and then `needs-user`, `plan-review` |
| `before-landing` | `needs-user`, `reply`: a step was reopened after the work landed, and the build agent explains it |
| `parked`, `canceled` | `paused` |
| `contract-changed`, `out-of-attempts`, `host`, `plan-changed`, `head-moved`, `tools`, `commit-failed`, `log-failed`, `setup-failed`, `refused` | `failed` |

A run that Ratchet refuses to start is treated as `not-approved` when the plan
is not approved. The task is `waiting` when the plan depends on another one, and
`failed` otherwise. A workspace that could not be created, an agent whose
process ended early, and a landing that stopped are `failed` too. When a landing
stops on a conflict or a failed gate, the build agent works on it first, and the
task fails only when that does not help.

**Only a build continues by itself**, because its plan says what comes next. A
draft waits for the user after each turn. In one tool, every agent had to
declare at the end of each turn whether it would continue, wait or stop, and a
missing declaration had to be asked for again. Leaving the continuing to Ratchet
makes that unnecessary.

## The screens

The user looks for three things, in this order: how far a task's plan is and
what happens now, the conversation with its agent, and which other tasks need
them. A laptop shows all three in columns. A phone shows the conversation, with
the current step in a line above it, and opens the plan and the list of tasks
from there.

| Screen | What it is for |
| --- | --- |
| Home | Every task, those that need the user first, and the conversation with Boss's assistant |
| Task | Its plan and its conversation |
| Project | Its tasks, its queue, and the conversation with its assistant |
| Start | A new draft from the user's words or from an idea, or the build of an approved plan |
| Settings | The general settings, the repositories and the projects |

**A step shows the work inside it.** The user sees what the agent does now and
for how long, how long that usually takes, the last actions, the files changed
and the state of the gates. All of it comes from what the backend and Ratchet
report, now or in earlier runs. When something is not known, the screen leaves
it out.

**A graph shows how a step's time was spent**: acting, thinking and idle. Acting
is the time from a tool call to its result. Thinking is the time in which the
model writes, with the short wait before it. Idle is any other time, such as a
lost connection. The graph stops where the agent waits for the user. Claude
Code's output has what this needs, except that a lost connection is only a
silence in it (AGENT-10).

**The conversation shows what it uses**: the model and effort, the share of the
context, the cost, and the time of the current turn. The user can change the
model and effort there for the next message.

**One color means that something needs the user**, and nothing else uses it. An
error in a form does not, because the user is already there.

**The page is written in complete sentences**, by the voice of these documents,
except that it calls the user "you".

## Settings

Each setting applies in one of three places:

| Applies to | Settings |
| --- | --- |
| All projects | The model and effort of each kind of agent, the limits, who commits, Ratchet's limits for a run, what to be notified about, the workspace folder and the branch prefix |
| One project | Its code repositories and its project branch (HOME-5), and the wake policy of a delegate for it (EXT-5) |
| One repository | Its remote, description, plans, landing method and target (REPO-1, REPO-3) |

The kinds of agent are the draft agent, the build agent, the step agents, the
review agent, Boss's assistant and the projects' assistants. The step agents use
the build agent's model unless the user chooses another one.

A project cannot override a general setting, and its page shows the ones that
apply to it. The user can choose the model, effort and cost limit of a single
task when it starts, and a project's own defaults can be added when somebody
needs them.

A change is saved with a button, because a limit that is half typed would
otherwise apply. Before the user saves, the page says what the change applies
to. The limit on agents, the start of a new session and the notifications apply
at once. A run that has started keeps its settings. Everything else applies to
what starts next.

**A repository is cloned when it is added** (REPO-2). When that fails, the page
shows git's error and what fixes it. For a repository on GitHub, it suggests the
HTTPS address, because git can then use the sign-in of `gh`, which pull requests
need anyway. An SSH address needs a key on the machine and works too.

**Before a removal, the page lists the commits that are nowhere else**, with
their subjects. A task's commits are kept unless the user chooses to delete them
(SAFE-3). A repository is removed only after its commits are pushed or the user
confirms that they are deleted (REPO-3).

**On first use, Home lists what is missing**: a repository for plans, one for
code, a project and a first draft. Each row opens the screen that is also used
later. A setup wizard was rejected, because it would be a second way to do the
same things.

## Limits and notifications

**A limit on agents** sets how many tasks work at once. Each task in `working`
uses one slot, and a task that finds none free is `queued`. A task that waits
for the user or for other work uses none, and neither does an assistant. A
message that the user writes never waits for a slot, because the user is there
to read the answer. When the user lowers the limit, the tasks that are working
continue, and no other starts until enough slots are free.

**A limit on cost** is set for each task, and each kind of task has its own
default. An assistant has no limit, and its cost is shown with its conversation.
Claude Code ends a turn at the limit, about one request over it (AGENT-11). An
attempt at a step can go further, because a run checks the limit only before
each further attempt (Ratchet's RUN-17). At the limit, Boss starts nothing new
for the task. An agent whose backend reports no cost, such as a model on the
user's own machine, is not limited.

**Model use is measured by role.** Every turn and run records its role, its
activity, its model class, its tokens and its time, and waiting time is
recorded by what the work waited for. Judgment work defaults to an
allowance-limited model and volume work to a local model, work does not stop
only because an allowance ran out, and local slots are scheduled with
assistants last. Lookbacks over 1, 2, 4 and 6 weeks price each role on a
candidate hosted model against a monthly budget cap, so that paying for a
role is decided from records ([model-use.md](model-use.md)).

**A new session starts before the context is full.** At a set share of the
context, the agent writes its handoff, or an assistant its notes, and Boss
starts the next session from it (CONV-6). This does not apply to a step agent,
because Ratchet starts a new session for each attempt.

**A notification** is sent when a card appears, and when a pull request is ready
to merge. It goes one way, and opens the card in Boss. Boss sends none for a
review, because Eyeball does, and none while the user is looking at the
conversation. It is sent by web push to each device that allows it
([settings.md](settings.md)). A delegate may also present the card outside
Boss. Whether that presentation replaces the notification is a setting, and
Boss sends the notification when no presentation is recorded in time (EXT-6).

## Backends

**Conversations reach an agent only through an interface, so that another
backend can be added later.** The first version has one backend, Claude Code.
The interface covers starting and continuing a session, sending a message,
stopping a turn, limiting the agent's tools, letting it ask with a card, and
reporting what it says, when it thinks, when each action starts and ends, when
its turn ends, how much of its context is used and what it cost.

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

## What the runner uses from Ratchet

Ratchet has three things that exist mainly for a caller such as Boss:

- each action of a run and each block of thinking, reported as it starts and
  ends (Ratchet's RUN-16), for the live view and the graphs
- the cost of each attempt, and a limit on the cost of a run (Ratchet's RUN-17)
- a call that changes a plan's priority (Ratchet's ORD-17), so that Boss does
  not edit the file itself (BLD-3).

## The server

Boss's server follows the agents, serves the page and accepts commands. Each
agent and each run has a process of its own, which continues when the server
stops ([agents.md](agents.md)). A server that starts finds them again. In one
tool, agents ran inside the server, and each restart ended the work in progress.

The commands of the core do not need the server.

## What the runner leaves out

- **Going back to an earlier point of a conversation, or splitting one in two.**
  The user can start a new session with a handoff.
- **A review tool of its own.** Eyeball has that job.
- **A second backend in the first version.** Conversations use Claude Code. A
  build can still run with Ratchet's `local` executor.
- **The delegate itself.** Boss specifies the interface a delegate uses and
  the measures for it. The assistant outside Boss, its memory and its schedule
  belong to another tool.

# Tasks

A task is one piece of work with a goal and a workspace. This document says how
a task starts, what Boss does next at every point of a draft and of a build, and
how a task ends. [runner-overview.md](runner-overview.md) has the terms, the
path of each kind of task and its states. [cards.md](cards.md) describes the
cards.

## Every task

### TASK-1. The record holds only what nothing else can say

**Requirement.** Each task has a record, `tasks/<ID>.json` in the state folder
(LOCK-1), with an ID of 12 characters. It holds:

- the kind, the project, and the goal in the words it was created with, with the
  idea in `TODO.md` that it came from, if any
- who created it, the user, an assistant or a delegate, from which proposal,
  with its origin, and when
- its names (TASK-4), the name of its workspace, and the repositories and the
  starting point that were chosen for it
- the plan's repository, path and ID, once there is a plan
- the model, the effort and the cost limit that were chosen for this task, and
  for a build the executor, model, and effort or host of its steps (SET-2)
- the IDs of its conversation and of the review agent's
- each review that Boss asked for: its ID, its repository, what it was for, and
  the text that its note promised to publish (TASK-9)
- for each approved plan review, the `ready` row that was approved
- the findings of the review agent, and the commits it read
- each answer that the user gave on a card, with its ID, the channel, the
  delegate that carried it if any, and whether Boss has carried it out, and a
  stop, with who asked for it and its origin
- the card that the task had last: its instance ID, its kind, the time since
  which it waits, and whether a notification was sent, suppressed by a
  delegate presentation, or not needed, and the pull requests for which one was
  sent (SET-5, EXT-6)
- the total time in which the task has had a card
- how the last run and the last landing ended, and how much its runs have cost
- each decision and comment from Eyeball, and whether the agent has it
- when and why the task ended.

The server is the only program that writes it, as LOCK-2 says. The record stays
when the task has ended.

What the plan, git, Eyeball, GitHub or a process can say is not in the record. A
screen that shows such a fact reads it from there (P6).

**Reason.** A copy of a fact becomes wrong when the fact changes. A user can
land a workspace in a terminal, and a plan can be changed in another workspace.
The task then has to show what is true.

**Acceptance.**
- After `boss workspace land` in a terminal, the task goes to its next part
  without a restart.
- A test kills the server at each point of a build, and the next server
  continues at the same point.

### TASK-2. One function says what a task does next

**Requirement.** One function gets the record and the facts, and returns what
Boss does next. It starts nothing itself. The first line that applies decides.

For a build:

| Fact | Next |
| --- | --- |
| The task has ended | Nothing |
| The user stopped it, or its plan is parked | Nothing, until the user continues it |
| A question is not answered | `question` card |
| An agent, a run or a landing is working | Wait for it to end |
| Something failed, and it was not continued (CARD-3) | `failure` card |
| A plan that it depends on is not ready to land, or the rule for its base does not hold (TASK-6) | Wait for that plan |
| It has no workspace | Create one |
| The last run stopped at a step, and what starts the next one has not happened | What the second table of TASK-7 says, such as an `ack`, `blocked` or `limit` card |
| A step before landing is not closed | Run the plan (TASK-7) |
| A worktree has a file that is not committed | Give the build agent a turn to commit it, or to say what it is |
| There are code changes, and the review agent has not reported | Start the review agent (TASK-8) |
| A review waits for the user's decision | `code-review` or `plan-review` card |
| A repository has changes that are not published and that no approved review covers | Give the build agent a turn (TASK-9) |
| The last landing stopped, and what its cause needs has not happened | What the table of TASK-10 says, such as an `approval` card |
| A plan that it depends on has not landed | Wait for that plan |
| A repository is approved and not published | Land (TASK-10) |
| A pull request is not merged | Wait for it, with a `pull-request` card when it is a draft or was closed |
| An after-landing step is not closed | Run the plan with `--after-landing` |
| Otherwise | End the task, with a `files` card when files would be lost (TASK-11) |

For a draft, after the same first five lines:

| Fact | Next |
| --- | --- |
| It has no workspace | Create one |
| Its conversation is empty | Give the agent the goal |
| The review of its plan is approved | End the task (TASK-11) |
| The review asks for changes, and the agent does not have them | Give them to the agent (TASK-9) |
| A review waits for the user's decision | `plan-review` card |
| Otherwise | `reply` card |

The function is called when a fact changes, when the server starts, and once a
minute. Before Boss starts something, it takes a slot (TASK-12) and calls the
function again. When the task has reached its cost limit, Boss starts no agent
and no run, and opens a `limit` card. A landing costs nothing and goes ahead.

A turn that Boss gave the build agent and that ended without the result it was
for, such as a review, opens a `reply` card. Boss does not give the same turn
twice.

**Reason.** A server can stop at any moment, so a stored position could be out
of date after the next start. A computed one needs no repair, and a test can
check every line of the table.

**Acceptance.**
- A test has a case for each line, and one for each pair of neighboring lines
  where both apply.
- A server that is killed after a run ended and before the review agent was
  started starts it once.
- A build agent that ends its turn without asking for the review leaves a
  `reply` card, and gets no second message from Boss.

**Rejected.** A stored state that each event moves forward. An event that is
missed or arrives twice leaves the task in the wrong state, and nothing repairs
it.

### TASK-3. A start is checked first, and a failed one leaves no workspace

**Requirement.** The user gives a goal for a draft, or a plan for a build. The
rest has a value already, which the user can change:

| Field | Draft | Build |
| --- | --- | --- |
| Project | the one the user looks at | the plan's |
| Repositories | the project's (its setting) | the plan's `repos`, and more if the user adds some |
| Starting point | the target | the target, or the task that the plan depends on (TASK-6) |
| Workspace name | from the first words of the goal | the plan's file name, without `.md` |
| Model, effort, cost limit | the settings | the settings |

Boss refuses the start, with the reason and a way to fix it, when:

- the name is taken or git does not accept it (WORK-1)
- a repository is not in Boss's list
- a draft has no goal or no code repository
- a build's plan is not approved (TASK-5), is parked, or has an open task.

A build that has to wait for another plan is not refused (TASK-6).

Boss writes the record first, and then creates the workspace with the core's
engine (WORK-3), with `--project` for a draft and `--plan` for a build. A
creation that fails leaves no workspace, and the task has a `failure` card with
the core's message. *Continue* tries again. Closing the task instead leaves only
the record.

The page creates the ID of the task, so a start that is sent twice creates one.

A draft can also revise a plan. The goal then names the plan, and the task has
its path from the start. A draft that came from an idea tells its agent which
line of `TODO.md` to remove in the commit that first pushes the plan.

**Reason.** The checks come before the record, so a wrong name is an error in
the form and not a failed task. A clone or a fetch can fail for reasons that a
form cannot check, and that is a failure the user can come back to.

**Acceptance.**
- A build of a plan that has an open task is refused, and the answer has that
  task's ID.
- With the network off, a start leaves a task with a `failure` card and no
  folder. With the network on, *Continue* starts it.
- Two starts with one ID create one workspace.

### TASK-4. The agent names a draft, and the user's name wins

**Requirement.** A draft is shown under the first words of its goal, marked as
provisional, until its agent calls Boss's tool `name_task`. The tool has a
`name` of at most 60 characters, and the `plan`'s path once the file exists. The
agent can call it again. After the user has renamed the task, a call no longer
changes the name, and its answer says so. The path is still recorded.

A build has its plan's title as its name.

**Reason.** The first words of a request often do not say what it is about. The
agent knows after it has read the code, and also knows which file is the plan.
Without the path, Boss would have to guess it from the changed files.

**Acceptance.**
- A name of 61 characters is refused, and the message has the limit.
- After the user renames a task, the agent's `name_task` leaves the name.

## Plans

### TASK-5. A plan is approved when the user approved it in a review that Boss asked for

**Requirement.** A draft agent asks for the review of its plan with the tool
`request_review` (TASK-9). Boss refuses the call, with the reason, when:

- the plan has no `ready` row, or its contract has changed since (Ratchet's
  STA-9)
- the plan has changes that are not committed
- a code repository has a changed file or a commit, apart from the plan when
  plans are kept there.

The review contains the plan file, measured from the commit at which the draft
started. When the plan is in a code repository, the review contains every file
that the workspace changed, because the approval is then also the one that lands
the plan (LAND-2).

When the user approves it, Boss reads the approved plan from Eyeball, as
Ratchet's EYE-4 does, and stores its latest `ready` row. A plan is **approved**
when its own latest `ready` row is the stored one and its contract has not
changed. Boss compares them in the pushed copy, so the queue shows it without a
workspace and without Eyeball.

A plan that was approved in a review from outside Boss's workspaces is not
approved here. The start says so, and offers a draft whose goal is the review of
this plan.

When a build needs a new approval, because the contract changed, the build agent
asks for it with the same tool. The review is then measured from the newest
commit that has the approved version.

**Reason.** The `ready` row alone is written by an agent. Eyeball knows what the
user approved, and the row connects the two (Ratchet's EYE-4).

Eyeball ties a review to one git repository, and a clone of Boss's is not the
user's own checkout (HOME-3).

Two approved reviews of one file with the same base make `eyeball cat` refuse,
so each new review of a plan starts from a later commit.

**Acceptance.**
- A draft with a changed file in a code repository cannot ask for the review,
  and the message names the file.
- After the approval, one changed gate in the pushed plan makes it not approved.
  A changed priority does not.
- A plan that an agent marked ready without a review cannot be built.
- A build whose plan was approved twice, the second time after a change of its
  contract, starts its run.

### TASK-6. A build waits for the plans it depends on, and starts from the one that has not landed

**Requirement.** A build whose plan has `depends_on` waits until each of those
plans is ready to land in its pushed copy (Ratchet's ORD-9). Of these, all but
one must have landed. A plan has landed when the task that built it has landed
every repository. When Boss has no task that built it, Boss takes it as landed,
and the start says that this was not checked.

When one has not landed, the new workspace is based on that task's workspace
(`--on`, WORK-4), or on the target when the two share no code repository. The
user can choose another starting point in the form. The choice is kept, and is
checked when the workspace is created.

When the task of a plan that has not landed is closed before the build has its
workspace, the build gets a `failure` card that names the plan. The user can
start from the target, or close the build.

Boss does not move the workspace when the other task changes its commits later.
Landing does (LAND-9). Boss lands a build only after every plan that it depends
on has landed, also when they share no repository. `boss workspace land` in a
terminal checks only shared repositories.

**Reason.** The pushed copy is the one that every workspace can read, and Boss
pushes it after each run (TASK-7). A plan that is ready to land can still change
in its review. Waiting for the landing would be safer and would take as long as
the user needs for that review.

**Acceptance.**
- A build of B that is started while A has an open step waits. When A's run has
  ended with every step closed, B gets a workspace that contains A's commits.
- With two dependencies that are ready and have not landed, the build waits
  until one has landed.
- A dependency whose task was closed without landing leads to the card.
- When plans are kept beside the code, the build waits until the other plan has
  landed, because only then is it in the pushed copy.

## A build

### TASK-7. Boss starts each run, in a process of its own

**Requirement.** Boss runs a plan with Ratchet's library, in a process that
works like a keeper (AGENT-2). It is the `boss` program with a hidden command,
in a session of its own. It holds `locks/run-<task>.lock`, and the shared lock
that protects the workspace (AGENT-3). It writes Ratchet's events (Ratchet's
RUN-16) to `tasks/<ID>/run.jsonl`, and ends with the run. Its environment has
`BOSS_WORKSPACE` and `BOSS_RUN` with the task's ID, and not `BOSS_CONVERSATION`.
Its input is only a request to stop.

Before each run, Boss:

1. pulls the plan repository's changes (HOME-4)
2. writes what the user decided to the plan, such as an answer or an ack, and
   commits it
3. writes `commits`, `approval: eyeball` and the limits of a run to the
   workspace's `ratchet.json`, from the settings
4. passes the ID of the review that approved the plan, and the executor, the
   model and the effort or the host of the step agents (SET-2). For a Claude
   Code executor it also passes what is left of the task's limit as
   `--max-cost`. Ratchet refuses that for a local executor (Ratchet's RUN-17).

After each run, and after each turn of the build agent, Boss pulls and pushes
the commits of a plan repository. It does this only when nothing works in the
workspace and the plan has no uncommitted change. When the pull stops on a
conflict, Boss aborts it and gives the build agent a turn to resolve it.

The user can set the runs' `commits` to `user`. Boss then commits nothing, and
leaves out the pull and the push while the plan has a change. After the last
step before landing, the build agent asks the user before it commits (Ratchet's
AGC-8), and the review agent starts after that. Builds that depend on this one
wait until then.

A run's ending becomes a state and a card as the overview's table says. For
`cost-limit`, the card is `limit`. The build then goes on like this:

| Ending | What starts the next run |
| --- | --- |
| `question` | The answer. Boss writes the question and the answer to the plan's Decisions section, and passes the answer as the run's input. |
| `waiting-for-acks` | The acks. Boss appends each one as the user's, with `via` set to `boss`. When the user says instead what is wrong, that text goes to the build agent. |
| `no-files` | The step is closed. The build agent works it. |
| `cost-limit` | The user raises the limit. |
| `not-approved` | The approval of a new review of the plan, which the build agent asks for (TASK-5). |
| any other that stops at a step | The user continues it on the card, or tells the build agent to. The build agent has the tool `continue_run` for that, with an optional text for the run's input. |

`continue_run` ends the turn. It is refused when the user has written nothing
since the run stopped.

When the process is gone and its record has no end, Boss ends every process that
has the task's ID in `BOSS_RUN`, writes that the run failed, and shows a
`failure` card. The next run finishes what the last one left (Ratchet's CON-9).

**Reason.** The run cannot belong to an agent, because everything that an agent
starts is ended with it (AGENT-5). It cannot belong to the server either, whose
restart would stop it (O4).

Git refuses a pull with `pull.rebase` while a file has a change that is not
committed (tested), so the pull comes before Boss writes to the plan.

The plan is pushed only between runs because Ratchet stops an attempt when a
commit appears that it did not make (Ratchet's RUN-14). The cost is that another
task sees the progress only when the run stops. The task's own screen reads the
workspace.

**Acceptance.**
- While a run works, the server is killed and started again. The run finishes,
  and the page shows all of its events once.
- A run that is killed with SIGKILL leaves no step agent after 10 seconds, and
  *Continue* starts at the step that was open.
- After a run that closed two steps, the pushed plan has both `close` rows.
- An answer to a question is in the Decisions section before the next run
  starts, and the plan is still approved.
- After an answer and after an ack, the next run starts although another
  workspace has pushed to the plan repository.
- An assistant's message to a task does not let its build agent continue a run.

**Rejected.** Running `ratchet plan run` as a command. Boss would have to read
the run's log, whose format can change (Ratchet's RUN-13).

### TASK-8. The review agent reports once, and the build agent answers each finding

**Requirement.** When every step before landing is closed and there are code
changes, Boss starts the review agent once. It gets the plan, and for each
repository the starting commit (WORK-4) and the latest one. It has a
conversation of its own, which the page shows and in which nobody can write.

It reports with the tool `report_findings`. Each finding has a file, a line if
there is one, what is wrong, and what would go wrong because of it. An empty
list means that it found nothing. The tool ends the turn, and the record then
has the findings.

Boss gives them to the build agent as one message. The build agent fixes each
one, or says why not. A fix in a closed step follows Ratchet's EYE-3 only when
the user asked for it in a review. For a finding, the gates run again before the
user's review (TASK-9).

A turn that ends without a report is a failure, and *Continue* starts the review
agent again. The user can also continue without it. The review agent does not
start again for later changes.

**Reason.** The findings are data, so Boss can show them and say in the note of
the user's review which ones were not fixed.

**Acceptance.**
- A build with three findings gives the build agent one message with all three.
- A plan that changed no code starts no review agent.
- After the user asked for changes in Eyeball, no second review agent starts.

### TASK-9. Boss asks for the reviews, and brings the answer to the agent

**Requirement.** An agent asks with `request_review`, and says whether it asks
for its plan or for its code. TASK-5 has the checks for a plan, and a build
agent can ask for that while steps are open. The rest of this requirement is the
same for both, apart from the call and the checks for code.

For each code repository with changes, a build agent gives a title, what the
user should look at, and for a repository that lands by pull request the title
and the description. It also says for each finding that was not fixed why it was
not.

The tool ends the turn. For code, Boss then checks:

1. no worktree has an uncommitted file, and every repository with changes is in
   the call
2. every step before landing is closed
3. what `ratchet plan verify` checks (Ratchet's GATE-14), so the gates run again
   on the final files.

A check that fails goes back to the agent as a message from Boss, with the
output.

When all hold, Boss runs `eyeball request` in each worktree, with the changed
files as paths, the starting commit as the base, and `boss-<task ID>` as the
agent's name. Boss adds to the note what it read itself: each commit's whole
message, and the text of the pull request. A repository whose approved files
have not changed gets no new review.

For a repository whose last review asked for changes, Boss asks for the next
round. A review keeps the paths and the base that it was opened with, so Boss
withdraws it and opens a new one when a changed file is not under those paths,
or when the starting commit has moved. The note then has the number of the old
review, and Boss sends the answers to its comments before it withdraws it.

`eyeball wait` runs for each open review, and is started again after a restart.
Boss reads its answer through `--format`, which does not mark the comments as
received, and writes it to the record. Then it runs a plain `eyeball wait`,
which does. When comments arrive before the decision, Boss keeps them and waits
again.

When every open review of the task has a decision, the agent gets one message
with all of them, and with every comment and its ID. The agent can give an
answer to each comment in its next `request_review`, and Boss passes them on
with `eyeball reply`. When all are approved, Boss continues without the agent.

A review that someone else withdrew opens a `reply` card. When Eyeball does not
answer, the task shows its error, and Boss tries again every minute.

**Reason.** An agent that waits for a review itself needs a process for hours or
days, and an agent that is started again may not wait again.

Boss waits for every decision because a change that one review asks for can
change the files of another one that the user is still reading.

A plain `eyeball wait` marks the comments as received when it prints them. A
server that is killed at that moment would lose the ones from an earlier round,
because a later answer does not have them again.

Eyeball refuses a whole repository as a path, so a review cannot be opened that
covers every later fix.

**Acceptance.**
- A build that changed two repositories has two reviews. When one is approved
  and the other asks for changes, the agent gets one message. After the fix,
  only the second repository has a new round.
- A server that is stopped while the user decides delivers the decision after
  its next start, once.
- A server that is killed between reading a comment and marking it as received
  delivers that comment once.
- A build whose contract changed can ask for a review of its plan while a step
  is open.
- With a gate that fails after the fixes, no review is opened, and the agent
  gets the output.
- After a fix in a file that the first review did not have, the approval of the
  second review lets the repository land.
- The note of a review has the message of every commit that would be published.

**Rejected.** The agent running `eyeball` itself. Boss would have to find the
review's ID in the agent's output, and could not add facts to the note.

### TASK-10. Approved work lands without another question

**Requirement.** When every repository with changes is approved, Boss lands the
workspace with the core's engine (LAND-5), in a process like that of a run. It
uses the text of the pull request that the user saw. When a commit message has
changed since the review, Boss does not land, and opens an `approval` card with
the output of `boss workspace land --check`.

What stops a landing decides what happens:

| Cause | What Boss does |
| --- | --- |
| A conflict, a gate that failed, or an approved file that changed on the target | The build agent gets a turn with the output. Its fix needs a new approval, so it ends with `request_review`. |
| An approval that does not hold | An `approval` card |
| A plan it depends on, or the work it is based on, has not landed | The task is `waiting`, and Boss lands it after that |
| Anything else, such as a refused push | A `failure` card. *Continue* lands again. |

A landing that is stopped or killed is undone with the engine's `--undo` before
anything else works in the workspace.

**Pull requests.** After a landing by pull request, Boss asks `gh pr view` for
its state every 5 minutes, and when the user opens the task. A draft pull
request is a `pull-request` card. One that is ready for review is `waiting`.
When it is merged, Boss runs the core's sync, which records it (LAND-8). When it
was closed without a merge, the card asks what to do.

Boss does not read comments on GitHub. The user tells the build agent what to
change. The new commits need a review, and then land in the same pull request
(LAND-7).

**Reason.** The user approved the files and the text, and a second question
would have the same answer.

The 5 minutes are a judgment. GitHub cannot reach a machine that is only on the
user's tailnet, so it cannot tell Boss.

**Acceptance.**
- A build with one repository that lands by merge goes from the approval to
  landed without a card.
- A commit message that was amended after the approval leads to the `approval`
  card.
- After the merge on GitHub, the task goes on within 5 minutes.
- When a landing stops on a conflict, the build agent has the names of the
  files, and Boss starts no landing before a new approval.
- While a pull request is open, the target gets a commit. The task still waits
  for the pull request and asks for no review.

## Ending, stopping and slots

### TASK-11. A task ends when its work is done, or when the user closes it

**Requirement.** A draft ends when its plan is approved. Boss first pushes the
plan's commits, or lands them as TASK-10 says when the plan is in a code
repository. A build ends when every repository has landed and every
after-landing step is closed. Changes made in an after-landing step go through
TASK-9 and TASK-10 like others.

Boss then removes the workspace (SAFE-1). When files would be lost, the task has
a `files` card with the list. The user discards exactly those (SAFE-2), or tells
the agent to keep them.

The user can close a task at any time. Boss ends what works in the workspace,
withdraws open reviews, and removes the workspace by the same rules. The page
first shows the commits that are nowhere else, and keeps them unless the user
chooses otherwise (SAFE-3). A pull request stays open, and the page says so.

An ended task does not start again. Its conversation can be read, and has no
message box. New work on its plan is a new task.

**Reason.** The workspace is the only thing that a finished task needs disk
space for. The branch and the plan have what a new task needs to go on.

**Acceptance.**
- A draft whose plan is approved ends without a card, and the pushed plan is the
  approved one.
- A note beside the worktrees keeps the workspace, and the card names the file.
- A closed build whose plan has open steps can be started again as a new task,
  and continues the branch (WORK-5).

### TASK-12. A task that works has a slot

**Requirement.** Boss takes a slot for a task before it starts an agent, a run
or a landing for it, or creates its workspace. The task keeps the slot while its
state is `working`, so a build does not lose it between a run and the review
agent. A turn that a user's message starts needs no free slot. It counts as one
while it lasts, so the number can exceed the limit.

When a slot is free, the first of the tasks that wait gets it, in this order: a
task that has started before one that has not, then the plan's priority, then
the one that has waited longest. A draft counts as P1.

**Reason.** A task that has started holds a workspace, and others may wait for
it. Finishing it first keeps the number of open workspaces small.

**Acceptance.**
- With a limit of one, a build goes from its run to its review agent while
  another task is `queued`.
- With a limit of one and a build working, the user's message to a draft is
  answered.
- A build that got its answer starts before a P0 build that has not started.

### TASK-13. The user can stop a task at any time, and continue it

**Requirement.** *Stop* ends the turn (AGENT-5), the run or the landing that
works. A run is stopped by canceling Ratchet's call, and a landing is undone.
The task is `paused`, with no card. A task that is `queued` or `waiting` can be
stopped too, and then starts nothing.

*Continue* starts what TASK-2 returns, without the stop. A message from the user
to a paused task continues it too, with the agent's turn first. While a run
works, the message box offers to stop the run and deliver the message. The build
agent gets it, and continues the run with `continue_run` when the user wants
that.

A plan that is parked, in this workspace or in its pushed copy, pauses its task.
The task goes on when the plan is unparked.

**Reason.** A stop is the user's own decision, so nothing has to be asked. A
card would list the task among those that need the user.

**Acceptance.**
- A stop during a gate ends the gate, and *Continue* starts the same step again.
- A stopped task does not start by itself after a restart of the server.
- A stop during a landing leaves every branch at its approved commit.

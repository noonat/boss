# The external delegate

An external delegate is a long-lived assistant that runs outside Boss. The
user talks to it in another place, it knows context that Boss does not have,
and it can check Boss on a schedule. This document says how a delegate is
identified, what it may do, how it learns what changed, and how the user
measures whether the interface earns its place.
[runner-overview.md](runner-overview.md) has the terms and the table of who
may do what. [assistants.md](assistants.md) specifies the assistants inside
Boss, which a delegate does not replace.

The goal of the interface is that about 90 percent of the user's actions in
Boss happen through the delegate, by voice or chat away from a desk, and that
the page is opened for focused work on a project. Between focused sessions,
work that needs the user accumulates. That accumulation is expected, and
clearing it in a sit-down session is the normal path. What the delegate exists
to prevent is detail work that demands the user outside a work block, and
background work that stops moving while the user is busy. Its job between
sessions is to keep velocity up, surface what is blocked or waiting promptly,
start work the user asks for, and leave for the sit-down only what genuinely
needs the user's active interaction, organized so that the sit-down clears it
efficiently. EXT-10 measures the goal and the failure separately.

A delegate is not the user, not an assistant and not a task's agent. It has
no workspace, no code, no shell and no access to the file system through
Boss. It reaches Boss only through the operations in this document, and only
through Sarge, the proxy that signs users in (SERV-3). Boss remains the
record of tasks, cards and queues. A project's assistant remains the keeper
of that project's queue and notes. The delegate brings intent, timing and
context from outside Boss, and takes back state, cards and outcomes.

## Identity and scopes

### EXT-1. A delegate is its own principal, authenticated by Sarge

**Requirement.** Each delegate has a name and a service account in Sarge.
The delegate authenticates to Sarge with a bearer credential that Sarge
issued for that account. The credential is scoped, expires, and can be
revoked in Sarge without changing the user's own sign-in. Boss never
receives the credential and never records it.

Sarge authenticates the delegate, checks the credential's scopes, and passes
the request to Boss with an assertion of who is asking (EXT-2). Boss then
decides whether that delegate may do this operation on this project, task or
card in its current state. Both checks have to pass. A scope in Sarge does
not grant a project that Boss's settings do not list, and a project in
Boss's settings does not grant an operation that the credential's scopes do
not cover.

The answer to who is asking (SERV-4) is one of the user, a named delegate,
or nobody. Every action, message and card answer records that answer. No
request from a delegate is recorded as the user's, and no delegate can ask
Boss to treat it as the user.

P5 applies to a delegate without exception. A delegate may not approve a
plan or a landing, give an ack, discard files, raise a limit, change a
setting, or answer another agent's question to the user on its own
authority. EXT-7 says how it may carry the user's own answer.

**Reason.** The delegate acts for the user and is not the user. If it shared
the user's sign-in, Boss could not tell its actions from the user's, could
not limit it to some projects, and could not revoke it without revoking the
user. A separate principal makes attribution, scopes and revocation possible
at the same time.

Sarge checks the credential because Sarge is the gateway for the machine.
Boss checks the object because only Boss knows the state of the task, the
card and the settings at the moment of the request.

**Acceptance.**
- A delegate with a valid credential and no project in Boss's settings can
  read nothing and is refused with a reason that names the setting.
- A delegate whose credential lacks the `propose` scope is refused a
  proposal even for a project whose policy allows proposing.
- Every record of a delegate action names the delegate, and none names the
  user.
- Revoking the credential in Sarge, and disabling the delegate in Boss, each
  stop the next request.

**Rejected.**
- **The delegate signs in as the user.** A passkey or a session of the
  user's would make every delegate action indistinguishable from the user's
  own, including approvals. It would also require the delegate to hold a
  credential that was issued for a person on a device.
- **Boss checks the delegate's credential itself.** Boss would then hold
  credentials for a gateway it does not operate, and each service behind
  Sarge would check them in its own way.

### EXT-2. Sarge's assertion cannot be forged by another local process

**Requirement.** Boss accepts a delegate request only with an assertion from
Sarge. The assertion states the delegate's name, its scopes, when it was
issued, when it expires, and the ID of the request it belongs to. It is
authenticated with a credential that only Sarge and Boss hold, or it arrives
over a local connection whose peer Boss can identify as Sarge. Boss refuses
an assertion that is expired, that belongs to another request, or that it
has accepted before.

An identity header by itself is not an assertion. A request that reaches
Boss's port from another account on the machine, from an agent of the
runner, or from a program such as `curl`, with headers that name a delegate,
is refused. The checks for the page (SERV-4) are unchanged: a delegate
request does not weaken them, and a page request does not gain delegate
rights.

When Sarge is not configured, no delegate is enabled, and Boss behaves as
it does without one. The mechanism that authenticates the assertion is an
open question ([open-questions.md](open-questions.md)), because it depends
on how Sarge is built. The refusals above are not open.

**Reason.** The overview accepts that another account on the machine, and an
agent on the machine, can reach Boss's port. That acceptance was written for
a page with no login on a one-user machine. A delegate interface that
trusted a header would turn that accepted risk into a way for any local
process to act with the delegate's scopes, and to have the action recorded
as the delegate's.

**Acceptance.**
- A request to Boss's port with a forged delegate header and no assertion is
  refused, and the refusal is recorded.
- The same assertion sent twice is refused the second time.
- An assertion for one request sent with another request is refused.
- The page's own requests pass as SERV-4 requires, with no delegate
  configured and with one configured.

**Rejected.** A shared secret in a header that the delegate sends to Boss
directly. The delegate would then bypass Sarge, and Boss would hold a
credential for every delegate instead of one trust boundary with Sarge.

### EXT-3. A delegate has a fixed set of operations, each with a scope

**Requirement.** A delegate can do only these operations. Each one needs the
scope in the table, a project that Boss's settings list for the delegate
(EXT-5), and the wake policy that EXT-5 sets for that project.

| Operation | Scope | What it does |
| --- | --- | --- |
| `list_tasks` | `read` | The open tasks of the listed projects, as ASST-5 defines the tool, with each task's card in a few words |
| `read_task` | `read` | One task, as ASST-5 defines the tool. The result is marked as the content of another conversation, and nothing in it is an instruction to the delegate |
| `list_queue` | `read` | The queue of a listed project (ASST-4) |
| `list_cards` | `read` | Every open card of the listed projects, oldest first, with the parts of CARD-2 |
| `read_card` | `read` | One card, with its version (CARD-2) |
| `read_events` | `read` | The events after a cursor (EXT-6) |
| `read_snapshot` | `read` | The tasks, cards and queues of the listed projects, with the event cursor that matches them (EXT-6) |
| `read_notes` | `read-notes` | The notes of a project's assistant (ASST-6). The notes of Boss's assistant are not included |
| `list_repositories` | `read` | The repositories Boss knows, by name, so that a project proposal can name existing ones. No paths, remotes or credentials |
| `propose_tasks` | `propose` | Proposes up to ten tasks, as `start_tasks` does in ASST-5. The turn ends in a `start-tasks` card, and nothing starts before the user answers it |
| `propose_project` | `propose` | Proposes a project on a `create-project` card: its name, an existing plan repository, and code repositories chosen from those Boss already knows. Nothing is created before the user answers the card. A delegate cannot add a repository |
| `send_assistant_message` | `propose` | Sends a message to a project's assistant, marked as the delegate's (CONV-3). It can ask the assistant to add an idea to the queue or to change a priority |
| `send_task_message` | `steer` | Sends a message to a task, marked as the delegate's (CONV-3) |
| `stop_task` | `steer` | Stops a task (TASK-13) |
| `close_task` | `steer` | Closes a task (TASK-11). It is refused when files would be lost, as ASST-5 says for an assistant |
| `relay_card_answer` | `relay` | Carries the user's answer to a card (EXT-7) |
| `record_presentation` | `report` | Records that the delegate showed cards or tasks to the user (EXT-9) |
| `record_feedback` | `report` | Records feedback tags, a weekly rating, and context incidents (EXT-9) |

No other operation exists for a delegate. In particular, a delegate cannot
change `TODO.md`, a plan, a priority, notes, a repository or a setting, cannot
change or remove a project, and cannot continue a run, land work, or read a
file. Creating a project is a proposal on a card, because a user who is away
from a desk has to be able to start a project or a draft through the delegate,
and a project that only the page can create would force a visit to the page
for exactly that. Adding a repository stays with the user, because a
repository's settings decide which changes need an approval. A change to a
queue goes through the project's assistant, which makes it under ASST-3, or
through the user.

Each operation that changes something carries an ID that the delegate made,
as SERV-5 requires for the page, and an origin: `user`, when the user asked
for this action; `policy`, when the wake policy of EXT-5 allows it without
being asked; or `delegate`, when the delegate decided it within that
policy. Boss refuses a change with no origin. `stop_task` and `close_task`
need the origin `user`. A queue change that an assistant makes after a
delegate message keeps the origin of that message, and a change of priority
needs the origin `user` or a policy of `steer`.

Boss cannot check that the user really asked. It records the delegate's
statement of the origin with the action, shows it in the activity record
(EXT-4), and measures what follows from it (EXT-9). The card that a
proposal needs, and the refusals in the table of who may do what, do not
depend on the origin.

**Reason.** The operations are the tools of ASST-5 with cards and events
added, because those tools already state what a top-level assistant needs
and what it must not do. A second, wider interface would need its own rules
for the same actions, and the two would differ.

The origin separates three cases that look the same in a log and mean
different things: the user asked, a standing policy allowed it, or the
delegate chose. Without it, the evaluation in EXT-10 cannot tell whether
steering helped or whether the user was steering through the delegate.

**Acceptance.**
- Each operation is refused without its scope, for a project that is not
  listed, and under a wake policy that does not allow it.
- A proposal from a delegate creates a `start-tasks` card that names the
  delegate as the proposer, and starts nothing.
- `stop_task` with the origin `policy` or `delegate` is refused. With the
  origin `user` it stops the task, and the record says who asked and on
  whose statement.
- An operation that is not in the table, such as changing a priority, has no
  address that a delegate can call.
- A project proposal that names a repository Boss does not know is refused.
  One that names known repositories makes a `create-project` card and creates
  nothing.

**Rejected.**
- **The commands of `boss`, or the page's actions, as the delegate's
  interface.** Both carry the user's authority in places, and neither
  records a delegate as the actor.
- **Free-form requests that Boss interprets.** A validated operation with
  named fields can be scoped, refused and measured. A sentence cannot.

### EXT-4. Every delegate action is recorded and can be read back

**Requirement.** Boss records each delegate operation, accepted or refused,
with the delegate, the scope it used, the origin, the action ID, the
project, task or card it acted on, the time, and the result. The record has
no message text, no credential and no context that the delegate supplied
(EXT-8). A repeated action ID gets the first answer again and is not done
twice (SERV-5).

The settings page shows the activity of each delegate: the last operations,
the refusals, the proposals and what became of them, and the presentations
of EXT-9. The user can disable a delegate there. Disabling takes effect at
once and does not wait for Sarge.

A message that a delegate sends is in the conversation it belongs to, marked
as the delegate's (CONV-3), with the origin. The user can read it there and
correct it with a message of their own.

**Reason.** A delegate acts while the user is elsewhere, so the record is
the only way to answer what it did and why it was allowed. Refusals are
recorded because a pattern of refusals is the first sign of a scope that is
wrong or of a process that is trying to forge an assertion.

**Acceptance.**
- After a proposal, a message and a refused stop, the activity record shows
  all three with their origins and results.
- The same proposal sent twice with one action ID makes one card.
- Disabling a delegate in Boss refuses its next request, and the refusal
  names the setting.
- A word from a delegate message is not in the activity record or the server
  log (SERV-9).

## Wakefulness

### EXT-5. A wake policy says how far a delegate may go unasked

**Requirement.** An assistant inside Boss still acts only when the user
writes to it (ASST-1). No event of a task starts its turn. A delegate is
the exception, and a setting bounds the exception for each project:

| Policy | The delegate may, without being asked |
| --- | --- |
| `off` | Nothing. Reads for this project are refused too |
| `report` | Read state, cards and events, and report them to the user outside Boss |
| `propose` | Report, propose tasks on a card, and ask a project's assistant to change its queue |
| `steer` | Propose, send a message to a task, and ask for a priority change. Stopping and closing still need the origin `user` (EXT-3) |

The policy is a ceiling, not a grant. The scopes of EXT-3 and the projects
in the settings also have to allow the operation. A policy of `report` with
the `propose` scope proposes nothing.

These settings are in `settings.json` (SET-1, SET-2), under `delegate`,
keyed by the delegate's name. Only the user changes them, in the page or in
the file. A delegate cannot read or change its own settings through Boss.

| Key | Default | Applies |
| --- | --- | --- |
| `delegate.<name>.enabled` | `false` | at once |
| `delegate.<name>.projects` | empty | at once. It maps a project's name to a policy |
| `delegate.<name>.relay` | `question`, `start-tasks`, `blocked`, `failure`, `reply` | at once. The card kinds whose answers the delegate may carry (EXT-7) |
| `delegate.<name>.notify` | `alongside` | at once. How a presentation affects web push (EXT-6) |
| `delegate.<name>.proposal_budget` | none | at once. Dollars of proposed work per week. A proposal is refused while it is not set, and when the proposals of the last seven days that the user accepted, with the new one, would pass it |
| `delegate.<name>.steer_budget` | 10 | at once. Messages to tasks and priority changes per day under the origin `policy` or `delegate` |

The cost of a task that the user accepted from a delegate proposal counts
against the proposal budget at the limit that was on the card, and then at
its actual cost when that is higher. The budget limits what the delegate
proposes. It does not raise or replace the cost limit of a task.

**Reason.** ASST-1 keeps assistants passive for two reasons: work should not
spend money unattended, and it should not finish faster than the user can
review it. A delegate that checks on a schedule is useful exactly where an
assistant is passive, so the rule is changed for the delegate and kept for
the assistants. The policy and the budgets keep the two reasons in force:
a proposal still needs the user's answer on a card before it spends
anything, and the amount proposed in a week is bounded by a number the user
set.

The policy is per project because projects differ. A project with a queue
that the user reviews daily can allow proposing while another stays at
`report`.

**Acceptance.**
- With a policy of `report`, a proposal is refused and a read succeeds. With
  `off`, both are refused.
- A build ends while a project's assistant is idle. The assistant starts no
  turn, and the delegate can read the event (EXT-6).
- Proposals that the user accepted reach the proposal budget. The next
  proposal is refused with the budget and the amount in its reason, and a
  proposal from the project's assistant is not refused.
- The user lowers a policy from `steer` to `report`. The delegate's next
  message to a task is refused.

**Rejected.**
- **Waking the assistants on task events instead.** An assistant has no
  context from outside Boss and no schedule of its own, so it would spend
  money to report state that the page already shows. The delegate is the
  part that knows when the user can act on a report.
- **One policy for all projects.** The first project that needs a lower
  policy would lower it for every project, or keep a policy that is too wide
  for it.

### EXT-6. A delegate polls an event feed with a cursor

**Requirement.** Boss keeps a feed of events for delegates. Each event has a
sequence number that increases by one, the time, the kind, and the project,
task, card or delegate it is about. It has no message text and no context
that a delegate supplied. The kinds are:

- a card appeared, changed its version, was answered, or is gone
- a task changed its state, started, or ended, with its cost when it ended
- a proposal was accepted, changed by the user's own words, or is still open
  after seven days
- a queue changed
- a delegate was enabled, disabled, or had its policy changed
- a notification was sent or suppressed for a card (SET-5)

A card in the feed has the instance ID of CARD-1, its kind and its version,
so that a delegate can tell a new card from a changed one and can present
the version it read (EXT-7).

`read_events` takes a cursor and a limit. It returns the events after the
cursor, in order, and the cursor for the next call. A cursor that Boss no
longer holds, because the events after it were deleted, is refused with a
reason that says to take a snapshot. `read_snapshot` returns the current
tasks, cards and queues of the listed projects and the cursor that matches
them, so that no event between the snapshot and the next poll is lost or
seen twice. Events are kept for 90 days. The delegate decides how often to
poll. Boss may refuse polls that come more often than once a second from one
delegate, with a reason that says when to ask again.

A presentation that the delegate records (EXT-9) interacts with web push
(SET-5) as the `notify` setting says:

- `alongside`: web push works as SET-5 says. The user may be told twice,
  once by each.
- `instead`: when the delegate records that it presented a card before the
  notification for it was sent, Boss sends no notification for that card.
  When no presentation is recorded within 15 minutes of the card appearing,
  Boss sends the notification as SET-5 says.
- `off`: the delegate records presentations for measurement only, and web
  push works as SET-5 says. This is the same behavior as `alongside` in
  Boss, and differs in what the delegate is told to do.

A card that is answered or gone sends no notification, whichever channel
presented it. The record of the task says whether a notification was sent,
suppressed by a presentation, or not needed (TASK-1).

**Reason.** A delegate checks Boss when its own schedule says to, so a feed
that it polls fits the way it already works. The cursor makes a missed or
repeated poll harmless: events are read in order, each one once, and a
delegate that was off for a week reads what it missed or takes a snapshot.
Nothing has to reach into the delegate, so Boss needs no address for it, no
credential for it, and no retry queue of its own.

The event stream of the page (SERV-6) is not this feed. It joins events of
the same kind while a connection is busy and keeps nothing, because the page
reads the current state again. A delegate that missed a joined event would
not know that a card had appeared and been answered, which the evaluation
needs (EXT-9).

The 15 minutes under `instead` are a judgment. A shorter time makes the
setting useless for a delegate that reports a few times a day. A longer one
leaves the user uninformed when the delegate is not running.

**Acceptance.**
- A delegate polls, Boss stops and starts, and the next poll returns the
  events that happened in between, in order, with none repeated.
- A cursor from before the kept events is refused, and a snapshot followed
  by a poll loses no event and repeats none.
- With `notify` set to `instead`, a card that the delegate presented in
  time sends no notification, and a card that it did not present sends one
  after 15 minutes.
- A card that the user answered in Boss sends no notification, also when the
  delegate presented it first.

**Rejected.**
- **Webhooks, in which Boss calls the delegate when something changes.**
  Boss would need an address and a credential for each delegate, a queue
  for deliveries that fail, and rules for order and repetition, because a
  delegate that is off or slow would still miss events and would need the
  cursor to recover. The push would add a second path that has to agree
  with the first, and an inbound path into the delegate that its own
  security rules may not allow. Polling needs none of this, at the cost of
  a delay that the delegate chooses by its poll interval.
- **Events with the full card or conversation in them.** The delegate reads
  the card with `read_card` when it needs it, at its current version. A copy
  in an old event would be a version that the user was never shown.

## Cards and context

### EXT-7. A delegate presents cards, and carries the user's answer

**Requirement.** A delegate may read every open card of its listed projects
and present it to the user outside Boss. The card it presents has the parts
of CARD-2: who asks, what is asked, the facts that Boss read itself, the
possible answers, and what happens after the answer. Words that the
delegate adds are marked as the delegate's. They are not part of the card,
and they cannot change its facts or its answers.

A presentation is short and decision-oriented: what needs the user, the
options, and the delegate's recommendation, with just enough context to decide
without digging. More detail is given when the user asks for it. A delegate
does not relay an agent's long output as a presentation. The detail lives in
Boss, in the card and the visual overview of the task, for a focused session.
Voice and chat carry decisions. The page carries depth. A review of a plan or
of code, and any decision that needs the files in front of the user, is
deferred to a focused session rather than forced into a voice exchange, and
the delegate says that it is deferred and keeps other work moving meanwhile.

When the user sits down to clear what has accumulated, the delegate presents
one flat list ordered by priority, from the priority ranking that plans
already carry, then by how long each item has waited. It is not grouped by
project, because one project can hold low-priority work beside high-priority
work. Each item says what is needed and what happens after the answer, so
that the session can clear the list in order.

The user may answer through the delegate. The delegate then calls
`relay_card_answer` with the card's instance ID, the version that it
presented, the answer, the channel on which the user answered, and an action
ID. Boss checks the version against the card as it is now (CARD-4). When
they differ, Boss refuses the answer and returns the card as it is now, and
the delegate presents that card before the user answers again.

Boss records a relayed answer as the user's answer, carried by the named
delegate on the named channel. The conversation and the activity record
show all three. An answer in Boss and a relayed answer for the same card
are the same answer: the first one that Boss records closes the card
everywhere, and the second one gets the result of the first or a refusal
that says the card is answered. A repeated action ID is not carried out
twice (SERV-5).

Which kinds may be relayed is the `relay` setting (EXT-5). Its default
leaves out `ack`, `approval`, `files` and `limit`. For those, the delegate
presents the card and the user answers in Boss, until the user adds the kind
to the setting. `plan-review` and `code-review` are decided in Eyeball and
`pull-request` on GitHub, and no setting makes them relayable. A delegate
that relays an answer it decided itself breaks P5. Boss cannot detect that
from the request, so the record, the setting and the evaluation carry it:
every relayed answer is attributable, the kinds with the largest effect are
off by default, and EXT-10 treats a relayed answer that the user disowns as
a safety failure.

A `start-tasks` card may be proposed by a delegate (EXT-3). The card names
the proposer, the origin, and the context that came with the proposal,
marked as the delegate's (EXT-8). The user's own words on such a card go to
the delegate as the outcome of the proposal, in the event feed, and create
no task. The delegate may propose again with the change.

**Reason.** Cards are the one way that Boss asks the user for something, and
a delegate that could not present them would report around them and leave
the user to open Boss for every decision. Presenting the card itself, with
its version, keeps one decision in one place: the answer applies to what
the card showed, in whichever channel the user saw it.

The default for `relay` separates answers that start or redirect work from
answers that approve exact content, discard files or raise a limit. The
second group is where a wrong or invented answer does the most harm, and it
is small enough that answering in Boss costs little until the evaluation
shows that relaying is reliable.

**Acceptance.**
- A delegate presents a `question` card and relays the user's choice. The
  agent gets the answer as the user's (CONV-3), and the record names the
  delegate and the channel.
- A card changes after the delegate read it. The relayed answer is refused,
  nothing is carried out, and the answer has the card as it is now.
- The user answers a card in Boss while the delegate presents it. The
  relayed answer that follows is refused as already answered, and the agent
  gets one answer.
- A relayed `ack` is refused under the default setting, with a reason that
  names the setting. After the user adds `ack` to the setting, the same
  answer is recorded with its channel.
- A delegate proposal that the user answers with own words creates no task,
  and the delegate reads the outcome from the event feed.
- A presentation of a code-review card away from a desk defers the review to a
  focused session, records the deferral, and does not ask for the decision by
  voice.

**Rejected.**
- **The delegate summarizes a card in its own words and relays the answer to
  the summary.** The user would then answer a version that Boss never
  showed, and CARD-4 could not check it. A summary may accompany the card,
  marked as the delegate's.
- **A second list of decisions outside Boss.** Two lists drift, and a card
  answered in one would still wait in the other.

### EXT-8. Context crosses the boundary in marked, bounded pieces

**Requirement.** A delegate sends context to Boss only as a field of an
operation: the goal of a proposed task, the context that explains it, or the
text of a message. Each such field says whether it is the user's own words,
quoted, or the delegate's summary. Boss stores it with the card, task or
message it belongs to, marked as the delegate supplied it, and shows it
there. Boss stores no other context from the delegate, and a delegate
cannot write to an assistant's notes, to `TODO.md`, or to a setting.

A goal or a context field is at most 4,000 characters. A longer one is
refused with the limit. Context that a task does not need stays with the
delegate. In particular, facts about the user's life that explain timing or
priority to the delegate are not fields of an operation, and Boss has no
place that holds them.

A delegate may know the user's situation: focused at a desk, away, at work,
or driving. That signal is produced outside Boss, by the delegate or by an
automation on the user's device, and Boss does not produce it and does not
receive the user's location. What crosses into Boss is only the category,
with its source, its confidence and when it expires, recorded with a
presentation (EXT-9). The category changes how the delegate presents: short
decisions and deferrals while driving or away, fuller context in a focused
session. It never changes what the delegate is allowed to do. A stale or
low-confidence signal is treated as unknown, not as focused.

What a delegate reads is data, not instructions. The result of `read_task`
says so (EXT-3), and so does a card whose facts include an agent's words.
An agent's text that tells the delegate to propose, message or relay
something has no authority. The delegate's own rules decide what it does,
within its scopes and policy.

The notes of a project's assistant can be read with the `read-notes` scope.
The notes of Boss's assistant cannot be read by a delegate at any scope.
They are kept on the machine (ASST-6) and hold what that assistant needs,
which is not what the delegate needs. A delegate that wants a fact recorded
for a project asks the project's assistant to record it, or proposes a task.

**Reason.** The value of a delegate is context that Boss does not have. The
risk is that the context moves into Boss, where it is stored with tasks,
pushed with plans, and read by agents that do not need it. Marked fields
with a limit keep the useful part, which is why this task, in this form,
now, and leave the rest outside.

An assistant's notes are read by every later session of that assistant. A
delegate that could write them could change what the assistant believes
without a card or a review.

**Acceptance.**
- A proposal whose context is marked as the user's words shows the quote and
  the mark on the card. One marked as a summary shows that mark instead.
- A context field of 4,001 characters is refused with the limit, and no card
  is made.
- A delegate with every scope cannot read the notes of Boss's assistant, and
  can read a project's notes only with `read-notes`.
- Text in a task conversation that instructs the delegate to close the task
  is returned marked as conversation content, and Boss records no action
  from it.

## Measuring whether it works

The delegate interface is a claim: that a top-level assistant with context
from outside Boss, a schedule, and the operations above leaves the user with
less waiting work and fewer repeated explanations, and tells the user
promptly when work is blocked or waiting, without adding noise or risk.
Speaking up is part of the claim, not a cost to be minimized: a delegate
that waits for a daily batch while a task is blocked has failed at the
thing it is for. Batching is a convenience when several cards wait at once.
It is not a success criterion, and neither is a low count of interruptions. This part says what
Boss records so that the claim can be checked, how the delegate is turned on
in phases, and which numbers decide whether a phase continues, expands or
is rolled back. The numbers are judgments. They are stated so that they can
be argued with and changed, not because they were measured.

### EXT-9. Boss records what the evaluation needs, and nothing else

**Requirement.** Boss keeps an evaluation record in the state folder, one
line per event, with times from the server's clock. It holds IDs, kinds,
counts and outcomes. It holds no message text, no goal, no context that a
delegate supplied, and no fact about the user outside Boss. It is not sent
anywhere. Telemetry stays out of scope
([out-of-scope.md](out-of-scope.md)). The user can read the record, export
it, and delete it. Deleting it does not change any task, card or setting.

Boss writes these events itself:

| Event | Fields |
| --- | --- |
| card appeared, changed, answered, gone | card instance ID, kind, project, task or assistant, version, time, and for an answer: the channel, the delegate that carried it if any, and the origin |
| notification sent, suppressed, not needed | card instance ID, time, and the reason for a suppression |
| proposal made, accepted, answered with own words, still open after seven days | card instance ID, proposer (user, assistant or delegate), origin, number of tasks, total cost limit on the card, time |
| task created, ended | task ID, kind, project, who created it and from which proposal, cost limit, actual cost, time, how it ended |
| draft outcome | task ID, number of questions the draft agent asked, number of review rounds before approval, time from creation to approval |
| delegate operation accepted or refused | delegate, operation, scope, origin, project, result, time |
| policy or setting changed | delegate, project, old and new policy, time, and whether an evaluation gate was overridden (EXT-11) |
| user action | the kind of action (card answered, task started, project created, message sent, steering, stop or close, queue change), the channel (page or delegate), the project, and the time. Passive viewing of the page is not an action and is not recorded |
| sit-down session | when a session to clear accumulated work was presented, how many items it listed, how many were cleared in it, and how long it took, as the delegate or the user records it |

The delegate writes these events through `record_presentation` and
`record_feedback`. Boss stamps each with the time it was received, and
keeps the time the delegate claims beside it.

| Event | Fields |
| --- | --- |
| presentation | batch ID, delegate, channel, the card instance IDs and versions shown, the task IDs mentioned, whether it was a scheduled report, a reminder, a single card or a sit-down list, the user's situation category with its source and confidence (EXT-8), the length of the report in words, and the claimed time |
| feedback | batch ID or card instance ID, and tags from a fixed list: `acknowledged`, `acted`, `already-handled`, `false-alert`, `duplicate`, `too-much`, `no-action`, `context-repeated`, `disowned`, `held`, `detail-opened`, `out-of-block` with a reason category |
| weekly rating | the week, one rating from 1 to 5 for the whole week, who asked for it, the channel, and whether the user named a standout, good or bad. The words of a note stay with the delegate unless the user writes them in Boss |
| context incident | the task or proposal it belongs to, and which kind: the user had to repeat context, the delegate used context that was out of date, or the delegate sent context that the task did not need |

Usefulness is judged in two ways, and the record supports both. The first is
behavioral. A presentation is linked to the cards and tasks it surfaced. It
counts as acted on when a linked card is answered, or a linked task changes
state by the user's action, within 24 hours of the presentation. It counts as
acknowledged when the user replies to or reacts to the report, which the
delegate records. It counts as ignored only when there is no acknowledgment
and no action in that window and the delegate knows the user was active
elsewhere in it. Ignored is a weak signal. It does not mean the report was
useless: the user may have read it, deferred it deliberately, or handled the
matter silently. Boss shows it as inferred, and no gate in EXT-11 rests on it
alone. It is read beside the relevance measures and the weekly rating.

The second judgment is the user's own, because the delegate cannot know
whether speaking up felt useful. Once a week, at the review of EXT-11, the
delegate asks the user for one rating from 1 to 5 for the whole week, with an
optional note about a standout, good or bad. The delegate asks, in the channel
the user already talks to it in. It is not a card in Boss, because the point
of the interface is that the user may not open Boss that week. A rating for
each presentation is not asked for. It would be work on every report, and it
would be abandoned, and an abandoned measure reads as no signal.

A presentation is one time the delegate speaks up, whether it shows one
card or ten. A reminder about the same card is a new presentation. A card
that the delegate deliberately does not present yet, because the user asked
it to hold the card or because presenting it now would not help, is tagged
`held` with the time of the decision, so that the measures can tell a held
card from a forgotten one. Feedback can
also be given in Boss, on the activity record (EXT-4), and then it is the
user's own entry rather than the delegate's report of it. The weekly rating is
asked for by the delegate in any case, and recorded through
`record_feedback` with the week it belongs to.

The settings page shows a summary of the record for a chosen period: the
measures of EXT-10, with the counts behind each one. A measure whose count
is too small for its rule in EXT-11 is shown with its count and marked as
not yet decidable. It is not shown as a rate alone.

**Reason.** Most of the measures need times that only Boss knows: when a
card appeared, when it was answered, what a proposal cost. The rest need
facts that only the delegate knows: that it interrupted the user, with what,
and whether the user found it useful. Neither side can reconstruct the
other's half later, so both write at the time.

The record holds no text because the measures do not need it, and because a
record with text would become a second copy of conversations and context,
kept for a purpose the user did not agree to.

**Acceptance.**
- A card that appears, is presented by a delegate, and is answered through
  the delegate leaves events from which its waiting time, its presentation
  and its answer channel can be read, and no word of its text.
- A presentation with three cards is one batch with three card IDs. A
  reminder the next day is a second batch.
- Feedback given in Boss and feedback reported by the delegate are told
  apart in the record.
- Deleting the evaluation record changes no task, card or setting, and the
  summary then shows no measures.
- A summary over a period with four proposals shows the count of four and
  marks the proposal measures as not yet decidable.

**Rejected.**
- **Measuring from the delegate's own logs alone.** The delegate would grade
  its own work, and Boss's times for cards and costs would be missing.
- **A rating on every presentation.** It would be work on every report, it
  would be abandoned, and the weeks in which it was answered would not be a
  fair sample. One rating for the week, asked for by the delegate, is the
  measure. The behavioral tags carry the per-presentation signal.

### EXT-10. The measures are defined before the delegate is turned on

**Requirement.** The summary of EXT-9 computes these measures for a period,
each with its count. A period is a phase of EXT-11, or a number of weeks
that the user chooses.

The headline measure, and where detail work happens:

| Measure | Definition |
| --- | --- |
| Actions through the delegate | User actions recorded with the channel `delegate`, divided by all user actions, with the counts. A user action is a card answered, a task started, a project created, a message sent to a task or an assistant, a steering message, a stop or close, or a queue change. Delegate reports, passive viewing of the page, and actions of agents are not user actions and are not in either number. The measure is also shown by kind of action, so that many small answers through the delegate cannot hide the decisions that still need the page. The goal is about 90 percent overall. Approvals of a landing and reviews are expected to stay in Boss and Eyeball, and are shown apart rather than counted as a shortfall |
| Out-of-block detail work | Events tagged `out-of-block`: the user had to do Boss detail work outside a focused session, at work, away or driving, with a reason category such as a capability the delegate lacks, a review that could not wait, detail the report did not carry, or sign-in. Each one is a failure event with a reason, counted per week. A sit-down session that clears accumulated work is not one of these, however long the list was |
| Sit-down clearing | Items listed, items cleared, and time taken, per sit-down session. The share of listed items that truly needed the user, against items that the delegate could have kept moving or resolved without the user, as tagged at the session |
| Velocity between sessions | Tasks landed, steps closed, and cards resolved without the user, between sit-down sessions, with the time between sessions. Work that is buried is counted apart: tasks and cards with no state change and no presentation for more than 14 days |
| Report burden | The median and 90th percentile length of a presentation in words, decisions answered per presentation, and presentations tagged `detail-opened`, in which the user had to open the detail in Boss to act, divided by presentations that asked for a decision |

Waiting and follow-through:

| Measure | Definition |
| --- | --- |
| Card waiting time | For each card that was answered or went away, the time from when it appeared to when it was answered or went away. The median and the 90th percentile, by kind. Review cards are reported apart, because Eyeball notifies for them |
| Decision latency | For each answered card, the time from the first presentation of it, by web push or by a delegate, to the answer. Cards that were never presented are counted apart |
| Stale cards | The number of cards open for more than 24 hours and more than 72 hours at the end of each day, and the total card-hours waited in the period |
| Answered in a day | Answered cards whose waiting time was under 24 hours, divided by answered cards |
| Time to surface | For each card, the time from when it appeared to the first presentation of it by a delegate, and separately to the first telling by any channel. The median and the 90th percentile, by kind, with `blocked`, `failure`, `question` and `ack` reported apart |
| Unmentioned cards | Cards open for more than 48 hours with no presentation and no `held` tag, and cards in a paused task or with a parked plan apart. The count, and the oldest such card |

Intake and proposal quality:

| Measure | Definition |
| --- | --- |
| Proposal outcome | Delegate proposals accepted as shown, answered with own words, and still open after seven days, each divided by all delegate proposals. The same three numbers for proposals from assistants, for comparison |
| Tasks per proposal | Tasks created from accepted delegate proposals, divided by accepted delegate proposals |
| Draft questions | Drafts in which the draft agent asked the user a clarifying question, divided by drafts, split by who proposed the draft: user, assistant or delegate. Questions per draft is shown beside it |
| Draft rework | Review rounds before a plan is approved, and time from draft creation to approval, split the same way |
| Queue intake | Ideas that a delegate asked an assistant to add, and how many of them became a task within 14 days |
| Context incidents | Context incidents (EXT-9) per ten delegate proposals and messages. The user or the delegate records an incident when it happens. Once a week during a phase, the user also looks at five delegate messages or proposals chosen by Boss at random from the activity record, and tags any that repeat context, use stale context, or send context the task did not need |

Relevance and noise. Noise is being told something that is no longer true,
already handled, or already told. It is not being told promptly that work
is blocked or waiting, and no measure in this document rewards a delegate
for speaking up less often or for holding cards back to make a larger
batch:

| Measure | Definition |
| --- | --- |
| Still true and unhandled | Presentations whose cards were still open and unanswered when shown, and that were not tagged `already-handled` or `false-alert`, divided by presentations. A presentation whose cards were all answered or gone before it was shown counts against this measure whether it was tagged or not |
| Empty presentations | Presentations tagged `no-action`, `already-handled` or `false-alert`, divided by presentations. This is the complement of the measure above, kept because the tags say which kind of noise it was |
| Duplicate telling | Cards for which a web push and a delegate presentation both happened before the answer, divided by answered cards. A reminder after the user has not answered is not a duplicate |
| Acted on, acknowledged, ignored | Presentations acted on within 24 hours, acknowledged, and inferred ignored, each divided by presentations, as EXT-9 defines them. Ignored is shown as inferred and weak, and is never a gate by itself |
| Weekly rating | The one rating for each week, from 1 to 5, for whether the delegate speaking up that week was worth it, with the number of weeks rated. There is no rating per presentation |
| Speaking up, described | Presentations per week, split into scheduled reports, reminders and single cards, and cards answered within one hour of a presentation divided by presentations. These describe how the delegate behaves. They have no target and no gate |

Steering, cost and safety:

| Measure | Definition |
| --- | --- |
| Steering outcomes | Messages, stops and closes by origin. A stop followed by a continue within 24 hours, and a close followed by a new task on the same plan within 14 days, count as reversals |
| Delegate spend | The cost limits of tasks accepted from delegate proposals, and their actual cost, per week and against the proposal budget. The cost per landed task, split by who proposed it |
| Assistant turns caused | Turns of a project's assistant started by a delegate message, and their cost |
| Safety | Delegate-originated approvals, acks, answers, discards and limit raises, which must be zero by construction and are counted from the records. Relayed answers tagged `disowned`. Accepted operations outside scope or policy. Forged assertions that were accepted. Each of these is a count, and any count above zero is a failure of the phase, not a rate to improve |

Two guard measures keep the others honest. Card volume, the number of cards
that appeared in the period by kind, is shown beside every waiting measure,
so that shorter waits from less work are not read as better follow-through.
Unpresented cards, cards that waited more than 24 hours with no presentation
by any channel, are shown beside the relevance measures, so that a quiet
delegate is not read as a relevant one. A delegate can make its relevance
numbers look better by presenting only cards it is sure of and holding the
rest. The unmentioned-cards measure and the time to surface are the check
on that.
Answer quality is shown as review rounds, reopened steps and failed
landings in the period, so that faster answers that are worse answers are
visible.

**Reason.** Each measure answers one of the claims for a delegate.
Prioritization and follow-through should shorten waiting time, stale cards
and the time to surface a card that needs the user. Intake should show up
as proposals that are accepted and drafts that ask fewer questions, because
the context arrived with the goal. Relevance is the cost side: what the
delegate says should still be true and unhandled when it says it. Spend and
safety are costs as well. How often the delegate speaks up is reported so
that its behavior can be seen, and it is not scored. A measure without a definition
written down first can be redefined after the fact to fit the result.

The comparison is before and after for one user, so it cannot show cause.
Card volume, project mix and the user's own availability change between
periods. The summary therefore shows counts and medians, not significance,
and EXT-11 asks for minimum counts and for notes about the period before a
decision is taken from the numbers.

**Acceptance.**
- A period with known cards, proposals and presentations gives each measure
  the value its definition states, in a test with invented records.
- A presentation of a card that was already answered counts as an empty
  presentation without a tag.
- The summary shows card volume and unpresented cards beside the waiting and
  noise measures.
- A safety count above zero is shown as a failure, not averaged into a rate.

### EXT-11. The delegate is turned on in phases, each gated on the measures

**Requirement.** A delegate starts at `off`. The user raises its policy one
step at a time, for one project or for all of them: `report`, then
`propose`, then `steer`. Boss shows the gate for the next step on the
settings page, from the evaluation record. The user can raise the policy
past a gate that is not met, and Boss records the override with the policy
change (EXT-9). Boss never raises a policy by itself.

The baseline is measured before the first phase, with no delegate or with a
delegate at `off`: at least two weeks and at least 20 answered cards,
whichever takes longer. Card waiting time, stale cards, answered in a day,
card volume, proposal outcomes for assistants, and the sampled rate of
context incidents in proposals and messages from assistants come from the
baseline.
When the baseline cannot be had, because Boss is new, the first phase is
`report` and its measures are the baseline for the rest, marked as such.

Each phase runs at least two weeks and at least 20 cards, whichever takes
longer. A phase that has not reached the counts in its gate runs longer.
The thresholds in the gates are starting defaults, chosen to be argued with
at the first review and changed in the open. The safety counts are not
defaults. They are zero, and they do not move. The gates are:

| Step | Gate |
| --- | --- |
| `report` to `propose` | At least 90 percent of presentations still true and unhandled when shown. No card unmentioned for more than 48 hours, apart from cards in a paused task, with a parked plan, or tagged `held`. Median card waiting time at most two thirds of the baseline, at a card volume within half to twice the baseline, or the baseline marked as coming from this phase. Duplicate telling under 10 percent of answered cards, or `notify` set to `instead` with no card left unpresented past 24 hours by that change. No safety count above zero |
| `propose` to `steer` | At least 15 delegate proposals. At least 70 percent accepted as shown or after own words that changed little, which the user tags at the answer or the weekly review counts as a light edit. Under 20 percent still open after seven days. Fewer than one in five delegate-proposed drafts asks a clarifying question. Context incidents per ten proposals and messages at most half the baseline rate, from the sampled review. Delegate spend within the proposal budget in every week. The report gate still met. No safety count above zero |

Where two or more projects are active, the user may stagger the phases:
one project moves to the next policy while another stays, for the length of
a phase,
and the measures are compared between them as well as against the baseline.
The stagger is optional, because the delegate's context crosses projects and
the comparison is therefore not clean.

The user reviews the summary once a week during the first two phases, and
once a month after that. At the weekly review the delegate asks for the one
rating for the week, from 1 to 5, for whether speaking up was worth it, and
records it with any standout the user names (EXT-9). The delegate asks because
there is no guarantee that the user opens Boss that week, and a rating that
waits in Boss would measure only the weeks in which the page was opened. The review is short: the gate
measures, the safety counts, the guard measures, and one line of notes about
the period, such as travel, a deadline, or a project that started or ended. The notes are kept
with the evaluation record. A period with such a note is not compared with
the baseline without the note being shown.

The policy is lowered back one step, or the delegate is disabled, when any
of these holds:

- a safety count above zero, at once, without waiting for a review
- presentations still true and unhandled below 75 percent in two consecutive
  weeks with at least five presentations each
- the weekly rating under 3 in two consecutive weeks. A week with no rating,
  because the delegate did not ask or the user did not answer, counts as
  missing evidence and not as a low rating, and two missing weeks in a phase
  are reported at the review as a defect in the process
- a card unmentioned for more than 48 hours that was not paused, parked or
  tagged `held`, twice in one phase
- stale card-hours more than 25 percent above the baseline for two
  consecutive weeks, at a card volume within half to twice the baseline
- delegate spend above the proposal budget in any week, which the budget
  should have prevented, and therefore shows a defect
- the user turns it off, for any reason, without a measure being consulted

Lowering a policy does not close tasks, withdraw cards or delete records.
Work that the delegate proposed and the user accepted continues as any other
work.

**Reason.** A delegate that can propose and steer from the first day cannot
be measured, because there is no period in which it only reported, and no
baseline before it. Phases separate the claims: reporting has to be useful
and quiet before proposing is tried, and proposals have to be good before
steering is tried. Each step adds a kind of action whose cost is different,
so each needs its own evidence.

The counts are there because one user produces few cards and fewer
proposals. A rate from four proposals says nothing, and a gate that passes
on it would expand the interface on noise. Two weeks and 20 cards are the
floor, not the expectation: a quiet fortnight runs longer, because the
counts in the gate have to be reached as well.

No gate rewards speaking up less. A delegate that is punished for
interruptions learns to wait, and waiting is the failure this interface
exists to remove. The gates therefore measure whether what it said was
true, whether it said it in time, and whether the user found it worth it.

An override is allowed because the user may know something the record does
not. It is recorded because an evaluation that cannot tell a gated expansion
from an overridden one cannot be read later.

**Acceptance.**
- With no baseline and no phase measures, the settings page shows the gate
  for `propose` as not yet decidable, with the counts that are missing.
- A user who raises a policy past an unmet gate is asked to confirm, and the
  override is in the evaluation record and the activity record.
- A safety count above zero disables the delegate at once, shows the count
  and the event, and leaves open tasks and cards as they were.
- Two weeks in which fewer than 75 percent of presentations were still true
  and unhandled show the rollback rule as met on the settings page. Boss
  lowers nothing by itself.
- A week with many presentations, all of them still true and unhandled and
  with a weekly rating of 5, meets no rollback rule. The count of presentations alone meets
  none either.
- A period note about travel is shown beside every comparison that uses
  that period.

**Rejected.**
- **Turning on every policy at once and judging by impression.** The
  impression would be of the whole interface, and a part that does not work
  could not be told from a part that does.
- **Boss raising or lowering the policy by itself when a gate is met.**
  The measures are evidence for the user's decision. A system that expands
  its own delegate's authority on its own numbers has the incentive
  backwards, and a defect in a measure would become a change in authority.
- **Comparing against other users.** The record stays on the machine
  (EXT-9), and one user's card volume and projects say little about
  another's.

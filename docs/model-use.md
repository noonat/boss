# Model use: measurement, routing and limits

Boss runs work on models of two classes. A local model runs on the user's own
machine. It is slower, and its cost is the machine and its power. An
allowance-limited model is reached through a plan whose use is limited in a
window, such as a number of hours or a week. It is more capable, and its
allowance can be exhausted long before the window ends. A paid hosted model
may also be available by the token, under a monthly budget cap that the user
sets.

This document says what Boss records about model use, how work is routed
between the classes, and what happens when a limit is reached. It exists
because the choice between the classes cannot be made from benchmarks or from
a few sessions. It is made from records of the user's own work, looked back
over weeks: where the models spent their time, what they were doing, and how
many tokens they used. The terms are in
[runner-overview.md](runner-overview.md). What an agent reports is in
[agents.md](agents.md), and the delegate's own evaluation record is in
[external-assistant.md](external-assistant.md).

Two rules hold for every requirement in this document. Work does not stop
only because an allowance ran out, when a local model can carry it. And a
number that a backend does not report is recorded as not reported. It is
never recorded as zero, because a sum over zeros reads as a measurement.

## What is recorded

### MODEL-1. Every turn and run records its role, activity, model and tokens

**Requirement.** Boss records one model-use record for each turn of an agent
and each run of Ratchet that Boss starts. A record holds:

| Field | Values |
| --- | --- |
| role | project assistant, Boss assistant, draft agent, build agent, step agent, review agent, escalation, or delegate-triggered work |
| activity | drafting, building, reviewing, assisting, grooming a queue, answering the user, or escalating |
| project and task | the project, and the task when the work belongs to one |
| model | the full model name, its class (local, allowance-limited or paid hosted), and its tier or effort level |
| tokens | input tokens, output tokens, and the cached part of the input, as the backend reports them, each or not reported |
| cost | the reported cost in dollars, or not reported |
| time | when it started, when it ended, and its wall-clock seconds |
| counts | the number of turns, requests and tool calls, where the backend reports them |
| origin | who caused the work: the user, an assistant, a delegate under its origin (EXT-3), or Boss itself |
| outcome | finished, stopped, over its limit, failed, escalated, or abandoned |

A subagent's tokens and time are recorded under the role that started it,
marked as a subagent's, so that a role's total includes the work it caused
and the parts can still be told apart. The record holds no message text, no
goal and no file content.

Where a backend reports only a running total, Boss records the increase for
the turn, as it does for cost (AGENT-11). Where Ratchet reports the cost of
an attempt, the record of the run holds the sum of its attempts, and each
attempt's outcome at its gates.

**Reason.** The questions this record answers are per role. How much of the
allowance do the assistants use, against the draft and build agents? What
does a review cost, against the build it reviews? A single total for a task
cannot answer them, because a task's cost mixes its own agent, its steps and
its review agent. Dollars alone cannot answer them either. A local model
reports no cost, and the cost a backend calculates for a subscription is not
what the user pays (AGENT-11). Tokens and time are reported for both
classes, so they are the units that compare.

**Acceptance.**
- A scripted backend reports input, output and cached tokens for a turn. The
  record of the turn holds those numbers, its role and its activity.
- A backend that reports no tokens leaves the fields not reported, and a
  sum over a week that includes it says how many records had no tokens.
- A turn with a subagent records the subagent's tokens under the same role,
  marked as a subagent's, and the role's total includes them once.
- A record contains no message text. A test searches the records of a
  conversation for a word that only its messages contain, and finds none.

**Rejected.**
- **One total per task.** It cannot say which role spent the allowance, so it
  cannot decide whether a role should move to another model.
- **Recording zeros for what is not reported.** A week in which half the
  backends reported nothing would read as a week of light use.

### MODEL-2. Waiting time is recorded by what the work waited for

**Requirement.** For each task and assistant, Boss records the time it spent
in each of these states, from the times of the events that change them:
working, by activity (MODEL-1); waiting for the user, while a card of its
own is open; waiting for a local slot (MODEL-7); waiting for an allowance
window (MODEL-4); and waiting for other work, such as a plan it depends on
or a review. The states of a task (runner-overview) are not changed by this.
The record is a second reading of the same events.

Time that a delegate spends is not Boss's to record. Work that a delegate
caused is recorded with the delegate as its origin (MODEL-1), so its cost
and time can be separated from work the user started.

**Reason.** A task that took a week may have worked for an hour. Without the
split, a slow local model and a task waiting for the user look the same, and
the remedy for each is different. The waiting split is also what prices a
local slot: an assistant that holds a slot while a build waits for one has
cost the build that waiting time, whatever the assistant's tokens cost.

**Acceptance.**
- A build waits for a card for two hours, then for a local slot for twenty
  minutes, then works for an hour. Its record shows the three times apart.
- The working, waiting and other times of a task sum to the time from its
  creation to its end, within the resolution of the recorded event times.
- Work started from a delegate proposal carries the delegate as its origin,
  and a sum over origins separates it from the user's own work.

### MODEL-3. Records are kept for lookbacks over weeks, and summed by role

**Requirement.** Model-use records are kept in the state folder, one line per
record, and are not sent anywhere. They are kept for at least eight weeks.
After that, Boss may replace records older than eight weeks with weekly sums
by role, activity and model class, and keeps the sums. The user can read the
records, export them, and delete them. Deleting them changes no task, card
or setting.

Boss shows, for each of the last 1, 2, 4 and 6 weeks and for a range the
user chooses, a table by role and activity: turns, wall-clock time working,
time waiting by what it waited for (MODEL-2), input, output and cached
tokens, reported cost, and outcomes. The same table can be split by model
class and tier, by project, and by origin. A cell that sums records with
unreported tokens or cost says how many records were unreported.

From the same records Boss derives, for each lookback:

| Measure | Definition |
| --- | --- |
| allowance per landed task | allowance-limited tokens and reported cost of all roles in the period, divided by the tasks that landed in it |
| where the allowance went | the share of allowance-limited tokens and time by role and activity |
| local slot use | the share of the period in which each local slot was held, by role, and the waiting time for a slot by role (MODEL-7) |
| assistant cost | tokens, time and reported cost of each assistant, per project and per week |
| escalation | how often work escalated, from which role, and how often the escalation unblocked it (MODEL-6) |
| gate outcome by class | the share of local and allowance-limited attempts that passed their gates, and the rework that followed each |
| time to unstick | from a task becoming blocked or waiting, to work on it starting again, by what unblocked it |

**Reason.** The decisions this supports are made at lookbacks, not during a
task: whether a role should move to a local or a hosted model, whether an
escalation gate is set right, whether another local slot would pay. A week
is too short to decide most of them, because one large task can dominate it.
The lookbacks at 1, 2, 4 and 6 weeks show the same numbers at growing sample
sizes, so a change can be told from a quiet week. Eight weeks of records
cover the longest lookback with room for a comparison against the period
before it.

**Acceptance.**
- Records exist for six weeks. The 1, 2, 4 and 6 week tables each sum only
  their own period, and the 6 week table equals the sum of its weeks.
- A role with unreported tokens in some records shows the count of those
  records beside its token sum.
- Deleting the records leaves every task, card and setting as it was, and
  the tables say that no records are held.
- No record is sent anywhere. A test with the network refused records a
  turn and shows its table.

**Rejected.**
- **Keeping only sums.** A sum by role cannot later be split by project or
  origin, and the next question is always a split that was not kept.
- **A fixed report.** The lookbacks are the same table at four ranges, so
  that a number seen at one week can be checked at six without learning a
  second report.

## Routing and limits

### MODEL-4. Boss knows the allowance window, and spends it before it resets

**Requirement.** For each allowance-limited model, Boss holds what the
backend reports about its allowance: how much is used, how much is left,
and when the window resets, each or not reported. Where the backend reports
none of it, the user can set the window's length and reset time, and Boss
estimates use from its own records (MODEL-1), marked as an estimate.

Work that needs an allowance-limited model and cannot start, because the
allowance is exhausted or because a budget rule holds it, waits in a queue
ordered by the priority of its plan, then by how long it has waited. A draft
counts as P1, as it does for a slot (TASK-12). While it waits, work that a
local model can do continues. Nothing waits for a window that a local model
could carry under MODEL-5, unless the user has set that role to wait.

Before a window resets, Boss starts queued allowance work that would
otherwise lose the allowance, in queue order, when the remaining allowance
is estimated to cover it and starting it breaks no other limit. It does not
start routine work only to spend the allowance. The queue holds judgment
work (MODEL-5), and the order is the priority order.

A turn that fails because the usage limit is reached (AGENT-12) records the
time at which the limit ends when the backend reports it, and the work joins
the queue for that time. It is not retried before then.

**Reason.** An allowance that expires unspent is lost, and an allowance spent
on routine work early in the window is not there for the judgment work that
arrives later. Both failures come from Boss not knowing the window. Knowing
the limit and the reset turns the allowance into a schedulable resource: the
queue holds the work that needs it, in priority order, and the end of the
window spends what is left on the highest-priority work still waiting.

The estimate matters because a backend may report a limit only when it is
reached. An estimate from Boss's own records is wrong by the use that Boss
did not cause, so it is marked as an estimate wherever it is shown, and no
rule treats it as exact.

**Acceptance.**
- The allowance is exhausted and a draft waits. A build whose steps a local
  model can work continues, and the draft's waiting time is recorded as
  waiting for a window.
- Two drafts wait, P0 and P2, and allowance for one remains before a reset.
  The P0 draft starts, and the P2 draft waits for the next window.
- A turn fails at the usage limit with a reported end time. Nothing retries
  it before that time, and it starts after it without the user asking.
- An estimated allowance is shown as an estimate in every place it appears.

**Rejected.**
- **Spending the allowance down on any work before a reset.** It converts a
  scarce resource into routine output and leaves the queue's judgment work
  for the next window.
- **Retrying at intervals until a limit lifts.** Each retry that reaches the
  backend spends attention and may spend allowance, and the reset time, when
  reported, is exact.

### MODEL-5. Judgment work and volume work are routed to different classes

**Requirement.** Each role and activity has a model class, set by the user
(settings.md), with these defaults:

| Work | Default class | Why |
| --- | --- | --- |
| drafting a plan, architecture, hard debugging | allowance-limited | a wrong call here is expensive to reverse |
| the review before landing | allowance-limited | it is the last check before the user's approval |
| well-specified plan steps under gates | local | the gates prove the result, so a weaker model is checked |
| mechanical changes, first-pass review, extracting diffs | local | volume, with a check after it |
| the assistants | local | they are wakeful volume work, and they must not stop when an allowance runs out |
| escalation | allowance-limited | it is called because the cheaper class failed (MODEL-6) |

The user can set any role to any class, and can set a single task's class
when it starts, as with its model. A role set to a class that is unavailable,
because its allowance is exhausted or no local slot is free, either waits or
falls back to the other class. Which one is a setting per role. The default
is to fall back for volume work and to wait for judgment work, and every
fallback is recorded with its reason, so a lookback can count them.

An assistant has no cost limit (ASST-1). Its use is recorded like every
other role's (MODEL-1), so the absence of a limit is a measured choice and
not an unmeasured one. Whether the assistants should run on a local model
or on the cheapest hosted model is not decided by this document. MODEL-8
states how the records decide it.

**Reason.** The routing follows where an error is caught. A plan step whose
gates pass has been checked by proof commands, so the model that wrote it
matters less. A plan itself has no gate above it except the user's review,
and a review before landing is the check, so those spend the allowance.
The assistants are the opposite case: each turn is small, there are many of
them, and an assistant that stops when an allowance runs out leaves queues
ungroomed and questions unanswered, which is the state the assistants exist
to prevent.

Local experience so far is limited and is not a measurement: a local model
has carried the last phases of a plan to completion without a frontier
review pass over the result, and has not yet been given work of the hardest
kind. The defaults above are therefore starting points. The gate outcomes
and rework by class (MODEL-3) are what move them.

**Acceptance.**
- With the defaults, a draft starts on an allowance-limited model and the
  steps of a build start on a local model, and both records say so.
- The allowance is exhausted. A build's steps continue locally, a draft
  waits, and an assistant answers the user.
- The user sets the review agent to local for one task. Its record shows the
  class and that the user set it.
- A fallback is recorded with its reason, and the lookback counts fallbacks
  by role.

**Rejected.**
- **One class for everything.** All allowance-limited exhausts the window on
  volume. All local puts the plan and the final review on the weakest model
  with no check above them.
- **Routing by task size alone.** A small architecture decision needs more
  judgment than a large mechanical change, and size is known only after the
  work is done.

### MODEL-6. A local agent can escalate, under a gate and a budget

**Requirement.** Boss provides an escalation route: work running on a local
model can ask for help from a more capable model, and the answer returns to
the work that asked. An escalation is its own role in the records
(MODEL-1). The request carries a summary of what was tried, the gate
failures or errors that resulted, and the question. It does not carry the
whole conversation.

Escalation is gated and budgeted, because an ungated route spends the
allowance it exists to save. The gate and the budget are settings, with
these proposed defaults, which are not yet measured:

- a task may escalate after a set number of failed attempts at the same
  step, or after a set time without progress, whichever the user sets;
- each task, project and allowance window has an escalation budget, in
  tokens or reported cost, and an escalation that would pass it waits for
  the user or for the next window;
- an escalation goes to the cheapest class and tier that the setting allows
  for it, not automatically to the strongest model;
- every escalation is visible on the task's page, with its question, its
  cost and whether the work then progressed.

Whether the work progressed is recorded from what follows: the step's gates
pass, the task leaves its blocked state, or neither happens within the
attempts that follow. The lookback (MODEL-3) reports the escalation rate by
role and the share that unblocked work.

The gate values are an open question ([open-questions.md](open-questions.md)). This requirement
states the mechanism and the records. It does not claim the defaults are
right.

**Reason.** A local model that is stuck has three ways out: the user, a
stronger model, or waiting. The user is the scarcest of the three. But a
model that can ask a stronger model at any time will ask often, because
asking is easier than trying, and each ask spends the allowance that routing
(MODEL-5) saved. The gate makes the local model try first, the budget caps
what asking can cost, and the summary keeps the expensive model from paying
to re-read the whole attempt.

**Acceptance.**
- A step fails its gates the set number of times. An escalation is made with
  the failures in its summary, and its record is separate from the step's.
- A task that has spent its escalation budget makes no further escalation.
  Its page says so, and the work continues locally or waits, by its setting.
- An escalation after which the step passes is recorded as having unblocked
  the work. One after which the step still fails is recorded as not having.
- An escalation request contains no part of the conversation beyond its
  summary. A test searches it for a word that only the conversation holds.

**Rejected.**
- **Escalation at the model's discretion, without a gate.** The cost is set
  by the model that benefits from asking, and nothing in the record would
  show it until the allowance was gone.
- **Sending the whole conversation.** The expensive model then pays input
  tokens for every failed attempt in full, which is the cost the summary
  exists to avoid.
- **No escalation route.** Stuck local work then waits for the user, which
  is the interruption the routing was meant to reduce.

### MODEL-7. Local slots are a scheduled resource, and assistants yield

**Requirement.** The number of local models that can run at once is a setting
(settings.md): the number of local slots. Boss starts local work only when
a slot is free. A slot is held for one turn or one run at a time, not for a
whole task, so a build does not hold a slot while it waits for a review or a
card. This is separate from the limit on agents (TASK-12), which counts
tasks. A task can hold an agent slot and wait for a local slot.

Waiting local work is started in this order: build and draft work first, by
the priority of its plan and then by how long it has waited; review work
next; assistant work last. An assistant's turn that finds no free slot
queues. It does not take a slot from work that is running, and it does not
block the user: a message the user writes to an assistant is answered by the
class the assistant is set to (MODEL-5), and when that is local and no slot
is free, the page says the assistant is waiting for a slot and how long the
work ahead of it has waited.

Assistant work that has waited past a set time is started before new build
or draft work of the lowest priority, so that grooming and queue work are
not starved by a steady stream of builds. The time is a setting. Whether a
running turn can be preempted, rather than waited out, is an open question
([open-questions.md](open-questions.md)). Until it is decided, no turn is preempted.

Slot waiting time is recorded by role (MODEL-2), and the lookback shows
each slot's use by role and the waiting time each role caused and suffered.
The waiting time that build and draft work suffered while assistants held
slots is reported as its own number, because it is the cost that a hosted
assistant would remove (MODEL-8).

**Reason.** Local inference capacity is small and fixed: a machine or two,
each running one model at a time. The assistants, the builders and the
drafters all want it, and without an order the first to ask holds it. The
assistants are the right work to make patient. Their turns are many and
small, most of them groom or answer, and a delayed grooming turn costs less
than a delayed build step. The exception is the user writing to an
assistant, who is present and waiting, so that case is shown rather than
hidden in a queue.

**Acceptance.**
- With one local slot and a build step running, an assistant turn queues and
  starts when the step ends. The build's waiting time for a slot is zero.
- With one slot, a build and an assistant waiting, and the assistant past
  its starvation time, the assistant starts before a new lowest-priority
  build.
- The user writes to an assistant while every slot is held. The page says
  the assistant waits for a slot.
- A lookback shows slot use by role and the waiting time builds suffered
  while assistants held slots.

**Rejected.**
- **First come, first served for slots.** An assistant's grooming turn would
  hold a slot ahead of a P0 build step that arrived a minute later.
- **A reserved slot for assistants.** With two slots, reserving one halves
  build capacity at all times to serve work that is usually patient.
- **Counting local work under the limit on agents alone.** That limit counts
  tasks, not inference. Two tasks can each be within it and still need the
  same machine.

## Deciding what to pay for

### MODEL-8. A lookback prices each role hosted, against a budget cap

**Requirement.** The user can set a monthly budget cap for paid hosted
models, in dollars, and a list of candidate hosted models with their prices
per input, output and cached token. Boss does not fetch prices. The user
enters them, and each price carries the date it was entered.

For each lookback (MODEL-3), Boss shows for each role what its recorded
tokens would have cost on each candidate model, beside what the role cost
as run. A role whose records include unreported tokens shows the estimate
as covering only the reported part, with the count of unreported records.
The estimate is arithmetic on recorded tokens. It is not a claim that the
candidate model would have used the same tokens or done the work as well.

Paid hosted work that Boss starts is charged against the cap as its cost is
reported. When the cap for the month is reached, Boss starts no new paid
hosted work. Work set to a paid hosted model falls back or waits by its
role's setting (MODEL-5), and the page says the cap is reached. The cap is
a ceiling, not a target: nothing spends toward it that routing did not
already send there.

The comparison the lookbacks exist to make is stated on the same page, for
the assistant roles: the estimated monthly cost of the assistants on each
candidate model, against the slot waiting time that build and draft work
suffered while assistants held local slots (MODEL-7), the assistant turns
that waited for a slot, and the allowance the assistants used if they ran
on an allowance-limited model. The page states the cap and whether the
estimate fits under it. It does not recommend. The decision is the user's,
made at a review of the lookbacks: after the first week, then at 2, 4 and
6 weeks from when recording started, and after any change of a role's class,
at the same intervals from the change.

**Reason.** The live question is whether paying for a cheap hosted model to
run the assistants is worth it, because it would free the local slots for
build and draft work. That cannot be answered from a price list. It needs
the assistants' actual token use over weeks, priced at the candidate's
rates, set against the waiting time their slot use actually caused. Either
number alone misleads: a cheap estimate with no waiting time caused means
the slots were not contended, and heavy waiting with an estimate over the
cap means the answer is more local capacity or a different role split, not
this purchase. The cap keeps the decision bounded before it is made: the
question is whether the role fits under a ceiling the user already accepts,
not whether each month's bill can be argued for after it arrives.

**Acceptance.**
- Records exist for four weeks and a candidate model has entered prices. The
  4 week lookback shows the assistants' estimated hosted cost beside their
  cost as run, and the slot waiting time builds suffered while assistants
  held slots.
- A role with unreported tokens shows its estimate as partial, with the
  count of unreported records.
- Paid hosted work reaches the monthly cap. No new paid hosted work starts,
  work set to it falls back or waits by its setting, and the page says why.
- A price entered with a date is shown with that date wherever an estimate
  uses it.

**Rejected.**
- **Fetching prices from a provider.** Prices change, providers differ, and
  a fetched price that is wrong prices every lookback wrong with no sign of
  it. An entered price with its date can be checked.
- **Recommending the purchase.** The records show cost and waiting time.
  Whether the waiting time is worth the cost is the user's judgment, and a
  recommendation would hide which numbers it rested on.
- **Estimating from a sample week.** One week can hold one large task. The
  lookbacks at growing ranges exist so that the estimate is made on the
  sample the decision deserves.

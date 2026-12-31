# Open questions

This file lists the questions about Boss that are not decided yet. Once a
question is decided, the decision is written into the document it affects, and
the question is removed from this file.

**How Sarge's assertion is authenticated.** EXT-2 states what Boss refuses: a
forged, expired, replayed or mismatched assertion, and an identity header by
itself. It does not state the mechanism, because that depends on how Sarge is
built. The candidates are a signing credential that only Sarge and Boss hold,
with provisioning and rotation, and a local connection whose peer Boss can
identify. Which one, and how the credential is provisioned and rotated without
a terminal step that regular work would need (P8)?

**Which card kinds a delegate may carry answers for by default.** EXT-7 leaves
`ack`, `approval`, `files` and `limit` out of the default `relay` setting, so
the user answers those in Boss. Is that the right default once relaying has
been measured, or should one kind move at a time as its own phase? The answer
needs the safety and relevance measures of a phase in which relaying the other
kinds was used.

**The thresholds of the evaluation gates.** EXT-11 states starting defaults:
90 percent of presentations still true and unhandled, 70 percent of proposals
accepted or lightly edited, median card waiting time at most two thirds of the
baseline, no card unmentioned for more than 48 hours unless held, fewer than
one in five delegate-proposed drafts asking a clarifying question, and context
incidents halved against the baseline. Which of these are wrong for the way the
user works, and what should replace them? The safety counts are not part of
this question. They are zero.

**Whether a delegate may ask a project's assistant to change its queue.**
EXT-3 allows `send_assistant_message` under the `propose` scope, so that an
idea captured outside Boss can reach `TODO.md` through the assistant that keeps
the queue. The alternative is that a delegate can only propose tasks, and ideas
that are not tasks yet wait for the user or the assistant. The first phase that
allows proposing should show how often the message is used and what the
assistant does with it.

**The gates on escalation, and whether a local turn can be preempted.**
MODEL-6 states the escalation mechanism: a local agent asks a more capable
model, with a summary of what it tried, under a gate and a budget. The gate
values are proposed, not measured. How many failed attempts, or how much
time without progress, should pass before an escalation is allowed, and how
large should the budget be per task, project and window? The records of
MODEL-3 (escalation rate, and the share that unblocked work) are what answer
this, once escalations have run under the proposed values.

MODEL-7 schedules local slots without preemption: assistant work queues
behind build and draft work, and a running turn is waited out. Can a local
turn be stopped and resumed, or its slot taken, without losing its work?
That depends on what the local backend can do, which is not yet measured.
Until it is, no turn is preempted, and the starvation time is the only
protection assistant work has.

**Which class the assistants run on.** MODEL-5 defaults the assistants to a
local model, so that they do not stop when an allowance runs out, and
MODEL-8 prices them on a candidate hosted model against the slot waiting
time they caused and a monthly budget cap. Whether the cheapest hosted
model is good enough as an assistant, and whether freeing the local slots
is worth its cost under the cap, is decided at the lookback reviews from
those records. It is not decided here, and no requirement assumes either
answer.

**Where allowance figures come from.** MODEL-4 holds what a backend
reports about an allowance window, and estimates from Boss's own records,
marked as an estimate, where it reports nothing. Which backends report use,
remaining allowance and reset time, and how far an estimate from Boss's
records sits from the true figure when work outside Boss also spends the
allowance? The second part can only be measured against a backend that
reports both.

# Conversations

This document specifies what happens to a message, what a conversation records,
and when its agent gets a new session. A task has one conversation, and so has
each assistant. [agents.md](agents.md) specifies the process that runs the
agent, and [runner-overview.md](runner-overview.md) has the terms.

Statements about Claude Code were measured on version 2.1.357, in one session
each unless the text says otherwise.

## Messages

### CONV-1. A message is on disk before anything else happens

**Requirement.** The server writes each message to `messages.jsonl` in the
conversation's folder (LOCK-1), with its ID, its author, its time, its text, and
the model and effort it was written for. Only then does it answer the page or
send the message to an agent.

The page creates the ID. A message whose ID is there already is not written
again, and the answer is the same as for the first one.

A change or a removal is a new line in the file. Only the server writes this
file, and only the process that holds the agent's lock (AGENT-3) writes
`events.jsonl`. A message is in one of these states, which follow from the two
files:

| State | When |
| --- | --- |
| waiting | It was written and not given to an agent |
| given | The keeper wrote that it is about to give it to the agent. It cannot be changed any more. |
| received | Claude Code repeated it in its output, with the ID that the keeper gave it |
| removed | The user removed it while it was waiting |

When an agent has ended, a message that was given and not received is waiting
again. While the agent runs, its keeper refuses an ID that it was already given.
When messages are joined (CONV-2), the event has the IDs of all of them.

**Reason.** A message has to survive a restart of the server and a phone that
loses its connection. A page that gets no answer sends the message again, and
the ID stops it from arriving twice.

`--replay-user-messages` makes Claude Code repeat each message when the model
gets it. When Claude Code was killed after a message was written to it and
before it repeated the message, the resumed session did not know the message.
One case is left: when the keeper is killed after the model got a message and
before the receipt is in the record, the agent gets the message twice.

**Acceptance.**
- When the server is killed at any point after it answered the page, the message
  reaches the agent exactly once after the restart. The keeper is not killed in
  this test.
- A message that is sent twice with one ID appears once.
- When the agent is killed before it received a message, the next agent gets it.

**Rejected.**
- **Waiting messages in the page.** They are lost when the page is closed.
- **One file for messages and events.** The server and the keeper would both
  write it, and each would need the other's lock.

### CONV-2. A message goes to the agent as soon as the agent can take it

**Requirement.**

| When the message is written | What happens |
| --- | --- |
| No turn is running | It starts a turn. |
| A turn is running | The agent gets it when its current action ends, in the same turn. When the turn ends first, the message starts the next one. |
| A turn is running, and the message has another model or effort, or is a command (CONV-4) | It waits until the turn has ended. |
| A run or a landing is working | It waits until that has stopped. |
| The task has not started, because its workspace is being created or it is `queued` or `waiting` | It waits until the agent starts. |
| The task is at its cost limit, or Claude Code is not signed in | It waits until the user has raised the limit or signed in. |
| A handoff is being written (CONV-6) | It waits, and goes to the new session. |
| The agent's question is open, and the message is not the user's | It waits until the question is answered (CARD-5). A delegate's message is not the user's for this rule. |

A waiting message shows what it waits for, and can be changed or removed. While
the user changes it, it is not given to the agent until the user has saved or
canceled. One that was given shows that the agent gets it after the current
action. In both cases, a button stops the turn or the run, so that the message
arrives at once.

A message of the user's needs no slot. One from an assistant, from a delegate
or from Boss that starts a turn of a task does (the overview's limit on
agents).

Messages of one author that wait together are sent as one, in the order they
were written, with an empty line between them. A message of another author
starts another turn, and a command is sent alone. When two messages have
different models or efforts, the later one waits for another turn. A message
never overtakes one that was written before it, except that the
answer to a question goes before messages that are not the user's.

**After a stop**, waiting messages are delivered, because the user is there.
**After a failure**, they wait until the user continues the task or writes
another message, and are then sent first. When none waits, *Continue* sends a
message from Boss that says what failed and asks the agent to go on. A restart
of the server changes nothing about them.

One lock for each conversation, in the server's memory, covers the decision to
give, change or remove a message. A change that comes too late is refused, and
the page keeps the changed text in the message box.

**Reason.** A message written during a command reached the model when that
command ended, and a message written during a reply became the next turn. A
model or effort can be changed only between turns (AGENT-7).

Three messages written one after another to an idle Claude Code became two
turns: the first alone, then the other two. The agent would start to act on the
first before it had seen the others, so Boss joins them. It does not join
different authors, because the user's text has no line of its own, and an
assistant's text could then be read as the user's.

After a failure, the same error is likely again, and each message would fail in
turn.

**Acceptance.**
- With a scripted backend, there is a test for each row of the table.
- When a change and the delivery of one message happen at once, the agent gets
  the new text, or the change is refused.
- A turn that is stopped with a message on its way is followed by a turn for
  that message.

**Rejected.**
- **Every message waits for the end of the turn.** The user could not correct an
  agent that is doing the wrong thing without stopping it.

### CONV-3. Every message says who wrote it

**Requirement.** A message that the user writes goes to the agent unchanged. Any
other message starts with one of these lines:

| Line | Used for |
| --- | --- |
| `[From the assistant of <project>. The user did not write this message.]` | A message of an assistant |
| `[From the delegate <name>. The user did not write this message.]` | A message of a delegate (EXT-3) |
| `[From Boss. The user did not write this message.]` | The end of a run, the request for a handoff, *Continue* |
| `[From Boss. This is the user's answer on a card.]` | An answer to a question |
| `[From Boss. This is the user's answer on a card, carried by the delegate <name>.]` | An answer that a delegate carried (EXT-7) |
| `[From Boss. This is the user's decision in review <number>.]` | The verdict and the comments of a review |

The conversation shows the author in the same way, and an answer or a decision
as the user's, with the delegate that carried it when one did. The record of a
message has its author, and for a delegate message also its origin (EXT-3).

Every agent is told that a message under one of the first three lines is never
an answer or an approval of the user's, and that one under the last three is.
A delegate message that quotes the user is still a delegate message. The quote
is marked as a quote (EXT-8), and it is not an answer or an approval.

**Reason.** An agent sees each message in the same form as the user's. In one
tool, an agent took a message that the tool had written for the user's
permission to continue.

The first three lines were tested in three sessions with Sonnet. The agent
needed the user's permission to delete a file. A message under one of the first
two lines said to go ahead, and all three agents kept the file and asked the
user again. They deleted it after an answer under the third line. This makes a
mistake less likely. The rules that protect approvals do not depend on it
(AGENT-8).

**Acceptance.**
- A test fails when Boss can send text to an agent without an author.
- An assistant's message that contains the line of an answer still starts with
  the assistant's line, and is shown as the assistant's.
- A delegate's message that contains the line of an answer still starts with
  the delegate's line, and is shown as the delegate's.

### CONV-4. Commands that change the session are refused

**Requirement.** A message is a command when it starts with `/` and its first
word is the name or an alias of a command that Claude Code lists. The list is in
its answer to `initialize` (AGENT-14), which Boss also asks for without a
conversation (AGENT-13). The user can send these:

- every command that has a `source` in the list. These are skills and commands
  of the user, the project or a plugin, and Claude Code's own have `builtin`
  instead
- `/compact`, which makes the context smaller and keeps the session
- `/context`, which prints what is in the context.

Boss refuses every other command before it writes the message, and says why. For
`/model` and `/effort`, it names the control in the message box. Text that only
looks like a command, such as a path, is sent as usual.

When a line of Claude Code's output has another session ID than the one that
Boss knows, Boss records a new session, and the conversation says that the agent
may not remember what came before. Its cost total starts from zero again
(AGENT-11).

**Reason.** `/clear`, `/reset` and `/new` started a new session in the same
process, with a cost of zero, and the agent did not know what had been said
before. The conversation on the screen would still show it. `/model` and
`/effort` changed the setting, and Boss would show the old one.

A command worked only as the first characters of a message. After a space or a
line of text, `/clear` went to the model as text, and the model said that the
context was cleared although it was not. Boss therefore removes the space before
it looks for a command.

**Acceptance.**
- `/clear`, ` /clear` and `/model opus` are refused, and `/etc/hosts` at the
  start of a question is sent.
- A scripted agent that changes its session ID causes the notice, and the cost
  of the conversation does not get smaller.
- A skill in the project's `.claude/skills` runs when its name is sent.

## Sessions

### CONV-5. A conversation is a list of sessions

**Requirement.** The record has each session's ID, when and why it started, the
model, and how full the context was at its end. The conversation shows a line
where a session starts, with the reason.

The conversation continues its last session. It gets a new one only when:

- the context has reached the limit, or the agent handed over (CONV-6)
- Claude Code no longer has the session (AGENT-12)
- the build agent starts after a run.

Boss never changes or deletes Claude Code's own session files.

**Reason.** A run can take hours and changes the code and the plan, so what the
build agent remembers from before it is out of date. CONV-7 says what the new
session starts with.

**Acceptance.**
- After a run that stopped as blocked, the build agent's first answer comes from
  a new session that has the run's summary.
- Two messages with no run between them go to one session.

### CONV-6. A new session starts before the context is full

**Requirement.** The setting is a share of the context, 80 percent by default,
from 20 to 95. It applies to the size that the backend works with, and not to
the size that a model is advertised with or to a number in Boss. With Claude
Code, Boss asks for it after the first request of each process and after a
change of the model (AGENT-14).

Boss looks at the context after each request of the agent, and asks for a
handoff once it is over the limit and no background work runs. A session whose
first request is already over the limit is not asked, because the next one would
start in the same way. The conversation says so once.

- **During a turn**, the request reaches the agent when its action ends. It says
  to finish what it is doing and to call the tool `handoff`. Boss then starts
  the new session at once, which continues the work.
- **At the end of a turn**, Boss asks for the handoff at once, and starts the
  new session with the user's next message. The task keeps its state and its
  card in the meantime.

`handoff` is a tool of Boss's, like `ask` (AGENT-9), and ends the turn. It has
these fields:

| Field | What the agent writes |
| --- | --- |
| `state` | What is done, and what is changed and not committed |
| `next` | What to do next |
| `decisions` | What was decided, and why, when it is not in the plan |
| `failed` | What was tried and did not work |

Only `state` and `next` are required. A subagent's call is refused. When the
agent calls the tool without being asked, Boss starts a new session in the same
way. The handoff is stored in the record, and the conversation shows it where
the new session starts. An assistant updates its notes first, and then calls the
same tool.

Boss asks once. When the turn ends without a handoff, the new session starts
with the end of the conversation in its place (CONV-7). While background work
runs, Boss waits, because ending the agent would end that work. When the context
fills up before that, Claude Code makes it smaller by itself, and the record
says so.

**Reason.** A handoff has to come before the context is full, because Claude
Code then makes it smaller by itself, and nobody can see or correct what it
keeps. A new session also loses something each time: whatever the handoff leaves
out. In one test with a local model, twelve summaries of a long session all left
out the numbers that showed its two real errors. Boss therefore does not start
one earlier than it has to.

The size has to come from the backend, because the user can limit it. Haiku,
Sonnet and Opus have a context of 1,000,000 tokens, so the handoff comes at
800,000 by default. The measurements were made with Claude Code set to compact
at 400,000. It then reported 400,000 after the first request, and would make the
context smaller at 367,000, so the handoff comes at 320,000. The user's setting
in Claude Code therefore applies to Boss too. For a model on the user's own
machine, the host decides the size, and it can be smaller than the model allows
(Ratchet's RUN-10).

*Quality.* In 82 sessions with 16,991 requests, mostly with Opus 5.5, the share
of failed tool calls did not rise with the context, up to 950,000 tokens. That
is a rough sign, and it would not show a decision that the agent forgot.

*Cost.* A larger context makes each request cost more. In the same sessions, one
with over 750,000 tokens cost about 19 cents, one with 250,000 to 500,000 about
9 cents, and one with 100,000 to 250,000 about 5 cents, at the newer of two
price lists. The user can lower the share to save money.

In a test, the request arrived during a series of eight commands. The agent
finished the second one, and wrote a handoff with the original task, what was
done and the six commands that were left.

**Acceptance.**
- A scripted agent that passes the limit during a turn continues in a new
  session, without a message from the user and without a card.
- One that passes it at the end of a turn has its new session with the next
  message.
- A handoff that never comes does not stop the conversation.
- A session that starts over the limit is not followed by another one.
- With a backend that reports 32,768 tokens, the handoff is asked for once
  the context is over 26,214.
- With a share that a test sets low, the live suite completes a task over two
  sessions.

**Rejected.**
- **A fixed number of tokens, chosen by cost.** By cost alone, a new session
  paid off from about 100,000 to 140,000 tokens, when 28 more requests followed.
  This counts only what can be measured, and not what the handoff leaves out.
  The number would also be too large for a small local model.
- **Leaving it to the user.** The user would have to watch a number in every
  conversation.

### CONV-7. A new session starts with what is written down

**Requirement.** The first message of a new session has these parts, in this
order. Parts that do not apply are left out. Boss's assistant, for example, has
no plan.

1. what the task is for, in the words it was created with, or an assistant's
   notes (ASST-6)
2. the plan's path and its status, from Ratchet
3. the branch, the commits since the base, and the uncommitted files, from git
4. after a run, how it ended and the end of its output, from Ratchet
5. the handoff, marked as the previous session's words
6. an open card, and what the next message answers
7. the reason for the new session.

Then follows the line `[From the user.]` and the user's message, when one starts
the session. When that message is a command, the parts above are sent first, as
a message that asks for no action, and the command after it.

Boss reads parts 2, 3, 4 and 6 when the session starts. When there is no
handoff, part 5 is the last ten messages of the conversation, from the user and
from the agent, with at most 20,000 characters. The path of the record is added
in both cases, so that the agent can search it.

**Reason.** A handoff can be wrong or old, and git and the plan show what is
true. The agent can then see a difference and check it.

**Acceptance.**
- A file that was changed after the handoff is in the list of the new session.
- A session that was lost starts again with the last ten messages.

## The record

### CONV-8. The record keeps what happened, and cuts long output

**Requirement.** `events.jsonl` has every event of AGENT-1 with its time, except
that text and thinking are written once, when their block is complete. Until
then, the keeper writes the text so far to `partial.json` beside it, at most
five times a second, and replaces that file by a rename. It has the ID of its
block, so the server ignores it once the block is in the record.

For an action, the record has the tool, what it acted on and its output. The
output of `Read` is left out unless it failed, because the file is there. Other
output over 64 KB keeps its first and last 32 KB, and says how much was cut.

A line that a crash left unfinished is ignored, and cut off before the next one
is written.

A conversation is kept when its task ends. The output of an action is deleted
after 30 days, also while the conversation continues. The server does this with
the agent's lock, by writing a new file and renaming it. The messages, the
actions and the costs stay.

**Reason.** In one tool, a single log grew by 4 MB in twelve hours, and three
quarters of that was the output of subagents. The messages are small, and say
later why a change was made.

Claude Code's own session files are not used for this. Their format is not
documented, and Claude Code deletes them after 30 days by default.

**Acceptance.**
- A command that prints 1 MB adds less than 70 KB to the record.
- The page shows the same conversation after a reload as before it.
- After 30 days, a closed task still shows its messages and its cost, and an
  assistant's old actions have no output.

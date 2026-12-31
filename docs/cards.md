# Cards

A card is the one way that Boss and its agents ask the user for something. This
document says where a card comes from, what each kind shows and does, and what
happens to an answer. The list of kinds and the rule for who may answer are in
[runner-overview.md](runner-overview.md).

### CARD-1. A card is computed, except for what an agent asks

**Requirement.** The function that says what a task does next (TASK-2) returns
an action, a wait or a card. Its table is the only place that decides which card
a task has. A card is not stored, and it is gone when its facts are. The record
has only the kind and the time of the last one, so that a restart does not
change the time or send a notification twice. It also has the total time in
which the task has had a card (SCR-3).

What an agent asks is the exception. An agent's question and an assistant's
proposal to start tasks are in the record of the conversation (AGENT-9), and a
run's question is in the events of the run (TASK-7). They stay until they are
answered. A delegate's proposal to start tasks is in the record of the
delegate's activity (EXT-4), and stays until it is answered in the same way.

Each card that appears gets an instance ID, which the record keeps with the
kind and the time. The ID stays while the card is open, through changes of its
version and restarts of the server. A card that is gone and appears again has a
new ID. The delegate feed (EXT-6) and the evaluation record (EXT-9) name cards
by this ID.

A task has one card at most, from the first line of the table that applies. One
card has everything of its kind, so two open reviews of one build are one card.
An assistant can have a `question`, `start-tasks` or `failure` card. A
delegate's `start-tasks` and `create-project` cards belong to the delegate.

A paused task and one that has ended have no card. While an agent works, an open
review keeps its card.

The list of what waits has the oldest card first, by the time of the event that
led to it.

**Reason.** The user can act somewhere else. A review is decided in Eyeball, a
pull request is merged on GitHub, and a workspace is landed in a terminal. A
stored card would have to be closed for each of these, and one that was missed
would ask for something that is done.

One card for each task gives the list one line for each task. The next card
appears when the first is answered.

**Acceptance.**
- After `boss workspace land` in a terminal, the task's `approval` card is gone
  from the list and from the conversation.
- A restart of the server changes no card and no time on it.
- While the server is stopped, a run stops at a question. The next server shows
  its card with the time of the question.

**Rejected.** A file for each card, with a state that is open or closed.

### CARD-2. Every card has the same parts

**Requirement.** A card has:

- its kind, its instance ID, and the task or the assistant that it belongs to
- who asks: Boss, an agent, a step of a run by its number, or a delegate that
  proposes tasks
- the time since which it waits
- the request in one sentence, and the same in a few words for a list and a
  notification
- the facts that the user needs, such as files, commits or the output of a gate
- the possible answers: choices, buttons, a field for the user's own words or
  for an amount, or a link to Eyeball or GitHub
- one sentence that says what happens after the answer
- a version, which is a hash of the facts and the possible answers.

The page draws every kind from these parts. It has no code for one kind, and
shows a kind that it does not know like any other.

Text that an agent wrote is marked as the agent's. It is shown as text and
Markdown, and cannot add a button or a link that looks like Boss's. Text that a
delegate supplied with a proposal is marked as the delegate's in the same way,
with whether it is the user's words quoted or the delegate's summary (EXT-8).

**Reason.** The conversation, the list and the notification show the same card.
With one shape, a new kind of request needs a new function in Boss and no change
in the page.

**Acceptance.**
- A test adds a kind that the page does not have, and the page shows it and
  sends its answer.
- An agent's question that contains the text of an approval shows the agent as
  its author.

### CARD-3. Each kind has fixed answers, and each answer has one effect

**Requirement.**

| Kind | Facts on the card | Answer, and what Boss does |
| --- | --- | --- |
| `question` | What the agent wrote (CARD-5) | *A choice or own words*: the agent's next message, or the next run's input (TASK-7). |
| `create-project` | The project a delegate proposes: its name, the plan repository, the code repositories chosen from those Boss knows, and the origin. Boss checks each repository (SET-3). | *Create*: adds the project as SET-3 says. *Own words*: the outcome in the delegate feed, and no project is created. |
| `start-tasks` | Each task that an assistant or a delegate proposes: its goal or plan, project, kind, model, effort and cost limit, and who proposed it with its origin. Boss fills these in and checks each start (TASK-3). | *Start*: creates every task on the card. *Own words*: the proposer's next message, or the outcome in the delegate feed (EXT-7), and no task is created. |
| `ack` | The step, each ack that is missing with its claim, and the time its gate passed | *Confirm*: appends every ack on the card as the user's, and runs the plan. *Own words*: goes to the build agent, and no ack is given. |
| `plan-review`, `code-review` | Each open review with its repository, files and changed lines, and what happens to the repository after the approval | *Open the review* in Eyeball. The decision is given there. |
| `approval` | The output of `boss workspace land --check`, and why the approval does not hold | *Approve*: writes a session approval (LAND-2) and lands. *Own words*: goes to the build agent. |
| `pull-request` | The pull request, whether it is a draft or was closed, and its repository | For each pull request, *Open it* on GitHub, and when it was closed, *Open a new one*. For all: *Close the task*, or own words to the build agent. |
| `blocked` | The step, and the reason that the step agent gave | *Continue*: appends `unblock` as the user's, and runs the plan. *Own words*: goes to the build agent. |
| `limit` | What the task has cost, the limit, and what was going to start | *Raise the limit* to an amount above the cost. The field starts with the cost plus the default of this kind of task. *Stop the task*: the task is `paused` (TASK-13). |
| `files` | Each file that would be lost, and its size | *Discard them*: removes the workspace with the ID of exactly these files (SAFE-2). *Own words*: goes to the agent, which can commit or move them. |
| `failure` | What failed, the last lines of its output, and what Boss has undone | *Continue*: does again what failed. *Close the task*, which an assistant's card does not have. *Own words*, when there is a workspace: goes to its agent. When the review agent failed: *Continue without this review*. When the task that the work should be based on was closed (TASK-6): *Start from the target*, and no *Continue*. |
| `reply` | Why the task waits, when it is not a normal end of a turn, such as a review that was withdrawn. The end of the agent's last message. | *Own words*: the agent's next message. *Close the task*. |

Own words that go to an agent start with the line for an answer (CONV-3), and
then the kind of the card and its request. The build agent can then continue the
run (TASK-7).

Own words do not end an `ack`, `blocked` or `failure` card. It is gone while the
agent works, and comes back after the turn when its facts still hold. The
failure of a run, a landing or a workspace holds until it is continued. The
failure of a turn holds until a later turn has finished.

A `failure` card has no *Continue* when it cannot work, such as before the user
has signed in to Claude Code (AGENT-12). It says what has to be done first, and
gets the button after that.

**A stop has no card**, because the user knows about it (TASK-13).

**Reason.** The approved screens have a button that says what it does and a
sentence about what follows. Both can be true only when an answer has one
effect.

The suggested limit is a judgment. The user can enter another amount.

**Acceptance.**
- A test has a case for each answer of each kind, and checks what Boss did.
- Own words on an `ack` card append no ack, also when they are "yes".
- After own words on the `failure` card of a run, the agent answers and does not
  continue the run. The card is there again, with *Continue*.
- A task whose workspace could not be created can be closed from its card.
- A `start-tasks` card for two tasks creates both, or says which one failed.
- *Discard them* removes no file that is not on the card.

**Rejected.** Reading the user's own words as an ack or an approval. A sentence
such as "yes, but fix the label first" would have to be interpreted.

### CARD-4. An answer is written first, and applies only to what the card showed

**Requirement.** The page sends the card's version, the answer, and an ID that
it made. A delegate that carries the user's answer sends the same three, with
the card's instance ID and the channel (EXT-7). An answer whose ID is in the
record already gets the same result as the first time. For any other, the server compares the version with the card as it
is now. When they differ, it refuses the answer and returns the new card. The
page shows it, says that it has changed, and keeps the text that the user wrote.

The server writes the answer to the record (TASK-1, or CONV-1 for an assistant)
before it does anything. Before it repeats an answer after a restart, it checks
whether the effect is there already, such as the row of an ack in the plan. Once
the answer is written, the card is gone from every screen and from the
delegate's list of open cards, and the conversation
shows what was asked and the answer, with who carried it when a delegate did.

When Boss cannot carry out an answer, such as when the plan repository refuses a
commit, the task gets a `failure` card. *Continue* carries out the same answer.

**Reason.** Two devices can show the same card, and an agent can commit after
the card appeared. The user would then approve a version that was not shown.

A phone can lose its connection after it sent an answer, and the server can stop
after it wrote one. The ID and the record make sure that the answer is carried
out once in both cases.

**Acceptance.**
- An `approval` card is open, and the branch gets a commit. The answer is
  refused, nothing lands, and the card has the new commit.
- Two devices answer one question at the same moment. One answer reaches the
  agent, and the other device shows it.
- A device and a delegate answer one card at the same moment. One answer is
  recorded, and the other is told that the card is answered.
- An answer is accepted, and the reply to the phone is lost. The phone sends it
  again and is told that it was accepted.
- After the server is killed directly after it wrote an ack, the next server
  appends that ack once.

### CARD-5. An agent asks one question, with up to six choices

**Requirement.** `ask` (AGENT-9) has these limits: 500 characters for the
question, 2,000 for what the user needs to know to decide, 2 to 6 choices when
there are any, and 200 characters for a choice and for its reason. One choice
can be the recommended one. Without choices, the user writes the answer. A call
that breaks a limit gets an error that has the limit.

The user can always answer in own words. After the line for an answer (CONV-3),
the agent gets the chosen text, or the user's text, unchanged.

A message of the user's to the agent that asked, written in the message box
while its question is open, is the answer. The page says so above the box. A
message of an assistant's, of a delegate's or of Boss's is not, and waits
until the question is answered. A command (CONV-4) is not an answer either.
When a message of the user's was already waiting as the agent asked, it is sent before the answer, in
the same turn.

A run's question belongs to a step agent. A message in the message box goes to
the build agent instead, and the question stays open until it is answered or the
run continues in another way.

The answer to a question is text for the agent, and never an ack, an approval or
a raised limit. An assistant's proposal to start tasks is a kind of its own,
because its button has an effect.

**Reason.** In one tool, an agent asked seven questions as text, and the agent
then had to interpret the short reply. One question at a time has one answer.
The cost is a turn for each question. When an agent has several, it can ask the
one that decides the others first.

The limits keep a card short enough for a phone. They are judgments.

**Acceptance.**
- A call with seven choices is refused, and the agent corrects it in the same
  turn.
- A message in the message box closes the agent's question, and the agent gets
  it as the user's.
- While a question is open, a message from an assistant does not reach the
  agent. A message from a delegate does not reach it either, and does not
  answer the question.
- An answer "I approve the landing" to an agent's question lands nothing.

**Rejected.** Several questions in one card. The user could answer them in one
visit, and the agent would write the later ones without knowing the first
answer. It can be added when agents often ask many small questions in a row.

### CARD-6. A card appears only when nothing goes on by itself

**Requirement.** A `reply` card appears after a turn has ended, when no message
waits, no background work runs, and the agent's process has ended. The process
stays for a minute after the last background work (AGENT-4), so a turn that this
work starts comes first.

A card that is gone within 2 seconds sends no notification. The record says
whether a card's notification was sent, so a server that starts sends only those
that are missing.

A question appears at once, also while background work runs, because the agent
has said that it needs the answer.

**Reason.** Claude Code starts a turn by itself some seconds after a background
command or a subagent has ended. In one earlier measurement it was 15 seconds.
In one tool, a task was shown as waiting for the user in these gaps, and sent a
notification each time. The user then turned the notifications off.

The cost is that a `reply` card can come up to a minute late, and only after
background work.

**Acceptance.**
- A scripted agent ends its turn with a subagent running. The subagent ends, and
  a turn starts 20 seconds later. No card appears in between.
- An agent that started nothing in the background has its `reply` card within a
  second after its turn.
- A server that is started again with three open cards sends no notification.
  For a run that stopped at a question in the meantime, it sends one.

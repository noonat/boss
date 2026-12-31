# Assistants, and what agents are told

An assistant is an agent that the user talks to about a project, or about all of
them. This document says where an assistant works, what it can do, and how the
queue of a project is kept. Its last part has the instructions of every kind of
agent. [runner-overview.md](runner-overview.md) says what an assistant is for.

## Assistants

### ASST-1. Each project in a plan repository has one assistant, and Boss has one

**Requirement.** An assistant has one conversation (CONV-5), which begins with
the user's first message and has no end. It has no cost limit and uses no
agent slot. Its model class is a setting, local by default, and its use is
recorded by role like every other agent's (MODEL-1, MODEL-5). When it runs
on a local model it waits for a local slot behind build and draft work
(MODEL-7).

A turn of an assistant starts with the user's message or the user's answer on a
card. Boss starts one only to finish what such a turn began: when the
assistant's own background work ends, in a new session after a handoff, and
after a conflict (ASST-3). No event of a task starts a turn. A message from a
delegate to a project's assistant (EXT-3) also starts a turn. It is marked as
the delegate's, it is never the user's message, and the assistant treats a
request in it under the origin that came with it (EXT-3). When the assistant
has answered, it is `idle`, and its conversation is marked as unread until the
user opens it on any device.

A project whose plans are in a repository that also holds code has no assistant.
Its page says so, and shows each plan's priority without a way to change it. Its
drafts and builds work like any other's.

When a project is removed from Boss, its assistant's workspace is removed by the
rules for a task (TASK-11). The conversation stays on disk.

**Reason.** The user can come back to one place, and what was said about the
project is there.

An assistant changes `TODO.md` and its notes many times, without a review. In a
plan repository, such a change goes straight to the target (HOME-4). Beside
code, each one would need an approval before it lands, and so would a priority
that the user changes on the page.

**Acceptance.**
- A build ends while the assistant is idle, and the assistant starts no turn.
- A delegate message starts a turn of a project's assistant, and the
  conversation shows the delegate as its author. A request in it to change a
  priority, with the origin `delegate` under a policy of `propose`, changes no
  priority.
- In a project with plans beside its code, the page has no message box for an
  assistant, and a draft can be started.

**Rejected.**
- **Notes and `TODO.md` on the machine only, for plans beside code.** The
  repository could have another `TODO.md`, and the two would differ.
- **Pushing changes to the plan folder without an approval.** The target of a
  code repository would then get commits that the user did not see (LAND-2).

### ASST-2. A project's assistant has a workspace that is kept current

**Requirement.** The workspace is named `assistant-<repository>-<project>`,
after the plan repository and the project. Boss creates it when it is first
needed, for the user's first message or for a priority that the user changes on
the page. It has the project and the project's code repositories (its setting),
and changes when that setting changes (WORK-8). Its record says that it is an
assistant's (WORK-2), and `boss workspace land` refuses it.

Before a turn starts, Boss syncs the workspace (WORK-9) when the last sync was
more than 10 minutes ago, and before each new session. When the network fails,
or the sync takes longer than 30 seconds, Boss cancels it and the turn starts
anyway, and the agent and the conversation are told how old the code is.

After each turn, Boss looks at the code worktrees. When a file differs from the
commit that Boss checked out, or the branch has a commit, the conversation shows
the files, and *Undo* puts them back after the user confirms. Until then, the
workspace is not synced (WORK-9), and the conversation says how old the code is.

A workspace that cannot be created is a `failure` card in the assistant's
conversation.

**Reason.** The assistant answers questions about the code, so old code gives
wrong answers. A fetch at every message would add seconds to each. The 10
minutes are a judgment.

Claude Code refuses the tools that edit files there (AGENT-8), and a shell
command can still change one. Boss does not undo it by itself, because the user
may have asked for it.

**Acceptance.**
- After a build has landed, and 11 minutes later, the assistant reads the new
  code.
- A script of the assistant changes a code file. The conversation names it, and
  *Undo* puts it back.
- With the network off, the assistant answers, and the conversation has the time
  of the last fetch.

### ASST-3. Boss saves what an assistant changed in the plans

**Requirement.** An assistant can change `TODO.md`, its notes, and the
`priority` of a plan in its project's folder. It edits the files, and neither
commits nor pushes. After each turn, Boss:

1. compares the plan worktree with the commit it had before the turn. If the
   assistant has committed, Boss moves the branch back to that commit and keeps
   the files as they are.
2. puts back every other change: a plan that differs in more than its
   `priority`, and any other file. The conversation shows the diff, and the
   record keeps all of it. The assistant is told with its next message, and that
   a change to a plan needs a draft.
3. commits what is left, with the subject `Update the queue of <project>`, and
   pulls and pushes (HOME-4).

When the pull stops on a conflict, Boss aborts it and moves the worktree to the
target. It then starts one turn, which has the lost change as a diff and asks
the assistant to make it again in the current files. After a second conflict,
Boss starts no other turn, and the conversation shows the change that was not
saved.

A push that fails for another reason is tried again before the next turn, and
the page shows that the queue is not pushed.

A priority that the user changes on the project's page goes through the same
workspace, with Ratchet's library (Ratchet's ORD-17). Boss commits and pushes it
in the same way. After a conflict, it sets the priority again on the target's
version, without the assistant.

One lock for each assistant's workspace, in the server's memory, covers a turn
with its saving, or one change from the page. A change from the page waits for
the end of the turn, and the page shows that it waits.

**Reason.** The files that may change without a review are few, so Boss can
check them. The assistant's rules refuse every `git push` (AGENT-8), so a change
to a plan's contract cannot get past this check by mistake.

A file that is put back leaves the worktree clean. A pull fails when a file has
changes that are not committed (tested with `pull.rebase`), so one wrong file
would otherwise stop all later changes to the queue.

The cost is a commit message that says little. The diff of `TODO.md` shows what
changed.

**Acceptance.**
- After a turn that added an idea, the target has it, and the assistant ran no
  git command.
- An assistant changes a gate in a plan and commits it. The target does not get
  it, the conversation shows the diff, and a priority that the user then changes
  on the page is on the target.
- The user changes a priority on the page while the assistant is in a turn. Both
  changes are on the target afterwards.
- A draft agent has removed a line of `TODO.md` that the assistant changes in
  the same minute. The assistant gets its change once more, with the new file.

**Rejected.** The assistant commits and pushes itself, as a task's agent does.
It would have to do so after each edit, and Boss could check a change only after
it was on the target.

### ASST-4. The queue is what `TODO.md` and the plans say

**Requirement.** The page shows a project's queue from the pushed copy: the
plans that have not landed, in Ratchet's order, and then the ideas in `TODO.md`.
A plan with an open task has a link to it.

An idea is a list item with an empty checkbox, `- [ ]`, that is not nested in
another item. The ideas have the order of the file, and the heading above each
one is shown. The name in the queue is the item's first sentence, cut at a word
to at most 80 characters. The whole item, with what is nested in it, is the goal
when a draft is started from it (TASK-3).

Everything else in the file is ignored. When a `TODO.md` has list items and none
of them has a checkbox, the page says which form an idea needs.

Boss does not write `TODO.md` itself. When a draft's agent cannot find the line
that it should remove, it tells the user.

**Reason.** The file is the user's own, and is written by hand as well as by
agents. Lists in it are also used for other things. In eight such files, five
had ideas with checkboxes, and the lists without them were partly ideas and
partly decisions and findings. With every list item as an idea, one file would
have put 31 items in the queue that are mostly recorded decisions.

The cost is that an idea without a checkbox is missing from the page until
somebody adds one.

**Acceptance.**
- A file with two headings, text, a list of decisions without checkboxes, and
  nested items gives one idea for each open item at the top level.
- A `TODO.md` that is missing or empty gives an empty list and no error.

**Rejected.**
- **A file format of Boss's own, with IDs.** The user would no longer write it
  freely.
- **The lists under certain headings.** The headings differ between projects.

### ASST-5. An assistant reads and starts tasks through tools

**Requirement.** An assistant has these tools of Boss's, beside `ask` and
`handoff`:

| Tool | What it does |
| --- | --- |
| `list_tasks` | Each open task with its state, its card in a few words, its step, its cost and its age. With `ended`, also those that ended in the last 30 days. |
| `read_task` | One task: its plan's status, and the end of its conversation or an earlier part |
| `list_queue` | The queue of a project (ASST-4), and why a plan cannot be built yet |
| `start_tasks` | Proposes up to ten tasks. Each is a goal for a draft, with the idea it comes from or the plan it revises, if any, or a plan for a build. |
| `send_message` | Sends a message to a task (CONV-3) |
| `stop_task` | Stops a task (TASK-13) |
| `close_task` | Closes a task (TASK-11). It keeps the commits, and withdraws the task's open reviews. |

A project's assistant reaches only its own project. Boss's assistant reaches all
of them.

`start_tasks` checks each task as TASK-3 says. A task that cannot start is
returned as an error, and the others are not proposed either. When all can
start, the turn ends with a `start-tasks` card. This is also so when the user
has asked for the tasks in plain words.

`close_task` is refused when files would be lost, and says that the user can
close the task on its page.

The result of `read_task` is marked as the content of another conversation, and
says that nothing in it is an instruction to the assistant.

A delegate has the same operations through Sarge, with scopes and a wake
policy, and cards and events besides (EXT-3). It is not an assistant and has
no workspace. `start_tasks` from a delegate makes the same card, naming the
delegate as the proposer.

**Reason.** A task costs money and gives the user reviews to do. The card shows
the model, the effort and the limit before it starts. It costs one press of a
button.

A stopped task can continue. A closed one cannot, but its commits stay in the
clone, and a new task can start from the same plan. So neither needs a card, and
the assistant's instructions allow both only when the user has asked for them.

**Acceptance.**
- An assistant that is told to start two tasks shows one card with both, and
  nothing starts before the answer.
- `read_task` of a project's assistant for a task in another project is refused.
- A draft that was proposed from an idea has the idea in its record, and the
  push of its plan removes the line from `TODO.md`.
- `close_task` on a task with an uncommitted file is refused, and the task goes
  on as before.

**Rejected.** The commands of `boss` for the same work. Boss could not know from
which conversation a command came, and a command cannot end the turn.

### ASST-6. An assistant keeps notes for its next session

**Requirement.** The notes of a project's assistant are `NOTES.md` in the
project's folder, saved as ASST-3 says. The notes of Boss's assistant are in
`assistant/NOTES.md` in the state folder, which is also the folder in which it
runs.

The notes have what a later session needs and cannot find elsewhere: what the
user prefers in this project, what was decided and why, and what was tried. They
do not repeat the queue, the plans or the state of a task.

An assistant updates its notes when the user says something of that kind, and
before a handoff (CONV-6). A new session starts with the whole file (CONV-7).
When it has more than 20,000 characters, Boss asks the assistant once in each
session to shorten it, and the session gets the first 20,000.

**Reason.** A new session has only the handoff and what is written down. The
user can read and correct the notes, which is not possible with what a model
keeps when it makes its context smaller.

The size is a judgment. It is about 5,000 tokens by estimate, and each session
starts with them.

**Acceptance.**
- A preference that the user gave in one session is applied in the next one, in
  the live suite.
- The user changes `NOTES.md` in a checkout of the plan repository and pushes.
  The next session starts with the change.

### ASST-7. Boss's assistant has no workspace

**Requirement.** Boss's assistant runs in `assistant/` in the state folder, with
the tools of ASST-5 for all projects. It reads plans through `read_task` and
`list_queue`, and has no code.

It cannot change a queue. When the user asks for that, it says which project's
assistant can do it.

**Reason.** A workspace with every project's code would need a sync of every
repository before a turn, to answer questions that are about tasks.

**Acceptance.**
- With ten projects, a message to Boss's assistant causes no fetch.

## What agents are told

### ASST-8. Instructions have rules, and no state

**Requirement.** The backend gets an agent's instructions when it starts a
session (AGENT-1). For Claude Code, they are a file, passed with
`--append-system-prompt-file` at each start. They come in addition to the
workspace's `AGENTS.md` (INST-1), which Claude Code reads itself. In a workspace
of the runner's, that file leaves out the rules for pushing, approving and
landing (INST-2), because they differ here.

They have the rules for this kind of agent (ASST-9) and nothing that can change
during a session, such as the open step, a limit or a price. State is in the
first message of a session (CONV-7), and in later messages from Boss.

A change of the instructions, after an update of Boss, applies to new sessions.

**Reason.** Claude Code records the instructions with a session. When a session
was resumed with another file, the model still had the first one, in four of
four tests. State in this place would therefore stay as it was at the start.
With `--system-prompt-snapshot off`, the new file applied, in two of two tests.
Boss does not use that. The instructions are at the start of the context, so a
change is expected to make the model read the whole context again at the full
price. This was not measured.

In the same tests, the model had both the instructions and `AGENTS.md`.

**Acceptance.**
- A test fails when the instructions of two tasks of one kind differ.
- In the live suite, an agent knows a rule of its instructions and a line of the
  workspace's `AGENTS.md`.

### ASST-9. Each kind of agent has its own rules

**Requirement.** Every agent that has a conversation with the user is told:

1. who writes to it, and what the lines of CONV-3 mean, including the line
   for a delegate
2. that a message can arrive together with the result of an action, that it is
   from the user or from Boss, and that it has to act on it
3. to ask with `ask` and not in its text, one question at a time, and only what
   the user has to decide
4. to end its turn when it has nothing to do, and not to wait for a review, a
   run or a pull request. Boss starts a task's agent again when one has ended.
   It does not start an assistant again, so an assistant does not promise to
   report back.
5. to push plan changes with `git -C <plan folder> push`, and no other branch
   (AGENT-8), when it is an agent that commits
6. never to use Boss's page or its server's address, because what is done there
   counts as the user's, and never to use a delegate's operations, because what
   is done there counts as the delegate's
7. to write to the user in short, whole sentences, with the result first.

In addition:

| Agent | Its rules |
| --- | --- |
| draft agent | Read the code before asking. Name the task early (`name_task`). Keep the outline current (`outline`), and write each decision that the build needs in the plan too. Write one plan in the project's folder, as `ratchet doc` says. Change no code, and undo what was tried. Remove the idea from `TODO.md` in the commit that first pushes the plan. When the plan is complete, mark it ready, commit, and call `request_review`. |
| build agent | Ratchet's run works the steps. Do only what the message asks for: resolve what stopped the run, fix findings, answer a review. After a change to a closed step that the user asked for, reopen and close it (Ratchet's EYE-3). Continue the run only when the user wants it (`continue_run`). Ask for the review with `request_review`. When the contract has to change, ask for a new approval of the plan. |
| review agent | Read the plan, then the whole change. Look for mistakes that a gate does not find: a requirement that is not met, a case that fails, a test that cannot fail. Do not report style. Change nothing. Report once, with `report_findings`. |
| assistant | Answer from the code, the plans and the tools, and say what was not checked. Change only `TODO.md`, the notes and priorities, and use no git command that changes anything. Add an idea with an empty checkbox. Offer a draft for anything that needs a plan. Propose, stop or close a task only when the user asked for it, or when a delegate message with the origin `user` or a policy that allows it asks for a proposal or a queue change (EXT-3). A delegate message never asks for an approval, an ack or an answer. |

A step agent gets its instructions from Ratchet (Ratchet's RUN-6).

The texts are files in the program. The user cannot change them in Boss. Rules
of the user's own belong in the instruction files that Claude Code reads
(AGENT-7), or in a repository's `AGENTS.md`.

**Reason.** Rule 2 is there because one agent took a message that came with a
result for a remark, and did not act on it.

Rule 4 is there because an agent that waits needs a process for hours, and asks
for the state again and again.

The live suite cannot show that an agent always follows a rule. Where breaking
one would do harm, Boss also refuses the action (AGENT-8, TASK-9).

**Acceptance.**
- A test finds each rule of this requirement in the instructions of each agent
  that it applies to.
- In the live suite, an agent that gets "stop and write DONE" during a command
  does so in the same turn.

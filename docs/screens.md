# Screens

This document says what the mockups in `web/` cannot show: where each value
comes from, what happens when it is missing, and what the page keeps.
[runner-overview.md](runner-overview.md) says what each screen is for.

### SCR-1. The approved mockups show how the page looks

**Requirement.** The page looks and behaves like the mockups of the direction
Tally. Their data and defaults are invented. When a mockup and a document
differ in what Boss does, the document applies.

These parts have no mockup:

| Part | What it has |
| --- | --- |
| A waiting message | *Change* and *Remove* beside it (CONV-1). *Change* turns it into a text field, and the agent does not get it until the user has saved or canceled. |
| A project whose plans are beside its code | No conversation. Its priorities can be read and not changed (ASST-1). |
| A project that is not set up | The fields for its code repositories, in the place of the conversation (SET-3) |
| An assistant's changes | The files that Boss saved after a turn, and those it restored, with their diff (ASST-3) |
| A task that is paused, or has ended | *Continue* (TASK-13), or no message box (TASK-11) |
| Local step agents | A choice of the executor, a model and a host (SET-2) |
| Devices | A list with *Send a test* and *Remove* (SET-6) |
| Removing a project | The question, with what stays (SET-3) |
| A card for the cost limit | The field for an amount (CARD-3) |
| A card that has changed | The new card, a line that says so, and the text that was written (CARD-4) |
| *Default* as a model, and the model of the steps in the form for a start | The name that it has now (SET-2) |
| A message that is refused | The reason, above the message box (CONV-4) |
| The connection and the server | One line at the top: no connection and since when, Boss is starting, Boss was updated (SERV-6, SERV-8, SERV-9). An action without an answer has *Try again* beside its button (SERV-5). |
| A task whose record cannot be read | Its name or ID, and the error (SERV-9) |
| A file with settings that has an error | The error in the place of the form (SET-1) |

Each is made from parts that the mockups have. It is added to the mockups first,
and the user approves it there.

**Reason.** The user approved the mockups on a phone and a laptop. A new part
that is first seen in the finished page is more work to change.

**Acceptance.**
- Each mockup is also a test. It gives the page's components the invented data,
  and fails when one of them cannot be drawn.

### SCR-2. Every place has an address

**Requirement.** Home, a task, a project, a plan, the form for a start and each
page of the settings have an address. The browser's back button goes to the
place before. A link can be opened in another tab. A notification opens the
conversation at the card: that of the task, of the project, or of Boss's
assistant on Home. On a phone, each of the two parts of Home, a project and a
task has an address, so that the back button closes the plan.

An address of something that does not exist says so and links to Home.

**Acceptance.**
- A test opens every address directly, and by a link from Home.
- On a phone, the back button in an opened plan shows the conversation.

### SCR-3. Each value comes from a record, or is left out

**Requirement.**

| Value | Where it comes from |
| --- | --- |
| What a step does now, its actions and its graph | The events of the run (Ratchet's RUN-16). For a step that the build agent works, the events of its conversation from the start of that turn. |
| The time of a step | The sum of its attempts, without the time between them |
| The files changed in a step | SCR-4 |
| How long a command usually takes | SCR-4 |
| The end of a command's output | The events, until the output is deleted (CONV-8) |
| Subagents that work | The background work of the agent (AGENT-1) |
| What a new workspace waits for | What the core reports while it creates one (BLD-2) |
| What comes after the steps: agent review, the user's review, landing | The task's record, Eyeball and git, as TASK-2 reads them |
| The plan of a draft | The plan file, and the outline (SCR-5) |
| How long the task waited for the user | A total in the task's record (TASK-1) |
| The cost of an assistant | Its turns since midnight, in the time zone of the machine |

When a value is not known, the page leaves out its line. It does not show a zero
or a guess. A cost that the backend does not report is not known.

The page shows durations by the server's clock. Each answer and each event has
the server's time, and the page counts on from there. A time of day is shown in
the time zone of the device.

**Reason.** A phone's clock can be wrong by minutes, and a step would then have
worked for a negative time.

**Acceptance.**
- With a device clock that is 10 minutes ahead, a turn that has just started
  shows 0 seconds.
- With a backend that reports no cost, no screen shows a cost for it.

### SCR-4. Boss measures changed files and usual durations itself

**Requirement.** The process of a run (TASK-7) writes the commit of each
repository to `run.jsonl` when the first attempt at a step starts. A later run
of the same step keeps these commits. After each attempt, the process writes the
files that differ from them, with the number of added and removed lines. New
files that git does not ignore are included. While an attempt works, the server
makes the same comparison for the task that a page shows (SERV-7).

With `commits` set to `user`, several steps can have changes that are not
committed. The list then has all of them, and says so.

The usual duration of a command is the median of its last five runs that did not
fail, when there are at least three. The same text in the same project is the
same command. The server keeps the durations in `durations.json`, and deletes a
command that has not run for 30 days.

**Reason.** Ratchet's events have neither. Ratchet waits until the function that
gets its events has returned, so the commits are read before the step agent
starts.

A median is not changed by one run that hung. The numbers are judgments.

**Acceptance.**
- A step adds a file and changes another one. Both are listed before the step
  closes, and still after its workspace was removed.
- The server is stopped while a step closes. The next server shows its files.
- A command that ran twice has no usual duration. After the third run it has
  one.

### SCR-5. A draft agent keeps an outline of what is not in the plan yet

**Requirement.** The draft agent has the tool `outline`. It takes three lists,
and each call replaces all of them: the questions that are open, each with who
will answer it, the user or the agent; the questions that were decided, each
with its answer; and the titles of the steps that are not written yet. The lists
are in the record of the conversation.

The page shows them with the goal and the steps of the plan file. *New* marks
what was added after the user's last message. An agent that never calls the tool
has a page with the plan file only.

A decision that the build needs has to be in the plan as well. The agent's
instructions say so (ASST-9).

**Reason.** The approved screen has these lists, and a plan in Ratchet's format
has no place for them. In the plan they would be part of what is approved, and
the agent would have to remove them at the end.

**Acceptance.**
- A call with one list leaves the other two empty.
- The outline is there after a restart of the server, and after a new session.

### SCR-6. Lists have a fixed order

**Requirement.**

| List | Order |
| --- | --- |
| Waiting for the user | The oldest card first. Failed tasks and assistants with a card are in it too. |
| Working | The one that started first |
| Not running | `waiting`, then `queued` in the order in which they get a slot (TASK-12), then `paused` |
| Finished | The newest first |
| Projects | By name |
| Plans of a project | Ratchet's order, by group and priority |
| Ideas | As in `TODO.md` |

An assistant in the first list has the name of its project, and its row opens
the project. A long list shows its first rows and a button for 20 more.

Rows do not change places from a press to its release, nor in the second after
the pointer has moved over the list. A pointer that rests there stops nothing.

**Reason.** A task can change its state in the moment in which the user presses
its row, and the press would open another one.

**Acceptance.**
- A test moves a task to another list between the press and the release. The
  task that was pressed opens.
- With a pointer that rests over the list, a task that needs the user moves to
  the top within two seconds.

### SCR-7. A conversation opens at its end, and stays where the user reads

**Requirement.** The page reads the last 50 entries first, and earlier ones when
the user scrolls to them. The text on the screen does not move when they are
added.

While the end is on the screen, the page follows new text. After the user has
scrolled up, it stays where it is and offers a button to the end. An open card
that is taller than the screen is shown from its top.

The browser keeps a text that was not sent, for each conversation and each form,
on that device. It is removed when the server has accepted it.

**Acceptance.**
- A conversation of 5,000 entries is on the screen within one second, on the
  machine itself.
- A text that was typed for one task is there after the user has looked at
  another one, and is not in that one's message box.

### SCR-8. Everything works on a phone, with a keyboard, and with a screen reader

**Requirement.** The page works in the current versions of Safari, Chrome and
Firefox, on phones and computers. It has columns from a width of 1,024 pixels.
Below that, it shows one part at a time. The narrowest width is 320 pixels, and
only code and output scroll sideways.

- A control that is touched is at least 44 by 44 pixels, except a link inside a
  sentence.
- Every action can be done with the keyboard, and the focus is visible. When the
  part with the focus is removed, the focus goes to what replaced it.
- Text has a contrast of at least 4.5 to 1, in light and in dark mode. A color
  is never the only sign of a state.
- The graph has a text with the same facts.
- A screen reader is told when a card appears and when a turn ends. It is not
  told of each action or each second.
- Motion is left out when the system asks for less of it.

Enter makes a new line in the message box, and Ctrl+Enter or Cmd+Enter sends.

**Reason.** An agent can do an action every second. A screen reader that reads
each one could not be used for anything else.

**Acceptance.**
- A test opens each mockup at 320, 390, 1,024 and 1,440 pixels in Chromium,
  Firefox and WebKit. It fails when the page scrolls sideways, or when axe finds
  an error.
- A test starts a draft, answers a question and saves a setting with the
  keyboard alone.
- Before the first release, the user does the same on a phone.

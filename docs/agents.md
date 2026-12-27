# Agents and their processes

This document specifies how the runner starts an agent, talks to it, stops it
and learns what it does. It covers every agent that has a conversation, and the
review agent. Step agents belong to Ratchet, which starts and stops them.

The terms are in [runner-overview.md](runner-overview.md). Statements about
Claude Code were measured on version 2.1.357, with Claude Haiku or Claude Sonnet
and mostly in one session each, unless the text says otherwise.

## The interface

### AGENT-1. Everything outside a backend uses one interface

**Requirement.** The interface has these calls:

| Call | What it does |
| --- | --- |
| start | Starts a session in a folder, with a model, an effort, instructions, the access of its kind (AGENT-8) and the money that is left |
| continue | Starts an agent on an earlier session |
| send | Gives the agent a message |
| stop turn | Ends the turn in progress, and keeps the session |
| end | Ends the agent and everything it started |
| models | Lists the models, with the effort levels of each |

An agent reports events. Each has a time:

| Event | What it says |
| --- | --- |
| turn started | Which message started it, or that background work did |
| text | Words of the agent, as they are written |
| thinking started, thinking ended | The model writes thoughts, which the backend may not show |
| action started, action ended | The tool, what it acts on, and then its output and whether it succeeded, failed or was refused |
| message given, message received | A message was sent to the agent, and later reached the model (CONV-1) |
| session started | The session's ID, and why it started (CONV-5) |
| context reduced | The backend made the context smaller, with its size before and after |
| background work | The commands and subagents that still run |
| asked, handed over | The agent asks the user (AGENT-9), or wrote a handoff (CONV-6) |
| usage | The tokens in the context, the size of the context, and the cost so far |
| turn ended | Finished, stopped, over its cost limit or failed, with the error |
| ended | The agent's process is gone |

An event of a subagent says which action started the subagent. The user sees it
under that action, and it does not count as the agent's own.

A backend says which optional parts it has: cost, context, thinking times,
messages during a turn, and the limits on tools.

**Reason.** Conversations, cards and screens then do not depend on Claude Code.
Subagent events have to be marked, because Claude Code sends them in the same
stream, and in one tool they looked like the agent's own calls.

**Acceptance.**
- A test fails when a package outside the Claude Code backend contains one of
  its flags or event names.
- The tests of conversations, tasks and cards run on a scripted backend.
- With a scripted backend that reports no cost, nothing fails and no screen
  shows a cost.

## Processes

### AGENT-2. Each agent has a small process that outlives the server

**Requirement.** Boss starts one *keeper* process for each running agent. It is
the `boss` program with a hidden command. The keeper starts the agent, holds its
input and output, and writes each event to the conversation's record on disk. It
ends when its agent has ended.

The keeper runs in a session of its own. When the server is a systemd service,
its unit has `KillMode=process`.

The server sends its commands to the keeper through a Unix socket: send, stop
turn, end, and the state. It learns what the agent does from the record on disk.
A server that starts finds the keepers by their locks (AGENT-3) and reads the
records from where it last stopped.

In the state folder (LOCK-1), the record is `conversations/<ID>/events.jsonl`
and the socket is `sockets/<ID>`. The ID of a conversation has 12 characters. A
keeper that has the lock deletes an old socket file before it makes its own. A
socket path that is over the system's limit (107 bytes on Linux, 103 on macOS)
is an error that names the folder setting.

A keeper whose first message does not arrive within 30 seconds ends.

**Reason.** Restarting the server must not end the work in progress (O4). The
record on disk is the only copy of what happened, so a new server needs nothing
from the old one.

With systemd's default, stopping a service ends every process that it started. A
process in a session of its own was ended too, and with `KillMode=process` it
continued (measured with a user service).

**Acceptance.**
- While an agent runs a command, the server is killed with SIGKILL and started
  again. The turn finishes, and its record has every event once.
- The same holds when `systemctl --user restart` restarts the server.
- A keeper whose server is killed before it sends the first message is gone
  after 30 seconds, and the message is still waiting.

**Rejected.**
- **Running agents inside the server.** In one tool, each restart of the server
  ended the agents.
- **Sending the events through the socket as well.** A server that restarts
  would need a way to get the events it missed, and the record has them already.

### AGENT-3. Locks say which agents run, and which workspaces they use

**Requirement.** A keeper holds a `flock` on `locks/agent-<conversation>.lock`
until it ends. A second keeper for the same conversation is refused.

Every agent has two variables in its environment, `BOSS_CONVERSATION` and
`BOSS_WORKSPACE`, with the ID and the name. Its commands inherit them.

When the lock is free and the record has a turn without an end, the keeper was
killed. The agent may still be working. The server takes the lock, ends every
process that has the conversation's ID (AGENT-5), writes to the record that the
turn failed, and releases the lock. It checks this when it starts and whenever a
keeper is gone.

A keeper also holds a shared lock on `locks/in-use-<workspace>.lock` while its
agent runs in a workspace. `boss workspace remove` takes the same lock
exclusively, without waiting, and holds it until it has finished. It is refused
with `agent-active` when a keeper has the lock, or when a process has the
workspace's name in its environment. The message has the process IDs and their
conversation IDs. A keeper is refused while a removal has the lock. When the
runner removes a workspace, it ends the agent first.

Boss never concludes from silence that an agent has ended.

**Reason.** The kernel releases a lock however the process ends, so a stale file
cannot claim that an agent runs. The opposite is not certain. After the program
that had started it was killed, Claude Code worked for 13 more seconds and
finished all three commands it had been given (measured). Therefore the
processes are looked for as well.

The second lock lets the core protect a running agent without knowing about the
runner. Landing does not check it, because the build agent may land its own
work.

**Acceptance.**
- After a keeper is killed with SIGKILL during a turn, the agent and its command
  are gone within 10 seconds, and the turn is shown as failed.
- The same happens at the next start when the server was not running.
- `boss workspace remove` in a terminal is refused while an agent runs in the
  workspace, and names its conversation. It is also refused when only the agent
  is left, without its keeper.
- An agent that is started during a removal is refused.
- Two attempts to start an agent for one conversation at once leave one agent.

### AGENT-4. An idle agent is ended, and its session is kept

**Requirement.** When a turn has ended, no message waits and no background work
runs, the keeper closes the agent's input, and the agent ends. The next message
starts a new process on the same session.

While background work runs, the input stays open, and for one minute after the
last of it ends. Its end can start a turn, which can start more work.

**Reason.** An idle Claude Code process used 167 MB of memory. A new process was
ready to take a message after 0.2 seconds, so keeping the old one gains little.

When its input was closed during a background command, Claude Code finished the
command and took one more turn before it ended. It would not have taken a
message in that time. The minute is a judgment. In one earlier measurement, a
turn started 15 seconds after the background work had ended.

**Acceptance.**
- An agent that answered a message is gone within 5 seconds, and it remembers
  the first message when a second one arrives.
- A message sent while a background command runs is answered before the command
  ends.

### AGENT-5. Stopping reaches every process that the agent started

**Requirement.** Stopping a turn asks the agent to interrupt it. The process and
its background work continue. When the turn has not ended after 5 seconds, the
agent is ended. The next message then continues the session. A request to stop
names the turn, and does nothing when that turn is over.

Ending an agent sends SIGTERM to it. After 5 seconds, everything that is left
gets SIGKILL. The keeper finds these processes by the conversation's ID in their
environment (AGENT-3), as Ratchet does (Ratchet's ENG-17). A keeper that starts
first ends what an earlier keeper of the same conversation left behind.

A turn that the user stopped is shown as stopped, and not as failed.

**Reason.** Claude Code runs each command in a session of its own. SIGTERM to
Claude Code ended its commands within a second, also in the background. After
SIGKILL to its whole process group, the command went on. So SIGTERM comes first,
and the process group is not enough.

An interrupt ended the foreground command at once, and a background command kept
running. Claude Code's interrupt does not name a turn, so one that arrives late
could stop the next one.

After an interrupt or a SIGKILL, the next message continued the session, and the
agent said correctly that its command had been cut off.

**Acceptance.**
- When a turn is stopped during a command, the command is gone, a background
  command still runs, and the next message is answered in the same session.
- After the keeper and the agent are killed with SIGKILL during a command, the
  next keeper ends the command before it starts the agent.
- An agent that ignores SIGTERM is gone after 6 seconds, with its commands.

On macOS, finding processes by their environment is not tested. Until it is, a
command can be left behind there after a SIGKILL (Ratchet's ENG-17).

### AGENT-6. A server and a keeper of different versions work together

**Requirement.** The keeper's first line on the socket has the version of its
protocol. A server that finds another version sends no message to that keeper.
It still reads the record, and can end the agent with SIGTERM to the keeper,
which every version treats as the call to end. New messages wait until the
keeper has ended.

A record has a version as well, and a server reads every version up to its own.

**Reason.** Updating Boss restarts the server, and an agent that is working
keeps its old keeper.

**Acceptance.**
- With a keeper that reports another version, a message waits, and is sent when
  the turn has ended and a new keeper has started.

## Claude Code

### AGENT-7. Claude Code runs without a terminal and with the user's settings

**Requirement.** The keeper starts Claude Code in the agent's folder:

```
claude -p --input-format stream-json --output-format stream-json --verbose \
  --include-partial-messages --replay-user-messages --permission-mode auto \
  --settings <rules> --tools <list> --strict-mcp-config \
  --append-system-prompt-file <instructions> \
  --session-id <new ID> | --resume <ID> \
  --model <model> --effort <level> --max-budget-usd <what is left>
```

- The instructions are those of ASST-8.
- Boss chooses the ID of a new session, and records it before the process
  starts.
- `--effort` is left out for a model that has no effort levels.
- A change of model or effort applies to the next message. A running process is
  told through its input (AGENT-14), and only between turns.
- `--max-budget-usd` is left out when the task has no limit, and for an
  assistant.
- The user's settings, skills and instruction files apply. The user's tool
  servers do not.
- `--bare` is never used, because it turns off the sign-in of a subscription.

The environment is the one Ratchet gives its executor (Ratchet's RUN-9), without
the variables of a Claude Code session that may have started the server.

**Permission mode.** The agents of the runner use `auto`, in which Claude Code
decides about each action with a classifier. What it refuses is shown to the
user in the conversation. When Claude Code reports another mode at its start,
the turn is ended, and the error says that `auto` is not available.

**Reason.** *The permission mode.* Nobody can answer a permission question here,
so Claude Code refuses each action that needs one. This was measured in a
scratch repository:

| Mode | Refused |
| --- | --- |
| `default` | Writing a file, `touch`, `rm`, `make`, `python3`, `git commit`, `git push` |
| `acceptEdits` | `make`, `python3`, `git commit`, `git push` |
| `auto` | Nothing |

Ratchet uses `acceptEdits` and allows all shell commands, because a run needs
the same answer every time. A conversation can deal with a refusal, because the
agent says what was refused and the user replies. It also gets less exact work
than a step, so the check by the classifier is worth more. The cost is time. A
`touch` took 3 seconds in `auto` in one measurement.

*The session ID.* When Claude Code chooses the ID and the process ends early,
nobody knows which session has the first message.

*Tool servers.* They are the user's own, and Boss cannot know what they can
change.

**Acceptance.**
- The live suite (BLD-6) starts Claude Code with these flags, sends two messages
  with a change of model between them, and gets both answers in one session.
- With `CLAUDECODE` and `GIT_DIR` set for the server, the agent's shell has
  neither.

**Rejected.**
- **`acceptEdits` with all shell commands allowed, as in a run.** Nothing would
  then check a command such as an `rm` outside the workspace.
- **A new process for each message.** A background command would end with the
  turn or hold up the next message, and a message could not reach an agent that
  is working.

### AGENT-8. Each kind of agent has fixed access

**Requirement.** The `--tools` list and the rules in `--settings` depend on the
kind of agent:

| Agent | Tools | May edit files |
| --- | --- | --- |
| draft agent, build agent | `Bash`, `Read`, `Edit`, `Write`, `Glob`, `Grep`, `Agent`, `TaskStop`, `Skill`, `WebSearch`, `WebFetch` | everywhere in the workspace |
| a project's assistant | the same | not in a worktree of a code repository |
| Boss's assistant | the same | not in another folder of the state folder |
| review agent | `Bash`, `Read`, `Glob`, `Grep` | no |

The rules in `--settings` deny these commands for every agent:

| Command | Why |
| --- | --- |
| the commands of INST-5, `ratchet plan append ack`, `ratchet start` with `--out-of-order` | They are the user's decisions. |
| `boss repo` with `add`, `edit`, `remove` or `import`, `boss project branch`, `boss server` with `run`, `install` or `uninstall`, and `boss workspace` or `boss ws` with `create` or `remove` | The overview's table gives them to the user. |
| `git push` with arguments | It could publish code that nobody approved, or replace commits. |
| `gh pr create` and `gh pr merge` | Landing opens a pull request, and the user merges it. |

For an assistant, the rules also have `Edit(//<path>/**)` for each folder that
the first table excludes, where the path has no slash at its start. They also
have `Bash(git * push)`, because Boss pushes for it (ASST-3).

**Pushing a plan.** The two rules for `git push` are `Bash(git push *)` and
`Bash(git * push *)`. The first one also matches `git push` alone, and the
second does not match `git -C <folder> push`. The agent's instructions therefore
say to push a plan with `git -C <plan folder> push`, which goes to the target
(HOME-4).

Nothing that calls the backend can change this access.

After Claude Code has started, the keeper compares the tools that it reports
with the list. When `Bash`, `Read` or a tool of Boss's is missing, or a tool is
there that was not asked for, the turn is ended with an error that names it.
Claude Code reports `Agent` under its older name, `Task`.

**Reason.** Taking a tool away is certain, and a rule about a command's text is
not. An agent without `Write` could not use it in any mode. The `Edit` rule
stopped both `Edit` and `Write` in the folder, and allowed them beside it. The
rule for an approval stopped `cd . && boss workspace approve <ID>`.

The rules for `git push` were tested with Claude Code in `auto`. They stopped
`git push`, `git push --force`, `git push origin HEAD:x` after a `cd`, and `git
-C plans push origin HEAD`, and `git -C plans push` ran. Without them, `auto`
let `git push origin HEAD` run. With the assistant's third rule, `git -C plans
push` and `cd plans && git push` were refused, and `git -C plans log` ran.

These rules stop an agent that makes a mistake, and not one that looks for a way
around them. A script can push, and a shell command can change a file. A plain
`git -C <folder> push` in a code worktree can publish its branch when the user's
`push.autoSetupRemote` is on. Boss therefore also reports changed code files, as
the overview says, and the agent's instructions forbid the push.

INST-5 adds its rules to the user's settings, and only after `boss install`. The
runner must not depend on that.

A tool name that Claude Code does not know is dropped without an error.
`WebFetch` was, in one measurement.

**Acceptance.**
- In the live suite, an assistant's `Edit` and `Write` in a code worktree are
  refused, and it can change `TODO.md`.
- In the live suite, an assistant's `git -C <plan folder> push` is refused.
- Without `boss install`, an agent's `boss workspace approve <ID>` is refused.
- In the live suite, an agent's `git push origin HEAD` is refused, and `git -C
  <plan folder> push` adds its commit to the target.
- A test reads the command table, and fails when a command that agents may not
  use has no rule.
- A Claude Code that reports one more tool than the list fails the turn.

### AGENT-9. An agent asks the user through a tool of Boss's

**Requirement.** The keeper offers Claude Code Boss's tools over the process's
own input and output. `ask` has a question, what the user needs to know to
decide, up to six choices, and the choice that the agent recommends. Only the
question is required. CARD-5 has the limits.

Boss's tool `handoff` is in CONV-6, and `outline` is in SCR-5. Other documents
add tools for naming a task, and for an assistant's work on tasks. They are
offered in the same way.

The keeper writes the question to the record, and then answers the call in a way
that ends the turn. The user's answer is the agent's next message. A call that
is not valid gets an error that says what to change, and the turn goes on.

A call from a subagent is refused, with the text that the subagent should report
the question to the agent that started it. The keeper knows the caller from the
stream, where the call is marked as a subagent's.

A review agent does not have the tool.

**Reason.** The question arrives as data, so the card can have a button for each
choice. The turn ends with the call, so the agent does not repeat the question
as text or continue without the answer.

This was measured. Claude Code listed the tool as connected with
`--strict-mcp-config`. An error left the turn going, and the agent corrected its
call. A result with `claude/endTurn` ended the turn. A subagent could call the
tool too. That ended the subagent and not the turn, so the user would have
received a question that nobody was waiting on.

**Acceptance.**
- In the live suite, an agent that is told to ask gives a question with choices,
  its turn ends, and the answer arrives as its next message.
- A keeper that is killed after it wrote the question leaves a question that can
  be answered.
- A subagent's call creates no question.

**Rejected.**
- **A command, such as `boss ask`.** It cannot end the turn, and the agent then
  often says the same again.
- **Keeping the call open until the user answers.** That can take days, and the
  process would have to run all the time.

### AGENT-10. Claude Code's output is read tolerantly

**Requirement.** The backend turns each line of output into events, by these
rules:

- An unknown kind of line, or a field with an unexpected type, is not an error.
  The line is kept in the record and shown nowhere.
- A turn starts with the `init` line and ends with the `result` line. One
  process has many turns. A turn that no message started belongs to background
  work.
- The end of a turn is decided in this order: stopped, when the user stopped it;
  over its limit, when the subtype is `error_max_budget_usd`; failed, when
  `is_error` is true; and otherwise finished. A stopped turn and one over its
  limit have `is_error` too. The exit status of the process says nothing about a
  turn.
- An action starts with the first block that has its ID, and ends with the
  result for that ID. Several can run at once.
- Thinking starts and ends with its block in the partial messages.
- An action that was refused is shown as refused, and not as failed.

**The time of a turn** is divided as the graph shows it. While an action runs,
the agent acts. Otherwise the model works, and that is thinking. When 30 seconds
pass without a line while the model works, the time since the last line is idle.

**Reason.** The output has kinds of line that no document lists, and new
versions add more.

A lost connection has no line of its own. With the network held for 40 seconds,
Claude Code printed nothing, and then continued as if nothing had happened. In
the other sessions, the longest silence while the model worked was 13 seconds,
in 1,333 intervals. The 30 seconds are chosen from that. The sessions were short
and used Haiku and Sonnet, so a larger model may need another number.

**Acceptance.**
- A recorded session with an unknown kind of line gives the same events as one
  without it.
- Two actions that run at once each get their own end.
- In a recorded session with 40 silent seconds, the graph has 40 idle seconds.

### AGENT-11. Context and cost come from the output

**Requirement.** The context's size in tokens is the input of the last request
of the agent itself, with the cached part, and without its subagents. The size
of the whole context is `maxTokens` in the answer to `get_context_usage`, asked
after the first request. With Claude Code set to compact at 400,000, that answer
was 400,000. Before the first request it was 1,000,000, the size of the model,
and `contextWindow` in the `result` line stayed at 1,000,000.

Claude Code's cost is a running total for one process. The keeper records the
increase for each turn, and the cost of a conversation is the sum. It includes
subagents.

**The cost limit** is passed as `--max-budget-usd` with what is left when the
process starts: the task's limit, less the cost of its conversation, its runs
and its review agent. When the limit is reached, the turn ends as over its
limit, and no message is sent until the user raises it. The agent is ended then,
because the limit is given only when a process starts.

**Reason.** The sum of all requests in a turn counts the cached context once for
each request, and says nothing about how full the context is.

The total started again from zero with each process. A turn with a subagent on
another model reported the cost of both.

A turn that reached the limit ended with `error_max_budget_usd`, one request
over (one measurement, without subagents). Claude Code tells the agent how much
is left. In another turn the agent therefore stopped early and said so, and that
turn ended as finished.

Claude Code calculates the cost from its own prices. With a subscription, it is
not what the user pays.

**Acceptance.**
- After a restart of the process, the cost of the conversation is the sum of
  both.
- With a recorded turn that ended with `error_max_budget_usd`, the task has a
  `limit` card, and the turn is not shown as failed.

### AGENT-12. Known failures have an answer of their own

**Requirement.**

| Failure | What Boss does |
| --- | --- |
| Claude Code is not signed in | The turn fails with "Not logged in" and the command that signs in. No agent of this backend starts until `claude auth status` finds a sign-in. |
| The session no longer exists | Boss starts a new session (CONV-7), sends the message again, and says so in the conversation. This is done once for a message. |
| The usage limit of the account is reached | The turn fails, with the time at which the limit ends when Claude Code reports it. |
| Claude Code is missing or too old | The turn fails, with the version that was found and the oldest that works. |
| The process ends during a turn | The turn fails, with the last lines of its error output. |

After a failure, Boss does not continue a turn by itself.

The oldest version that Boss accepts is 2.1.357, the one it was tested with.

`claude auth status` prints JSON with `loggedIn`, and ends with status 1 when
there is no sign-in. The output also has the user's email address, so Boss reads
only that field and stores nothing of the rest.

**Reason.** The sign-in and the usage limit apply to every task, so other agents
would fail in the same way. Claude Code deletes a session after 30 days by
default, and a conversation can be older. Resuming an unknown session failed
with "No conversation found with session ID" before any model was called, so
sending the message again cannot do its work twice.

Without a sign-in, the turn ended with "Not logged in" and no cost. The check
took 0.1 seconds and called no model. The usage
limit was not reached in a test, so its answer is not measured.

**Acceptance.**
- With an empty Claude Code folder, the card has the sign-in command. After the
  user has signed in, *Continue* works.
- With the session's file deleted, the next message is answered, and the
  conversation says that a new session was started.

### AGENT-13. The list of models comes from Claude Code

**Requirement.** Boss asks Claude Code for its models when the server starts and
once an hour, with a request that calls no model. The screens show each model's
full name and only the effort levels that it has. A model that the user chose
and that is no longer listed stays selected, and is shown as missing.

Boss passes the full name to Claude Code, and not a short one such as `opus`.

**Reason.** A list in Boss would be wrong with the next model. The short names
move to a new model by themselves, and the user would get another model than the
screen shows.

The answer to `initialize` had the models, their full names and their effort
levels after 0.2 seconds.

**Acceptance.**
- A model that a fake Claude Code adds appears without a new version of Boss.
- When Claude Code cannot be asked, the last list is used.

### AGENT-14. The messages to Claude Code are in one table

**Requirement.** The backend uses these messages. Each one is a line of JSON.

| Purpose | Line |
| --- | --- |
| Send a message | `{"type":"user","message":{"role":"user","content":<text>},"parent_tool_use_id":null,"uuid":<new ID>}` |
| Send a request | `{"type":"control_request","request_id":<new ID>,"request":<request>}` |
| Answer a request | `{"type":"control_response","response":{"subtype":"success","request_id":<ID>,"response":<answer>}}` |

Answers have the third form in both directions. Boss sends these requests:

| Request | Use |
| --- | --- |
| `{"subtype":"initialize","sdkMcpServers":["boss"]}` | The first line. It offers Boss's tools, and its answer has the models and the commands. |
| `{"subtype":"interrupt"}` | Stops the turn |
| `{"subtype":"set_model","model":<name>}` | Changes the model |
| `{"subtype":"apply_flag_settings","settings":{"effortLevel":<level>}}` | Changes the effort |
| `{"subtype":"get_context_usage"}` | Its answer has `totalTokens` and `maxTokens` |

Claude Code sends requests with the subtype `mcp_message` for Boss's tools. The
`message` in it is a JSON-RPC message of the Model Context Protocol:
`initialize`, `tools/list`, `tools/call`, or a notification. The answer is
`{"mcp_response":<JSON-RPC answer>}`, and a notification gets one with an empty
result.

- Each tool in `tools/list` has `_meta` with `"anthropic/alwaysLoad": true`.
  Claude Code may otherwise offer the tool only through its tool search, which
  the list of AGENT-8 leaves out.
- The parameters of `tools/call` have `_meta` with `claudecode/toolUseId`. It is
  the ID of the action in the output. When that line has a
  `parent_tool_use_id`, a subagent made the call.
- A result with `"_meta": {"claude/endTurn": true}` ends the turn. An error has
  `"isError": true`.

**Reason.** Claude Code's help describes the flags and not these lines. They
were found by trying them, and a new version can change them, so the live suite
tests each one.

**Acceptance.**
- `assumptions.md` (BLD-6) has an entry for each row and each of the three
  fields.

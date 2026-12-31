# The server

Boss's server follows the tasks, serves the page and carries out what the user
does there. This document says how it runs, who can reach it, and how the page
stays current. The work itself is specified in [tasks.md](tasks.md),
[cards.md](cards.md) and [conversations.md](conversations.md).

## Running it

### SERV-1. One server runs for each state folder

**Requirement.** These commands control the server:

| Command | What it does |
| --- | --- |
| `boss server run` | Runs it in the terminal until it is stopped |
| `boss server install` | Sets it up as a service of the user's, and starts or restarts it |
| `boss server uninstall` | Stops the service and removes it |
| `boss server status` | Says whether it runs, its version, its addresses, and where its log is |

A server holds `locks/server.lock` while it runs. A second one waits for it for
10 seconds, and then ends with an error that has the first one's process ID and
address.

No other command starts a server, and the commands of the core work without one.

`boss server status` asks the server itself, and exits with 1 when there is no
answer within 2 seconds. It prints where the logs are in both cases.

An agent of the runner may use only `boss server status` (AGENT-8).

**Reason.** Two servers on one state folder would both start agents for the same
task. The wait is there for a restart, in which the old server may still be
ending.

**Acceptance.**
- Of two servers that are started at once, one runs, and the other one's error
  has the first one's address.
- After `kill -9` of a server, the next one starts at once.

**Rejected.** Starting the server from any command that needs it. The agents and
tests of the core would then start one by accident.

### SERV-2. The service starts through the user's login shell

**Requirement.** `boss server install` writes a systemd user unit on Linux and a
launchd agent on macOS. It prints the file's path, and does not write the file
again when it is the same. It restarts the service in any case, so that a new
version of Boss runs. The service:

- runs `<shell> -lc 'exec <path of boss> server run'`, with the user's login
  shell
- starts again 5 seconds after a failure
- ends only the server's own process when it is stopped (AGENT-2).

On Linux, when the user's services end at logout, the command says so and prints
`loginctl enable-linger`. It does not run it.

`boss server run` starts in the user's home folder. It reports at its start, and
in Boss's settings, when `git`, `claude`, `gh` or `eyeball` is not on its
`PATH`.

**Reason.** Agents and gates get the server's environment (AGENT-7), so they
need the tools that the user has in a terminal. Measured on one machine, a shell
with a plain environment had two folders on its `PATH` and found no `go`. The
same shell as a login shell had eleven folders, and found it. As an interactive
login shell it had fifteen. Tools that only an interactive shell sets up are
therefore missing in the service. An interactive shell without a terminal can
print prompts or wait for input, so Boss does not use one.

Writing the environment into a file at installation would also work. The file
would then have the user's tokens in it, and would be out of date after the next
change.

The cost is that a login file with an error can stop the service before Boss
runs. The shell's output is then in the system's journal on Linux, and in
`service.log` in the state folder on macOS. `boss server status` prints how to
read it.

**Acceptance.**
- A tool that only the login files put on the `PATH` is found by an agent of an
  installed server.
- With a login file that ends with an error, `boss server status` says that the
  server does not run, and how to read the shell's output.
- While an agent works, `boss server install` with a new version restarts the
  server, and the agent goes on.

### SERV-3. The server is reached from the machine, and through Tailscale

**Requirement.** The server listens on `127.0.0.1`, on port 8420 unless
`server.port` in `settings.json` (WORK-1) has another one. When the port is
taken, the server ends with an error that says how to change it. It cannot be
made to listen on another address.

`boss server install --tailnet` makes the page available on the user's tailnet.
It runs `tailscale serve` with the same port, so the address is `https://<the
machine's name on the tailnet>:8420`. It first reads what Tailscale serves, and
refuses when the port is used for something else. It saves the address in
`server.json` in the state folder. `boss server uninstall` removes this entry
and no other.

When the user has another proxy in front of the server, its address goes into
`server.address` in `settings.json`.

**Reason.** Tailscale encrypts the connection and has a certificate that phones
trust. A page needs that for web push, for copying text and for being installed.

The connection through Tailscale can be replaced without a change to the server.
Sarge is meant to take its place. Sarge is also the only way a delegate reaches
Boss (EXT-1). The server still listens on `127.0.0.1` only, and a delegate
request arrives from Sarge on that address with Sarge's assertion (EXT-2).

**Acceptance.**
- With another entry of `tailscale serve` on the machine, installing and
  uninstalling leave it as it was.
- From another device on the network, but not on the tailnet, there is no
  connection.

**Rejected.**
- **A node of Boss's own on the tailnet, with Tailscale's library.** It would
  add a large module and a second sign-in.
- **A Unix socket in place of the port.** Other accounts on the machine could
  not reach it, and neither could a browser on a machine without Tailscale.

## Who can reach it

### SERV-4. Every request is checked before anything reads it

**Requirement.** The server refuses a request, with a reason, in these cases:

| Case | Status |
| --- | --- |
| Its `Host` is not `127.0.0.1:<port>`, `localhost:<port>`, the address on the tailnet, or `server.address` | 421 |
| It has the header `Tailscale-Funnel-Request` | 403 |
| It changes something, and Go's `http.CrossOriginProtection` refuses it | 403 |
| It changes something, and has neither `Sec-Fetch-Site` nor `Origin` | 403 |

The checks apply to every address, including the event stream and those that do
not exist. A request that only reads changes nothing.

After the checks, one function says who is asking. For a request to the page
the answer is the user. For a delegate request it is the named delegate, from
Sarge's assertion (EXT-2), and the checks in the table are replaced by the
assertion checks of EXT-2 for that path alone. The page's checks are not
weakened by the delegate path, and a delegate request that fails its assertion
checks is refused before anything reads it. Every action gets the answer from
there and records it.

The page has a content security policy that allows every kind of content, images
included, from the server only. The policy also stops other pages from showing
it in a frame. Text from an agent, a plan or a command is shown as plain text,
or as Markdown without HTML. Links in it work for `http` and `https` only.

**Reason.** There is no login, so a web page that the user visits must not be
able to act through the browser. Tested with Go 1.26.8:

| A `POST` with | `CrossOriginProtection` |
| --- | --- |
| `Sec-Fetch-Site: cross-site` or `same-site` | refused |
| only an `Origin` of another host | refused |
| neither header | allowed |
| `same-origin`, and a `Host` that is not the server's | allowed |

The last row is a page that has pointed its own name at `127.0.0.1`. To the
browser, that page and the server have the same origin, for reading too, and
only the `Host` shows the difference. `tailscale serve` passes on the `Host`
that the browser sent (read in its source, version 1.106.1).

A browser sends one of the two headers with each change. A program does not, so
the last rule of the first table stops an agent that tries an address with
`curl`. It does not stop one that adds the header, which the overview accepts.
The agents' instructions forbid it (ASST-9).

Other accounts on the same machine can open the port too, and act as the user.
The state folder is closed to them (LOCK-1), and the page is not. This is
accepted for the same reason and until the same time: Boss is meant for a
machine with one user, and Sarge will sign users in. The acceptance does not
extend to the delegate path. A delegate's scopes are narrower than the user's
rights, so a forged assertion would give a local process a recorded identity
that is not its own, and EXT-2 refuses it.

An image in an agent's text could send data to another site through its address,
so the policy covers images.

Tailscale's Funnel would make the page public, and Tailscale marks its requests.

**Acceptance.**
- A test sends each case to every address that the server has, and takes the
  list of addresses from the program.
- A delegate request with a forged assertion is refused on every address, and
  a page request with delegate headers gains no delegate right.
- The page's own requests pass, through `127.0.0.1` and through the address in
  the settings.
- An agent's text with a `<script>` and an image from another site is shown. The
  script does not run, and the browser does not ask for the image.

### SERV-5. An action is done once, and its answer says what happened

**Requirement.** The page creates an ID for each action. A delegate does the
same for each of its operations (EXT-3). The server writes the
action to the record first and then answers (CONV-1, CARD-4, TASK-3). An action
whose ID it knows gets the first answer again, and is not done twice.

An action that belongs to no task and no conversation, such as a setting, a
repository or a priority, has no such record. It sets a value, so the second
time changes nothing. A form is sent with the version of the settings it was
filled from, and is refused when they have changed since.

The answer does not wait for work that takes long, such as creating a workspace
or landing. That work is shown by the state of the task.

A refusal has the JSON form and the codes of the command line (CMD-4). This is
so for each error, including an address that does not exist.

An action is limited to 1 MB. When an action has no answer after 15 seconds, the
page says beside the button that Boss has not answered, and offers *Try again*,
which uses the same ID. The user's text stays in the browser until the server
has answered.

**Reason.** A phone loses its connection often, and the user cannot know whether
the action arrived. With the same ID, trying again is always safe.

**Acceptance.**
- The connection is cut after the server has written a message and before it
  answers. *Try again* leaves one message.
- With no connection, a text that was typed is still there after the page has
  been loaded again.

## Keeping the page current

### SERV-6. The server says what changed, and the page reads it again

**Requirement.** The page has one event stream open. Its events say what has
changed, and not what it is now:

| Event | What the page does |
| --- | --- |
| hello, with the version of the page | Reads everything on the screen again |
| a task, a project's queue, or the settings changed | Reads it again if it is on the screen |
| a conversation's record or a run's output has grown | Reads the new part, from the position it has |

The hello is the first event of each connection. The server adds the connection
to its list before it sends the hello.

This stream is for the page. A delegate polls its own feed with a cursor
(EXT-6), which keeps events that this stream joins or drops.

Events of the same kind for the same thing are joined while the connection is
busy. The page has one read in progress for each thing, and starts another one
when an event arrived in the meantime.

The server sends a line every 20 seconds when there is nothing else. When the
page has received nothing for 45 seconds, it connects again. While it has no
connection, it says so and shows since when.

**Reason.** An event that is lost does no harm, because the next hello makes the
page read everything again. In one tool, the events had the content, and a page
that missed the last one showed a finished answer as still working.

Adding the connection first closes a gap. In the same tool, a change between the
first event and the addition reached nobody.

**Acceptance.**
- A test cuts the stream at each point of a conversation. Once it is connected
  again, the page has the same content as a page that was never cut off.
- A page that reads slowly does not slow down another one, and the server's
  memory for it does not grow.

**Rejected.** A WebSocket. The page sends its actions as requests, whose answers
it needs, and the browser connects an event stream again by itself.

### SERV-7. The server finds changes by looking

**Requirement.** The server looks for changes that it did not make itself:

| What | How often |
| --- | --- |
| The size of the records of running agents (AGENT-2) and of runs (TASK-7) | 10 times a second |
| The files that git changes with a commit, in the worktrees of open tasks, and the plans of open tasks: only whether they have changed | every 10 seconds |
| The two files with the settings (SET-1): whether they have changed | every 10 seconds |
| The complete state of the task that a page shows, with uncommitted files | every 10 seconds |
| The complete state of every open task | every minute with a page open, and every 5 minutes without one |
| The plan repositories, with a fetch | when a page shows the project, and every 5 minutes while it does |
| Pull requests | as TASK-10 says |

When one of these has changed, the server works out the task's state again
(TASK-2) and sends the event. After an action or an event of its own, it does
that at once.

At most four git commands run at once for this. The fetches are not repeated
within a minute.

**Reason.** Looking cannot miss a change, and needs no module (BLD-3).

The intervals follow from what a look costs. In a scratch clone with 683 files
and 50 worktrees:

| Look | Time |
| --- | --- |
| The size of 100 files | 0.13 milliseconds |
| Three files of git's in each of the 50 worktrees | 0.3 milliseconds |
| `git status` and `git for-each-ref` in each of the 50 worktrees | 4.8 seconds of processor time, or 1.2 seconds with four at once |

The last one every 10 seconds would use half a processor all the time. The
files in the second row changed with a commit, and did not change with an
uncommitted file. So the page can show an uncommitted file up to a minute late,
except for the task that the user looks at.

**Acceptance.**
- With ten agents that write, the text is on the page within half a second.
- A step that is closed in a terminal is on an open page within 15 seconds.
- With no page open, no agent and ten open tasks, the server and its git
  commands use less than one percent of one processor.
- A plan that was pushed from another machine is in the queue within 5 minutes,
  and at once when the project is opened again after a minute.

**Rejected.** Notifications from the file system. They can be lost when there
are many, they do not work for a folder that does not exist yet, and the server
would still have to look from time to time.

### SERV-8. The program builds the page from its sources

**Requirement.** The page's sources in `web/` are embedded in the binary,
together with the files of the packages that they import. When the server
starts, it writes them to a temporary folder, builds the page with esbuild's Go
library, keeps the result in memory, and deletes the folder. Neither `go
install` nor the server needs Node, and the built page is not in the repository.

The package files are committed in `web/deps/node_modules/`. `make vendor`
copies the files that a build from the installed packages reads, and each
package's `package.json`. A test does the same and fails when the result differs
from what is committed. Another one builds the page as the server does, and
fails on a warning.

Node is needed for work on the page: to install packages, to check types, and
for a server that shows a change at once. esbuild does not check types. Where
Node is missing, the tests that need it are skipped and say so, and GitHub
Actions always runs them.

The built files have a hash in their names, and the browser keeps them. The
first document, the service worker and the manifest (SET-6) have fixed names,
and are asked for each time. The version of the page is a hash of all its files.

When the hello has another version than the page, the page loads itself again as
soon as no text is being typed and no action waits for its answer. Until then,
it says that Boss was updated. Each action has the version of its page, and the
server refuses one from another version. The page then keeps the user's text
(SERV-5) and loads itself again.

The types that the page and the server share are generated from the Go types by
a test, which also fails when they are out of date.

**Reason.** `go install` has to build Boss with no other tool (BLD-1), and an
embedded page always fits its server. A page from before an update could send
what the new server does not understand.

Eyeball builds its page in this way. It was tested with the approved mockup of
Boss's page and esbuild 0.28.2. The page read 26 files of six packages, 751 KB
in all. A build from a copy of only these files had the same output as one from
the installed packages, and took 0.04 seconds.

The cost is esbuild as a module, and package files in the repository. The small
Go program of the test was 12 MB, most of it esbuild.

**Acceptance.**
- A build with `go install` and without Node has the page.
- The server is replaced while a text is being typed. The page loads again when
  the text is sent, the text is still there, and sending it works.

**Rejected.** Committing the built page. Each change to the page would then be
in the commit twice, once as minified text that nobody can review.

## Starting and stopping

### SERV-9. A server can stop at any moment

**Requirement.** Agents, runs and landings have processes of their own (AGENT-2,
TASK-7, TASK-10) and go on when the server stops. On SIGTERM or SIGINT, the
server accepts no more connections, ends the event streams, and finishes the
actions in progress for up to 5 seconds. It cancels work of its own:

| Work | What the next server finds, and does |
| --- | --- |
| Creating a task's workspace | The core removes what was made (WORK-3), or after a kill the next creation does (LOCK-7). The task has no workspace, and Boss creates it again. |
| A sync, or saving an assistant's changes | The branches are as they were, or the core's record says what was finished (LOCK-7). Boss does it again before the next turn. |
| Removing the workspace of a task that ended | Boss continues the removal (LOCK-7). |
| Cloning a repository that the user added | The entry stays without a clone, and the page offers *Try again*. |

At its start, the server:

1. takes the lock, builds the page (SERV-8) and opens its port. The page and the
   event stream work from here on and say that Boss is starting. Every action is
   refused.
2. finds the agents, runs and landings that are working (AGENT-3, TASK-7)
3. works out the state of each open task (TASK-2)
4. accepts actions, and starts what has to be started.

A task whose record cannot be read is shown with the error, and the others work.

The server writes a log to `server.log` in the state folder: each start and
stop, each action with its ID and its result, each delegate operation with the
delegate, its origin and its result, each agent and run that it starts,
and each error. It has no text of messages, no context from a delegate, no
credential and no output. At 10 MB, the log is
renamed to `server.log.1`, which replaces the one before.

**Reason.** A server that starts work before it knows what is running could
start a second agent for a task.

The event streams have to be ended first. They never finish by themselves, so
the server would wait for the whole 5 seconds with any page open.

**Acceptance.**
- With a page open and an agent working, the server ends within one second of
  SIGTERM.
- The server is stopped, and in another test killed, during a landing's gate and
  during its push. The landing ends as if the server had not stopped, and the
  next server shows its result.
- The server is killed while it creates a workspace. The next one creates it,
  and there is one workspace.
- With 50 open tasks, a restarted server accepts actions within 5 seconds.
- With one damaged task record, the other tasks can be used.
- A word from a message is not in the log.

# Settings and notifications

This document says where the settings are stored, what each one is, when a
change applies, and how Boss tells the user that something waits.
[runner-overview.md](runner-overview.md) says which settings exist at all and
why. The settings of a repository are in [repositories.md](repositories.md).

## Settings

### SET-1. The settings are in the two files that the core has

**Requirement.** The settings for all projects are in `settings.json` (WORK-1).
A project's code repositories are in `repositories.json`, in the `plans` object
of the repository that holds the project (HOME-1), under `project_code`. It maps
a project's name to a list of names of repositories.

The page and an editor can both change the files, under the rules of LOCK-2. The
server reads them again when they have changed (SERV-7). The page writes only
what the user changed, and keeps every other key and its value.

A key that is missing has its default. The page shows the default beside each
field. A field that is set back to *Default* has no key.

A file with an unknown key, or with a value that is not allowed, is an error
that names it. The page shows the error. Until it is fixed, the server uses the
settings it read last, starts no new task, and refuses to save. A server that
starts with such a file starts no agent. The commands of the core check their
own keys and the names of the others. A wrong value under `models`, `limits`,
`runs`, `notify`, `delegate` or `model_use` does not stop them.

**Reason.** The files hold only what the user chose, so the user can copy them
to another machine (REPO-1). A default that is not in the file can change with a
new version of Boss, and a user who never chose a value gets the new one.

**Acceptance.**
- The user edits the limit on agents in the file, and the page shows the new
  number within 15 seconds.
- Saving one field leaves the values of all other keys as they were.
- With a wrong number in `limits`, `boss workspace create` works.
- A file with `agent` in place of `agents` is refused, and the error names both.

**Rejected.** A file for the runner alone. The page would show two files as one,
and the workspace folder and the branch prefix belong to both parts.

### SET-2. Each setting has a default and a time from which it applies

**Requirement.** These keys are in `settings.json`, beside those of WORK-1:

| Key | Default | Applies to |
| --- | --- | --- |
| `models.draft` | `opus`, `high` | new tasks |
| `models.build` | `sonnet`, `medium` | new tasks |
| `models.steps` | the same as `build` | new tasks |
| `models.review` | `opus`, `high` | the next review by a review agent |
| `models.boss` | `sonnet`, `low` | the next message |
| `models.assistants` | `sonnet`, `medium` | the next message |
| `limits.agents` | 3 | all tasks, at once |
| `limits.draft_cost`, `limits.build_cost` | 15 and 10, in dollars | new tasks |
| `limits.context` | 80 percent (CONV-6) | all conversations, at once |
| `runs.commits` | `agent` | the next run |
| `runs.attempts`, `runs.operations`, `runs.silence` | Ratchet's (Ratchet's DIS-4) | the next run |
| `notify` | all of `asks`, `failure`, `limit`, `files` and `pull-request` | all tasks, at once |
| `workspaces`, `branch_prefix` | those of WORK-1 | new workspaces |
| `server.port` | 8420 | the next start of the server. `boss server install --tailnet` also changes the entry of Tailscale (SERV-3) |
| `server.address` | none | at once |
| `delegate.<name>.enabled`, `delegate.<name>.projects`, `delegate.<name>.relay`, `delegate.<name>.notify`, `delegate.<name>.proposal_budget`, `delegate.<name>.steer_budget` | those of EXT-5 | at once |
| `model_use.class.<role>`, `model_use.fallback.<role>` | those of MODEL-5 | the next turn or run of that role |
| `model_use.local_slots` | 1 | at once, for work that has not started |
| `model_use.assistant_starvation` | 30 minutes | at once |
| `model_use.escalation.attempts`, `model_use.escalation.budget` | those of MODEL-6 | the next escalation |
| `model_use.allowance.window`, `model_use.allowance.reset` | none, reported by the backend when it reports them (MODEL-4) | at once |
| `model_use.paid_cap` | none. No paid hosted work starts while it is not set | at once |
| `model_use.candidates` | none. Candidate hosted models with entered prices and their dates (MODEL-8) | at once |

`limits.agents`, `runs.attempts` and `runs.operations` are whole numbers of 1 or
more. The cost limits are more than 0. The context is from 20 to 95.
`runs.silence` is a text such as `15m`, as in Ratchet's file.

An entry under `models` has a `model` and an `effort`. The default model is a
short name such as `opus`, for which Boss takes the full name from Claude Code's
list (AGENT-13). The page offers it as *Default*, with the name that it has now,
and then each model by its full name. The user's choice of a full name is
written to the file, also when it is the same as the default at that moment.
When Claude Code has never returned a list, Boss passes the short name.

The record of a task has the full names from its start (TASK-1), for its own
agent and for the steps.

For the agents of the runner, the page offers only models that Claude Code can
use in `auto` (AGENT-7), which its list says for each. For the steps it offers
all of them. It offers only the effort levels of the chosen model. A combination
in the file that is not in the list is an error of that agent's turn and not of
the file, because the list can change.

`models.steps` can also have `"executor": "local"`, with a `model` and the URL
of a `host` (Ratchet's RUN-1). The steps of a build are then worked by a model
on the user's own machine. The build agent and the review agent still use Claude
Code.

When the user chooses another model for a build at its start, the steps use it
too, unless `models.steps` is set. The form for the start shows what the steps
will use.

A run that is working keeps its settings. A new `limits.context` applies from
the next request of each agent.

**Reason.** The defaults for models are short names because full names get old.
Claude Code 2.1.357 listed `opus` as `claude-opus-5-6` and `sonnet` as
`claude-sonnet-5-6`, without a call to a model. The same list said that Haiku
4.5 has no `auto` and no effort levels, and that Opus 4.6 has no `xhigh`. A
model that the user chose does not change by itself, because AGENT-13 promises
the model that the page shows.

The numbers and the choice of models are judgments. A plan and a review need
more thought than a step whose files and gate are given.

**Acceptance.**
- With no `models` in the file, and a Claude Code whose `opus` has a new full
  name, the next draft uses the new one. A draft that is open keeps the old one.
- With a full name in the file, it does not change.
- A model without `auto` can be chosen for the steps, and not for the build
  agent.
- A test changes each setting while a task of each kind works, and checks the
  third column.

### SET-3. A project is a folder with plans, and a list of code repositories

**Requirement.** Boss's page lists every project that has been pushed (HOME-6),
and every one in `project_code`. Creating a project on the page adds it to
`project_code`. A project that a delegate proposed is added in the same way
when the user answers its `create-project` card (EXT-3). The card can name
only repositories that Boss already knows. Its folder is made with the first plan or the first idea.

A project that has no code repositories in the list says so on its page, and
offers to choose them. Until then it has no assistant, and a draft has to be
given its repositories (TASK-3). The same is true when a repository in its list
is no longer in Boss. For a project whose plans are beside its code, that
repository is always one of its code repositories.

The page can remove a project from Boss. This removes its entries in
`project_code` and `project_branches` and its assistant's workspace (ASST-1). It
is refused while the project has an open task. The folder with the plans stays
in the repository, and the page then lists the project as one that is not set
up.

A change of the code repositories applies to new drafts, and to the assistant
from its next turn. Boss ends the assistant's idle process first, because the
folders that it may not edit are given when a process starts (AGENT-8).

**Reason.** The folders say which projects there are, for the core too. A
second list could differ from them.

**Acceptance.**
- A project that was pushed from another machine is on the page, and a draft can
  be started after its repositories were chosen.
- Removing a project deletes no file in the plan repository.

### SET-4. A form is saved as a whole, or not at all

**Requirement.** A form is saved with a button, which is there only while
something has changed. Every field is checked by the server with the rules for
the file. When one is refused, nothing is saved, and the page says what is wrong
beside the field.

The save has the version of the settings that the form was filled from (SERV-5).
When the file has changed since, the page shows the new values and keeps the
fields that the user changed.

Before the save, the page says what the change applies to, from the third column
of SET-2.

**Acceptance.**
- Two devices change different fields of one form. The second one is told, saves
  again, and both changes are in the file.

## Notifications

### SET-5. A notification says that a card has appeared

**Requirement.** Boss sends one notification for a card, by its kind:

| The user's choice | Kinds of card (CARD-3) |
| --- | --- |
| An agent asks or answers | `question`, `start-tasks`, `ack`, `approval`, `blocked` and `reply` |
| A task fails | `failure` |
| A task reaches its cost limit | `limit` |
| A task would lose files when it ends | `files` |
| A pull request needs the user | `pull-request`, and once for each pull request that is ready to merge |

`plan-review` and `code-review` have none, because Eyeball sends its own. An
assistant's answer without a card has none either.

The notification has the name of the task and of the project, and the card's
request in a few words. A tap opens the conversation at the card (SCR-2), in a
window of Boss that is open or in a new one. It opens that card, at its
current version, and not Home. No answer is given from the notification
itself. Some browsers and installed web apps ignore notification action
buttons, and an answer has to apply to what the card showed in any case
(CARD-4), so the tap is a deep link to the decision and never the decision. When the card is gone by then, the
page shows what the task does now.

Boss sends it 2 seconds after the card has appeared (CARD-6). When the user is
looking at the conversation, Boss waits until 2 minutes have passed since the
user last did something there. A card that is gone by then sends nothing.

The user is looking at a conversation when a window that shows it is visible,
and the user has touched it, scrolled or typed in it during the last 2 minutes.
The page tells the server when this begins and ends, and at most every 20
seconds that it goes on. The server keeps it in memory, and forgets it when the
page's event stream ends.

The sign-in and the usage limit of Claude Code (AGENT-12) are causes outside of
a task, and other tasks will fail for the same one. The first failure sends a
notification that has the cause and, when it is known, the time at which the
limit ends. The others send none until an agent has worked again.

The record of a task says for its card, and for each pull request, whether a
notification was sent (TASK-1). For the two causes above, `devices.json` says it
(SET-6).

A delegate presentation affects this as EXT-6 says. Under the default, web push
is unchanged and the user may be told by both. Under `instead`, a presentation
recorded before the notification is sent suppresses it, and a card with no
presentation recorded within 15 minutes is notified as above. The record says
which of these happened, so that duplicate telling can be measured (EXT-10).

**Reason.** A pull request that is ready to merge has no card, because nothing
waits in Boss. The user still has to merge it, and Boss is the first to know
that it was opened.

A visible window alone does not mean that the user is there. A screen on a desk
can show a conversation for hours. The 2 minutes are a judgment.

When the usage limit is reached, each task that works fails within minutes.

**Acceptance.**
- A test makes a card of each kind, and checks that it sends one notification or
  none, as the table says.
- The user sends a message and leaves the desk with the window open. The answer
  comes after 90 seconds, and the notification 2 minutes after the user's last
  action.
- Four tasks fail because of the usage limit, and one notification is sent, also
  when the server is restarted in between.
- A card that was answered on the computer is tapped on the phone. The page
  shows the task and no error.
- With a delegate set to `instead`, a presented card sends no notification and
  an unpresented one sends one after 15 minutes.

### SET-6. Notifications are sent by web push, to each device that allows them

**Requirement.** *Allow notifications* on the page asks the browser for
permission, and gives the server the device's address at its push service. The
page lists the devices, each with its browser, the time of the last notification
that was accepted, and its last error. Each can be tested with *Send a test*,
and removed.

The page says what is missing when a device cannot have notifications: an HTTPS
address (SERV-3), a permission that the user has refused, or, on an iPhone, that
the page has to be added to the home screen and opened from there. The page has
a web app manifest for that, and a service worker that shows notifications and
opens them. The worker stores nothing.

Boss makes a key pair at the first use. The keys and the devices are in
`devices.json` in the state folder, with mode 0600. The contact that a push
service requires is the public address of Boss's repository. It is the same for
every user of Boss.

A push service gets the notification encrypted, and keeps it for up to 24 hours
for a device that is off. A newer notification of the same task replaces an
older one, and makes a sound again.

When the service answers that the device is gone (404 or 410), Boss sends
nothing more to it, and the page says so. After another error, Boss tries again
after 1 minute and after 5 minutes, when the card is still there. Then it stops,
and the page shows the error. An address that does not begin with `https://` is
refused.

**Reason.** Web push needs no other program and no account. Eyeball sends its
notifications in the same way, so both work after the same steps on a phone.

The service is run by the maker of the browser. It learns when a notification is
sent and to which device, and cannot read it.

Boss uses `github.com/SherClockHolmes/webpush-go` for the encryption, as Eyeball
does. The standard library has the parts for it, and a mistake in putting them
together would be hard to see.

**Acceptance.**
- A test acts as the push service, decrypts a notification, and finds the task's
  name in it. The request itself has neither the task's name nor the user's.
- After a 410, the device is shown as gone, and no other request is sent to it.
- Without HTTPS, the page says what is missing, and has no button.

**Rejected.** A command that the user configures. It would work with any
service, but the user would first have to set one up, and its text would pass
through that service in the clear.

### SET-7. The delegate settings show activity, gates and measures

**Requirement.** The settings page has a part for each delegate: whether it is
enabled, its projects and wake policies, the card kinds it may carry answers
for, its notification setting and budgets (EXT-5), its recent activity and
refusals (EXT-4), the gate for the next policy with the counts behind it, and
the measures of EXT-10 for the current phase and the baseline.

Only the user changes these settings. Raising a policy past a gate that is not
met asks for a confirmation and records the override (EXT-11). Disabling a
delegate takes effect at once. The page also holds the weekly worth-it rating
and the period notes of EXT-11, and a way to export and delete the evaluation
record (EXT-9).

**Reason.** A delegate acts while the user is elsewhere, so its settings, its
activity and the evidence for expanding it belong in one place that the user
can check. A gate shown without its counts would ask for trust in a rate that
may rest on four proposals.

**Acceptance.**
- With a delegate at `report` and three presentations, the gate for `propose`
  shows the counts and says that it is not yet decidable.
- Disabling a delegate in the page refuses its next request.
- A rating and a period note entered in the page appear in the evaluation
  summary beside the period they belong to.

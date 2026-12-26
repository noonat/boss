# Open questions

This file lists the questions about Boss that are not decided yet. Once a
question is decided, the decision is written into the document it affects, and
the question is removed from this file.

## How the runner's notifications are sent

**Why it matters.** The runner notifies the user when a task needs them or
fails, and the user may be away from the desk. The notification has to reach a
locked phone.

**Options.**
1. Boss runs a command that the user configured. It works with any service, and
   the user has to set one up.
2. Boss sends web push from its own page, as Eyeball does. It needs no other
   service, but the page has to be installed on the phone and served with a
   certificate that the phone trusts.

The approved mockups show a button that turns on notifications for the device,
which is option 2.

**What would settle it.** Whether the user installs the page on the phone. On an
iPhone, web push works only for a page that was added to the home screen.

## An assistant for a project whose plans are beside its code

**Why it matters.** An assistant pushes `TODO.md` and its notes without an
approval. In a plan repository, that is allowed. When plans are kept beside the
code, every change to that repository needs an approval to land, and so would
each edit of the assistant's notes. The same is true for a priority that the
user changes on the project's page.

**Options.**
1. Such a project has no assistant.
2. Its assistant keeps `TODO.md` and its notes on the machine.
3. Changes to the plan folder alone are pushed without an approval.

**What would settle it.** Whether a project that will use the runner keeps its
plans beside its code.

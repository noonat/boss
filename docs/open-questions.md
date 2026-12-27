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

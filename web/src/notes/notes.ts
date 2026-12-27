export interface Note {
  readonly name: string;
  readonly title: string;
  /** What the mockup shows. */
  readonly about: string;
  readonly tryIt?: string;
  readonly decide?: string;
}

export interface NoteGroup {
  readonly title: string;
  readonly notes: readonly Note[];
}

export interface Change {
  /** What the feedback was about. */
  readonly on: string;
  readonly did: readonly string[];
}

/** What round eight added. */
export const latest: readonly Change[] = [
  {
    on: "The parts that had no mockup",
    did: [
      "Every part in the table of docs/screens.md has a mockup now. They are in the first four groups on this page, and each is made from parts that the other screens have.",
      "Some screens that were already there have something new. A waiting message has Change and Remove. A model picker offers the default with its current name, and the step agents have a choice of executor. The form for a build says what works the steps. The settings of a project end with a button that removes it. The details of a task's message box have Stop the task, and the model pickers offer only the models that the agent can use.",
      "Of the new parts, only the card for the cost limit and the card that changed have the attention color. A lost connection, a paused task, and an error in a file do not, because the documents keep the color for what waits for the user.",
    ],
  },
];

/** What round seven changed, by request. */
export const changes: readonly Change[] = [
  {
    on: "The text",
    did: [
      "All labels, hints, statuses, buttons, and errors were reviewed, together with everything that the agents and the assistants say. Hints are complete sentences that name their subject, so each one can be understood without the rest of the screen. A label is the usual term for its setting, such as Description or Target branch.",
      "Every form of the settings starts with a line that says where its values apply, such as \"Applies to: all projects\".",
      "Where there is little space, the text has one of three forms. Facts are labeled values, such as \"Branch: sam/berth-list\". A status in a list is a short standard phrase, such as \"Waiting for a slot\". Everything else is a full sentence with a line of its own.",
      "The capacity below the limit on working agents is called a slot in every text and in the code of the mockups.",
    ],
  },
  {
    on: "Resizable columns",
    did: [
      "Both edges between the columns can be dragged on wide screens. The line looks the same as before until the mouse is over it. The hit area is 14 px wide, and most of it is to the right of the line, so the scrollbar of the plan can still be used.",
      "The list on the left can be 192 to 400 px wide, the plan 336 to 720 px, and the tasks on Home 480 to 960 px. The conversation always keeps at least 448 px. In a narrower window, the plan becomes smaller first and the list second. The saved widths stay the same, so they return when the window is wide again.",
      "Each edge can be selected with Tab. The arrow keys move it by 16 px, or by 64 px with Shift. Home and End move it to its limits, and a double click resets it. The widths are stored in the browser and apply to all pages.",
      "Home has a width of its own. Its rows hold a graph and a sentence side by side, and at the usual width of the plan they would be stacked.",
    ],
  },
  {
    on: "The attention color",
    did: [
      "The middle strength of violet is used in dark mode, and the strength close to the graph colors is used in light mode. The control for the strength is gone.",
      "In light mode, the blue focus ring was almost the same color as the new violet for readers who cannot see green. The ring is now more cyan (#0084a8 instead of #0f72bb). The violet was not changed.",
    ],
  },
  {
    on: "What a plan will need from the user",
    did: [
      "The empty outline in front of \"You will confirm\" is gone, because it looked like a missing character. The words are now bold and use the color of a title, so the steps that will need the user can be found while scanning a plan. The review before landing and the open questions of a draft use the same form.",
      "Two marks were compared in the plan at full size. A gray block has the same shape as the violet one, so readers who see no color could not tell what is needed later from what is needed now. A person icon would be the only pictogram in the design, and it did not add anything to the words.",
    ],
  },
  {
    on: "Commits that exist nowhere else",
    did: [
      "Boss can now delete commits that were never pushed. Before a repository or a task is removed, Boss lists these commits with their subjects, grouped by branch or by repository, and says that they cannot be recovered. The button repeats how many commits it deletes, and the filled button keeps everything.",
      "When a task is removed, keeping the commits is the default. Boss then keeps them on a branch in the clone of each repository. Files that were never committed cannot be kept in this way, so Boss lists them and says that they are lost.",
    ],
  },
  {
    on: "The name of a task",
    did: [
      "The draft agent names a task. Until then, the first words of the description are the name, and the head of the task says that this name is provisional. The workspace keeps the name that it was created with, because its folder and its branches already use it.",
      "An idea stays in TODO.md while its plan is being drafted. It is removed when the plan is pushed.",
    ],
  },
  {
    on: "Repositories without an SSH key",
    did: [
      "The form suggests the HTTPS address of a repository. Git can then use the gh sign-in, which Boss needs for pull requests anyway, so the machine does not need an SSH key.",
      "The page for a failed clone depends on the kind of address. Over HTTPS, it shows the two commands that sign in to GitHub. Over SSH, it offers a change to the HTTPS address first, and then the steps for adding the key.",
    ],
  },
];

/** What round six did, which is still open for feedback. */
export const earlier: readonly Change[] = [
  {
    on: "Navigation",
    did: [
      "The list on the left leads to every page. Its first two rows lead to all tasks, to Start a task, and to Settings. The four projects are below the tasks. On a phone, the button at the top right opens the same list, so the screen did not need another row.",
      "Home has no list on the left. Its title row has Settings and Start a task, and the projects are listed below the tasks.",
    ],
  },
  {
    on: "Projects",
    did: [
      "A project has the same three columns as a task. The middle column has its tasks and its queue, and the conversation with its assistant is on the right.",
      "Plans and ideas are two lists. A plan has a priority, a state, and a solid line above it. An idea is a line of TODO.md in light type with a dashed line above it. The word Build or Draft at the right says what happens when the row is pressed.",
      "A separate page for the queue was rejected. Most visits to a project are about what to start next, and the queue has to be visible beside the tasks that it depends on.",
    ],
  },
  {
    on: "Starting a task",
    did: [
      "The form for a new task is in the place where the conversation will be, and the plan is in its usual place. After the start, the same screen shows the task. On a phone, the form fills the screen, and the button stays at the bottom with the model, the effort, and the cost limit.",
      "Starting a plan from the queue takes two presses. The first opens the form with everything filled in, and the second starts the task.",
      "A sheet over the page was rejected. It would cover the queue that the task comes from, it would need its own scroll area, and a phone's keyboard would leave little of it visible.",
    ],
  },
  {
    on: "Settings",
    did: [
      "Settings, repositories, and projects are one list. A project shows the general settings that it inherits, and each of them links to the page where it can be changed.",
      "Changes are saved with a button, because a half-typed limit would otherwise take effect. The bar with Save appears with the first change and says which tasks the change applies to. The page keeps changes that are not saved, and the list marks them.",
      "An error is a full block with a cross, bold words, and a thick edge around the field. It has no color, because the only color means that a task is waiting for the user.",
      "The word Default stands beside a label while the field has its default value. After a change, the default value itself is shown there. The documents define the defaults for runs and for landing. The defaults for the models, the effort, the cost limits, the number of agents, the 80%, and the workspace folder are proposals.",
    ],
  },
  {
    on: "The first use",
    did: ["Home lists the four things that are missing, in the place of the tasks. Each row leads to the page that is also used later. A wizard was rejected, because it would be a second way to do the same four things, and it would need its own handling of a failed clone."],
  },
];

export const groups: readonly NoteGroup[] = [
  {
    title: "New: a task",
    notes: [
      {
        name: "TallyTask--ChangingMessage",
        title: "Task, changing a waiting message",
        about: "The message that waits for step 4 is open as a text field. The agent does not get it until you save or cancel. A waiting message has Change and Remove beside the button that stops the step.",
        tryIt: "Change the text and save it, or press Cancel. Then remove the message.",
      },
      {
        name: "TallyTask--Stopping",
        title: "Task, stopping it",
        about: "Stop the task is in the details of the message box. A laptop has it at the end of the line below the box, and a phone has it in the panel that the context button opens. It is there while the task works, is queued or waits.",
        tryIt: "Press Stop the task, and then Continue.",
        decide: "Whether this is the right place for the button.",
      },
      {
        name: "TallyTask--Paused",
        title: "Task, paused",
        about: "The user stopped this task during step 4. A stop has no card and no attention color, because nothing has to be asked. Continue is above the message box, and a message continues the task too.",
        tryIt: "Press Continue, or write a message.",
      },
      {
        name: "TallyTask--Ended",
        title: "Task, ended",
        about: "This task has landed, and its last step is closed. The conversation can be read, and there is no message box. The end of the conversation says why, and what the task cost.",
      },
      {
        name: "TallyTask--CostLimit",
        title: "Task, at its cost limit",
        about: "The first attempt at step 4 took the task over its limit, so Boss started nothing else. The card has the cost, the limit, and what was going to start. The field has the cost plus the default limit of a build.",
        tryIt: "Enter an amount below the cost, and then raise the limit.",
      },
      {
        name: "TallyTask--CardChanged",
        title: "Task, a card that changed",
        about: "The user wrote an answer while the gates ran again after a new commit. Boss did not use the answer. The new card says so, and the text that was written is still in its field.",
        tryIt: "Change the text and send it, or clear it and confirm.",
      },
      {
        name: "TallyTask--Refused",
        title: "Task, a refused message",
        about: "/clear is a command that Boss does not send. The reason is above the message box, and the text stays in the box.",
        tryIt: "Send /model opus, then /compact, and then a path such as /etc/hosts.",
      },
    ],
  },
  {
    title: "New: a project",
    notes: [
      {
        name: "TallyProject--BesideCode",
        title: "Project, plans beside its code",
        about: "The plans of dock-sensors are in the same repository as its code, so the project has no assistant. The page says so, and the priorities can be read and not changed. Plans and ideas can be drafted and built as in any project.",
        tryIt: "Open a plan, or an idea.",
      },
      {
        name: "TallyProject--NotSetUp",
        title: "Project, not set up",
        about: "boat-yard was pushed from another machine, so Boss does not know which code it changes. The fields for the code repositories are where the conversation will be. Until they are saved, the project has no assistant.",
        tryIt: "Press Save the repositories without a choice. Then choose one and save.",
      },
      {
        name: "TallyProject--Changes",
        title: "Project, what an assistant changed",
        about: "After a turn, Boss saves the files that an assistant may change, and puts back every other change. The conversation shows both, with the diff. The diff of a file that was put back is open.",
        tryIt: "Open the diff of a saved file.",
      },
    ],
  },
  {
    title: "New: settings and starting",
    notes: [
      {
        name: "TallySettings--NamedModel",
        title: "Settings, a model by its full name",
        about: "Each model picker offers the default as a choice of its own, with the name that the default has now. The draft agent here has opus-5-5 chosen by name, so it keeps that model when the default changes. The review agent uses the default, which has the same name today.",
        tryIt: "Choose Default for the draft agent. The bar appears, because this is a change. Then choose haiku-4-5 for the step agents. It has no effort levels, and only the steps can use it.",
      },
      {
        name: "TallySettings--LocalSteps",
        title: "Settings, local step agents",
        about: "The step agents have a choice of executor. A local model has a name and the address of its host, and no effort level.",
        tryIt: "Choose Claude Code, then A local model again. Press Save with an empty field.",
      },
      {
        name: "TallyStart--Steps",
        title: "Start, a build with local step agents",
        about: "The form for a build says what works the steps. Here it is the local model of the settings, whatever model is chosen below for the build agent. TallyStart--Build shows the usual case, in which the steps follow the choice below.",
      },
      {
        name: "TallySettings--Devices",
        title: "Settings, devices",
        about: "The page lists each device that gets notifications, with the last one that was accepted and its last error. A device that the push service no longer knows can only be removed.",
        tryIt: "Scroll to Devices. Send a test, and remove a device.",
      },
      {
        name: "TallySettings--NoNotifications",
        title: "Settings, notifications on an iPhone",
        about: "Safari on an iPhone can get notifications only when the page is on the home screen. The page says so in the place of the button. It has no attention color. TallySettings--NoHttps and TallySettings--RefusedNotifications show the other two reasons.",
        tryIt: "Scroll to This device.",
      },
      {
        name: "TallySettings--NoHttps",
        title: "Settings, notifications without HTTPS",
        about: "Without an HTTPS address, no browser can get notifications. The page names the command that makes one, and has no button.",
        tryIt: "Scroll to This device.",
      },
      {
        name: "TallySettings--RefusedNotifications",
        title: "Settings, notifications refused",
        about: "A browser does not ask again after a refusal, so the page has no button. It says where to change the permission.",
        tryIt: "Scroll to This device.",
      },
      {
        name: "TallySettings--RemovingProject",
        title: "Settings, removing a project",
        about: "The question says what Boss removes and what stays. The button is at the end of the settings of a project.",
        tryIt: "Press Remove nursery-stock. The project is then listed as one that is not set up.",
      },
      {
        name: "TallySettings--CannotRemoveProject",
        title: "Settings, a project with open tasks",
        about: "A project with an open task is not removed. The page lists these tasks.",
      },
      {
        name: "TallySettings--FileError",
        title: "Settings, a file with an error",
        about: "settings.json has a key that Boss does not know. The error is in the place of every form that is filled from this file. The list beside it shows what Boss read last.",
      },
    ],
  },
  {
    title: "New: the connection and errors",
    notes: [
      {
        name: "TallyTask--Offline",
        title: "No connection",
        about: "The line at the top says that there is no connection, and since when. It has no attention color. It stays at the top of a phone while the page scrolls. The buttons of this mockup still act. On the real page they would get no answer, and would offer Try again as in the mockup of a message with no answer.",
      },
      {
        name: "TallyHome--Starting",
        title: "Boss is starting",
        about: "The page and its updates work already, and every action is refused until Boss has found what is running. The mockup does not show the refusal.",
      },
      {
        name: "TallyTask--Updated",
        title: "Boss was updated",
        about: "The page loads itself again as soon as no text is being typed and no action waits. Until then, the line at the top says that Boss was updated.",
      },
      {
        name: "TallyTask--NoAnswer",
        title: "No answer to a card",
        about: "The answer to a question was sent, and Boss has not said that it has it. Try again is beside the button, and it cannot send the answer twice.",
        tryIt: "Scroll to the end of the card, and press Try again.",
      },
      {
        name: "TallyTask--NotSent",
        title: "No answer to a message",
        about: "The same for a message. The text stays in the box until Boss has answered.",
        tryIt: "Press Try again.",
      },
      {
        name: "TallyHome--Unreadable",
        title: "Home, a record that can't be read",
        about: "Boss cannot read the record of one task. Its ID and the error are below the tasks that work, and the other tasks are not affected. A laptop also has it in the list on the left of each task.",
        tryIt: "On a phone, scroll to Can't be read.",
      },
    ],
  },
  {
    title: "A task",
    notes: [
      {
        name: "TallyTask--Working",
        title: "Task, working",
        about:
          "A build is 23 minutes into step 4 of 7. The tasks are on the left, the plan is in the middle, and the conversation is on the right. The plan shows the finished steps, the open step with its graph, its last actions, and its todos, and then the next steps.",
        tryIt:
          "Drag the two edges between the columns, and double-click an edge to reset it. Point at the graph and at the actions below it. After 15 seconds, the task Pot labels asks a question and moves up in the list without taking the focus. Then send a message, which waits because a run takes no messages, and change or remove it, or press the button that stops step 4 to deliver it.",
      },
      {
        name: "TallyTask--Question",
        title: "Task, waiting for an answer",
        about:
          "Step 4 met a case that the plan does not cover, so it stopped. The question is a card in the conversation. The graph ends in a block of the attention color at 14:19, and the row on the left has the same color at its edge.",
        tryIt: "Choose an answer or write one. The answer stays in the conversation, and the step continues.",
      },
      {
        name: "TallyTask--PlanOpen",
        title: "Plan open on a phone",
        about:
          "This mockup is for a phone. The plan covers the conversation and leaves the message box visible, so a half-written message stays in sight. On a laptop, both are always visible.",
        tryIt: "Press Close and then Plan. Both keep their scroll position.",
      },
      {
        name: "TallyTask--Reading",
        title: "Reading on a phone",
        about:
          "This mockup is for a phone. The conversation is scrolled back to 13:27, in the middle of an answer. It has 739 of 844 px, or 555 of 660 px with Safari's bars. New messages do not move the text while the end of the conversation is out of view.",
        tryIt: "Scroll in both directions. The line at the top has a fixed height, so the text does not jump.",
      },
      {
        name: "TallyTask--Typing",
        title: "Writing on a phone",
        about:
          "This mockup is for a phone. The gray area stands for the keyboard, which takes 336 px. The conversation keeps 337 of 844 px, or 153 of 660 px, which is six lines of text. The message has three lines here. This was not tried on a real phone.",
        tryIt: "Write more lines. The box grows and does not scroll inside.",
      },
      {
        name: "TallyTask--LiveWork",
        title: "Task, step details open",
        about:
          "This is the same step with its details open: the output of the running command, every changed file with its line counts, the commands that close the step, and the actions of each attempt.",
        tryIt: "Point at a changed file and at an action in the list. New lines of output appear after a few seconds.",
      },
      {
        name: "TallyTask--NextStep",
        title: "Task, next step started",
        about:
          "Step 4 closed two minutes ago after 55 minutes in three attempts. It is now one line with a full block and a thin graph, and the graph fills the row because step 4 took the longest. Step 5 has a new session, so its context starts at a low percentage. Its graph has wide blocks, because the axis covers only two minutes.",
      },
      {
        name: "TallyTask--InReview",
        title: "Task, in review",
        about:
          "All steps before landing are closed, and the changes are waiting for a review in Eyeball. No step is open, so the plan has only the small graphs of the finished steps. It also shows what comes after the review, including the confirmation that step 7 needs.",
      },
      {
        name: "TallyTask--Removing",
        title: "Task, removing it",
        about:
          "This is the same task in review, with the question that Boss asks before it removes a task. The commits of the task exist only in its workspace, so Boss lists them by repository. Keeping them is the default.",
        tryIt: "Choose Delete the commits. The button then says how many commits it deletes. The same question is at the end of the plan of every task, behind Remove this task.",
      },
      {
        name: "TallyDraft--Writing",
        title: "Draft of a plan",
        about:
          "The agent writes a plan and discusses it. The open questions are first, then what its two subagents read, and then the text written so far. Bold words say which question the user will have to answer. They do not have the attention color, because nothing is waiting for the answer yet.",
      },
    ],
  },
  {
    title: "Home and Boss",
    notes: [
      {
        name: "TallyHome--Busy",
        title: "Home, busy",
        about:
          "Home shows seven tasks in four projects, with the conversation with Boss beside them. All graphs cover the same hour, so they show which agents worked at the same time. Scan checks stopped before this hour, so it has a sentence in place of a graph. A phone shows the tasks first and the conversation behind a button.",
        tryIt: "Drag the edge between the tasks and the conversation. Point at a graph, press the name of a project, or open a task. All tasks, at the top left, leads back to this page.",
      },
      {
        name: "TallyHome--Idle",
        title: "Home, nothing running",
        about: "No agent is working and nothing is waiting. The page shows the plans that can start and the work that is finished.",
      },
      {
        name: "TallyHome--Uneven",
        title: "Home, uneven lists",
        about: "This mockup shows the lower part of Home by itself, with counts that are hard to lay out: one and many, many and one, none and two, three and none, and a list that is one row over its limit.",
        tryIt: "Press Show 11 more. The list grows, and nothing scrolls inside it.",
      },
      {
        name: "TallyBoss--Asking",
        title: "Talking to Boss",
        about:
          "The user asks what is going on and then asks for two tasks. Boss shows what it will start, with the model, the effort, and the cost limit of each task. Nothing starts before the button is pressed. This is the same page as Home, and a phone shows the conversation first.",
        tryIt: "Start both tasks, or write what to change.",
      },
    ],
  },
  {
    title: "A project",
    notes: [
      {
        name: "TallyProject--Busy",
        title: "Project, busy",
        about:
          "One task is waiting for the user and one is working. The queue has four plans in Ratchet's order, and four ideas from TODO.md. A plan that is being drafted or built stays in the queue with its state, and its row leads to the task. A phone opens with the project and has the assistant behind the button at the top.",
        tryIt: "Change the priority of a plan. The row shows that it is being saved, and then it moves. Then press a plan with Build, or an idea.",
      },
      {
        name: "TallyProject--LongQueue",
        title: "Project, long queue",
        about:
          "The queue has fourteen plans, some in two groups and some without a group. The groups come from the plans, and Ratchet orders by group first. The states here are draft, in review, approved, building, waiting for another plan, changed after the approval, and parked. Parked plans are behind a button.",
        tryIt: "Open the plan about invoices on the first working day, which changed after its approval, and press Show 1 parked plan.",
      },
      {
        name: "TallyProject--Answering",
        title: "Project, the assistant answers",
        about: "The assistant of the project answers a question about a parked plan. The conversation looks like that of a task, but it shows the cost of today, because an assistant has no cost limit.",
        tryIt: "Write the next message while the answer is still coming.",
      },
      {
        name: "TallyProject--Empty",
        title: "Project, no plans",
        about: "This project was created a minute ago. It has one button. The assistant can already answer questions.",
      },
    ],
  },
  {
    title: "Starting a task",
    notes: [
      {
        name: "TallyStart--Words",
        title: "Start, a draft",
        about:
          "Start a task opens this form from Home. The description is the only required field, and the project is the one that was used last. The approved plans of all projects are below, because this is also the way to start a build from Home. The description is already filled in, to show what follows from it.",
        tryIt: "Open the line with the repositories and the branch. Then press Start the draft. The workspace is ready after about 45 seconds, and the agent names the task about 15 seconds later.",
      },
      {
        name: "TallyStart--Idea",
        title: "Start, a draft of an idea",
        about: "This form opens from a project's queue. The line of TODO.md is in the field and the project is known, so one press starts the draft.",
      },
      {
        name: "TallyStart--Build",
        title: "Start, a build",
        about:
          "This is an approved plan before it has a task. The whole plan can be read in the middle. The form says what the user will have to confirm, which model works the steps, and how each repository lands. On a phone, the plan is behind the button at the top, and the Start button stays visible while the plan is read.",
        tryIt: "Clear the cost limit and press the Start button. Then open the line with the repositories. The repositories of the plan cannot be removed, but others can be added.",
      },
      {
        name: "TallyStart--NoSlot",
        title: "Start, no slot available",
        about: "Four agents are working, and four is the limit. The form says that the build will start later and why, and the button says the same.",
        tryIt: "Press the button. The task is then in the list on the left under Waiting to start.",
      },
      {
        name: "TallyStart--WillWait",
        title: "Start, waiting for a plan",
        about: "The plan depends on Card payments, which is still being built. The build can be started now, and Boss begins when that plan is ready. The build is based on the changes of that task, because they have not landed. Refusing the start was rejected, because the user would have to come back for it.",
      },
      {
        name: "TallyStart--CannotStart",
        title: "Start, a missing repository",
        about: "The plan uses a repository that Boss does not have. The reason is in the place of the form, and the button adds the repository. A plan that is in review, that changed, or that is parked has its own reason and button.",
        tryIt: "Press Add harbor-mobile.",
      },
      {
        name: "TallyStart--Starting",
        title: "Start, creating the workspace",
        about: "The screen already shows the task, with its provisional name. The workspace is in the place where the open step will be, with the state of each repository. A message can be sent, and the agent gets it when it starts.",
        tryIt: "Wait about 35 seconds. The agent starts when all three repositories are ready, and it names the task about 15 seconds later.",
      },
      {
        name: "TallyStart--Failed",
        title: "Start, workspace failed",
        about: "Git could not reach GitHub. This is a card with the attention color, because the task has stopped and is waiting for the user. Boss deleted the unfinished workspace, so trying again starts from the beginning.",
        tryIt: "Press Try again.",
      },
    ],
  },
  {
    title: "Repositories",
    notes: [
      {
        name: "TallyRepositories--List",
        title: "Repositories, the list",
        about: "General settings, repositories, and projects are in one list. This mockup is for a phone, where either the list or a form is visible. A laptop shows both, with the first form open.",
      },
      {
        name: "TallyRepositories--Adding",
        title: "Repositories, adding one",
        about: "The form suggests an HTTPS address, and the name comes from the address. Contents has no default, because the documents ask for an explicit choice. Boss clones the repository as soon as it is added.",
        tryIt: "Press Add and clone harbor-mobile without choosing the contents. Then choose Code and press it again. A pull request for an address that is not on GitHub is refused too, and so is an address that contains a token.",
      },
      {
        name: "TallyRepositories--Cloning",
        title: "Repositories, cloning",
        about: "The settings are saved, and git is cloning the repository. The clone continues when the user leaves the page, and the list shows its progress.",
        tryIt: "Go to a project and come back.",
      },
      {
        name: "TallyRepositories--NoAccess",
        title: "Repositories, not signed in",
        about: "This is the first repository on a new machine, and it has an HTTPS address. Git has no sign-in for GitHub, and the page shows its error and the two commands that have to be run on the machine. The error was measured without a sign-in. Git gives the same one for an address that does not exist, so the page mentions that too.",
        tryIt: "Copy the commands. Then press Try again, which fails again in this mockup.",
      },
      {
        name: "TallyRepositories--KeyRefused",
        title: "Repositories, SSH key refused",
        about: "This is the same repository with an SSH address. GitHub does not know the key of the machine. The HTTPS address is offered first, because it needs no key. The key in this mockup is invented.",
        tryIt: "Press Change to the HTTPS address and then Try again.",
      },
      {
        name: "TallyRepositories--WrongAddress",
        title: "Repositories, wrong address",
        about: "GitHub gives the same answer for a wrong address and for a private repository that the account cannot read, so the page has to name both causes. The address can be changed on the same page.",
        tryIt: "Add the missing e to the address and press Try again.",
      },
      {
        name: "TallyRepositories--Editing",
        title: "Repositories, editing one",
        about: "Landing was changed from a merge to a pull request and is not saved yet. The bar says which tasks the change applies to. The setup command at the end comes from a file in the repository, so it can only be read here.",
        tryIt: "Go to another repository and come back. The change is still there.",
      },
      {
        name: "TallyRepositories--CannotRemove",
        title: "Repositories, still in use",
        about: "Tasks and projects still use this repository, so Boss does not remove it. Each of them is a link with the action that is needed. The commits that exist nowhere else are listed already, because Boss will ask about them later.",
        tryIt: "Open one of the tasks from the list.",
      },
      {
        name: "TallyRepositories--DeletingCommits",
        title: "Repositories, deleting commits",
        about: "Nothing uses berth-map, but its clone has three commits on two branches that were never pushed. Boss lists them and asks for a confirmation that names what is deleted.",
        tryIt: "Press the button that deletes the three commits. The repository then disappears from the list.",
      },
    ],
  },
  {
    title: "The first use",
    notes: [
      {
        name: "TallyFirst--Nothing",
        title: "First use, nothing set up",
        about: "Boss is installed and has no data. Home shows the four things that are missing, with the next one in bold. A repository for plans can be created on GitHub in the browser. It needs at least one file, because Boss cannot work with an empty repository.",
        tryIt: "Go through all four. Every address on github.com is accepted, such as https://github.com/owner/plans.git.",
      },
      { name: "TallyFirst--Halfway", title: "First use, halfway", about: "Both repositories are added, and a project is next. A finished row stays in the list and says what was added." },
      { name: "TallyFirst--FirstDraft", title: "First use, first draft", about: "This is the first project, with the form for its first plan. Later drafts use the same form." },
    ],
  },
  {
    title: "Settings",
    notes: [
      {
        name: "TallySettings--AtRest",
        title: "Settings, models",
        about: "The page has the model and the effort for each kind of agent. There is no bar at the bottom while nothing has changed. The documents say that each of these models can be chosen. The default is a choice of its own in each picker, with the name that the model has now.",
        tryIt: "Change a model. The bar appears and says which tasks the change applies to.",
      },
      {
        name: "TallySettings--Changed",
        title: "Settings, unsaved changes",
        about: "Two limits were changed. The number of agents applies to all tasks at once, and the cost limit applies only to new tasks. The bar says both. Three agents are working and the new limit is two, so the hint says that these agents continue, as the documents say.",
        tryIt: "Clear a field and press Save. Then press Undo.",
      },
      {
        name: "TallySettings--Refused",
        title: "Settings, a refused value",
        about: "The workspace folder is inside a git repository, and Boss refuses it. The error is below its field and says what to do. Nothing was saved, and the bar says so.",
      },
      {
        name: "TallySettings--Runs",
        title: "Settings, runs",
        about: "The page has four of the settings that Ratchet has for a run, with Ratchet's defaults, except that the agents commit each step. Its other settings, such as the retries of a connection, are left out because they rarely need a change.",
      },
      {
        name: "TallySettings--Notifications",
        title: "Settings, notifications",
        about: "The page lists the events that Boss sends a notification about, and it has one button for this device. Notifications are sent by web push to each device that allows them. TallySettings--Devices shows the list of those devices.",
      },
      {
        name: "TallySettings--Project",
        title: "Settings of a project",
        about: "The page has the repositories and the branch of one project. The general settings that apply to it are listed at the end with their values, and each of them links to the page where it can be changed. A project cannot override them. The button that removes the project is below.",
      },
      {
        name: "TallySettings--NewProject",
        title: "Creating a project",
        about: "The form needs a name and at least one repository with code. The project branch is optional and is behind a button. Git does not store empty folders, so the folder of the project appears with its first plan.",
      },
    ],
  },
  {
    title: "Color and the graph",
    notes: [
      {
        name: "TallyColor--Attention",
        title: "Colors, reference",
        about:
          "The page has the final colors with their values in both themes, and the places that use the attention color: the task list, the end of a graph, a question, and a count. The graph is there twice, at rest and in the colors that it has while the mouse is over it.",
        tryIt: "Compare the light and the dark theme.",
      },
      {
        name: "TallyGraph--AllStates",
        title: "Activity graph, every case",
        about:
          "The page shows the graph by itself at the size of the open step and at the size of a row on Home, with an invented history for each case. An action that is shorter than one block gets a whole block, so short actions stay visible. Actions that overlap are drawn as one block, and the detail says how many there were.",
        tryIt: "Point at a graph, tap it and drag, or select it with Tab and use the arrow keys, Home, and End. Escape closes the detail, and so does a tap elsewhere.",
      },
    ],
  },
];

/** Every note in reading order. */
export const allNotes: readonly Note[] = groups.flatMap((group) => group.notes);

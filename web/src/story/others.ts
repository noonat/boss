import { at } from "./format.js";
import { trace } from "./trace.js";
import type { Request, Row, Step, Task } from "./types.js";

// The other tasks of the same Friday, at 14:06. They are short, but each has a
// plan and a conversation, so that switching to one shows something real.

const closed = (n: number, title: string, from: string, to: string, actions: number, cost: number, gate: string, files: Step["files"], summary: string, todos: readonly string[]): Step => ({
  n,
  title,
  todos: todos.map((text) => ({ text, state: "done" })),
  gates: [gate],
  attempts: [{ start: at(from), end: at(to), ended: "The gate passed", cost, actions: trace(at(from), at(to), actions, n * 17 + actions, (files ?? []).map((f) => f.path)) }],
  closed: at(to),
  files: files ?? [],
  summary,
});

const next = (n: number, title: string, gate: string, todos: readonly string[], ack?: string): Step => ({
  n,
  title,
  todos: todos.map((text) => ({ text, state: "open" })),
  gates: [gate],
  ...(ack === undefined ? {} : { acks: [ack] }),
  attempts: [],
});

const landing = [
  { title: "Review agent", detail: "Checks the plan and every change", state: "next" },
  { title: "Your review in Eyeball", detail: "One review for each repository", state: "next", yours: true },
  { title: "Landing", detail: "Boss merges the changes into main", state: "next" },
] as const;

export const stops: Task = {
  id: "stops",
  project: "courier-routes",
  title: "Show riders their next three stops",
  name: "Next three stops",
  kind: "build",
  state: "needs-user",
  started: at("12:58"),
  model: "sonnet-5-6",
  effort: "medium",
  context: { used: 71, of: 200, fresh: 160 },
  talkCost: 0.09,
  limit: 15,
  steps: [
    closed(1, "Work out the next stops on the server", "13:00", "13:17", 38, 0.61, "pytest routes/", [{ path: "routes/upcoming.py", added: 74, removed: 0 }, { path: "routes/tests/test_upcoming.py", added: 90, removed: 0 }], "The endpoint returns the next three stops with their time windows.", ["Return the next three stops of a rider's route, in order", "Include the time window and the door note"]),
    closed(2, "Keep the list on the phone", "13:17", "13:29", 27, 0.4, "npm test", [{ path: "app/src/stops/cache.ts", added: 58, removed: 3 }], "The app keeps the list after a restart and shows how old the list is when the phone is offline.", ["Store the last list, and show its age when the phone is offline"]),
    {
      n: 3,
      title: "Show the list on the map screen",
      todos: [
        { text: "Add the list under the map, with the next stop first", state: "done" },
        { text: "Update the list when a stop is finished or skipped", state: "doing" },
      ],
      gates: ["npm test"],
      attempts: [{ start: at("13:29"), end: at("13:48"), ended: "The agent asked you a question", cost: 0.72, actions: trace(at("13:29"), at("13:48"), 41, 9, ["app/src/stops/StopList.tsx", "app/src/map/MapScreen.tsx"]) }],
      files: [
        { path: "app/src/stops/StopList.tsx", added: 112, removed: 0 },
        { path: "app/src/map/MapScreen.tsx", added: 19, removed: 7 },
      ],
    },
    next(4, "Read the next stop aloud", "npm test", ["Speak the address when the rider taps the list"]),
    next(5, "Try it on a ride", "npm run e2e:stops", ["Record one route with the simulator"], "You used the list on a ride for one morning"),
  ],
  stages: landing,
  items: [
    { kind: "session", at: at("12:58"), title: "Build started", why: "You approved the plan yesterday. Boss created a workspace with courier-routes." },
    { kind: "step", at: at("13:17"), n: 1, text: "closed", detail: "17 min. The gate passed." },
    { kind: "step", at: at("13:29"), n: 2, text: "closed", detail: "12 min. The gate passed." },
    { kind: "activity", at: at("13:29:30"), seconds: 1100, actions: trace(at("13:29"), at("13:48"), 41, 9, ["app/src/stops/StopList.tsx", "app/src/map/MapScreen.tsx"]) },
    {
      kind: "agent",
      at: at("13:48"),
      who: "Step 3",
      turn: { model: "sonnet-5-6", effort: "medium", seconds: 1140, cost: 0.72, actions: 41 },
      blocks: [
        "The list works, and it updates when a stop is finished. The plan doesn't say what happens to a skipped stop. Riders skip a stop when nobody is home, and [[routes/reorder.py:52]] then moves the stop to the end of the route.",
        "If the list follows the route, a skipped stop disappears from the next three stops and comes back hours later without a warning.",
      ],
    },
  ],
  request: {
    id: "skipped",
    kind: "question",
    from: "Step 3",
    since: at("13:48"),
    ask: "Should a skipped stop stay in the list of the next three?",
    short: "Should a skipped stop stay in the list?",
    choices: [
      { label: "Remove the stop, and show the number of skipped stops under the list", recommended: true },
      { label: "Keep the stop at the top until the rider goes back" },
      { label: "Remove the stop without a message" },
    ],
    action: "Answer and continue step 3",
    write: "Or answer in your own words",
    then: "Step 3 continues with your answer.",
  },
};

export const scans: Task = {
  id: "scans",
  project: "choir-library",
  title: "Check scans before singers can download them",
  name: "Scan checks",
  kind: "build",
  state: "needs-user",
  started: at("8:40"),
  model: "opus-5-5",
  effort: "medium",
  context: { used: 64, of: 200, fresh: 160 },
  talkCost: 0.31,
  limit: 20,
  steps: [
    closed(1, "Read the printed index", "8:42", "8:58", 30, 0.7, "go test ./index/...", [{ path: "index/parse.go", added: 131, removed: 0 }], "The code reads all 1,204 titles of the index.", ["Read titles, composers and second titles from the index"]),
    closed(2, "Find the title page of a scan", "8:58", "9:31", 66, 1.9, "go test ./scan/...", [{ path: "scan/title.go", added: 167, removed: 12 }], "The code finds the title page in 97 of 100 sample scans.", ["Find the first page with a title", "Read the title from a rotated scan"]),
    closed(3, "Compare a scan with its index entry", "9:31", "9:52", 39, 1.1, "go test ./check/...", [{ path: "check/compare.go", added: 98, removed: 0 }], "The comparison also accepts the second title of a score.", ["Accept a match with either title"]),
    closed(4, "Hide a scan that doesn't match", "9:52", "10:09", 28, 0.6, "go test ./...", [{ path: "web/scans.go", added: 44, removed: 9 }], "A scan without a match is hidden from singers and listed for the librarian.", ["Hide the scan from singers", "List the scan for the librarian"]),
    {
      n: 5,
      title: "Check the 1,204 scans that exist",
      todos: [
        { text: "Run the check over every scan", state: "done" },
        { text: "Write the list of scans that don't match", state: "done" },
      ],
      gates: ["go run ./cmd/checkall --report"],
      acks: ["You opened 10 scans from the list, and all of them are wrong"],
      attempts: [{ start: at("10:09"), end: at("11:02"), ended: "The gate passed, and the step is waiting for your confirmation", cost: 2.2, actions: [
        ...trace(at("10:09"), at("10:17"), 12, 4, ["cmd/checkall/main.go"]),
        { at: at("10:17:20"), kind: "run", target: "go run ./cmd/checkall", seconds: 2290, result: "41 of 1,204 don't match" },
        ...trace(at("10:56"), at("11:02"), 11, 7, ["cmd/checkall/main.go"]),
      ] }],
      files: [{ path: "cmd/checkall/main.go", added: 83, removed: 0 }],
    },
    next(6, "Check each new scan when it arrives", "go test ./upload/...", ["Check the scan before it is listed"]),
  ],
  stages: landing,
  items: [
    { kind: "session", at: at("8:40"), title: "Build started", why: "You approved the plan on Wednesday." },
    { kind: "step", at: at("10:09"), n: 4, text: "closed", detail: "17 min. The gate passed." },
    {
      kind: "agent",
      at: at("11:02"),
      who: "Step 5",
      turn: { model: "opus-5-5", effort: "medium", seconds: 3180, cost: 2.2, actions: 24 },
      blocks: [
        "I checked all 1,204 scans. 1,163 scans match their index entry, and 41 don't. The 41 scans are listed in [[reports/mismatched.csv]].",
        "31 of the 41 scans are filed under the wrong voice. The other 10 are upside down or cut off, so they have to be scanned again.",
      ],
    },
  ],
  request: {
    id: "scans-ack",
    kind: "ack",
    from: "Boss",
    since: at("11:02"),
    ask: "Open 10 scans from the list and confirm that all of them are wrong",
    short: "Check 10 of the 41 scans that don't match",
    why: ["Step 5 passed its gate at 11:02. The step closes after you confirm the result."],
    action: "Confirm that all 10 are wrong",
    write: "Or describe what you found",
    then: "Step 5 closes and step 6 starts.",
  },
};

export const prices: Task = {
  id: "prices",
  project: "nursery-stock",
  title: "Import the supplier price list",
  name: "Supplier prices",
  kind: "build",
  state: "failed",
  started: at("12:20"),
  model: "sonnet-5-6",
  effort: "high",
  context: { used: 93, of: 200, fresh: 160 },
  talkCost: 0.08,
  limit: 15,
  steps: [
    closed(1, "Read the supplier's file", "12:22", "12:39", 33, 0.5, "go test ./priceimport/...", [{ path: "priceimport/read.go", added: 104, removed: 0 }], "The code reads the item codes as text, so leading zeros are kept.", ["Read semicolons and decimal commas", "Keep leading zeros in a code"]),
    {
      n: 2,
      title: "Refuse rows with a duplicate code",
      todos: [
        { text: "Report each duplicate with its line number", state: "done" },
        { text: "Import nothing when a code appears twice", state: "doing" },
      ],
      gates: ["go test ./priceimport/..."],
      attempts: [
        { start: at("12:39"), end: at("12:52"), ended: "The gate failed: TestRejectsDuplicateCodes", cost: 0.44, actions: trace(at("12:39"), at("12:52"), 30, 21, ["priceimport/import.go"]) },
        { start: at("12:52"), end: at("13:06"), ended: "The gate failed: TestRejectsDuplicateCodes", cost: 0.51, actions: trace(at("12:52"), at("13:06"), 33, 22, ["priceimport/import.go"]) },
        { start: at("13:06"), end: at("13:20"), ended: "The gate failed: TestRejectsDuplicateCodes", cost: 0.49, actions: trace(at("13:06"), at("13:20"), 26, 25, ["priceimport/import.go"]) },
      ],
      files: [{ path: "priceimport/import.go", added: 61, removed: 8 }],
    },
    next(3, "Show the changes before importing", "npm test", ["List new, changed and missing prices"]),
    next(4, "Keep the old prices", "go test ./catalog/...", ["Store each price with its start date"]),
  ],
  stages: landing,
  items: [
    { kind: "session", at: at("12:20"), title: "Build started", why: "You approved the plan this morning." },
    { kind: "step", at: at("12:39"), n: 1, text: "closed", detail: "17 min. The gate passed." },
    {
      kind: "agent",
      at: at("13:20"),
      who: "Step 2",
      turn: { model: "sonnet-5-6", effort: "high", seconds: 840, cost: 0.49, actions: 26 },
      blocks: [
        "The test still fails. The supplier sells the same maple in two pot sizes under the code `AC-0412`, so the real file contains duplicate codes that aren't mistakes.",
        "The test expects the import to refuse both rows. With that rule, the November file can't be imported at all.",
      ],
    },
  ],
  request: {
    id: "prices-failed",
    kind: "failure",
    from: "Boss",
    since: at("13:20"),
    ask: "Step 2 failed 3 times, and the run stopped",
    short: "Step 2 failed 3 times",
    why: ["The test `TestRejectsDuplicateCodes` in [[priceimport/import_test.go:142]] failed each time. A run stops when a step has failed three times."],
    choices: [
      { label: "Try step 2 again without changes" },
      { label: "Tell the build agent what to change before the next attempt" },
    ],
    action: "Continue the build",
    write: "What should the build agent change?",
    then: "The build agent reads your answer first, and then the run continues.",
  },
};

const labelQuestion: Request = {
  id: "label-size",
  kind: "question",
  from: "Step 1",
  since: at("14:06"),
  ask: "Which labels are in the printer: 57 mm or 38 mm wide?",
  short: "Which labels are in the printer?",
  why: ["The printer doesn't report its label size, and each size needs a different layout."],
  choices: [{ label: "57 mm" }, { label: "38 mm" }, { label: "Both sizes are used, so ask before printing" }],
  action: "Answer and continue step 1",
  write: "Or answer in your own words",
  then: "Step 1 continues with your answer.",
};

export const labels: Task = {
  id: "labels",
  project: "nursery-stock",
  title: "Print labels for pot tags",
  name: "Pot labels",
  kind: "build",
  state: "working",
  started: at("13:59"),
  model: "sonnet-5-6",
  effort: "medium",
  context: { used: 38, of: 200, fresh: 160 },
  talkCost: 0.06,
  limit: 10,
  turnSince: at("14:00"),
  steps: [
    {
      n: 1,
      title: "Send a label to the printer",
      todos: [
        { text: "Find the printer on the network", state: "done" },
        { text: "Print one test label", state: "doing" },
      ],
      gates: ["go test ./labels/..."],
      attempts: [{ start: at("14:00"), actions: [...trace(at("14:00"), at("14:05:30"), 17, 6, ["labels/printer.go", "labels/zpl.go"]), { at: at("14:05:52"), kind: "read", target: "docs/printer-manual.pdf, pages 11 to 14" }] }],
      files: [{ path: "labels/printer.go", added: 66, removed: 0 }],
    },
    next(2, "Lay out a pot tag", "go test ./labels/...", ["Add the name, the size, the price, and a barcode"], "A printed tag can be read at arm's length"),
    next(3, "Print from the stock page", "npm test", ["Print one tag, or one tag for every pot in a bed"]),
  ],
  stages: landing,
  items: [
    { kind: "session", at: at("13:59"), title: "Build started", why: "You started this build from the list of plans." },
    { kind: "activity", at: at("14:00"), seconds: 330, actions: trace(at("14:00"), at("14:05:30"), 17, 6, ["labels/printer.go", "labels/zpl.go"]) },
    { kind: "agent", at: at("14:05"), who: "Step 1", blocks: ["The printer responds on port 9100 and prints a test label. I am looking up how the printer reports the width of the label roll."] },
  ],
  script: { actions: [{ after: 6, action: { kind: "run", target: "nc label-printer 9100 < testdata/width.zpl", result: "no answer" } }], arrives: { after: 14, request: labelQuestion } },
};

export const search: Task = {
  id: "search",
  project: "choir-library",
  title: "Search scores by first line",
  name: "First-line search",
  kind: "build",
  state: "working",
  started: at("11:20"),
  model: "opus-5-5",
  effort: "high",
  context: { used: 58, of: 200, fresh: 160 },
  talkCost: 0.2,
  limit: 15,
  turnSince: at("13:57"),
  doing: "The review agent is reading the changes",
  steps: [
    closed(1, "Store the first line of each score", "11:22", "11:51", 40, 1.1, "go test ./store/...", [{ path: "store/firstline.go", added: 88, removed: 2 }], "The index contains the first lines of 1,190 scores.", ["Add first lines to the index"]),
    closed(2, "Search while typing", "11:51", "12:40", 72, 2.0, "npm test", [{ path: "web/search/Search.tsx", added: 141, removed: 30 }], "Results appear after the user types three letters.", ["Search after three letters", "Ignore accents"]),
    closed(3, "Show the line in the results", "12:40", "13:21", 48, 1.3, "npm test", [{ path: "web/search/Result.tsx", added: 52, removed: 11 }], "The matching words are shown in bold.", ["Show the first line under the title"]),
  ],
  stages: [
    { title: "Review agent", detail: "Checking 9 changed files", state: "now" },
    { title: "Your review in Eyeball", detail: "One review for choir-library", state: "next", yours: true },
    { title: "Landing", detail: "Boss merges the changes into main", state: "next" },
  ],
  items: [
    { kind: "session", at: at("11:20"), title: "Build started", why: "You approved the plan on Tuesday." },
    { kind: "step", at: at("13:21"), n: 3, text: "closed", detail: "41 min. The gate passed." },
    { kind: "session", at: at("13:57"), title: "The review agent started", why: "All steps before landing are closed. The review agent checks every change and doesn't edit any files." },
    { kind: "activity", at: at("13:57:20"), seconds: 500, actions: trace(at("13:57"), at("14:05:50"), 29, 15, ["web/search/Search.tsx", "store/firstline.go", "web/search/Result.tsx"]).map((a) => ({ ...a, kind: a.kind === "edit" ? "read" : a.kind })) },
  ],
  live: { output: [] },
};

export const queued: readonly Row[] = [{ title: "Speed up the map on old phones", project: "courier-routes", detail: "Waiting for a slot", queued: true }];
export const waiting: readonly Row[] = [{ title: "Export rehearsals to a calendar", project: "choir-library", detail: "Pull request 58 is ready to merge on GitHub" }];
export const paused: readonly Row[] = [{ title: "Batch nearby pickups", project: "courier-routes", detail: "You paused it 6 days ago" }];
export const finished: readonly Row[] = [
  { title: "Round invoice totals to the cent", project: "harbor-ledger", detail: "Landed today at 11:48" },
  { title: "Fix the map on narrow screens", project: "courier-routes", detail: "Landed yesterday" },
];

/** Plans that you approved and nobody has started. */
export const ready: readonly Row[] = [
  { title: "Warn when seed stock runs low", project: "nursery-stock", detail: "Approved on Wednesday, 3 steps" },
  { title: "Print the berth list for the harbor master", project: "harbor-ledger", detail: "Approved on Monday, 3 steps" },
  { title: "Read the meter at each berth and add it to the monthly invoice of its owner", project: "harbor-ledger", detail: "Approved on Tuesday, 4 steps" },
  { title: "Share a program with the audience", project: "choir-library", detail: "Approved last week, 4 steps" },
];

const landed = (project: string, detail: string, ...titles: readonly string[]): readonly Row[] => titles.map((title) => ({ title, project, detail }));

/** What landed before this week. It is only for the mockup of long lists. */
export const older: readonly Row[] = [
  ...landed("nursery-stock", "Landed on Wednesday", "Sort beds by the date they were planted"),
  ...landed("harbor-ledger", "Landed on Wednesday", "Show the fee of each berth on the invoice", "Keep a deleted owner's invoices"),
  ...landed("choir-library", "Landed on Tuesday", "Find a piece by its composer", "Count the copies that are on loan"),
  ...landed("courier-routes", "Landed on Monday", "Skip a customer who is closed today"),
  ...landed("nursery-stock", "Landed last week", "Print labels in two sizes", "Warn when a bed is already planted"),
  ...landed("harbor-ledger", "Landed last week", "Import the harbor's old price list", "Send receipts by email"),
  ...landed("choir-library", "Landed last week", "Mark a rehearsal as canceled"),
  ...landed("courier-routes", "Landed two weeks ago", "Send a rider's break to the planner"),
];

/** More tasks that wait or are paused, for the same mockup. */
export const stalled: readonly Row[] = [
  { title: "Read the meter at each berth and add it to the monthly invoice of its owner", project: "harbor-ledger", detail: "Waiting for Card payments" },
  { title: "Move seedlings between beds", project: "nursery-stock", detail: "Waiting for a slot" },
  { title: "Lend a score to another choir", project: "choir-library", detail: "You paused it yesterday" },
  { title: "Show the tide on the berth plan", project: "harbor-ledger", detail: "You paused it 2 weeks ago" },
];

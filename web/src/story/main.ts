import { at } from "./format.js";
import { trace } from "./trace.js";
import type { Action, FileChange, Item, Request, Stage, Step, Task } from "./types.js";

// One build, seen at four times of the same Friday. Every total on a screen is
// added up from what is written here.

export type MainStage = "working" | "question" | "next" | "review";

export const mainNow: Readonly<Record<MainStage, number>> = {
  working: at("14:06"),
  question: at("14:31"),
  next: at("14:54"),
  review: at("16:27"),
};

const act = (time: string, kind: Action["kind"], target: string, result?: string, seconds = 1, failed = false): Action => ({
  at: at(time),
  kind,
  target,
  seconds,
  ...(result === undefined ? {} : { result }),
  ...(failed ? { failed } : {}),
});

const reconcile = ["internal/reconcile/match.go", "internal/reconcile/match_test.go", "internal/payments/fees.go", "internal/bankfeed/row.go"];

const step1: Step = {
  n: 1,
  title: "Read the bank's payout file",
  todos: [
    { text: "Parse the bank's CSV, including amounts with a comma for thousands", state: "done" },
    { text: "Refuse a file whose total line doesn't match its rows", state: "done" },
  ],
  gates: ["go test ./internal/bankfeed/...", "make check"],
  attempts: [{ start: at("12:38"), end: at("12:49"), ended: "Both gates passed", cost: 0.92, actions: trace(at("12:38"), at("12:49"), 31, 7, ["internal/bankfeed/csv.go", "internal/bankfeed/row.go"]) }],
  closed: at("12:49"),
  files: [
    { path: "internal/bankfeed/csv.go", added: 118, removed: 0 },
    { path: "internal/bankfeed/row.go", added: 47, removed: 0 },
    { path: "internal/bankfeed/csv_test.go", added: 121, removed: 0 },
  ],
  summary: "The parser reads all 20 payouts of the November file. It refuses a file with a wrong total line, and the error shows both amounts.",
};

const step2: Step = {
  n: 2,
  title: "Store payouts with their bank reference",
  todos: [
    { text: "Add the payouts table, with the bank's reference as its key", state: "done" },
    { text: "Change nothing when the same file is imported twice", state: "done" },
  ],
  gates: ["go test ./internal/store/...", "make check"],
  attempts: [{ start: at("12:49"), end: at("12:57"), ended: "Both gates passed", cost: 0.64, actions: trace(at("12:49"), at("12:57"), 22, 11, ["migrations/0031_payouts.sql", "internal/store/payouts.go"]) }],
  closed: at("12:57"),
  files: [
    { path: "migrations/0031_payouts.sql", added: 19, removed: 0 },
    { path: "internal/store/payouts.go", added: 56, removed: 2 },
    { path: "internal/store/payouts_test.go", added: 61, removed: 0 },
    { path: "internal/store/store.go", added: 7, removed: 4 },
  ],
  summary: "Payouts are stored under the bank's reference, so importing the same file a second time changes no rows.",
};

const step3: Step = {
  n: 3,
  title: "Match a payout to one day of card payments",
  todos: [
    { text: "Add up a day's payments after card fees, in the marina's time zone", state: "done" },
    { text: "Match a payout when the sums agree to the cent", state: "done" },
  ],
  gates: ["go test ./internal/reconcile/...", "make check"],
  attempts: [
    { start: at("12:57"), end: at("13:12"), ended: "make check failed: TestFeeRounding", cost: 1.32, actions: trace(at("12:57"), at("13:12"), 44, 23, reconcile) },
    { start: at("13:12"), end: at("13:24"), ended: "Both gates passed", cost: 1.09, actions: trace(at("13:12"), at("13:24"), 29, 5, reconcile) },
  ],
  closed: at("13:24"),
  files: [
    { path: "internal/reconcile/match.go", added: 96, removed: 0 },
    { path: "internal/reconcile/match_test.go", added: 88, removed: 0 },
    { path: "internal/payments/fees.go", added: 28, removed: 18 },
  ],
  summary: "15 of the 20 payouts match one day of payments to the cent. The other 5 payouts cover more than one day.",
};

const firstAttempt: readonly Action[] = [...trace(at("13:43"), at("13:55:40"), 37, 31, reconcile), act("13:56:02", "run", "go test ./internal/reconcile/...", "2 of 38 failed", 41, true)];

const secondAttempt: readonly Action[] = [
  act("13:57:20", "read", "internal/reconcile/match_test.go, lines 140 to 212"),
  act("13:57:41", "read", "internal/reconcile/match.go"),
  act("13:58:30", "search", "PayoutRef", "14 matches in 6 files", 2),
  act("13:58:52", "read", "internal/bankfeed/row.go"),
  act("13:59:10", "read", "testdata/bank/2026-11.csv, lines 301 to 388"),
  act("14:00:02", "run", "go run ./cmd/payouts --ref 7741-1117", "paid 2,184.50, group 2,319.50", 6),
  act("14:00:48", "search", "disputed", "3 matches in 2 files"),
  act("14:01:15", "read", "internal/payments/status.go"),
  act("14:02:04", "edit", "internal/reconcile/group.go", "+31 −12"),
  act("14:02:40", "edit", "internal/reconcile/match.go", "+44 −9"),
  act("14:03:12", "run", "go test ./internal/reconcile/... -run Group", "6 passed", 9),
  act("14:03:55", "edit", "internal/reconcile/match_test.go", "+37 −0"),
  act("14:04:31", "run", "go test ./internal/reconcile/...", "1 of 38 failed", 24, true),
  act("14:05:01", "edit", "internal/reconcile/match.go", "+6 −3"),
  act("14:05:08", "run", "go test ./internal/reconcile/...", "38 passed", 23),
];

const makeCheck: Action = { at: at("14:05:36"), kind: "run", target: "make check", running: true, usual: "1 min 50 s" };

const filesAt = (match: readonly [number, number], tests: number): readonly FileChange[] => [
  { path: "internal/reconcile/group.go", added: 58, removed: 17 },
  { path: "internal/reconcile/match.go", added: match[0], removed: match[1] },
  { path: "internal/reconcile/match_test.go", added: tests, removed: 0 },
  { path: "testdata/bank/multi-day.csv", added: 42, removed: 0 },
];

const step4Base = {
  n: 4,
  title: "Match a payout that covers several days",
  gates: ["go test ./internal/reconcile/...", "make check"],
} as const;

const attempt1 = { start: at("13:43"), end: at("13:57"), ended: "A gate failed: 2 of 38 tests in internal/reconcile", cost: 1.36, actions: firstAttempt };

const afterCheck: readonly Action[] = [
  { ...makeCheck, running: false, seconds: 42, result: "1 test failed", failed: true },
  ...trace(at("14:06:30"), at("14:19"), 21, 77, reconcile),
];

const attempt2 = { start: at("13:57"), end: at("14:19"), ended: "The agent asked you a question", cost: 1.72, actions: [...secondAttempt, ...afterCheck] };

const step4: Readonly<Record<MainStage, Step>> = {
  working: {
    ...step4Base,
    todos: [
      { text: "Group payments by the bank's payout reference before matching", state: "done" },
      { text: "Match a payout to a group when the sums agree to the cent", state: "done" },
      { text: "Handle a payout that is short because of a fee or a disputed payment", state: "doing" },
      { text: "Test a payout that crosses the end of a month", state: "open" },
    ],
    attempts: [attempt1, { start: at("13:57"), actions: [...secondAttempt, makeCheck] }],
    files: filesAt([121, 34], 96),
  },
  question: {
    ...step4Base,
    todos: [
      { text: "Group payments by the bank's payout reference before matching", state: "done" },
      { text: "Match a payout to a group when the sums agree to the cent", state: "done" },
      { text: "Handle a payout that is short because of a fee or a disputed payment", state: "doing" },
      { text: "Test a payout that crosses the end of a month", state: "done" },
    ],
    attempts: [
      attempt1,
      attempt2,
    ],
    files: filesAt([141, 41], 108),
  },
  next: finished4(),
  review: finished4(),
};

function finished4(): Step {
  return {
    ...step4Base,
    todos: [
      { text: "Group payments by the bank's payout reference before matching", state: "done" },
      { text: "Match a payout to a group when the sums agree to the cent", state: "done" },
      { text: "Handle a payout that is short because of a fee or a disputed payment", state: "done" },
      { text: "Test a payout that crosses the end of a month", state: "done" },
    ],
    attempts: [
      attempt1,
      attempt2,
      { start: at("14:33"), end: at("14:52"), ended: "Both gates passed", cost: 1.21, actions: trace(at("14:33"), at("14:52"), 47, 41, [...reconcile, "internal/reconcile/dispute.go"]) },
    ],
    closed: at("14:52"),
    files: [...filesAt([141, 46], 108), { path: "internal/reconcile/dispute.go", added: 53, removed: 0 }],
    summary: "All 20 payouts match. For the two payouts that are short, the disputed payment goes to a separate account and the fee of 15.00 goes to bank charges.",
  };
}

const step5Todos = [
  "Add an Unmatched tab to the payments page, oldest first",
  "Show the missing amount beside each payout, and link to its payments",
  "Let the office match a payout by hand, with a note",
] as const;

const step5: Readonly<Record<MainStage, Step>> = (() => {
  const base = {
    n: 5,
    title: "Show unmatched payouts to the office",
    gates: ["npm test", "make check"],
    acks: ["The Unmatched tab looks like the mockup you approved"],
  } as const;
  const waiting: Step = { ...base, todos: step5Todos.map((text) => ({ text, state: "open" })), attempts: [] };
  return {
    working: waiting,
    question: waiting,
    next: {
      ...base,
      todos: step5Todos.map((text, i) => ({ text, state: i === 0 ? "doing" : "open" })),
      attempts: [
        {
          start: at("14:52"),
          actions: [
            act("14:52:21", "read", "src/payments/PaymentsPage.tsx"),
            act("14:52:34", "read", "src/payments/PaymentsTabs.tsx"),
            act("14:52:50", "read", "docs/mockups/unmatched.html"),
            act("14:53:12", "search", "useOverdue", "5 matches in 3 files"),
            act("14:53:30", "read", "src/api/payments.ts"),
            { at: at("14:53:49"), kind: "edit", target: "src/payments/UnmatchedTab.tsx", running: true },
          ],
        },
      ],
      files: [],
    },
    review: {
      ...base,
      todos: step5Todos.map((text) => ({ text, state: "done" })),
      attempts: [{ start: at("14:52"), end: at("15:24"), ended: "Both gates passed. The step waited 7 min for your confirmation", cost: 2.87, actions: trace(at("14:52"), at("15:24"), 71, 13, ["src/payments/UnmatchedTab.tsx", "src/api/payments.ts"]) }],
      closed: at("15:31"),
      files: [
        { path: "src/payments/UnmatchedTab.tsx", added: 184, removed: 0 },
        { path: "src/payments/MatchByHand.tsx", added: 97, removed: 0 },
        { path: "src/payments/PaymentsTabs.tsx", added: 12, removed: 3 },
        { path: "src/api/payments.ts", added: 41, removed: 6 },
      ],
      summary: "The Unmatched tab lists each payout with its missing amount. The office can match a payout by hand and has to write a note for it.",
    },
  };
})();

const step6: Readonly<Record<MainStage, Step>> = (() => {
  const base = { n: 6, title: "Run the matching every night", gates: ["go test ./cmd/nightly/...", "make check"] } as const;
  const todos = ["Match new payouts at 03:00, after the bank's file arrives", "Send the office one message when something is left unmatched"];
  const waiting: Step = { ...base, todos: todos.map((text) => ({ text, state: "open" })), attempts: [] };
  return {
    working: waiting,
    question: waiting,
    next: waiting,
    review: {
      ...base,
      todos: todos.map((text) => ({ text, state: "done" })),
      attempts: [{ start: at("15:31"), end: at("15:49"), ended: "Both gates passed", cost: 1.64, actions: trace(at("15:31"), at("15:49"), 40, 19, ["cmd/nightly/main.go", "internal/notify/office.go"]) }],
      closed: at("15:49"),
      files: [
        { path: "cmd/nightly/reconcile.go", added: 74, removed: 2 },
        { path: "cmd/nightly/reconcile_test.go", added: 69, removed: 0 },
        { path: "internal/notify/office.go", added: 22, removed: 1 },
      ],
      summary: "The nightly job matches new payouts at 03:00. It sends the office one message with the number of unmatched payouts, and it sends no message when every payout matched.",
    },
  };
})();

const step7: Step = {
  n: 7,
  title: "Match the payments since October 1",
  afterLanding: true,
  todos: [
    { text: "Run the matching over October and November", state: "open" },
    { text: "Compare both totals with the bank's statements", state: "open" },
  ],
  gates: ["go run ./cmd/payouts --check 2026-10 2026-11"],
  acks: ["Both totals agree with the paper statements in the office"],
  attempts: [],
};

const stages = (state: MainStage): readonly Stage[] => {
  const review = state === "review";
  return [
    { title: "Review agent", detail: review ? "Found 3 problems, 2 are fixed" : "Checks the plan and every change", state: review ? "done" : "next" },
    { title: "Your review in Eyeball", detail: "One review for harbor-api and one for harbor-web", state: review ? "now" : "next", yours: true },
    { title: "Landing", detail: "Boss merges harbor-api and then opens a draft pull request for harbor-web", state: "next" },
  ];
};

const opening: readonly Item[] = [
  { kind: "session", at: at("12:31"), title: "Build started", why: "You approved the plan at 11:52. Boss created a workspace with harbor-api and harbor-web on the branch sam/match-card-payouts." },
  {
    kind: "activity",
    at: at("12:31:20"),
    seconds: 70,
    actions: [
      act("12:31:20", "read", "specs/harbor-ledger/match-card-payouts.md"),
      act("12:31:32", "read", "internal/payments/payment.go"),
      act("12:31:40", "read", "internal/payments/fees.go"),
      act("12:31:55", "read", "internal/bankfeed/feed.go"),
      act("12:32:05", "search", "settled_on", "11 matches in 5 files"),
      act("12:32:16", "read", "testdata/bank/2026-11.csv"),
      act("12:32:22", "run", "git log --oneline -15 -- internal/payments"),
    ],
  },
  {
    kind: "agent",
    at: at("12:33"),
    who: "Build agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 120, cost: 0.22, actions: 7 },
    blocks: [
      "I read the plan and the payment code before starting the run. I have two questions first, because the answers change what the tests should expect.",
      {
        ordered: true,
        list: [
          "`payments.settled_on` is in UTC, and the bank's file uses local dates. A payment taken at 19:30 on November 30 therefore counts as December in the ledger and as November in the bank's file.",
          "The plan asks for test data that is written by hand. The repository already contains the real November file in [[testdata/bank/2026-11.csv]], and no test uses it.",
        ],
      },
      "I suggest that the code compares both dates in the marina's time zone and that the tests use the real file. Should I add these two decisions to the plan and start the run?",
    ],
  },
  { kind: "you", at: at("12:36"), text: "yes to both. take the names out of that file first though, those are real customers" },
  {
    kind: "activity",
    at: at("12:36:15"),
    seconds: 65,
    actions: [
      act("12:36:15", "run", "awk -f scripts/mask.awk testdata/bank/2026-11.csv"),
      act("12:36:40", "edit", "testdata/bank/2026-11.csv", "+412 −412"),
      act("12:37:02", "run", "go run ./cmd/payouts --check 2026-11", "20 payouts, totals agree"),
      act("12:37:20", "run", "git log --oneline -- testdata/bank/2026-11.csv", "1 commit"),
      act("12:37:33", "edit", "specs/harbor-ledger/match-card-payouts.md", "+4 −0"),
    ],
  },
  {
    kind: "agent",
    at: at("12:38"),
    who: "Build agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 105, cost: 0.25, actions: 5 },
    blocks: [
      "I replaced the names in the file with berth numbers and removed the last four digits of each card. The 412 payments and 20 payouts keep their dates and amounts, so the totals still agree with the bank.",
      "The version with the names is still in the git history, in commit `3e91c07`. I didn't remove it, because that would rewrite `main`, which this plan doesn't cover. Whether to do that is your decision.",
      "I am starting step 1 now.",
    ],
  },
  { kind: "step", at: at("12:49"), n: 1, text: "closed", detail: "11 min. Both gates passed." },
  { kind: "step", at: at("12:57"), n: 2, text: "closed", detail: "8 min. Both gates passed." },
  { kind: "you", at: at("13:16"), text: "why is step 3 on a second attempt?", delivered: "Delivered at 13:24, when step 3 closed" },
  { kind: "step", at: at("13:24"), n: 3, text: "closed", detail: "27 min in 2 attempts. Both gates passed." },
  {
    kind: "activity",
    at: at("13:24:30"),
    seconds: 95,
    actions: [
      act("13:24:30", "read", "the log of step 3, attempt 1"),
      act("13:24:50", "read", "internal/payments/fees_test.go"),
      act("13:25:10", "read", "internal/reconcile/match.go"),
      act("13:25:40", "run", "go test ./internal/payments -run FeeRounding", "4 passed"),
      act("13:26:05", "run", "go run ./cmd/payouts --match 2026-11", "15 of 20 matched"),
    ],
  },
  {
    kind: "agent",
    at: at("13:27"),
    who: "Build agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 180, cost: 0.41, actions: 5 },
    blocks: [
      "The first attempt passed its own tests and then failed `make check`. `TestFeeRounding` in [[internal/payments/fees_test.go:61]] expects each card fee to be rounded separately. The new code added the exact fees and rounded only the sum, so the result could differ from the bank's payout by a cent on a day with three or more payments.",
      "The second attempt rounds each fee before adding it, as the bank does:",
      {
        file: "internal/reconcile/match.go:48",
        code: "for _, p := range day.Payments {\n\tfee := p.Amount.Mul(rate).RoundHalfUp(2)\n\ttotal = total.Add(p.Amount.Sub(fee))\n}",
      },
      "I also ran the matching for November. 15 of the 20 payouts match to the cent. Each of the other 5 covers more than one day, because the bank pays Friday, Saturday, and Sunday together on Tuesday. Step 4 handles these payouts, so this result is expected.",
      "Should I continue with step 4?",
    ],
  },
  { kind: "you", at: at("13:31"), text: "could that rounding bite us anywhere else?" },
  {
    kind: "activity",
    at: at("13:31:15"),
    seconds: 40,
    actions: [
      act("13:31:15", "search", "Mul(rate)", "3 matches in 3 files"),
      act("13:31:28", "read", "internal/invoice/total.go"),
      act("13:31:44", "read", "cmd/monthend/report.go"),
      act("13:32:05", "edit", "TODO.md", "+1 −0"),
    ],
  },
  {
    kind: "agent",
    at: at("13:33"),
    who: "Build agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 110, cost: 0.17, actions: 4 },
    blocks: [
      "Yes, in one other place. Two more functions multiply by the card rate, and I checked both:",
      {
        list: [
          "[[internal/invoice/total.go:88]] already rounds each line, so it is correct.",
          "[[cmd/monthend/report.go:140]] adds the fees first and rounds the sum. The month-end report can be wrong by one cent for each day, which is up to 30 cents in November.",
        ],
      },
      "The report isn't part of this plan, so I didn't change it. I added an idea to `TODO.md` instead: round card fees per payment in the month-end report.",
    ],
  },
  { kind: "you", at: at("13:42"), text: "good, leave it there. carry on" },
  { kind: "session", at: at("13:43"), title: "New session for step 4", why: "Each attempt starts with an empty context. The new session gets the plan and its decisions." },
  { kind: "activity", at: at("13:43:10"), seconds: 830, actions: firstAttempt },
  {
    kind: "session",
    at: at("13:57"),
    title: "New session for attempt 2",
    why: "Attempt 1 ended after 14 min, because 2 of 38 tests in internal/reconcile failed. The new session gets the output of these tests.",
  },
  { kind: "activity", at: at("13:57:20"), seconds: 235, actions: secondAttempt.slice(0, 8) },
  {
    kind: "agent",
    at: at("14:01:30"),
    who: "Step 4",
    blocks: [
      "Both tests failed for the same reason. The payout of November 17 is 2,184.50, and the payments of the three days that it covers add up to 2,319.50. The payout is therefore 135.00 too low.",
      "One payment of 120.00 is marked `disputed` in [[internal/payments/status.go:34]], and the bank charged a fee of 15.00 for it. The matcher refuses this payout correctly, and the test should not expect a match.",
    ],
  },
  { kind: "activity", at: at("14:02:04"), seconds: 210, actions: secondAttempt.slice(8) },
];

const refund: Extract<Item, { readonly kind: "you" }> = { kind: "you", at: at("14:03"), text: "make sure a refund on the same day doesnt get counted as a fee" };

const answeredRefund: readonly Item[] = [
  { kind: "activity", at: at("14:07:30"), seconds: 680, actions: afterCheck },
  {
    kind: "agent",
    at: at("14:19"),
    who: "Step 4",
    turn: { model: "opus-5-5", effort: "high", seconds: 1320, cost: 1.72, actions: 37 },
    blocks: [
      "Everything works except the disputed payments, and a payout that crosses the end of a month now matches. I need a decision from you before I can finish the third todo, so I am stopping here with a question.",
    ],
  },
  { ...refund, delivered: "Delivered at 14:19, when step 4 stopped" },
  {
    kind: "activity",
    at: at("14:19:20"),
    seconds: 80,
    actions: [
      act("14:19:20", "read", "internal/bankfeed/row.go"),
      act("14:19:41", "edit", "internal/reconcile/match_test.go", "+12 −0"),
      act("14:20:10", "run", "go test ./internal/reconcile/...", "41 passed", 11),
    ],
  },
  {
    kind: "agent",
    at: at("14:21"),
    who: "Build agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 110, cost: 0.19, actions: 3 },
    blocks: [
      "A refund isn't counted as a fee. The bank uses the row type `REFUND` for refunds, and the matcher treats only `FEE` and `CHARGEBACK` rows as deductions.",
      "No test covered this case, so I added one with a refund of 40.00 on the day of a payout: [[internal/reconcile/match_test.go:204]]. The test passes.",
    ],
  },
];

export const disputeQuestion: Request = {
  id: "dispute",
  kind: "question",
  from: "Step 4",
  since: at("14:19"),
  ask: "What should happen to an invoice when the bank takes back a disputed payment?",
  short: "What should happen to a disputed invoice?",
  why: [
    "2 of the 20 payouts in November are too low for this reason. The bank takes the money back immediately and decides the dispute weeks later.",
  ],
  choices: [
    { label: "Keep the invoice paid, and hold the amount as disputed", why: "The owner gets no reminder while the bank decides. The ledger needs one new account for the held amounts.", recommended: true },
    { label: "Open the invoice again", why: "The owner owes the amount from that day, and the berth is listed as overdue." },
    { label: "Leave the payout unmatched", why: "The office has to resolve each payout by hand." },
  ],
  action: "Answer and continue step 4",
  write: "Or answer in your own words",
  then: "Step 4 continues with your answer, and the agent adds the answer to the decisions in the plan.",
};

const answer: readonly Item[] = [
  { kind: "you", at: at("14:33"), since: at("14:19"), text: "Keep the invoice paid, and hold the amount as disputed. put the 15.00 under bank charges", delivered: "Your answer to step 4 is now one of the decisions in the plan." },
  { kind: "activity", at: at("14:33:20"), seconds: 1100, actions: trace(at("14:33"), at("14:52"), 47, 41, [...reconcile, "internal/reconcile/dispute.go"]) },
  {
    kind: "agent",
    at: at("14:52"),
    who: "Step 4",
    turn: { model: "opus-5-5", effort: "high", seconds: 1140, cost: 1.21, actions: 47 },
    blocks: [
      "All 20 payouts of November now match. A disputed payment moves to the new account `1190 Disputed card payments`, and its fee goes to `6420 Bank charges`. The invoice stays paid.",
      "Someone has to move the 120.00 out of the disputed account after the bank decides. The plan has no step for that, so I added it to the decisions as an open point.",
    ],
  },
  { kind: "step", at: at("14:52"), n: 4, text: "closed", detail: "55 min of work in 3 attempts. Both gates passed." },
  { kind: "session", at: at("14:52"), title: "New session for step 5", why: "Each attempt starts with an empty context. The new session gets the plan and its decisions." },
];

const toReview: readonly Item[] = [
  { kind: "activity", at: at("14:52:21"), seconds: 1900, actions: trace(at("14:52"), at("15:24"), 71, 13, ["src/payments/UnmatchedTab.tsx", "src/api/payments.ts"]) },
  { kind: "you", at: at("15:31"), since: at("15:24"), text: "The Unmatched tab looks like the mockup you approved: yes", delivered: "You confirmed step 5." },
  { kind: "step", at: at("15:31"), n: 5, text: "closed", detail: "32 min, then 7 min waiting for you. Both gates passed." },
  { kind: "step", at: at("15:49"), n: 6, text: "closed", detail: "18 min. Both gates passed." },
  {
    kind: "agent",
    at: at("16:01"),
    who: "Review agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 720, cost: 1.93, actions: 52 },
    blocks: [
      "I read the plan and all 21 changed files. The changes do what the plan describes. I found three problems:",
      {
        ordered: true,
        list: [
          "[[cmd/nightly/reconcile.go:57]] sends the office the normal message even when the bank's file didn't arrive. The message should say that the file is missing.",
          "[[src/payments/MatchByHand.tsx:71]] accepts a note that contains only spaces.",
          "The disputed account has no page, so the office can see its balance only in the ledger export.",
        ],
      },
    ],
  },
  { kind: "activity", at: at("16:01:20"), seconds: 700, actions: trace(at("16:01"), at("16:14"), 33, 3, ["cmd/nightly/reconcile.go", "src/payments/MatchByHand.tsx"]) },
  {
    kind: "agent",
    at: at("16:14"),
    who: "Build agent",
    turn: { model: "opus-5-5", effort: "high", seconds: 780, cost: 1.12, actions: 33 },
    blocks: [
      "I fixed the first two, and all gates passed again. I didn't build a page for the disputed account, because the plan doesn't ask for one and it needs a decision about who may move money out of it. That is in the review's note.",
      "Both reviews are open in Eyeball. Their notes contain the commit messages and the text of the pull request, so you can change them before anything is published.",
    ],
  },
];

const codeReview: Request = {
  id: "review",
  kind: "code-review",
  from: "Boss",
  since: at("16:14"),
  ask: "Review the changes in Eyeball",
  short: "2 reviews are open in Eyeball",
  reviews: [
    { repo: "harbor-api", files: 16, added: 1183, removed: 62, lands: "Boss merges it into main" },
    { repo: "harbor-web", files: 4, added: 337, removed: 9, lands: "Boss opens a draft pull request" },
  ],
  action: "Open the first review",
  then: "After you approve both reviews, Boss runs the gates again and lands the changes without asking you again.",
};

const base = {
  id: "main",
  project: "harbor-ledger",
  title: "Reconcile card payments with the bank feed",
  name: "Card payments",
  kind: "build",
  started: at("12:31"),
  model: "opus-5-5",
  effort: "high",
  limit: 25,
} as const;

export function mainTask(stage: MainStage): Task {
  const shared = { ...base, steps: [step1, step2, step3, step4[stage], step5[stage], step6[stage], step7], stages: stages(stage) };
  switch (stage) {
    case "working":
      return {
        ...shared,
        state: "working",
        items: [...opening, { ...refund, delivered: "waiting" }],
        live: {
          output: [
            "go vet ./...",
            "staticcheck ./...",
            "go test ./...",
            "ok    harbor/ledger/internal/bankfeed     0.412s",
            "ok    harbor/ledger/internal/invoice      1.870s",
            "ok    harbor/ledger/internal/payments     0.655s",
          ],
        },
        context: { used: 122, of: 200, fresh: 160 },
        talkCost: 1.05,
        turnSince: at("13:57"),
        script: {
          say: {
            after: -4,
            who: "Step 4",
            text: "The code now removes the disputed payment and its fee from the group before it compares the sums. I am running all checks, because the statement export also uses `group.go`. If the checks pass, the remaining question for this todo is where the 120.00 belongs in the ledger.",
          },
          output: [
            { after: 5, line: "ok    harbor/ledger/internal/reconcile    2.204s" },
            { after: 11, line: "ok    harbor/ledger/internal/statement    6.918s" },
            { after: 17, line: "FAIL  harbor/ledger/internal/store        3.310s" },
          ],
          actions: [
            { after: 18, action: { kind: "read", target: "internal/store/payouts_test.go, lines 60 to 104" }, ends: { result: "1 test failed", failed: true } },
            { after: 24, action: { kind: "search", target: "SumByRef", result: "4 matches in 3 files" } },
            { after: 31, action: { kind: "edit", target: "internal/store/payouts.go", result: "+9 −4" } },
            { after: 38, action: { kind: "run", target: "go test ./internal/store/...", running: true, usual: "4 s" } },
            { after: 43, action: { kind: "run", target: "make check", running: true, usual: "1 min 50 s" }, ends: { result: "19 passed" } },
          ],
        },
      };
    case "question":
      return {
        ...shared,
        state: "needs-user",
        items: [...opening, ...answeredRefund],
        request: disputeQuestion,
        live: { output: [] },
        context: { used: 148, of: 200, fresh: 160 },
        talkCost: 1.24,
      };
    case "next":
      return {
        ...shared,
        state: "working",
        items: [...opening, ...answeredRefund, ...answer],
        live: { output: [] },
        context: { used: 19, of: 200, fresh: 160 },
        talkCost: 1.24,
        turnSince: at("14:52"),
        script: {
          say: { after: -3, who: "Step 5", text: "The mockup shows the missing amount in a separate column. The overdue tab already has a table with such a column, so I am reusing that table." },
          actions: [
            { after: 9, action: { kind: "edit", target: "src/payments/PaymentsTabs.tsx", result: "+6 −1" }, ends: { result: "+88 −0" } },
            { after: 17, action: { kind: "run", target: "npm test -- PaymentsTabs", running: true, usual: "6 s" } },
            { after: 24, action: { kind: "edit", target: "src/payments/UnmatchedTab.tsx", result: "+14 −9" }, ends: { result: "7 passed" } },
          ],
        },
      };
    case "review":
      return {
        ...shared,
        state: "needs-user",
        items: [...opening, ...answeredRefund, ...answer, ...toReview],
        request: codeReview,
        live: { output: [] },
        context: { used: 87, of: 200, fresh: 160 },
        talkCost: 4.29,
      };
  }
}

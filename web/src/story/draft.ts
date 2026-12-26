import { at } from "./format.js";
import type { Action, Task } from "./types.js";

const act = (time: string, kind: Action["kind"], target: string, result?: string): Action => ({ at: at(time), kind, target, seconds: 1, ...(result === undefined ? {} : { result }) });

/** A plan that is being written, 58 minutes in. */
export const draft: Task = {
  id: "draft",
  project: "harbor-ledger",
  title: "Send reminders for unpaid berths",
  name: "Unpaid reminders",
  kind: "draft",
  state: "working",
  started: at("13:08"),
  model: "opus-5-5",
  effort: "high",
  context: { used: 96, of: 200, fresh: 160 },
  talkCost: 2.15,
  limit: 15,
  turnSince: at("14:04"),
  doing: "Writing the plan, 3 open questions",
  steps: [],
  stages: [],
  live: {
    output: [],
    subagents: [
      { name: "Payments page", doing: "Reading how the tabs load their lists", since: at("14:05:10") },
      { name: "Outgoing mail", doing: "Looking for every place that sends mail", since: at("14:05:12") },
    ],
  },
  draft: {
    goal: [
      "Owners who haven't paid get a reminder 7 days after the due date and a second one after 21 days. The app sends the reminders by itself, and the office can stop any reminder on the day before it is sent.",
      "The reminders don't add a fee. This plan depends on Reconcile card payments, because a berth with a disputed payment must not get a reminder.",
    ],
    steps: [
      { title: "Decide who gets a reminder tomorrow", todos: ["List invoices that are 7 or 21 days late", "Leave out berths with a disputed payment", "Never list the same invoice twice for the same day"], gate: "go test ./internal/reminder/..." },
      { title: "Write and send the email", todos: ["Fill in the text under Email below", "Send at 08:00 in the marina's time zone", "Record what was sent on the invoice"], gate: "go test ./internal/notify/...", ack: "The test email that you sent to yourself is correct" },
      { title: "Print a letter for owners with no email", todos: ["Add a page for each of them to one PDF"], gate: "go test ./internal/statement/...", fresh: true },
    ],
    toWrite: ["Show the office tomorrow's list", "Turn the reminders on for one dock first"],
    open: [
      { text: "Where does the office see the list for tomorrow?", mine: false },
      { text: "Does the second reminder say anything different from the first?", mine: true },
      { text: "Who reads the replies from owners?", mine: true },
    ],
    settled: [
      { question: "When are the reminders sent?", answer: "They are sent 7 days and 21 days after the due date." },
      { question: "Does a reminder add a fee?", answer: "No. The reminder only asks for the payment." },
      { question: "Who sends the reminders?", answer: "The app sends them at 08:00. The office can remove a name from the list before then." },
      { question: "Do owners with a disputed payment get a reminder?", answer: "No. This plan waits for the plan that adds disputes.", fresh: true },
      { question: "Are the reminders translated?", answer: "Not in this plan. German will be a later plan.", fresh: true },
    ],
  },
  items: [
    { kind: "session", at: at("13:08"), title: "Draft started", why: "You asked for a plan to remind owners who pay late. Boss created a workspace with specs, harbor-api, and harbor-web." },
    {
      kind: "activity",
      at: at("13:08:20"),
      seconds: 190,
      actions: [
        act("13:08:20", "read", "internal/invoice/invoice.go"),
        act("13:08:40", "read", "internal/invoice/overdue.go"),
        act("13:09:05", "search", "DueOn", "23 matches in 9 files"),
        act("13:09:40", "read", "internal/notify/office.go"),
        act("13:10:15", "run", "psql ledger_dev -c 'select count(*) from owners where email is null'", "23"),
        act("13:10:50", "read", "internal/statement/render.go"),
      ],
    },
    {
      kind: "agent",
      at: at("13:12"),
      who: "Draft agent",
      turn: { model: "opus-5-5", effort: "high", seconds: 230, cost: 0.61, actions: 6 },
      blocks: [
        "The ledger already has most of what the reminders need. Every invoice has a due date, and [[internal/invoice/overdue.go:22]] lists the overdue invoices for the payments page. The app can't send mail to owners yet, because all of its current mail goes to the office.",
        "The work has three parts: deciding who gets a reminder, sending the reminders, and letting the office stop one. I have four questions before I write the steps:",
        {
          ordered: true,
          list: [
            "How many days after the due date should the first reminder be sent?",
            "Should a reminder add a fee, or only ask for the payment? You wrote both \"late fee\" and \"reminder\".",
            "Should the app send the reminders by itself, or should someone in the office press a button?",
            "What should happen for owners without an email address? There are 23 of them among the 212 owners.",
          ],
        },
      ],
    },
    { kind: "you", at: at("13:19"), text: "1. 7 days, then again at 21\n2. just ask, no fee for now\n3. by itself, but the office should be able to see what goes out before it does\n4. print a letter?" },
    { kind: "activity", at: at("13:19:20"), seconds: 95, actions: [act("13:19:20", "read", "internal/statement/letter.go"), act("13:19:58", "edit", "specs/harbor-ledger/unpaid-reminders.md", "+38 −0")] },
    {
      kind: "agent",
      at: at("13:22"),
      who: "Draft agent",
      turn: { model: "opus-5-5", effort: "high", seconds: 170, cost: 0.44, actions: 2 },
      blocks: [
        "That answers questions 1 and 2. Your third answer could mean one of two things:",
        {
          list: [
            "A list for the next morning: the office sees who will get a reminder and can remove names. The app sends the remaining reminders at 08:00.",
            "An approval: the app sends nothing until someone in the office approves the list.",
          ],
        },
        "The list also works while the office is closed. With the approval, someone checks every reminder before it is sent. I recommend the list, because the office is closed for four days a week in winter and the reminders would pile up.",
        "For question 4, the app can already create a PDF letter for statements, so printing a letter is a small change. I put the letter in a separate step, so you can drop it without changing the other steps. Do you want the list or the approval?",
      ],
    },
    { kind: "you", at: at("13:31"), text: "the list. but skip anyone with a payment in dispute, that would be embarrassing" },
    { kind: "activity", at: at("13:31:20"), seconds: 140, actions: [act("13:31:20", "search", "disputed", "3 matches in 2 files"), act("13:31:44", "read", "internal/payments/status.go"), act("13:32:30", "read", "specs/harbor-ledger/match-card-payouts.md")] },
    {
      kind: "agent",
      at: at("13:35"),
      who: "Draft agent",
      turn: { model: "opus-5-5", effort: "high", seconds: 230, cost: 0.52, actions: 3 },
      blocks: [
        "The ledger can't do that yet. A card payment can be marked `disputed`, but the mark isn't connected to the invoice. Step 4 of Reconcile card payments is adding this connection now.",
        "This plan can wait for that build, or it can start now with a check that always returns false until that build lands. I recommend waiting, because the tests would still pass if nobody ever replaced the empty check.",
      ],
    },
    { kind: "you", at: at("13:41"), text: "wait for it" },
    { kind: "you", at: at("13:41:40"), text: "what does the email actually say?" },
    { kind: "activity", at: at("13:42:15"), seconds: 120, actions: [act("13:42:15", "read", "internal/notify/templates/office.txt"), act("13:42:50", "run", "psql ledger_dev -c 'select language, count(*) from owners group by 1'", "en 181, de 31"), act("13:43:40", "edit", "specs/harbor-ledger/unpaid-reminders.md", "+27 −6")] },
    {
      kind: "agent",
      at: at("13:46"),
      who: "Draft agent",
      turn: { model: "opus-5-5", effort: "high", seconds: 225, cost: 0.58, actions: 3 },
      blocks: [
        "This is the first version. The text is part of the plan, so you can edit it there or tell me what to change.",
        {
          file: "The first reminder",
          code: "Subject: Invoice {number} for berth {berth}\n\nHello {name},\n\nInvoice {number} for {amount} was due on\n{due date}, and your payment hasn't arrived yet.\n\nIf you paid in the last three days, you can\nignore this message.\n\n{marina name}, {office phone}",
        },
        "The email allows for three days because the bank's file arrives one day late and card payments take up to two days. The app can't send translated mail yet, and 31 of the 212 owners have German as their language. Do you want both languages from the start?",
      ],
    },
    { kind: "you", at: at("14:04"), text: "fine for now, german later. can you check how the office would see that list? is there a page that fits" },
    {
      kind: "activity",
      at: at("14:04:20"),
      seconds: 90,
      actions: [
        act("14:04:20", "edit", "specs/harbor-ledger/unpaid-reminders.md", "+3 −1"),
        act("14:04:41", "read", "src/payments/PaymentsPage.tsx"),
        act("14:05:04", "read", "src/payments/PaymentsTabs.tsx"),
        { at: at("14:05:10"), kind: "subagent", target: "the payments page", running: true },
        { at: at("14:05:12"), kind: "subagent", target: "outgoing mail", running: true },
        act("14:05:30", "read", "docs/mockups/unmatched.html"),
      ],
    },
  ],
  script: {
    say: {
      after: -5,
      who: "Draft agent",
      text: "The list fits on the payments page. That page has the tabs Received and Overdue, and the card payments build is adding a third tab named Unmatched. A Reminders tab could use the same table, and the office already opens this page every morning.\n\nThe start page is the other option, because it shows a count for each kind of open work. I would put the list on the payments page and show only a count on the start page. I am checking how the tabs load their lists before I write the step.",
    },
    actions: [
      { after: 6, action: { kind: "read", target: "src/start/OpenWork.tsx" } },
      { after: 13, action: { kind: "search", target: "sendMail", result: "4 matches in 2 files" } },
    ],
  },
};

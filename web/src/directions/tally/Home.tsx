import { useRef, useState } from "react";
import type { ReactNode } from "react";

import { bossSession, costOf, setupLine } from "../../story/index.js";
import type { Item, Request, Task, Time } from "../../story/index.js";
import { useDesk, waitingForYou, workingNow } from "../../shared/desk.js";
import { Composer } from "./Composer.js";
import { Conversation } from "./Conversation.js";
import { Frame } from "./Frame.js";
import type { View } from "./Frame.js";
import { useBoss, useLink } from "./go.js";
import { stateNames, Swatch } from "./Graph.js";
import { GroupHead } from "./GroupHead.js";
import { Cross } from "./Marks.js";
import styles from "./Home.module.css";
import { Lists } from "./Lists.js";
import type { List } from "./Lists.js";
import { Missing } from "./Missing.js";
import { Projects } from "./Project.js";
import { useStart } from "./Start.js";
import { TaskGroup } from "./TaskRow.js";
import text from "./text.module.css";

export interface TallyHomeProps {
  readonly tasks: readonly Task[];
  readonly now: Time;
  readonly lists: readonly List[];
  /** The conversation with Boss so far. */
  readonly items: readonly Item[];
  readonly request?: Request;
  /** What a phone shows first: the tasks, or the conversation with Boss. */
  readonly first?: "side" | "talk";
  /** What stands in the place of the tasks when there are none. */
  readonly idle?: string;
  /** The form for a new task takes the place of the conversation. */
  readonly start?: boolean;
  /** What is written in it already. */
  readonly words?: string;
}

/** Boss's own page: every task with what it does, and the conversation with Boss in the place where a task has its own. */
export function TallyHome({ tasks, now: base, lists, items, request, first = "side", idle, start = false, words = "" }: TallyHomeProps): ReactNode {
  const desk = useDesk(tasks.length === 0 ? [placeholder(base)] : tasks, base, tasks[0]?.id ?? "none");
  const [view, setView] = useState<View>(start ? "talk" : first);
  const [ask, setAsk] = useState("");
  const [said, setSaid] = useState<readonly Item[]>([]);
  const [started, setStarted] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { now } = desk;
  const { go, world } = useBoss();
  const link = useLink();
  const seen = tasks.length === 0 ? [] : desk.tasks;
  const waiting = waitingForYou(seen);
  const working = workingNow(seen);
  const answer = (words: string) => {
    setStarted(true);
    setSaid((all) => [
      ...all,
      { kind: "you", at: now, text: words },
      {
        kind: "agent",
        at: now,
        who: "Boss",
        blocks: [
          words === request?.action
            ? `Both tasks are in the queue. There are currently ${working.length} agents working, which is the limit. Seed stock starts once a slot is available, and the draft for the frost warnings starts after it.`
            : "I haven't started any task yet. I am changing the two tasks as you described.",
        ],
      },
    ]);
  };
  const asked = started ? undefined : request;
  const form = useStart({
    words,
    onCancel: () => {
      go({ at: "home" });
    },
  });
  const empty = world.repositories.length === 0 || world.projects.length === 0;
  return (
    <Frame
      asked={asked?.id}
      form={start ? "Start a task" : undefined}
      composer={
        start ? form.bar : <Composer
          meter={{ ...bossSession, ...(items.length === 0 ? { context: { ...bossSession.context, used: 0 } } : {}), cost: costOf(items) }}
          now={now}
          onChange={setAsk}
          onSend={() => {
            setSaid((all) => [...all, { kind: "you", at: now, text: ask.trim(), delivered: "Delivered. Boss is reading the message." }]);
            setAsk("");
            setView("talk");
          }}
          to="Ask Boss, or describe a task"
          value={ask}
        />
      }
      id="home"
      line={start ? { name: "Start a task", state: form.state, held: false, opens: "Close", leave: () => { go({ at: "home" }); } } : { name: "Boss", state: waiting.length === 0 ? "No task is waiting for you" : `${waiting.length} waiting for you, ${working.length} working`, held: waiting.length > 0, opens: "Tasks" }}
      list={list}
      onView={setView}
      others={0}
      root={root}
      side={
        <div className={styles.wide}>
          {empty ? <Missing /> : seen.length === 0 && <p className={styles.idle}>{idle ?? "No agent is working, and no task is waiting for you."}</p>}
          <TaskGroup now={now} project tasks={waiting} title="Waiting for you" />
          <TaskGroup now={now} project tasks={working} title="Working" />
          <Unreadable />
          <Projects />
          <Lists lists={lists} />
        </div>
      }
      sideLabel="Tasks"
      talk={
        start ? form.body : <Conversation empty={empty ? "Ask Boss how it works or what is left to set up. Once you have a project, Boss can also start tasks from this conversation." : "Ask Boss what is happening or what to do next. Boss can see all tasks and plans, and it starts a task when you ask for one."} items={[...items, ...said]} list={list} now={now} onAnswer={answer} request={asked} usual={setupLine(bossSession)} />
      }
      title={
        <div className={styles.top}>
          <h1>Boss</h1>
          {seen.length > 0 && (
            <p className={styles.key}>
              {(["acting", "thinking", "idle"] as const).map((s) => (
                <span key={s}>
                  <Swatch state={s} /> {stateNames[s]}
                </span>
              ))}
            </p>
          )}
          <a className={styles.settings} {...link({ at: "settings" })}>
            Settings
          </a>
          {!empty && (
            <a className={text.quietButton} {...link({ at: "home", start: true })}>
              Start a task
            </a>
          )}
          <button
            className={`${text.quietButton} ${styles.toTalk}`}
            onClick={() => {
              setView("talk");
            }}
            type="button"
          >
            Conversation
          </button>
        </div>
      }
      view={view}
    />
  );
}

/** Tasks whose record Boss cannot read, with the error. The other tasks work (SERV-9). */
function Unreadable(): ReactNode {
  const { world } = useBoss();
  const list = world.unreadable ?? [];
  return list.length === 0 ? null : (
    <section>
      <GroupHead count={list.length} title="Can't be read" wide />
      <ul>
        {list.map((u) => (
          <li className={styles.unread} key={u.id}>
            <Cross />
            <code className={text.code}>{u.id}</code>
            <span>{u.error}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The desk needs a task to hold, and this screen has none. */
function placeholder(now: Time): Task {
  return { id: "none", project: "", title: "", name: "", kind: "build", state: "done", started: now, steps: [], stages: [], items: [], model: "opus-5-5", effort: "high", context: { used: 0, of: 1, fresh: 1 }, talkCost: 0, limit: 0 };
}

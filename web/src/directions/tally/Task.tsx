import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { clock, cost, count, currentStep, money, setupLine, span, waited } from "../../story/index.js";
import type { Task, Time } from "../../story/index.js";
import { running, useDesk, waitingForYou } from "../../shared/desk.js";
import { toTop } from "../../shared/scroll.js";
import { Composer, meterOf } from "./Composer.js";
import composer from "./Composer.module.css";
import conversation from "./Conversation.module.css";
import { Conversation } from "./Conversation.js";
import { Frame } from "./Frame.js";
import { useBoss } from "./go.js";
import { RemoveTask } from "./Removing.js";
import { HoldView, MakingView } from "./Making.js";
import type { Line, View } from "./Frame.js";
import { DraftPlanView, moment, Plan } from "./Plan.js";
import { ProjectLink } from "./Project.js";
import { Rail } from "./Rail.js";
import text from "./text.module.css";

/** What the task does, for the line that stays on a phone. */
function lineOf(task: Task, now: Time): Pick<Line, "state" | "time"> {
  if (task.ended !== undefined) {
    return { state: `${task.ended.words} at ${clock(task.ended.at)}` };
  }
  if (task.stopped !== undefined) {
    return { state: "Paused,", time: span(now - task.stopped) };
  }
  if (task.request !== undefined) {
    return { state: "Waiting for you,", time: span(now - task.request.since) };
  }
  if (task.making !== undefined) {
    return { state: "Creating the workspace,", time: span(task.making.from) };
  }
  const step = currentStep(task);
  if (task.hold !== undefined || (task.kind === "draft" && task.draft === undefined)) {
    return { state: task.doing ?? "Starting" };
  }
  if (step !== undefined) {
    const { words, time } = moment(task, now);
    return { state: `Step ${step.n} of ${task.steps.length}, ${words}`, time };
  }
  return { state: task.kind === "draft" ? `Draft, ${count(task.draft?.open.length ?? 0, "open question")}` : (task.doing ?? "Working") };
}

export interface TallyTaskProps {
  readonly tasks: readonly Task[];
  readonly now: Time;
  readonly selected?: string;
  readonly planOpen?: boolean;
  readonly detail?: boolean;
  readonly written?: string;
  /** Opens the conversation at this time instead of at its end. */
  readonly from?: Time;
  readonly keyboard?: number;
  /** Opens the plan at the question whether to remove the task. */
  readonly removing?: boolean;
  /** Send was pressed on the written message already. */
  readonly tried?: boolean;
  /** The written message was sent, and Boss has not answered. */
  readonly unsent?: boolean;
  /** The waiting message with this id is being changed. */
  readonly changing?: string;
  /** The details of the message box are open. */
  readonly details?: boolean;
}

/** One task: the list of all of them, its plan and its conversation. */
export function TallyTask({ tasks, now: base, selected = "main", planOpen = false, detail = false, written = "", from, keyboard, removing = false, tried = false, unsent = false, changing, details = false }: TallyTaskProps): ReactNode {
  const desk = useDesk(tasks, base, selected, written);
  const [view, setView] = useState<View>(planOpen || removing ? "side" : "talk");
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { current: task, now } = desk;
  const { world, acts, go } = useBoss();
  // A conversation that has just begun is shorter than a phone's screen, and the
  // title would stand right above the line that says the same. This is decided
  // when the task is opened, because a title that comes later moves the text.
  const [opened, setOpened] = useState({ id: task.id, led: task.items.length < 3 });
  if (opened.id !== task.id) {
    setOpened({ id: task.id, led: task.items.length < 3 });
  }
  const [held, setHeld] = useState(changing);
  const step = currentStep(task);
  const isRunning = running(task);
  const paused = task.state === "paused";
  const over = task.ended !== undefined;
  // A turn, a run or a landing works, or the task has to wait to start (TASK-13). Creating a workspace is none of these.
  const stoppable = task.state === "queued" || task.state === "waiting" || (task.state === "working" && task.making === undefined);
  const starts = task.making !== undefined && task.request === undefined ? "the workspace is ready" : task.hold === undefined ? undefined : "the task starts";

  useEffect(() => {
    if (view === "talk") {
      return;
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setView("talk");
      }
    };
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
    };
  }, [view]);

  const toRequest = () => {
    setView("talk");
    // On a phone the conversation is not on the page until the plan is closed.
    window.requestAnimationFrame(() => {
      const card = list.current?.querySelector<HTMLElement>("#request");
      if (root.current !== null && card !== null && card !== undefined) {
        toTop(root.current, card);
        card.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      }
    });
  };
  const wait = waited(task, now);
  return (
    <Frame
      asked={task.request?.id}
      atStep={detail}
      composer={
        over ? null : (
          <Composer
            above={
              paused ? (
                <div className={composer.paused}>
                  <p>Paused. {task.doing}.</p>
                  <button className={text.button} onClick={desk.resume} type="button">
                    Continue
                  </button>
                </div>
              ) : undefined
            }
            key={task.id}
            meter={meterOf(task, now, isRunning && step !== undefined ? `Step ${step.n}` : undefined)}
            note={
              starts !== undefined
                ? `The agent gets your message when ${starts}.`
                : paused
                  ? "Your message also continues the task."
                  : task.request?.amount !== undefined
                    ? "The agent gets your message when you have raised the limit."
                    : isRunning && step !== undefined
                      ? `The agent gets your message when step ${step.n} ends.`
                      : undefined
            }
            now={now}
            onChange={desk.write}
            onSend={desk.send}
            to={task.kind === "draft" ? "Message the draft agent" : "Message the build agent"}
            tried={tried}
            unsent={unsent}
            value={desk.draft}
            onStopTask={stoppable ? desk.pause : undefined}
            details={details}
          />
        )
      }
      from={from}
      id={task.id}
      keyboard={keyboard}
      led={opened.led}
      line={{ name: task.name, ...lineOf(task, now), held: task.request !== undefined, opens: "Plan" }}
      list={list}
      onView={setView}
      others={waitingForYou(desk.tasks).filter((t) => t.id !== task.id).length}
      rail={
        <Rail
          now={now}
          onSelect={(next) => {
            desk.select(next);
            setView("talk");
          }}
          task={task.id}
          tasks={desk.tasks}
        />
      }
      root={root}
      side={
        <>
          {task.making !== undefined && <MakingView folder={`${world.settings.folder}/${task.id}`} making={task.making} />}
          {task.hold !== undefined && <HoldView task={task} />}
          {task.kind === "build" ? <Plan detail={detail} now={now} onAsk={toRequest} task={task} /> : task.draft === undefined ? <p>The plan appears here while the agent writes it.</p> : <DraftPlanView task={task} />}
          {!over && <RemoveTask asked={removing} key={task.id} task={task} />}
        </>
      }
      sideLabel="Plan"
      talk={
        <Conversation
          after={
            over ? (
              <div className={conversation.after}>
                <p>This task has ended, so it has no message box. New work on this plan is a new task.</p>
                <p className={conversation.why}>The task cost {money(cost(task))}.</p>
              </div>
            ) : undefined
          }
          waiting={{
            held: desk.held ?? held,
            hold: (id) => {
              setHeld(undefined);
              desk.hold(id);
            },
            rewrite: (id, words) => {
              setHeld(undefined);
              desk.rewrite(id, words);
            },
            remove: desk.remove,
          }}
          items={task.items}
          list={list}
          now={now}
          onAnswer={(words) => {
            if (words === task.request?.other && task.request?.kind === "limit") {
              desk.pause();
            } else if (words === task.request?.other) {
              acts.remove(task, "keep");
              go({ at: "home" });
            } else {
              desk.answer(words);
            }
          }}
          onStop={isRunning ? desk.stop : undefined}
          request={task.request}
          until={paused ? "the task continues" : starts}
          stops={step === undefined ? "this turn" : `step ${step.n}`}
          usual={setupLine(task)}
        />
      }
      title={
        <>
          <h1>{task.title}</h1>
          <p>
            <ProjectLink name={task.project} />. {task.kind === "draft" ? "Draft, " : ""}
            {task.hold !== undefined || (paused && task.steps.length > 0 && task.steps.every((s) => s.attempts.length === 0)) ? "Not started" : span((task.ended?.at ?? now) - task.started)}
            {wait >= 60 && `, ${span(wait)} of it waiting for you`}
            {task.provisional === true && ". The name is provisional"}
          </p>
        </>
      }
      view={view}
    />
  );
}

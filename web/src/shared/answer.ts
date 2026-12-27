import { useState } from "react";

import type { Request } from "../story/index.js";

export interface AnswerForm {
  readonly choice: number | undefined;
  readonly choose: (i: number) => void;
  readonly own: string;
  readonly write: (text: string) => void;
  /** The answer as it will be sent, or nothing when there is none yet. */
  readonly text: string | undefined;
}

/** The user's answer to a request: a choice, or their own words, which win. */
export function useAnswer(request: Request): AnswerForm {
  const [choice, setChoice] = useState<number | undefined>(request.picked);
  const [own, setOwn] = useState(request.kept ?? "");
  const label = choice === undefined ? undefined : request.choices?.[choice]?.label;
  const plain = request.choices === undefined ? request.action : undefined;
  return {
    choice,
    choose: (i) => {
      setChoice(i);
      setOwn("");
    },
    own,
    write: (text) => {
      setOwn(text);
      if (text !== "") {
        setChoice(undefined);
      }
    },
    text: own.trim() !== "" ? own.trim() : (label ?? plain),
  };
}

// A tiny made-up version of the system behind claims automation. Claims wait in a topic, and a worker takes the next one
// as soon as it's done with the last. Nobody hands them out.

export interface Worker {
  /** The number of the claim it's working on. */
  claim?: number;
  /** Steps until that one is done. */
  left: number;
  done: number;
}

export interface Topic {
  waiting: readonly number[];
  workers: readonly Worker[];
  /** How many claims there have been so far. */
  pushed: number;
  done: number;
  /** Steps since the first of them were pushed. */
  steps: number;
}

export const BATCH = 40, MOST_WAITING = 120, MOST_WORKERS = 9;

/** Some claims are harder than others: from 2 to 6 steps. */
export const effort = (claim: number) => 2 + ((claim * 7) % 5);

export const isBusy = ({ waiting, workers }: Topic) => waiting.length > 0 || workers.some(worker => worker.claim !== undefined);

/** What the orchestrator does: every claim becomes a message. */
export function push(topic: Topic, count = BATCH): Topic {
  const claims = Array.from({ length: count }, (_, i) => topic.pushed + i + 1), fresh = !isBusy(topic);
  return {
    ...topic, waiting: [...topic.waiting, ...claims], pushed: topic.pushed + count,
    ...(fresh && { done: 0, steps: 0 }),
  };
}

export function tick(topic: Topic): Topic {
  const waiting = [...topic.waiting];
  let { done } = topic;
  const workers = topic.workers.map(worker => {
    let { claim, left, done: mine } = worker;
    if (claim !== undefined && --left === 0) {
      claim = undefined;
      mine++;
      done++;
    }
    if (claim === undefined && waiting.length) {
      claim = waiting.shift()!;
      left = effort(claim);
    }
    return { claim, left, done: mine };
  });
  return { ...topic, waiting, workers, done, steps: topic.steps + 1 };
}

export const addWorker = (topic: Topic): Topic => ({ ...topic, workers: [...topic.workers, { left: 0, done: 0 }] });

/** The last one leaves. What it was working on goes back to the front of the line. */
export function removeWorker(topic: Topic): Topic {
  const claim = topic.workers.at(-1)?.claim;
  return { ...topic, workers: topic.workers.slice(0, -1), waiting: claim === undefined ? topic.waiting : [claim, ...topic.waiting] };
}

export const START: Topic = push([1, 2, 3].reduce(addWorker, { waiting: [], workers: [], pushed: 0, done: 0, steps: 0 }));

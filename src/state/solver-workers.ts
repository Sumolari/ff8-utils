import type { Job, JobResults, JobRunner } from '@/logic/solver';

const MOST_WORKERS = 6;

interface Task {
  job: Job;
  resolve: (result: JobResults[Job['kind']]) => void;
  reject: (error: unknown) => void;
}

/** Runs the jobs of the solver in parallel, so that the page does not stop. */
export const createWorkers = () => {
  const count = Math.min(
    MOST_WORKERS,
    Math.max(1, (navigator.hardwareConcurrency || 2) - 1),
  );
  const create = () =>
    new Worker(new URL('../logic/solver.worker.ts', import.meta.url), {
      type: 'module',
    });
  // The workers load their code before the first question.
  const idle = Array.from({ length: count }, create);
  const busy = new Set<Worker>();
  let queue: Task[] = [];

  const next = () => {
    while (queue.length && (idle.length || busy.size < count)) {
      const worker = idle.pop() ?? create();
      const { job, resolve, reject } = queue.shift() as Task;
      busy.add(worker);
      worker.onmessage = ({ data }) => {
        busy.delete(worker);
        idle.push(worker);
        resolve(data);
        next();
      };
      worker.onerror = (event) => {
        busy.delete(worker);
        worker.terminate();
        reject(event);
      };
      worker.postMessage(job);
    }
  };

  const run: JobRunner = (job) =>
    new Promise((resolve, reject) => {
      queue.push({ job, resolve: resolve as Task['resolve'], reject });
      next();
    });

  /** The results of the old jobs are not necessary, and some of them are slow. */
  const cancel = () => {
    queue = [];
    for (const worker of busy) worker.terminate();
    busy.clear();
  };
  const close = () => {
    cancel();
    for (const worker of idle.splice(0)) worker.terminate();
  };
  return { run, cancel, close };
};

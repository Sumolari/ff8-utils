import type { Job, JobResults, JobRunner } from '@/logic/solver';
import type { GpuReply, GpuRequest } from '@/logic/solver-gpu.worker';

const MOST_WORKERS = 16;

interface Task {
  job: Job;
  resolve: (result: JobResults[Job['kind']]) => void;
  reject: (error: unknown) => void;
}

/** The graphics card plays the matches of the race, if the browser can use it. */
const createGpuWorker = (onBroken: (tasks: Task[]) => void) => {
  const worker = new Worker(
    new URL('../logic/solver-gpu.worker.ts', import.meta.url),
    { type: 'module' },
  );
  const tasks = new Map<number, Task>();
  let isReady = false;
  let lastId = 0;
  const send = (request: GpuRequest) => worker.postMessage(request);

  const stop = () => {
    isReady = false;
    worker.terminate();
    const left = [...tasks.values()];
    tasks.clear();
    onBroken(left);
  };
  worker.onerror = stop;
  worker.onmessage = ({ data }: MessageEvent<GpuReply>) => {
    if (data === 'ready') isReady = true;
    else if (data === 'broken') stop();
    else {
      tasks.get(data.id)?.resolve(data.tally);
      tasks.delete(data.id);
    }
  };
  /** Returns false if the job needs a usual worker. */
  const take = (task: Task) => {
    const { job } = task;
    if (!isReady || job.kind !== 'race' || !job.isLarge) return false;
    lastId++;
    tasks.set(lastId, task);
    send({ id: lastId, job });
    return true;
  };
  const cancel = () => {
    tasks.clear();
    if (isReady) send('cancel');
  };
  const close = () => worker.terminate();
  return { take, cancel, close, isReady: () => isReady };
};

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
  let isPaused = false;

  const gpu =
    'gpu' in navigator
      ? createGpuWorker((tasks) => {
          queue.unshift(...tasks);
          next();
        })
      : null;

  const next = () => {
    if (!isPaused && gpu) queue = queue.filter((task) => !gpu.take(task));
    while (!isPaused && queue.length && (idle.length || busy.size < count)) {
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
    gpu?.cancel();
    isPaused = false;
    for (const worker of busy) worker.terminate();
    busy.clear();
  };
  /** The jobs that already run finish. */
  const pause = (value: boolean) => {
    isPaused = value;
    next();
  };
  const close = () => {
    cancel();
    gpu?.close();
    for (const worker of idle.splice(0)) worker.terminate();
  };
  const hasGpu = () => gpu?.isReady() ?? false;
  return { run, cancel, close, pause, hasGpu };
};

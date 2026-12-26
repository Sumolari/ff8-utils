import { type Job, runJob } from './solver';

addEventListener('message', ({ data }: MessageEvent<Job>) =>
  postMessage(runJob(data)),
);

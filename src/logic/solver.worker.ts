import { addChoices, type SharedChoices, takeNewChoices } from './duel-games';
import { type Job, runJob } from './solver';

const channel = new BroadcastChannel('solver-choices');
channel.onmessage = ({ data }: MessageEvent<SharedChoices>) => addChoices(data);

addEventListener('message', ({ data }: MessageEvent<Job>) => {
  postMessage(runJob(data));
  const choices = takeNewChoices();
  if (choices) channel.postMessage(choices);
});

import { createDuelGpu, type RaceJob } from './duel-gpu';
import type { Tally } from './solver';

export type GpuRequest = { id: number; job: RaceJob } | 'cancel';
export type GpuReply = { id: number; tally: Tally } | 'ready' | 'broken';

const reply = (message: GpuReply) => postMessage(message);

const start = async () => {
  const adapter = await navigator.gpu?.requestAdapter({
    powerPreference: 'high-performance',
  });
  // Without a real graphics card, WebAssembly is faster.
  if (!adapter || adapter.info.isFallbackAdapter) return reply('broken');
  const gpu = await createDuelGpu(adapter);
  addEventListener('message', ({ data }: MessageEvent<GpuRequest>) => {
    if (data === 'cancel') return gpu.cancel();
    gpu.run(data.job).then(
      (tally) => reply({ id: data.id, tally }),
      () => reply('broken'),
    );
  });
  reply('ready');
};
start().catch(() => reply('broken'));

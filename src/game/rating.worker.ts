import type { CarSpec } from '../sim/car';
import { buildTrack } from '../sim/track';
import { TREMOLA } from '../sim/tremola';
import { climbTime } from './rating';

const track = buildTrack(TREMOLA);

self.onmessage = ({ data }: MessageEvent<{ key: string; spec: CarSpec }>): void => {
  self.postMessage({ key: data.key, time: climbTime(track, data.spec) });
};

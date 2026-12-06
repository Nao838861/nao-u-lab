import { sampleRoute } from './fieldroute.js';

self.onmessage = ({ data: { input, from, to, buffer } }) => {
  sampleRoute(input, from, to, new Float64Array(buffer));
  self.postMessage(buffer, [buffer]);
};

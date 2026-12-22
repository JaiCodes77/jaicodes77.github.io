import { buildSdf, type Placed } from "./sdf";

const scope = self as unknown as { onmessage: (e: MessageEvent<{ id: number; words: Placed[] }>) => void; postMessage: (m: unknown, move: Transferable[]) => void };

scope.onmessage = ({ data }) => {
  const sdf = buildSdf(data.words);
  scope.postMessage({ id: data.id, sdf }, [sdf.data.buffer]);
};

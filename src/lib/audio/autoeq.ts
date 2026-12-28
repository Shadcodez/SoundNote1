export type AutoProfile = {
  name: string;
  preamp: number;
  gains: number[];
};

const AUTO_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export { AUTO_HZ };

let list: AutoProfile[] | null = null;
let loading: Promise<AutoProfile[]> | null = null;

export function loadAutoEq(): Promise<AutoProfile[]> {
  if (list) return Promise.resolve(list);
  if (loading) return loading;
  loading = fetch("/autoeq.bin")
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("missing"))))
    .then((buffer) => {
      list = decode(buffer);
      return list;
    })
    .catch(() => {
      list = [];
      return list;
    });
  return loading;
}

export function searchAuto(query: string, limit = 40): AutoProfile[] {
  const needle = query.trim().toLowerCase();
  if (!list || needle.length < 2) return [];
  const hits: AutoProfile[] = [];
  for (const entry of list) {
    if (entry.name.toLowerCase().includes(needle)) {
      hits.push(entry);
      if (hits.length >= limit) break;
    }
  }
  return hits;
}

export function findAuto(name: string): AutoProfile | null {
  if (!list || !name) return null;
  return list.find((entry) => entry.name === name) ?? null;
}

function decode(buffer: ArrayBuffer): AutoProfile[] {
  const view = new DataView(buffer);
  if (view.byteLength < 6) return [];
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== "SNQE") return [];
  const count = view.getUint16(4, false);
  const out: AutoProfile[] = [];
  let offset = 6;
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < count; i++) {
    if (offset + 23 > view.byteLength) break;
    const length = bytes[offset] ?? 0;
    offset += 1;
    const name = new TextDecoder().decode(bytes.subarray(offset, offset + length));
    offset += length;
    const preamp = view.getInt16(offset, false) / 10;
    offset += 2;
    const gains: number[] = [];
    for (let band = 0; band < 10; band++) {
      gains.push(view.getInt16(offset, false) / 10);
      offset += 2;
    }
    out.push({ name, preamp, gains });
  }
  return out;
}

'use strict';
// 한반도 월드박스 — 저장 일꾼 (화면과 따로 도는 Web Worker)
// 세계를 바이트로 바꾸는 일(encode)만 화면 쪽에서 하고, 압축과 기기 저장소(IndexedDB)에 쓰는 일은 여기서 한다.
// (v3.1: 둘을 화면 쪽에서 하면 자동 저장 때마다 화면이 0.2~0.5초 멈췄다)
const DB = 'korea-worldbox', STORE = 'saves';
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('저장소를 열 수 없습니다'));
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
self.onmessage = async e => {
  const { id, slot, meta, buf, zip } = e.data;
  try {
    let data = new Blob([buf]);
    if (zip && typeof CompressionStream === 'function') data = await new Response(data.stream().pipeThrough(new CompressionStream('gzip'))).blob();
    const d = await db();
    await new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put({ meta, data }, slot); t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('저장이 취소되었습니다')); });
    self.postMessage({ id, ok: true });
  } catch (err) { self.postMessage({ id, ok: false, err: String((err && err.message) || err) }); }
};

'use strict';
// 한반도 월드박스 — 세계 저장·불러오기
// 세계 상태(Sim.S)는 고을·세력·군대가 서로를 가리키는 그물이라 JSON으로 바로 바꿀 수 없다.
// 그래서 한 번 나온 물건에 번호를 매기고, 다시 나오면 번호만 적는 방식으로 적는다.
// 큰 숫자 배열(영토·성벽 칸 등)은 JSON 대신 바이트 그대로 뒤에 붙이고, 전체를 gzip으로 줄여 브라우저 저장소(IndexedDB)에 넣는다.
// 인터넷 없이도 그 브라우저 안에서 저장·불러오기가 된다.
const KWSave = (() => {
  const MAGIC = 'KWB1';
  const TA = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array };

  // 저장하지 않는 칸: 불러올 때 지형으로 다시 센다 (고을의 논밭 후보 cand·그 테두리 cbox)
  const SKIP = new Set(['cand', 'cbox']);
  function encode(root) {
    const ids = new Map(), bufs = []; let off = 0;
    const enc = v => {
      if (v === null) return null;
      const t = typeof v;
      if (t === 'number') return Number.isFinite(v) ? v : { $n: String(v) };
      if (t === 'string' || t === 'boolean') return v;
      if (t === 'undefined') return { $u: 1 };
      if (t !== 'object') return { $u: 1 }; // 함수 등은 저장하지 않는다
      const seen = ids.get(v); if (seen !== undefined) return { $r: seen };
      const id = ids.size; ids.set(v, id);
      if (ArrayBuffer.isView(v)) {
        const c = v.constructor.name, bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
        const pad = (8 - (off % 8)) % 8; if (pad) { bufs.push(new Uint8Array(pad)); off += pad; }
        const o = off; bufs.push(bytes); off += bytes.length; // Blob이 만들어질 때 한 번 복사되므로 미리 복사하지 않는다
        return { $t: id, c, o, n: v.length };
      }
      if (Array.isArray(v)) {
        // 숫자만 든 배열(논밭 칸 목록 등)은 하나하나 살피지 않고 그대로 적는다
        let plain = true; for (let i = 0; i < v.length; i++) { const x = v[i]; if (typeof x !== 'number' || !Number.isFinite(x)) { plain = false; break; } }
        if (plain) return { $a: id, v };
        const a = new Array(v.length); for (let i = 0; i < v.length; i++) a[i] = enc(v[i]); return { $a: id, v: a }; }
      if (v instanceof Map) { const a = []; for (const [k, x] of v) a.push([enc(k), enc(x)]); return { $m: id, v: a }; }
      if (v instanceof Set) { const a = []; for (const x of v) a.push(enc(x)); return { $s: id, v: a }; }
      const o = {}; for (const k of Object.keys(v)) { const x = v[k]; if (typeof x === 'function' || SKIP.has(k)) continue; o[k] = enc(x); } return { $o: id, v: o };
    };
    const tree = enc(root);
    const json = new TextEncoder().encode(JSON.stringify(tree));
    // 머리(4글자 + JSON 길이) · JSON · 배열 바이트
    const head = new Uint8Array(8); for (let i = 0; i < 4; i++) head[i] = MAGIC.charCodeAt(i); new DataView(head.buffer).setUint32(4, json.length, true);
    const jpad = (8 - ((8 + json.length) % 8)) % 8;
    return new Blob([head, json, new Uint8Array(jpad), ...bufs]);
  }

  function decode(buf) {
    const u8 = new Uint8Array(buf);
    for (let i = 0; i < 4; i++) if (u8[i] !== MAGIC.charCodeAt(i)) throw new Error('저장 파일 형식이 아닙니다');
    const jl = new DataView(u8.buffer, u8.byteOffset).getUint32(4, true);
    const tree = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + jl)));
    const base = 8 + jl + ((8 - ((8 + jl) % 8)) % 8);
    const objs = [];
    const dec = v => {
      if (v === null || typeof v !== 'object') return v;
      if (v.$r !== undefined) return objs[v.$r];
      if (v.$u !== undefined) return undefined;
      if (v.$n !== undefined) return Number(v.$n);
      if (v.$t !== undefined) { const C = TA[v.c]; const bytes = u8.slice(base + v.o, base + v.o + v.n * C.BYTES_PER_ELEMENT); const a = new C(bytes.buffer); objs[v.$t] = a; return a; }
      if (v.$a !== undefined) { const a = new Array(v.v.length); objs[v.$a] = a; for (let i = 0; i < a.length; i++) a[i] = dec(v.v[i]); return a; }
      if (v.$m !== undefined) { const m = new Map(); objs[v.$m] = m; for (const [k, x] of v.v) m.set(dec(k), dec(x)); return m; }
      if (v.$s !== undefined) { const s = new Set(); objs[v.$s] = s; for (const x of v.v) s.add(dec(x)); return s; }
      if (v.$o !== undefined) { const o = {}; objs[v.$o] = o; for (const k of Object.keys(v.v)) o[k] = dec(v.v[k]); return o; }
      return v;
    };
    return dec(tree);
  }

  // gzip (브라우저가 지원하면)
  const canZip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  async function zip(blob) { if (!canZip) return blob; return await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob(); }
  async function unzip(blob) {
    const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    if (head[0] === 0x1f && head[1] === 0x8b) { if (!canZip) throw new Error('이 브라우저는 압축된 저장을 풀 수 없습니다'); return await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
    return await blob.arrayBuffer();
  }

  // ---------- IndexedDB ----------
  const DB = 'korea-worldbox', STORE = 'saves';
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      let r; try { r = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('저장소를 열 수 없습니다'));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  async function tx(mode, fn) { const d = await db(); return await new Promise((res, rej) => { const t = d.transaction(STORE, mode), st = t.objectStore(STORE); let out; const r = fn(st); if (r) r.onsuccess = () => { out = r.result; }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('저장이 취소되었습니다')); }); }
  const put = (slot, rec) => tx('readwrite', st => st.put(rec, slot));
  const get = slot => tx('readonly', st => st.get(slot));
  const del = slot => tx('readwrite', st => st.delete(slot));
  // 목록에는 큰 데이터 없이 요약만 돌려준다
  async function list() { const d = await db(); return await new Promise((res, rej) => { const out = {}; const t = d.transaction(STORE, 'readonly'); const r = t.objectStore(STORE).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; const v = c.value || {}; out[c.key] = { meta: v.meta, size: v.data ? v.data.size : 0 }; c.continue(); }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); }); }

  // 세계 → 저장 기록 { meta, data(Blob) }
  async function pack(state, meta) { const raw = encode(state); const data = await zip(raw); return { meta: Object.assign({ t: Date.now(), v: 1, raw: raw.size }, meta), data }; }
  // 저장 칸에 쓰기: 압축·저장소 쓰기는 저장 일꾼(save-worker.js)에게 넘겨 화면이 멈추지 않게 한다. 일꾼을 못 쓰면 여기서 한다
  let wk = null, wkId = 0; const wkWait = new Map();
  function worker() {
    if (wk === false) return null; if (wk) return wk;
    try { wk = new Worker(window.__kwbOta ? window.__kwbOta.url('save-worker.js') : 'save-worker.js'); // 앱이 스스로 받은 새 판이면 그 판의 일꾼 파일
      wk.onmessage = e => { const c = wkWait.get(e.data.id); if (!c) return; wkWait.delete(e.data.id); if (e.data.ok) c[0](true); else c[1](new Error(e.data.err)); };
      wk.onerror = ev => { if (ev && ev.preventDefault) ev.preventDefault(); wk = false; for (const c of wkWait.values()) c[1](new Error('저장 일꾼을 쓸 수 없습니다')); wkWait.clear(); };
    } catch (e) { wk = false; }
    return wk || null;
  }
  async function saveSlot(slot, state, meta) {
    const raw = encode(state), m = Object.assign({ t: Date.now(), v: 1, raw: raw.size }, meta), w = worker();
    if (w) { try { const buf = await raw.arrayBuffer(), id = ++wkId; return await new Promise((res, rej) => { wkWait.set(id, [res, rej]); w.postMessage({ id, slot, meta: m, buf, zip: canZip }, [buf]); }); } catch (e) { console.warn('저장 일꾼 실패, 직접 저장', e); } }
    await put(slot, { meta: m, data: await zip(raw) }); return true;
  }
  async function unpack(rec) { if (!rec || !rec.data) throw new Error('저장된 세계가 없습니다'); return decode(await unzip(rec.data)); }

  return { encode, decode, zip, unzip, put, get, del, list, pack, unpack, canZip, saveSlot };
})();
window.KWSave = KWSave;

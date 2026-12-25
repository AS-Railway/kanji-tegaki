// 認識を画面と別の場所で動かし、書き心地を止めないようにする
importScripts('recognizer.js');
let db = null, baked = [], mine = [], all = [];
const mix = () => { all = db.concat(Tegaki.loadMine(baked.concat(mine), db)); };
async function boot() {
  const r = await fetch('data/index.json');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const rd = r.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length;
    postMessage({ type: 'progress', got });
  }
  db = Tegaki.load(JSON.parse(await new Blob(parts).text()));
  // 作者の手書きデータ（公開版に組み込み済みのもの）。なくても動く
  try { const k = await fetch('data/kuse.json'); if (k.ok) baked = await k.json(); } catch {}
  try { const h = await fetch('data/hitsujun.json'); if (h.ok) baked = baked.concat(Object.entries(await h.json()).map(([k, raw]) => [k, Tegaki.encode(Tegaki.unpack(raw))])); } catch {}
  mix();
  postMessage({ type: 'ready', count: db.length });
}
boot().catch(e => postMessage({ type: 'error', text: String(e.message || e) }));
onmessage = ({ data: d }) => {
  if (d.mine) { mine = d.mine; if (all.length) mix(); return; }
  if (all.length) postMessage({ type: 'result', id: d.id, list: Tegaki.recognize(d.strokes, all) });
};

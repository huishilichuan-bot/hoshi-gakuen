/* ほしの学園 — オフライン用サービスワーカー */
const CACHE = "hoshi-gakuen-v1.21.0";
const ASSETS = ["./", "./index.html", "./legal.html", "./privacy.html", "./terms.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./icons/icon-maskable-512.png", "./styles.css", "./app.css", "./consent.js", "./q-util.js", "./q-txt.js", "./q-soc-v2.js", "./q-soc-yomi.js", "./q-sci-yomi.js", "./q-skill-yomi.js", "./q-soc-v2-6.js", "./q-soc-v2-j.js", "./q-jpmap-data.js", "./q-worldmap-data.js", "./q-maps.js", "./q-soc-v2-35.js", "./q-v17-gen.js", "./q-sci-v2-34.js", "./q-sci-v2-5.js", "./q-sci-v2-6.js", "./q-sci-v2-7.js", "./q-sci-v2-8.js", "./q-sci-v2-9.js", "./q-life-v2.js", "./q-tech-v2-7.js", "./q-tech-v2-8.js", "./q-tech-v2-9.js", "./q-home-v2-7.js", "./q-home-v2-8.js", "./q-home-v2-9.js", "./q-music-v2-7.js", "./q-music-v2-8.js", "./q-music-v2-9.js", "./q-art-v2-7.js", "./q-art-v2-8.js", "./q-art-v2-9.js", "./q-pe-v2-7.js", "./q-pe-v2-8.js", "./q-pe-v2-9.js", "./q-ja-v2.js", "./q-ja-v2-b.js", "./q-ja-yomi.js", "./q-jhs-prac.js", "./q-tech.js", "./q-home.js", "./q-music.js", "./q-art.js", "./q-pe.js", "./q-math-e1.js", "./q-math-e2.js", "./q-math-e3.js", "./q-math-j.js", "./q-math-extra.js", "./q-life.js", "./q-sci.js", "./q-sci-j.js", "./q-soc.js", "./q-soc-j.js", "./q-ja.js", "./q-ja-b.js", "./q-en.js", "./q-en-b.js", "./q-extra.js", "./q-more.js", "./q-tables.js", "./q-formats.js", "./q-figs.js", "./q-gaps.js", "./q-t-sci.js", "./q-t-soc.js", "./q-t-lang.js", "./q-kanji-data.js", "./q-kanji.js", "./kj-term.js", "./q-ui.js", "./q-fig.js", "./q-v15-math.js", "./q-v15-math-j.js", "./q-v15-sci.js", "./q-v15-soc.js", "./q-mx.js", "./q-math-yomi.js", "./q-en4-yomi.js", "./q-math-v2.js", "./q-precalc.js",
  "./memo.js", "./q-balance.js", "./q-expand.js", "./voice.js", "./gk-data.js", "./gakuen.js", "./img/gk/himuro.webp","./img/gk/himuro-face.webp","./img/gk/hinata.webp","./img/gk/hinata-face.webp","./img/gk/ren.webp","./img/gk/ren-face.webp","./img/gk/mirai.webp","./img/gk/mirai-face.webp","./img/gk/shota.webp","./img/gk/shota-face.webp","./img/gk/shiori.webp","./img/gk/shiori-face.webp","./img/gk/rika.webp","./img/gk/rika-face.webp","./img/gk/yosuke.webp","./img/gk/yosuke-face.webp","./img/gk/gift/candy.webp","./img/gk/gift/cookie.webp","./img/gk/gift/wagashi.webp","./img/gk/gift/flower.webp","./img/gk/gift/cake.webp","./img/gk/gift/bouquet.webp","./img/gk/gift/star.webp", "./audio.js", "./q-en4-pool.js", "./q-en4-audio.js", "./q-en4-core.js", "./q-en4-dlg.js", "./q-en4-e.js", "./q-en4-e6.js", "./q-en4-read-e.js", "./q-en4-j1.js", "./q-en4-j2.js", "./q-en4-j3.js", "./q-en4-pass1.js", "./q-en4-pass2.js", "./q-en4-pass3a.js", "./q-en4-pass3b.js", "./q-en4-pass3c.js", "./q-en4-reg.js", "./en4-ui.js", "./chars.js", "./games.js", "./chess.js", "./games-board.js", "./games-action.js", "./games-core.js", "./games-new-board.js", "./games-new-puzzle.js", "./games-casual.js", "./games-new-action.js", "./games-new-cards.js", "./icons.js", "./games-pro.js", "./games-sports.js", "./games-arcade.js", "./games-remaster.js", "./games-kit.js", "./games-race2.js", "./games-run2.js", "./games-shoot2.js", "./games-battle2.js", "./games-action2.js", "./games-catalog.js", "./games-fx.js", "./games-race3d.js", "./games-race3d-set.js", "./games-kart.js", "./games-3d-kit.js", "./games-3d-sports.js", "./games-3d-climb.js", "./games-3d-battle.js", "./games-3d-action.js", "./games-keys.js", "./exam.js", "./growth.js", "./app.js", "./firebase-config.js", "./hm-merge.js", "./auth.js"];
// 英語の声（audio/ の録音ファイル）は名前が中身のハッシュなので変わらない。使ったものだけを別のキャッシュにためて、版が変わっても消さない
const AUDIO_CACHE = "hoshi-gakuen-audio-v1";
// 新しい版を入れるとき、ブラウザの古い一時保存（最大10分）を使わず、かならずサーバーの最新を取る
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((u) => fetch(new Request(u, { cache: "reload" })).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return c.put(u, r); })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Firebase / Google（ログイン・クラウド保存）の通信は、キャッシュせずそのままネットへ
  if (req.method !== "GET" || url.origin !== location.origin || /firebase|googleapis|gstatic|google\.com/.test(url.hostname) || url.pathname.startsWith("/__/")) return;
  // 管理画面はいつも最新を
  if (/\/admin\.html$/.test(url.pathname)) return;
  if (url.pathname.includes("/audio/")) {
    // Range（部分）リクエストもキャッシュの全体から返す（Safari の <audio> は Range で読む）
    e.respondWith(caches.open(AUDIO_CACHE).then((c) => c.match(req.url, { ignoreSearch: true }).then((hit) => {
      if (hit) return rangeOf(req, hit);
      return fetch(url.href, { mode: "same-origin", credentials: "same-origin" }).then((res) => { if (res.ok && res.status === 200) { c.put(req.url, res.clone()); return rangeOf(req, res); } return res; });
    })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return res; }).catch(() => (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
async function rangeOf(req, res) {
  const r = req.headers.get("range"); if (!r) return res;
  const m = /bytes=(\d*)-(\d*)/.exec(r); if (!m) return res;
  const buf = await res.clone().arrayBuffer(), size = buf.byteLength;
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: "Partial Content", headers: { "Content-Type": res.headers.get("Content-Type") || "audio/mp4", "Content-Range": "bytes " + start + "-" + end + "/" + size, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" } });
}
// 毎日のおしらせをタップしたら、アプリを開く
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { for (const c of cs) if ("focus" in c) return c.focus(); return self.clients.openWindow("./"); })); });

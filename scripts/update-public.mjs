// YouTube と TikTok の「ログインなしで見られる数字」を data/latest.json に書く。
// 鍵もログインも使わない。GitHub Actions(1日1回)と、パソコンの3時間ごとの更新の両方から呼ばれる。
// 今日の分がもう取れていれば何もしない(1日1回)。取れなかった項目は前回の値のまま残す。
// 状態は youtube.public.status と tiktok.profile.status に書く(meta には書かない。パソコン側の更新とぶつからないように)。
import fs from 'node:fs';

const FILE = 'data/latest.json';
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
const force = process.argv.includes('--force');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+1' } });
  if (!r.ok) throw new Error(`${r.status} ${new URL(url).host}`);
  return r.text();
}
const done = (o) => o && o.asof === today && o.status === 'ok' && !force;
const num = (s) => { // "1.2K" → 1200
  const m = String(s).replace(/,/g, '').match(/([\d.]+)\s*([KM]?)/i);
  if (!m) return null;
  return Math.round(parseFloat(m[1]) * ({ K: 1e3, M: 1e6 }[m[2].toUpperCase()] || 1));
};
let changed = false;

// ---- YouTube ----
const yp = data.youtube?.public;
if (yp && !done(yp)) {
  const errors = [];
  const ch = yp.channel_id;
  // 新しい動画を RSS(最新15本)から足す。3つのシリーズの動画だけ。
  try {
    const xml = await page(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch}`);
    for (const e of xml.split('<entry>').slice(1)) {
      const id = (e.match(/<yt:videoId>([^<]+)</) || [])[1];
      const title = ((e.match(/<title>([^<]+)</) || [])[1] || '').replace(/&amp;/g, '&');
      if (!id || yp.videos.some((v) => v.id === id)) continue;
      const ep = title.match(/第(\d+)(話|回)/);
      let series = null, short = title;
      if (title.includes('異世界デバッガー')) { series = '異世界デバッガー'; short = `第${ep?.[1] ?? '?'}話 ${(title.split('】')[1] || title).split('｜')[0]}`; }
      else if (title.includes('闘病記')) { series = '闘病記'; short = `第${ep?.[1] ?? '?'}回 ${title.split('｜')[0].replace('闘病記', '').trim()}`; }
      else if (title.startsWith('ブラウザで動く')) { series = 'ブラウザゲーム'; short = title.replace(/^ブラウザで動く\s*/, ''); }
      if (!series) continue;
      const views = num((e.match(/<media:statistics views="(\d+)"/) || [])[1] ?? 0) ?? 0;
      yp.videos.unshift({ series, title: short.slice(0, 40), views, id });
    }
  } catch (e) { errors.push('RSS ' + e.message); }

  // 登録者数(チャンネルのページ)
  try {
    const html = await page(`https://www.youtube.com/channel/${ch}?hl=en`);
    const m = html.match(/"([\d.,]+[KM]?) subscribers?"/);
    const n = m && num(m[1]);
    if (n == null) throw new Error('登録者数が見つからない');
    yp.subs = n;
    const vm = html.match(/"([\d,]+) videos?"/);
    if (vm) yp.channel_videos = num(vm[1]);
  } catch (e) { errors.push('登録者 ' + e.message); }

  // 動画ごとの再生数(各動画のページ)
  let ok = 0;
  for (const v of yp.videos) {
    try {
      const html = await page(`https://www.youtube.com/watch?v=${v.id}&hl=en`);
      const m = html.match(/"videoDetails":\{.*?"viewCount":"(\d+)"/s);
      if (!m) throw new Error('再生数が見つからない');
      v.views = Number(m[1]);
      ok++;
    } catch (e) { if (errors.length < 8) errors.push(`${v.id} ${e.message}`); }
    await sleep(700);
  }
  yp.views = yp.videos.reduce((s, v) => s + (+v.views || 0), 0);
  const allOk = ok === yp.videos.length && !errors.some((e) => e.startsWith('登録者'));
  if (ok > 0) yp.asof = today;
  yp.status = allOk ? 'ok' : 'error';
  yp.error = allOk ? undefined : `${ok}/${yp.videos.length}本取得。${errors.join(' / ')}`.slice(0, 300);
  console.log('youtube', yp.status, `${ok}/${yp.videos.length}`, yp.error || '');
  changed = true;
}

// ---- TikTok(公開プロフィール) ----
const tp = data.tiktok?.profile;
if (tp && tp.account && !done(tp)) {
  try {
    const html = await page(`https://www.tiktok.com/@${tp.account}?lang=ja-JP`);
    let stats;
    const s = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s);
    if (s) stats = JSON.parse(s[1])?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo?.stats;
    if (!stats) {
      const g = (k) => { const m = html.match(new RegExp(`"${k}":(\\d+)`)); return m ? Number(m[1]) : undefined; };
      stats = { followerCount: g('followerCount'), followingCount: g('followingCount'), heartCount: g('heartCount') ?? g('heart') };
    }
    if (stats.followerCount == null) throw new Error('数字が見つからない(TikTok に止められた可能性)');
    Object.assign(tp, { followers: stats.followerCount, following: stats.followingCount, likes: stats.heartCount ?? tp.likes, asof: today, status: 'ok' });
    delete tp.error;
  } catch (e) {
    Object.assign(tp, { status: 'error', error: String(e.message).slice(0, 200) });
  }
  console.log('tiktok', tp.status, tp.error || '');
  changed = true;
}

if (changed) fs.writeFileSync(FILE, JSON.stringify(data, null, 1));
else console.log('今日の分は取得済みのため、何もしません');

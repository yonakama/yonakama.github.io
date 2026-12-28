// 泣きやみ隊の音のページ。押したら鳴らし、もう1回押したら止める。外へは何も送らない
(() => {
  const words = JSON.parse(document.getElementById('words').textContent);
  const ones = [...document.querySelectorAll('.one')];
  const state = document.querySelector('.state');
  // iPhone ではストアを先に。それ以外では、このまま使える Web 版を先に置き、読み上げ順もそろえる。
  if (words.webFirst || !/iPhone|iPod/i.test(navigator.userAgent)) {
    for (const group of document.querySelectorAll('.go')) {
      const store = group.querySelector('a.store:not(.web)'), web = group.querySelector('a.web');
      if (!store || !web) continue;
      store.className = 'ios';
      web.classList.add('store');
      group.insertBefore(web, store);
    }
  }
  // 紹介ページと同じ項目だけを引き継ぐ。合言葉、任意の入力やフラグメントを転送しない。
  const query = new URLSearchParams(location.search);
  for (const a of document.querySelectorAll('a.web, .languages a, .example')) {
    const dest = new URL(a.href);
    const initial = dest.search;
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
      const value = query.get(key);
      if (value && /^[\p{L}\p{N}._-]{1,72}$/u.test(value)) dest.searchParams.set(key, value);
    }
    if (dest.search !== initial) a.href = dest.pathname + dest.search + dest.hash;
  }
  const made = {};
  let on = null, soft = 0, request = 0;
  const audio = (k) => {
    if (made[k]) return made[k];
    const a = new Audio('/hush/' + k + '.m4a');
    a.loop = true; a.preload = 'auto';
    // 電話や、ロック画面の停止ボタンで止まったとき
    a.addEventListener('pause', () => { if (on === k && a.paused) { clearInterval(soft); on = null; show(); } });
    return (made[k] = a);
  };
  // 泣いているあいだに待たせない。通信を節約したい人のぶんは、押してから読む
  if (!navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => ones.forEach((b) => audio(b.dataset.sound)), 400));

  function show() {
    for (const b of ones) {
      const mine = b.dataset.sound === on;
      b.setAttribute('aria-pressed', String(mine));
      // 鳴っているあいだ、もう1匹の札は「だめなら、○○に交代」
      b.querySelector('.do').textContent = mine ? words.playing : on ? words.swap.replace('{0}', words.names[b.dataset.id]) : words.play;
    }
    document.body.classList.toggle('on', !!on);
  }
  function stop() { const k = on; on = null; clearInterval(soft); if (k) made[k].pause(); show(); }
  function play(k) {
    const ticket = ++request, was = on; on = null; clearInterval(soft);
    if (was) made[was].pause();
    const a = audio(k); on = k; state.textContent = ''; show();
    // 急に大きな音を出さない（iPhone の Safari は、音量を変えられないので本体の音量のまま）
    a.currentTime = 0; a.volume = 0.25;
    soft = setInterval(() => { const before = a.volume; a.volume = Math.min(0.9, before + 0.05); if (a.volume >= 0.9 || a.volume <= before) clearInterval(soft); }, 120);
    a.play().catch(() => { if (ticket === request && on === k) { clearInterval(soft); on = null; show(); state.textContent = words.again; } });
    if ('mediaSession' in navigator) {
      const b = ones.find((x) => x.dataset.sound === k);
      navigator.mediaSession.metadata = new MediaMetadata({ title: words.sounds[b.dataset.id], artist: words.names[b.dataset.id] + ' · ' + words.brand, artwork: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('pause', stop);
      navigator.mediaSession.setActionHandler('play', () => play(k));
    }
  }
  for (const b of ones) b.addEventListener('click', () => (on === b.dataset.sound ? stop() : play(b.dataset.sound)));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  for (const a of document.querySelectorAll('.go a')) a.addEventListener('click', stop);
  addEventListener('pagehide', stop);
})();

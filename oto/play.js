// 操作するまで音源を読まない。時間の基準は、音を替えても変わらない終了時刻。
(() => {
  const get = id => document.getElementById(id);
  const sounds = [...document.querySelectorAll('[data-sound]')];
  const timers = [...document.querySelectorAll('[data-min]')];
  const dark = document.querySelector('dialog');
  const session = navigator.mediaSession;
  let choice = sounds.find(b => b.getAttribute('aria-pressed') === 'true');
  let minutes = 15, end = 0, active = null, interval, context;
  const name = () => choice.textContent;
  const deadline = () => new Date(end).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const describe = () => name() + 'を再生中・' + deadline() + 'に停止';

  function show(message) {
    get('play').classList.toggle('playing', !!active);
    get('label').textContent = name() + (active ? 'を止める' : 'を再生');
    get('state').textContent = message;
    get('dim').disabled = !active;
    get('stop').hidden = !active;
    get('darkState').textContent = message;
    for (const b of sounds) b.setAttribute('aria-pressed', String(choice === b));
    for (const t of timers) t.setAttribute('aria-pressed', String(+t.dataset.min === minutes));
    if (session) session.playbackState = active ? 'playing' : 'paused';
  }

  function release() {
    clearInterval(interval);
    const old = active;
    active = null;
    if (!old) return;
    old.audio.pause();
    old.audio.removeAttribute('src');
    old.audio.load();
    old.source?.disconnect();
    old.gain?.disconnect();
  }

  function stop(message = '停止しました') {
    release();
    end = 0;
    show(message);
    if (dark.open) get('back').focus();
    context?.suspend().catch(() => {});
  }

  // 本体でしか音量を変えられないブラウザでは、対応していれば Web Audio 側で絞る。
  function volume(player) {
    const { audio } = player;
    try {
      audio.volume = 0.25;
      if (audio.volume === 0.25) return value => { audio.volume = value; };
    } catch { /* 端末の音量を使う場合がある */ }
    try {
      context ??= new AudioContext();
      player.gain = context.createGain();
      player.source = context.createMediaElementSource(audio);
      player.source.connect(player.gain).connect(context.destination);
      context.resume().catch(() => { if (active === player) fail(); });
      return value => { player.gain.gain.value = value; };
    } catch {
      if (player.source) throw new Error('音量の設定に失敗しました');
      get('volume').hidden = false;
      return () => {};
    }
  }

  function tick() {
    if (!active) return;
    const now = Date.now();
    if (now >= end) return stop('タイマーで停止しました');
    // 音の切り替え時も、小さくなった音を急に戻さない。
    const rise = Math.min(1, Math.max(0, now - active.start) / 1500);
    active.level((0.12 + rise * 0.38) * Math.min(1, (end - now) / 30000));
  }
  const fail = () => stop('再生できませんでした。通信や端末の設定を確かめて、もう一度お試しください。');
  function play(button) {
    const now = Date.now();
    if (active && now >= end) return tick();
    release();
    choice = button;
    end ||= now + minutes * 60000;
    get('volume').hidden = true;
    const audio = new Audio();
    const player = { audio, start: now };
    active = player;
    const current = fn => () => { if (active === player) fn(); };
    const start = () => audio.play().catch(current(fail));
    try {
      player.level = volume(player);
      tick();
      audio.addEventListener('playing', current(() => show(describe())));
      audio.addEventListener('pause', current(() => {
        if (audio.paused && !audio.ended) stop('音が止まりました。続けるには再生を押してください。');
      }));
      // バックグラウンドで時計が間引かれても、次の一周に入る前に期限を確かめる。
      audio.addEventListener('timeupdate', current(tick));
      audio.addEventListener('ended', current(() => {
        tick();
        if (active === player) { audio.currentTime = 0; start(); }
      }));
      audio.addEventListener('error', current(fail));
      audio.src = '/oto/' + button.dataset.sound + '.m4a';
      interval = setInterval(tick, 250);
      show('読み込み中…');
      start();
    } catch { fail(); return; }
    if (session && window.MediaMetadata) {
      session.metadata = new MediaMetadata({ title: name(), artist: 'よなかま' });
    }
  }

  if (session) {
    const actions = { play: () => { if (!active) play(choice); }, pause: () => stop(), stop: () => stop() };
    for (const [action, fn] of Object.entries(actions)) {
      try { session.setActionHandler(action, fn); } catch { /* 未対応の操作は使わない */ }
    }
  }
  get('play').onclick = () => active ? stop() : play(choice);
  for (const b of sounds) b.onclick = () => active && b === choice ? stop() : play(b);
  for (const t of timers) t.onclick = () => {
    minutes = +t.dataset.min;
    if (active) end = Date.now() + minutes * 60000;
    show(active ? describe() : minutes + '分で停止');
  };
  get('dim').onclick = () => dark.showModal();
  get('back').onclick = () => { dark.close(); (active ? get('dim') : get('play')).focus(); };
  dark.oncancel = () => { if (!active) get('play').focus(); };
  get('stop').onclick = () => stop();
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pagehide', () => {
    if (active) stop();
    if (dark.open) dark.close();
  });
  get('controls').hidden = false;
})();

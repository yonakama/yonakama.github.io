// URLは表示する場面と安全な流入元だけに使う。アプリへの遷移はリンクを押したときだけ。
(() => {
  'use strict';
  const get = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const copy = JSON.parse(get('#copy').textContent);
  const params = new URLSearchParams(location.search);
  const lang = new URL(get('#web').href).searchParams.get('lang');
  const source = params.get('utm_source') || '';
  const organic = /^org_(?:x|threads)_(?:en|tw|kr)_(feed|study)$/.exec(source);
  const allowed = s => ['open', 'feed', 'study'].includes(s);
  const requested = params.get('scene');
  const button = get('.demo');
  const web = get('#web');
  const start = get('#web span');
  const initialLabel = start.textContent;
  // 台湾・韓国の授乳中の人への募集は、インストール不要でそのまま試せる入口。ほかの流入元は従来どおり。
  const webInvite = (lang === 'zh' && source === 'org_x_tw_feed') || (lang === 'ko' && source === 'org_x_kr_feed');
  if (webInvite && copy.webFeed) {
    web.after(get('.free'));
  } else if (copy.native && /iPhone|iPod/i.test(navigator.userAgent)) {
    const store = get('.store');
    web.before(store);
    web.classList.remove('primary');
    store.classList.add('primary');
  }
  const translation = get('#translation');
  const message = get('#message');
  let example = -1;
  const menu = get('.languages');
  const safe = new URLSearchParams();
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const value = params.get(key);
    if (value && /^[\p{L}\p{N}._-]{1,72}$/u.test(value)) safe.set(key, value);
  }

  function show(topic) {
    const lines = copy.topics[topic];
    root.dataset.topic = topic;
    get('#headline').textContent = lines.title;
    for (const id of ['intro', 'extra', 'detail']) get('#' + id).textContent = lines[id];
    get('.me').src = '/welcome/' + topic + '.png';
    get('#tool').src = '/welcome/' + ({ open: 'music', study: 'book', feed: 'milk' })[topic] + '.png';
    get('.prompt').textContent = copy.demo;
    button.classList.remove('lit');
    start.textContent = webInvite && copy.webFeed && topic === 'feed' ? copy.webFeed : initialLabel;
    if (webInvite && copy.webFeed && topic === 'feed') {
      get('#extra').textContent = copy.trialHeading;
      get('#detail').textContent = copy.feedback;
    }
    example = -1;
    translation.textContent = '';
    message.textContent = '';
    for (const option of all('.choices button')) {
      option.setAttribute('aria-pressed', String(option.dataset.scene === topic));
    }
    // SNSから開いた人が別の過ごし方を選んだときも、流入元そのものは付け替えない。
    for (const a of all('#web, .again, .sounds, .languages a:not([lang="ja"])')) {
      const url = new URL(a.pathname, location.origin);
      if (a.id === 'web' || a.classList.contains('again')) url.searchParams.set('lang', lang);
      if (!a.classList.contains('sounds') && (topic !== 'open' || organic)) url.searchParams.set('scene', topic);
      for (const [key, value] of safe) url.searchParams.set(key, value);
      a.href = url.href;
    }
  }

  for (const option of all('.choices button')) {
    option.addEventListener('click', () => show(option.dataset.scene));
  }
  button.addEventListener('click', () => {
    button.classList.remove('lit');
    // 2回目以降も同じ便りが動く。動きを減らす設定では静止画だけ更新。
    void button.offsetWidth;
    button.classList.add('lit');
    example = (example + 1) % copy.messages.length;
    const [locale, caption, cheer] = copy.messages[example];
    translation.textContent = caption;
    message.lang = locale;
    message.textContent = cheer;
    // 見本を押したら次の行動を示す。入室と「おつかれ」の送信には本人の操作が必要。
    start.textContent = copy.choose;
    for (const a of [web, get('.again')]) {
      const url = new URL(a.href);
      url.searchParams.set('via', 'demo');
      a.href = url.href;
    }
    get('.prompt').textContent = copy.demo.split(' · ')[0] + ' · ' + copy.replay + ' ›';
  });
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) menu.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  menu.addEventListener('focusout', e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });
  show(allowed(requested) ? requested : organic ? organic[1] : 'open');
  button.disabled = false;
  get('.choices').hidden = false;
  get('.prompt').hidden = false;
})();

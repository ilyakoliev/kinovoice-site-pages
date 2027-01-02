// Баннер о cookies, Яндекс Метрика и её цели: текст файла /site.js (src/lib/metrika.ts, src/pages/site.js.ts).
// Разметка баннера и настройки в data-* — src/components/Analytics.astro, там же описаны правила и список целей.
(function () {
  var KEY = 'kinovoice-consent';
  var TEXT_KEY = 'kinovoice-consent-text';
  var OFF = 'kinovoice-analytics-off';
  var box = document.querySelector('[data-consent]');
  if (!box) return;
  var counter = Number(box.getAttribute('data-counter'));
  var webvisor = box.getAttribute('data-webvisor') === '1';
  var auto = box.getAttribute('data-auto') === '1';
  var readEndMs = Number(box.getAttribute('data-read-end-ms')) || 0;
  var active = false;

  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }
  // ?analytics=off — свои устройства (ту же отметку пишет и показывает /stats.js, src/lib/posthog.ts).
  function optedOut() {
    try {
      var m = /[?&]analytics=(on|off)(&|$)/.exec(location.search);
      if (m) {
        if (m[1] === 'off') localStorage.setItem(OFF, '1');
        else localStorage.removeItem(OFF);
      }
      return localStorage.getItem(OFF) === '1';
    } catch (e) { return false; }
  }
  // После загрузки страницы, когда браузер свободен: счётчик не спорит с первым экраном за сеть и процессор.
  function whenIdle(fn) {
    function idle() { (window.requestIdleCallback || function (f) { setTimeout(f, 1); })(fn, { timeout: 2000 }); }
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { once: true });
  }

  function goal(name, params) {
    if (!active || !window.ym || !name) return;
    window.ym(counter, 'reachGoal', name, params || undefined);
  }

  // data-goal-place="cta" → { place: 'cta' }
  function paramsOf(el) {
    var params = {};
    var found = false;
    for (var i = 0; i < el.attributes.length; i++) {
      var attr = el.attributes[i];
      if (attr.name.indexOf('data-goal-') === 0) { params[attr.name.slice(10)] = attr.value; found = true; }
    }
    return found ? params : undefined;
  }

  function onClick(event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var marked = target.closest('[data-goal]');
    if (marked) { goal(marked.getAttribute('data-goal'), paramsOf(marked)); return; }
    var link = target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (/^https?:\/\/(t\.me|telegram\.me)\//.test(href)) goal('telegram', { place: 'text', href: href });
    else if (/\/rss\.xml$/.test(href)) goal('rss');
  }

  // Конец текста попал в экран и со входа на страницу прошло не меньше readEndMs: короткий текст виден
  // целиком сразу, и без порога цель срабатывала у всех, кто открыл страницу и ушёл.
  function sinceOpen() {
    try { return performance.now(); } catch (e) { return 0; }
  }
  function watchReadEnd() {
    var marker = document.querySelector('[data-read-end]');
    if (!marker || !('IntersectionObserver' in window)) return;
    var done = false;
    function reached() {
      if (done) return;
      done = true;
      observer.disconnect();
      goal('read_end');
    }
    var observer = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        var wait = readEndMs - sinceOpen();
        if (wait > 0) setTimeout(reached, wait); else reached();
        return;
      }
    });
    observer.observe(marker);
  }

  function start(consented) {
    if (active) return;
    active = true;
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j++) { if (document.scripts[j].src === r) { return; } }
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(counter, 'init', {
      clickmap: true,
      // Внешние переходы и загрузки файлов — стандартные отчёты, код не нужен.
      trackLinks: true,
      accurateTrackBounce: true,
      // Вебвизор — только с согласия.
      webvisor: webvisor && consented,
      params: { consent: consented ? 'granted' : 'pending' },
    });
    document.addEventListener('click', onClick);
    document.addEventListener('kinovoice:goal', function (event) {
      var detail = (event && event.detail) || {};
      goal(detail.name, detail.params);
    });
    document.addEventListener('kinovoice:hit', function (event) {
      var detail = (event && event.detail) || {};
      if (detail.url && window.ym) window.ym(counter, 'hit', detail.url, { title: document.title });
    });
    // У вернувшегося читателя (согласие уже в localStorage) start() идёт сразу, когда браузер ещё не дошёл
    // до маркера конца текста: до 18.11.2026 querySelector его не находил, и read_end у них не было.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchReadEnd);
    else watchReadEnd();
  }

  var stored = read(KEY);
  var version = box.getAttribute('data-text') || '';
  if (stored === 'no') return;
  var off = optedOut();
  var consented = stored === 'yes';
  // Нажавшие «Принять» — сразу, как до 18.12.2026; русская версия без согласия — когда страница загрузилась.
  if (!off && consented) start(true);
  else if (!off && auto) whenIdle(function () { start(false); });
  // Согласие дано под нынешним текстом баннера — спрашивать не о чем.
  if (consented && read(TEXT_KEY) === version) return;
  box.hidden = false;
  box.querySelector('[data-consent-accept]').addEventListener('click', function () {
    save(KEY, 'yes');
    save(TEXT_KEY, version);
    box.hidden = true;
    if (off) return;
    if (active) window.ym(counter, 'params', { consent: 'granted' });
    else start(true);
  });
})();

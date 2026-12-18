// Shared by the Nihongo Grove sites. Only a manual choice is saved.
(() => {
  'use strict';
  const names = { en: 'English', es: 'Español', pt: 'Português' };
  const key = 'ng_language';
  const shared = location.protocol === 'https:' && [
    'nihongogrove.top', 'kana-rain.nihongogrove.top', 'kotoba-bloom.nihongogrove.top',
    'midnight-yatai.nihongogrove.top'
  ].includes(location.hostname);
  const supported = code => Object.hasOwn(names, code);
  function device() {
    const primary = navigator.languages?.[0] || navigator.language || '';
    const code = primary.toLowerCase().split(/[-_]/)[0];
    return supported(code) ? code : 'en';
  }
  function readCookie() {
    try { return document.cookie.match(/(?:^|;\s*)ng_language=(en|pt|es)(?:;|$)/)?.[1]; }
    catch { return undefined; }
  }
  function read() {
    const saved = shared && readCookie();
    if (saved) return saved;
    try {
      const local = localStorage.getItem(key);
      if (supported(local)) return local;
    } catch { /* Private or restricted browser. */ }
    return 'auto';
  }
  function save(value) {
    if (shared) {
      try {
        document.cookie = key + '=' + value + '; Domain=nihongogrove.top; Path=/; Secure; SameSite=Lax; Max-Age=' +
          (value === 'auto' ? 0 : 31536000);
      } catch { /* Try per-site storage. */ }
    }
    try {
      if (value === 'auto' || (shared && readCookie() === value)) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch { /* The current page still works. */ }
  }

  let preference = read();
  const resolve = () => preference === 'auto' ? device() : preference;
  let language = document.documentElement.lang = resolve();
  const messages = Object.create(null);
  function t(english, ...values) {
    const pair = messages[english];
    const text = (language === 'en' ? english : pair?.[language === 'es' ? 0 : 1]) ?? english;
    return values.length ? text.replace(/\{(\d+)\}/g, (_, i) => values[i]) : text;
  }
  Object.assign(messages, {
    'Language': ['Idioma', 'Idioma'],
    'Device language': ['Idioma del dispositivo', 'Idioma do dispositivo'],
    'Analytics and privacy': ['Estadísticas y privacidad', 'Estatísticas e privacidade']
  });
  const pickers = new WeakMap();
  let pickerId = 0;
  function createPicker(select) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'language-trigger';
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.2" ry="9"/><path d="M3 12h18"/>
    </svg><span translate="no"></span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>`;
    const current = button.querySelector('span');
    const list = document.createElement('div');
    list.id = 'language-list-' + ++pickerId;
    list.className = 'language-list';
    list.popover = 'auto';
    list.setAttribute('role', 'listbox');
    button.setAttribute('aria-controls', list.id);
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.popoverTargetElement = list;

    function option(value) {
      const row = document.createElement('button');
      row.type = 'button';
      row.value = value;
      row.tabIndex = -1;
      row.setAttribute('role', 'option');
      row.addEventListener('click', () => {
        list.hidePopover();
        choose(value);
        button.focus({ preventScroll: true });
      });
      list.append(row);
      return row;
    }
    for (const [code, name] of Object.entries(names)) {
      const row = option(code);
      row.lang = code;
      row.translate = false;
      row.textContent = name;
    }
    const auto = option('auto');
    auto.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v3m-4 0h8"/>
    </svg><span><span></span><small translate="no"></small></span>`;
    const detected = auto.querySelector('small');
    const rows = [...list.children];
    select.after(button, list);

    // Place the popover above the trigger in the settings dialog when space is tight.
    function position() {
      const bounds = button.getBoundingClientRect();
      const above = bounds.top;
      const below = innerHeight - bounds.bottom;
      const up = below < 260 && above > below;
      list.style.setProperty('--edge', bounds.right + 'px');
      list.style.top = up ? 'auto' : bounds.bottom + 8 + 'px';
      list.style.bottom = up ? innerHeight - bounds.top + 8 + 'px' : 'auto';
      list.style.maxHeight = Math.max(0, (up ? above : below) - 20) + 'px';
    }
    list.addEventListener('beforetoggle', event => {
      const open = event.newState === 'open';
      button.setAttribute('aria-expanded', String(open));
      if (open) {
        position();
        window.addEventListener('resize', position);
        window.addEventListener('scroll', position, true);
      } else {
        window.removeEventListener('resize', position);
        window.removeEventListener('scroll', position, true);
      }
    });
    list.addEventListener('toggle', () => {
      if (list.matches(':popover-open')) list.querySelector('[aria-selected=true]').focus();
    });
    button.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        button.click();
      }
    });
    list.addEventListener('keydown', event => {
      const index = rows.indexOf(event.target);
      if (event.key === 'Tab') {
        list.hidePopover();
        button.focus({ preventScroll: true });
        return;
      }
      let next;
      if (event.key === 'ArrowDown') next = (index + 1) % rows.length;
      else if (event.key === 'ArrowUp') next = (index + rows.length - 1) % rows.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = rows.length - 1;
      else return;
      event.preventDefault();
      rows[next].focus();
    });

    return () => {
      current.lang = language;
      current.textContent = names[language];
      button.setAttribute('aria-label', t('Language') + ', ' + names[language]);
      list.setAttribute('aria-label', t('Language'));
      auto.querySelector('span span').textContent = t('Device language');
      detected.lang = device();
      detected.textContent = names[device()];
      for (const row of rows) row.setAttribute('aria-selected', String(row.value === preference));
    };
  }

  function controls() {
    for (const select of document.querySelectorAll('select[data-language]')) {
      select.setAttribute('aria-label', t('Language'));
      select.title = t('Language');
      if (!select.options.length) {
        select.add(new Option('', 'auto'));
        for (const [code, name] of Object.entries(names)) {
          const option = new Option(name, code);
          option.lang = code;
          select.add(option);
        }
      }
      select.options[0].textContent = names[device()] + ' (' + t('Device language') + ')';
      select.value = preference;
      // Older browsers retain the system control with the same language names.
      if ('popoverTargetElement' in HTMLButtonElement.prototype) {
        if (!pickers.has(select)) pickers.set(select, createPicker(select));
        select.hidden = true;
        pickers.get(select)();
      } else select.hidden = false;
    }
  }

  // Bind authored copy once, before the app creates any changing game state.
  // Translate text nodes independently so icons, controls and their listeners stay in place.
  // Only explicitly marked, authored paragraphs use translated inline markup.
  function bind(dictionary) {
    Object.assign(messages, dictionary);
    const bindings = [];
    for (const element of document.querySelectorAll('title,meta[name="description"],body *')) {
      if (element.closest('svg, script, style, noscript, [lang="ja"], [data-language], [data-catalog]')) continue;
      if (element.hasAttribute('data-copy')) {
        const key = element.dataset.copy, html = element.innerHTML;
        bindings.push(() => { element.innerHTML = language === 'en' || !messages[key] ? html : t(key); });
        continue;
      }
      if (element.closest('[data-copy]')) continue;
      for (const attr of ['title','aria-label','alt','placeholder','content']) {
        const english = element.getAttribute(attr);
        if (messages[english]) bindings.push(() => element.setAttribute(attr, t(english)));
      }
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const original = node.data, english = original.trim();
        if (messages[english]) bindings.push(() => { node.data = original.replace(english, () => t(english)); });
      }
    }
    const update = () => bindings.forEach(apply => apply());
    update();
    controls();
    window.addEventListener('nihongo-language-change', update);
  }
  function apply(next) {
    preference = next;
    const changed = resolve() !== language;
    language = document.documentElement.lang = resolve();
    controls();
    if (changed) window.dispatchEvent(new Event('nihongo-language-change'));
  }
  let stored = preference;
  function choose(next) {
    if (next !== 'auto' && !supported(next)) return;
    save(next);
    stored = read();
    apply(next);
  }
  document.addEventListener('change', e => {
    if (e.target.matches('select[data-language]')) choose(e.target.value);
  });
  function refresh() {
    const next = read();
    if (stored !== next) { stored = next; apply(next); }
  }
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', e => { if (e.key === key || e.key === null) refresh(); });
  window.addEventListener('languagechange', () => apply(preference));
  window.NihongoLanguage = Object.freeze({ t, bind, controls, get language() { return language; } });
})();

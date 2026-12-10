'use strict';

// 表示文・URL・設定値は data/*.json、HTMLの配置は index.html で管理します。
async function fetchJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${path}`);
  return response.json();
}

function textElement(tag, text = '', className = '') {
  return Object.assign(document.createElement(tag), { textContent: text, className });
}

function applyPhoto(image, { src, alt, width, height }) {
  Object.assign(image, { alt, width, height, src });
}

function setupMenu(labels) {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#navigation');
  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? labels.close : labels.open);
  }
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.header')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  window.matchMedia(labels.desktop).addEventListener('change', () => setOpen(false));
}

async function loadPhotos(messages) {
  const images = document.querySelectorAll('[data-photo]');
  try {
    const photos = await fetchJson('data/photos.json');
    images.forEach((image) => {
      const photo = photos[image.dataset.photo];
      applyPhoto(image, photo);
      const caption = image.closest('figure')?.querySelector('figcaption');
      if (caption) caption.textContent = photo.caption;
    });
  } catch (error) {
    images.forEach((image) => {
      if (image.hasAttribute('src')) return;
      image.alt = messages.photoError;
      const caption = image.closest('figure')?.querySelector('figcaption');
      if (caption) caption.textContent = messages.photoError;
    });
    console.error(error);
  }
}

function renderNextEvent(content) {
  const organizerNote = document.querySelector('#next-organizer-note');
  organizerNote.textContent = content.organizerNote ?? '';
  organizerNote.hidden = !organizerNote.textContent;
  document.querySelectorAll('#next [data-next]').forEach((element) => {
    element.firstChild.textContent = content[element.dataset.next];
  });
  document.querySelectorAll('#next [data-next-href]').forEach((link) => {
    link.href = content[link.dataset.nextHref];
  });
}

function renderSchedule(data, site) {
  const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' });
  const today = formatter.format(new Date());
  const events = [...data.events].sort((a, b) => a.date.localeCompare(b.date));
  // 不正な日付や状態は表示せず、読み込みエラーとして案内します。
  for (const event of events) {
    const date = new Date(`${event.date}T00:00:00+09:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || Number.isNaN(date.getTime()) ||
        formatter.format(date) !== event.date || !site.states[event.status] || !event.title ||
        !event.dateLabel || !Array.isArray(event.details) || !Array.isArray(event.record)) {
      throw new Error(`Invalid event: ${event.date}`);
    }
  }
  const applicationUrl = new URL(data.applicationUrl);
  if (applicationUrl.protocol !== 'https:') throw new Error('Application URL must use HTTPS');
  document.querySelectorAll('[data-apply]').forEach((link) => { link.href = applicationUrl.href; });
  const total = events.reduce((sum, event) => sum + (
    event.status === 'completed' && Number.isInteger(event.participants) && event.participants >= 0
      ? event.participants : 0
  ), 0);
  document.querySelector('#schedule-title').textContent =
    site.scheduleTitle.replace('{count}', total.toLocaleString('ja-JP'));
  document.querySelector('#schedule-note').textContent = data.note;
  const next = events.find((event) => event.status === 'scheduled' && event.date > today);
  renderNextEvent({ ...data.nextSection, ...next?.announcement });
  const list = document.querySelector('#schedule-list');
  const history = document.querySelector('#past-schedule-list');
  list.replaceChildren();
  history.replaceChildren();
  for (const event of events) {
    const isHistory = event.status === 'completed' || event.date < today;
    const row = textElement('article', '', 'schedule-row');
    const date = textElement('time', event.dateLabel);
    date.dateTime = event.date;
    const content = textElement('div', '', isHistory ? 'history-content' : 'schedule-content');
    content.append(textElement('h3', event.title));
    const lines = isHistory ? event.record : [...event.details, ...event.record];
    content.append(...lines.map((line) => textElement('p', line)));
    let state = site.states[event.status];
    if (event.status === 'scheduled' && event.date <= today) {
      state = event.date === today ? site.messages.today : site.messages.past;
    }
    row.append(date, content, textElement('span', state, 'schedule-state'));
    if (event.status === 'completed' && event.photos?.length) {
      const gallery = textElement('div', '', 'record-photo-gallery');
      for (const photo of event.photos) {
        const image = Object.assign(document.createElement('img'), { loading: 'lazy', decoding: 'async' });
        applyPhoto(image, photo);
        gallery.append(image);
      }
      row.append(gallery);
    }
    if (isHistory) {
      history.prepend(row);
    } else {
      list.append(row);
    }
  }
  if (!list.childElementCount) list.append(textElement('p', site.messages.emptyUpcoming));
  if (!history.childElementCount) history.append(textElement('p', site.messages.emptyHistory));
}

async function loadSchedule(site) {
  try {
    renderSchedule(await fetchJson('data/schedule.json'), site);
  } catch (error) {
    const messages = site.messages;
    document.querySelector('#schedule-list').replaceChildren(textElement('p', messages.scheduleError));
    document.querySelector('#past-schedule-list').replaceChildren(textElement('p', messages.historyError));
    document.querySelector('#next-status').textContent = messages.nextError;
    document.querySelector('#next-date').textContent = messages.nextDateError;
    console.error(error);
  }
}

function setupFacebook(config, messages) {
  const container = document.querySelector('#facebook-embed');
  let previousWidth = 0;
  function render() {
    const width = Math.max(config.minWidth, Math.min(config.maxWidth, container.clientWidth - 2));
    if (width === previousWidth) return;
    previousWidth = width;
    const iframe = Object.assign(document.createElement('iframe'), config.attributes, { width });
    iframe.src = `${config.url}?${new URLSearchParams({ ...config.params, width })}`;
    iframe.addEventListener('error', () => {
      container.replaceChildren(textElement('p', messages.facebookError));
    });
    container.replaceChildren(iframe);
  }
  render(); // 実際の読み込みの延期は iframe の loading="lazy" に任せます。
  if ('ResizeObserver' in window) {
    let timer;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(render, config.resizeDelay);
    }).observe(container);
  }
}

async function start() {
  const site = await fetchJson('data/site.json');
  setupMenu(site.menu);
  loadPhotos(site.messages);
  loadSchedule(site);
  setupFacebook(site.facebook, site.messages);
}
start().catch(console.error);

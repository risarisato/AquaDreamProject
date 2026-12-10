'use strict';

function textElement(tag, text = '', className = '') {
  return Object.assign(document.createElement(tag), { textContent: text, className });
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${path}`);
  return response.json();
}

function renderNext(content, applicationUrl) {
  document.querySelectorAll('#next [data-next]').forEach((element) => {
    element.textContent = content[element.dataset.next] ?? '';
  });
  const note = document.querySelector('#next-organizer-note');
  note.hidden = !content.organizerNote;
  document.querySelector('#next-access').href = content.accessUrl;
  document.querySelector('#next-apply').href = applicationUrl;
}

function renderRow(event, isHistory, site, today) {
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
      const image = Object.assign(document.createElement('img'), {
        src: photo.src,
        alt: photo.alt,
        width: photo.width,
        height: photo.height,
        loading: 'lazy',
        decoding: 'async',
      });
      gallery.append(image);
    }
    row.append(gallery);
  }
  return row;
}

function renderSchedule(data, site) {
  const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' });
  const today = formatter.format(new Date());
  const events = [...data.events].sort((a, b) => a.date.localeCompare(b.date));
  for (const event of events) {
    const date = new Date(`${event.date}T00:00:00+09:00`);
    if (Number.isNaN(date.getTime()) || formatter.format(date) !== event.date ||
        !site.states[event.status] || !event.title || !event.dateLabel ||
        !Array.isArray(event.details) || !Array.isArray(event.record)) {
      throw new Error(`Invalid event: ${event.date}`);
    }
  }
  const applicationUrl = new URL(data.applicationUrl);
  if (applicationUrl.protocol !== 'https:') throw new Error('Application URL must use HTTPS');
  const next = events.find((event) => event.status === 'scheduled' && event.date >= today);
  renderNext({ ...data.nextSection, ...next?.announcement }, applicationUrl.href);
  const total = events.reduce((sum, event) => sum + (
    event.status === 'completed' && Number.isInteger(event.participants) && event.participants >= 0
      ? event.participants : 0
  ), 0);
  document.querySelector('#schedule-title').textContent =
    site.scheduleTitle.replace('{count}', total.toLocaleString('ja-JP'));
  document.querySelector('#upcoming-title').textContent = site.upcomingTitle;
  document.querySelector('#history-title').textContent = site.historyTitle;
  document.querySelector('#history-hint').textContent = site.historyHint;
  document.querySelector('#schedule-note').textContent = data.note;
  const list = document.querySelector('#schedule-list');
  const history = document.querySelector('#past-schedule-list');
  list.replaceChildren();
  history.replaceChildren();
  for (const event of events) {
    const isHistory = event.status === 'completed' || event.date < today;
    const row = renderRow(event, isHistory, site, today);
    if (isHistory) history.prepend(row);
    else list.append(row);
  }
  if (!list.childElementCount) list.append(textElement('p', site.messages.emptyUpcoming));
  if (!history.childElementCount) history.append(textElement('p', site.messages.emptyHistory));
}

async function start() {
  const [data, site] = await Promise.all([
    fetchJson('data/schedule.json'),
    fetchJson('data/site.json'),
  ]);
  renderSchedule(data, site);
}

start().catch((error) => {
  document.querySelector('#next-status').textContent = '開催情報の読み込み失敗';
  document.querySelector('#next-date').textContent = '開催日は主催者へご確認ください';
  document.querySelector('#schedule-list').replaceChildren(
    textElement('p', '開催予定を読み込めませんでした。主催者の予定表をご確認ください。'),
  );
  document.querySelector('#past-schedule-list').replaceChildren(
    textElement('p', '開催記録を読み込めませんでした。'),
  );
  console.error(error);
});

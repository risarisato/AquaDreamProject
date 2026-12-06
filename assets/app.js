'use strict';

// スマートフォンのメニュー。開閉状態は aria-expanded と is-open クラスを連動させます。
// メニューに項目を追加する場合は index.html の navigation 内を編集してください。
const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('#navigation');
function closeMenu(returnFocus = false) {
  nav.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'メニューを開く');
  if (returnFocus) toggle.focus();
}
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  nav.classList.toggle('is-open', open);
});
nav.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});
document.addEventListener('keydown', (event) => {
  // Escapeで閉じた後は、操作を再開できるようメニューボタンにフォーカスを戻します。
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') closeMenu(true);
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.header')) closeMenu();
});
// 境界の幅を変える場合は style.css の max-width: 900px も合わせて変更します。
window.matchMedia('(min-width: 901px)').addEventListener('change', () => closeMenu());

// JSONの値をHTMLとして解釈せず、文字として表示するための共通処理です。
const textElement = (tag, text, className) => {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
};

// 過去記録の写真：schedule.json の photos に画像を追加すると、その回だけ写真欄が出ます。
// 同梱画像を最初から表示します。写真の開閉操作や専用イベント処理はありません。
function createRecordPhotos(event) {
  if (event.status !== 'completed' || !Array.isArray(event.photos) || !event.photos.length)
    return null;

  const gallery = document.createElement('div');
  gallery.className = 'record-photo-gallery';
  for (const photo of event.photos) {
    const image = document.createElement('img');
    image.src = photo.src;
    image.alt = photo.alt || `${formatDate(event.date)}の活動写真`;
    image.width = photo.width;
    image.height = photo.height;
    image.loading = 'lazy';
    image.decoding = 'async';
    gallery.append(image);
  }
  return gallery;
}

// 日付は日本時間で統一し、「2月30日」等が別の日に自動補正されるケースも弾きます。
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00+09:00`);
  return (
    !Number.isNaN(date.getTime()) &&
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date) === value
  );
}
function formatDate(value) {
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(`${value}T00:00:00+09:00`));
}
function todayJst() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
// 開催情報の編集先：data/schedule.json。日程・時刻・場所・人数・天候を一括管理します。
async function loadSchedule() {
  const list = document.querySelector('#schedule-list');
  const history = document.querySelector('#past-schedule-list');
  try {
    const response = await fetch('data/schedule.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.events)) throw new Error('events must be an array');
    const allowed = ['scheduled', 'cancelled', 'completed'];
    for (const event of data.events) {
      if (!validDate(event.date) || !event.title || !allowed.includes(event.status))
        throw new Error('Invalid event');
    }
    // 申し込みURLは全 data-apply リンクへ反映します。JS無効時のURLはHTML側にあります。
    if (data.applicationUrl) {
      const url = new URL(data.applicationUrl);
      if (url.protocol !== 'https:') throw new Error('Application URL must use HTTPS');
      document.querySelectorAll('[data-apply]').forEach((link) => {
        link.href = url.href;
      });
    }
    if (typeof data.note === 'string')
      document.querySelector('#schedule-note').textContent = data.note;
    const events = [...data.events].sort((a, b) => a.date.localeCompare(b.date));
    // 実施済みの参加人数を累計します。未入力・中止・開催予定は集計しません。
    const totalParticipants = events.reduce((total, event) => {
      if (
        event.status === 'completed' &&
        Number.isInteger(event.participants) &&
        event.participants >= 0
      )
        return total + event.participants;
      return total;
    }, 0);
    document.querySelector('#schedule-title').textContent =
      `年間スケジュール：累計参加ボランティア${totalParticipants.toLocaleString('ja-JP')}人`;
    const today = todayJst();
    // 次回枠には翌日以降の予定を表示。当日分は一覧だけに出し、終了後の募集表示を避けます。
    const next = events.find((event) => event.status === 'scheduled' && event.date > today);
    if (next) {
      document.querySelector('#next-date').textContent = formatDate(next.date);
      document.querySelector('#next-status').textContent = '開催予定';
      document.querySelector('#next-description').textContent = [
        next.title,
        next.meetingTime ? `${next.meetingTime} 集合` : '',
        next.startTime && next.endTime ? `活動 ${next.startTime}〜${next.endTime}` : '',
        next.note || '参加条件・受付状況は申込フォームでご確認ください。',
      ]
        .filter(Boolean)
        .join(' ／ ');
      if (next.place) document.querySelector('#next-place').textContent = next.place;
      if (next.meetingPlace)
        document.querySelector('#next-meeting-place').textContent = next.meetingPlace;
    }
    list.replaceChildren();
    history.replaceChildren();
    let upcomingCount = 0;
    let historyCount = 0;
    // 日付順に1行ずつ生成します。人数0は表示し、未入力の天候や備考は表示しません。
    for (const event of events) {
      const row = document.createElement('article');
      row.className = 'schedule-row';
      const date = textElement('time', formatDate(event.date));
      date.dateTime = event.date;
      const content = document.createElement('div');
      const isHistory = event.status === 'completed' || event.date < today;
      content.className = isHistory ? 'schedule-content history-content' : 'schedule-content';
      content.append(textElement('h3', event.title));
      // 集合・活動の案内はこれからの予定だけに表示し、過去記録では繰り返しを省きます。
      if (!isHistory) {
        if (event.meetingTime) content.append(textElement('p', `${event.meetingTime} 集合`));
        if (event.meetingPlace) content.append(textElement('p', `集合場所：${event.meetingPlace}`));
        if (event.startTime && event.endTime)
          content.append(textElement('p', `活動時間：${event.startTime}〜${event.endTime}`));
        if (event.place) content.append(textElement('p', `活動場所：${event.place}`));
      }
      const record = [];
      if (Number.isInteger(event.participants)) record.push(`参加人数：${event.participants}人`);
      if (event.weather) record.push(`天候：${event.weather}`);
      if (record.length) content.append(textElement('p', record.join(' ／ ')));
      if (event.note) content.append(textElement('p', event.note));
      // 日付が過ぎただけでは実施済みにしません。実施確認後にJSONを completed にします。
      const state =
        event.status === 'cancelled'
          ? '中止'
          : event.status === 'completed'
            ? '実施済み'
            : event.date < today
              ? '日程経過・実施未確認'
              : event.date === today
                ? '本日の予定・開催状況要確認'
                : '開催予定';
      row.append(date, content, textElement('span', state, 'schedule-state'));
      const photos = createRecordPhotos(event);
      if (photos) row.append(photos);
      if (isHistory) {
        history.append(row);
        historyCount += 1;
      } else {
        list.append(row);
        upcomingCount += 1;
      }
    }
    // 件数0は正常な状態です。通信失敗とは区別して案内します。
    if (!upcomingCount)
      list.append(textElement('p', '次回以降の日程を確認中です。確定後、こちらにお知らせします。'));
    if (!historyCount) history.append(textElement('p', '過去の開催記録はまだ掲載されていません。'));
  } catch (error) {
    // JSON不正・通信失敗時も、主催者の予定表と問い合わせ先から確認できるようにします。
    list.replaceChildren(
      textElement(
        'p',
        '開催予定を読み込めませんでした。主催者の予定表またはお問い合わせ先でご確認ください。',
      ),
    );
    history.replaceChildren(textElement('p', '開催記録を読み込めませんでした。'));
    document.querySelector('#next-status').textContent = '開催情報の読み込み失敗';
    document.querySelector('#next-date').textContent = '開催日は主催者へご確認ください';
    console.error('Schedule loading failed:', error.message);
  }
}
loadSchedule();

// Facebook Page Plugin：アカウントを変更する場合は下のURLとHTMLの直接リンクを変更します。
// 外部iframe内のエラーは確実に判定できないため、直接リンクは常に表示しておきます。
const facebook = document.querySelector('#facebook-embed');
const facebookUrl = 'https://www.facebook.com/profile.php?id=100080773555209';
let facebookLoaded = false;
let facebookWidth = 0;
function renderFacebook() {
  // Page Pluginの幅は180〜500px。高さ520pxは style.css のFacebook欄と合わせています。
  const width = Math.max(180, Math.min(500, Math.floor(facebook.clientWidth - 2)));
  if (facebookLoaded && Math.abs(width - facebookWidth) < 8) return;
  facebookLoaded = true;
  facebookWidth = width;
  const params = new URLSearchParams({
    href: facebookUrl,
    tabs: 'timeline',
    width: String(width),
    height: '520',
    small_header: 'true',
    adapt_container_width: 'true',
    hide_cover: 'false',
    show_facepile: 'false',
  });
  const iframe = document.createElement('iframe');
  iframe.title = 'Aqua Dream ProjectのFacebookタイムライン';
  iframe.loading = 'lazy';
  iframe.width = String(width);
  iframe.height = '520';
  iframe.src = `https://www.facebook.com/plugins/page.php?${params}`;
  iframe.allow = 'encrypted-media; picture-in-picture; web-share';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.addEventListener('error', () => {
    facebook.replaceChildren(
      textElement('p', 'Facebookを表示できませんでした。活動報告へのリンクをご利用ください。'),
    );
  });
  facebook.replaceChildren(iframe);
}
// 表示領域の200px手前で初めて読み込みます。非対応ブラウザーでは即時生成します。
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        renderFacebook();
        observer.disconnect();
      }
    },
    { rootMargin: '200px' },
  );
  observer.observe(facebook);
} else {
  renderFacebook();
}
// 横幅が変わった場合にiframeを作り直します。細かな変化による連続再読込は抑えます。
if ('ResizeObserver' in window) {
  let resizeTimer;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    if (facebookLoaded) resizeTimer = setTimeout(renderFacebook, 250);
  }).observe(facebook);
}

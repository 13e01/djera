import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { copy } from './copy.mjs';

const events = [
  { id: 'qyzyljar', title: 'QYZYLJAR MUSIC FEST', photos: 2, videos: 3 },
  { id: 'otbasy', title: 'OTBASY ASTANA FEST', photos: 3, videos: 0 },
  { id: 'samgau', title: 'SAMGAU', photos: 4, videos: 0 },
  { id: 'events', title: 'EVENTS', photos: 1, videos: 1 },
  { id: 'clubs', title: 'CLUBS', photos: 3, videos: 1 },
];
const about = { id: 'about', photos: 2, videos: 1 };
const pages = ['index', ...events.map(event => event.id), 'about', 'contacts', 'telegram'];
const mediaSizes = JSON.parse(readFileSync(new URL('./media-sizes.json', import.meta.url), 'utf8'));
const langLabels = { ru: 'RU', kk: 'ҚАЗ', en: 'EN' };
const langNames = { ru: 'Русский', kk: 'Қазақша', en: 'English' };
const whatsapp = 'https://wa.me/77068086686';
const instagram = 'https://instagram.com/_eraassyl';
const telegram = 'https://t.me/dj_eraa';
const arrow = '<span aria-hidden="true">↗</span>';
const styles = ['Pop', 'Afro', 'Techno', 'Open format'];
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

for (const [lang, t] of Object.entries(copy)) {
  const root = lang === 'ru' ? './' : '../';
  const asset = name => root + 'assets/' + name;
  const link = (page, language = lang) => root + (language === 'ru' ? '' : language + '/') + page + '.html';
  if (lang !== 'ru') mkdirSync(lang, { recursive: true });

  for (const page of pages) {
    const event = events.find(item => item.id === page);
    const hasPlayer = event?.videos > 0 || page === 'about' || page === 'telegram';
    const current = id => id === page ? ' aria-current="page"' : '';
    const navLink = (id, label) => `<a href="${link(id)}"${current(id)}>${label}</a>`;
    const button = (url, label, extra = '') => `<a class="button ${extra}" href="${url}">${label} ${arrow}</a>`;
    const category = item => item.id === 'qyzyljar' ? t.date : t.categories[events.indexOf(item)];
    const dimensions = file => {
      const [width, height] = mediaSizes[file];
      return `width="${width}" height="${height}"`;
    };
    const image = (file, { eager = false, alt = '' } = {}) => `<img src="${asset(file)}" ${dimensions(file)} alt="${escape(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
    const icon = name => `<img class="social-icon" src="${asset(name + '.svg')}" alt="" width="20" height="20">`;
    const pills = `<ul class="genres">${styles.map(style => `<li>${style}</li>`).join('')}</ul>`;
    const cards = (items, compact = false) => `<div class="cards${compact ? ' compact' : ''}">${items.map(item => `
      <a class="card" data-reveal href="${link(item.id)}">
        <div class="card-photo">${image(item.id + '-cover.webp')}</div>
        <div class="card-info"><div>${category(item) ? `<p class="eyebrow">${category(item)}</p>` : ''}<h3>${item.title}</h3></div><span class="round" aria-hidden="true">↗</span></div>
      </a>`).join('')}</div>`;
    const booking = `<section class="booking-band"><div class="wrap booking-inner" data-reveal><div><h2>${t.booking}</h2><p>${t.cities}</p></div>${button(link('contacts'), t.book, 'solid')}</div></section>`;

    const preview = (file, label, eager = false) => {
      const poster = file + '.webp';
      return `<a class="clip-launch" href="${asset(file + '.mp4')}" aria-label="${label}">
        ${image(poster, { eager })}
        <video class="clip-preview" muted loop playsinline preload="none" disablepictureinpicture ${dimensions(poster)} aria-hidden="true"></video>
        <span class="clip-label" aria-hidden="true">▶</span>
      </a>`;
    };
    const gallery = item => {
      const photos = Array.from({ length: item.photos }, (_, i) => `<figure data-reveal>${image(item.id + '-' + (i + 1) + '.webp', { alt: t.photos[item.id][i] })}</figure>`);
      const videos = Array.from({ length: item.videos }, (_, i) => `<figure class="clip" data-reveal>${preview(item.id + '-video-' + (i + 1), t.video + (item.videos > 1 ? ' ' + (i + 1) : ''))}</figure>`);
      return photos.length || videos.length ? `<section class="wrap section"><h2 data-reveal>${t.gallery}</h2><div class="gallery">${[...photos, ...videos].join('')}</div></section>` : '';
    };

    let content;
    if (page === 'index') {
      content = `
      <section class="hero" aria-labelledby="hero-title">
        <video class="hero-video" muted loop playsinline preload="none" poster="${asset('hero.webp')}" data-src="${asset('hero.mp4')}" aria-hidden="true"></video>
        <div class="wrap hero-content"><p class="eyebrow hero-cities">${t.cities.toLocaleUpperCase(lang)}</p><h1 id="hero-title">${image('logo-light.png', { eager: true, alt: 'DJ ERA' })}</h1><p class="hero-service">${t.service}</p>
          <div class="actions">${button('#performances', t.watch, 'white')}${button(link('contacts'), t.book, 'outline')}</div>
        </div>
        <button class="motion-toggle" type="button" aria-label="${t.pause}" data-play="${t.play}" data-pause="${t.pause}" hidden><span aria-hidden="true">Ⅱ</span></button>
      </section>
      <section id="performances" class="wrap section"><div class="section-head" data-reveal><h2>${t.portfolio}</h2></div>${cards(events)}</section>
      <section class="about-strip"><div class="wrap split" data-reveal>
        <div class="about-photo">${image('general.webp')}</div>
        <div><p class="eyebrow">DJ ERA / ${t.name}</p><h2>${t.about}</h2><p class="lead">${t.bio}</p>${pills}${button(link('about'), t.more, 'solid')}</div>
      </div></section>${booking}`;
    } else if (event) {
      const meta = category(event);
      content = `<section class="wrap section detail">
        <a class="back" href="${link('index')}#performances"><span aria-hidden="true">←</span> ${t.nav[1]}</a>
        ${meta ? `<p class="eyebrow">${meta}</p>` : ''}<h1>${event.title}</h1>
        <p class="lead">${t.performanceCopy[events.indexOf(event)]}</p>
        <div class="feature-photo">${image(event.id + '-cover.webp', { eager: true })}</div>
      </section>${gallery(event)}<section class="wrap section"><h2 data-reveal>${t.next}</h2>${cards(events.filter(item => item !== event), true)}</section>${booking}`;
    } else if (page === 'about') {
      content = `<section class="wrap section split detail">
        <div><p class="eyebrow">${t.name} · DJ ERA</p><h1>${t.nav[2]}</h1><p class="lead">${t.bio}</p>${pills}<p class="lead">${t.setup}</p>${button(link('contacts'), t.book, 'solid')}</div>
        <div class="about-portrait">${image('about-cover.webp', { eager: true, alt: t.portrait })}</div>
      </section>${gallery(about)}${booking}`;
    } else if (page === 'telegram') {
      content = `<section class="wrap section telegram-page">
        <div class="telegram-copy"><p class="eyebrow">${t.name} · DJ ERA</p><h1>${t.telegram}</h1><p class="lead">${t.telegramLead}</p>
          <a class="button solid telegram-link" href="${telegram}">${icon('telegram')} ${t.openTelegram} ${arrow}</a>
        </div>
        <div class="telegram-device"><div class="phone">${preview('telegram-preview', t.telegramPreview, true)}</div></div>
      </section>${booking}`;
    } else {
      const [date, city, format, choose, send] = t.form;
      content = `<section class="wrap section contact">
        <div><p class="eyebrow">DJ ERA · ${t.cities}</p><h1>${t.nav[3]}</h1><p class="lead">${t.contactLead}</p>
          <div class="contact-links"><a href="${whatsapp}"><div>${t.direct}<small>+7 706 808 6686</small></div>${arrow}</a><a href="${instagram}"><div>${t.instagram}<small>@_eraassyl</small></div>${arrow}</a></div>
        </div>
        <form class="booking-form" action="${whatsapp}" data-template="${escape(JSON.stringify(t.template))}">
          <label>${date}<input required type="date" name="date"></label>
          <label>${city}<input required type="text" autocomplete="address-level2" name="city" maxlength="120"></label>
          <label>${format}<select required name="format"><option value="">${choose}</option>${t.types.map(type => `<option>${type}</option>`).join('')}</select></label>
          <button class="button solid" type="submit">${send} ${arrow}</button>
        </form>
      </section>`;
    }
    const title = event?.title || ({ about: t.nav[2], contacts: t.nav[3], telegram: t.telegram }[page] ?? t.service);
    const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="description" content="${escape(t.service + '. ' + t.cities)}">
  <title>${page === 'index' ? 'DJ ERA | ' + title : title + ' | DJ ERA'}</title>
  <link rel="stylesheet" href="${asset('site.css')}">
  <script defer src="${asset('site.js')}"></script>
</head>
<body>
  <a class="skip" href="#main">${t.skip}</a>
  <header class="site-header">
    <div class="bar wrap">
      <a class="wordmark" href="${link('index')}">${image('logo-dark.png', { eager: true, alt: 'DJ ERA BLENDS' })}</a>
      <button class="menu-toggle" type="button" aria-controls="main-nav" aria-expanded="false"><span></span><span class="sr-only">${t.menu}</span></button>
      <nav class="main-nav" id="main-nav" aria-label="${t.menu}">
        ${navLink('index', t.nav[0])}
        <div class="performance-menu">
          <button class="performance-toggle${event ? ' active' : ''}" type="button" aria-expanded="false" aria-controls="performance-links">${t.nav[1]} <span aria-hidden="true"></span></button>
          <div class="dropdown" id="performance-links"><div class="wrap dropdown-inner">${events.map(item => navLink(item.id, item.title)).join('')}</div></div>
        </div>
        ${navLink('about', t.nav[2])}
        ${navLink('telegram', t.telegram)}
        ${navLink('contacts', t.nav[3])}
      </nav>
      <nav class="languages" aria-label="${t.language}">${Object.entries(langLabels).map(([code, label]) => `<a href="${link(page, code)}" lang="${code}" hreflang="${code}" aria-label="${langNames[code]}"${code === lang ? ' aria-current="true"' : ''}>${label}</a>`).join('')}</nav>
    </div>
  </header>
  <main id="main">${content}</main>
${hasPlayer ? `  <dialog class="video-dialog" aria-labelledby="player-title">
    <div class="player-bar"><h2 id="player-title">${t.video}</h2><button type="button" class="player-close" aria-label="${t.close}" autofocus><span aria-hidden="true">×</span></button></div>
    <video class="expanded-video" controls playsinline preload="none"></video>
  </dialog>` : ''}
  <footer class="site-footer"><div class="wrap footer-inner">
    <a class="wordmark" href="${link('index')}">${image('logo-dark.png', { alt: 'DJ ERA BLENDS' })}</a>
    <p>${t.cities}</p>
    <div class="footer-links"><a href="${whatsapp}">${icon('whatsapp')} WhatsApp ${arrow}</a><a href="${instagram}">${icon('instagram')} Instagram ${arrow}</a></div>
  </div></footer>
</body>
</html>
`;
    writeFileSync((lang === 'ru' ? '' : lang + '/') + page + '.html', html);
  }
}

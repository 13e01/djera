(() => {
  const nav = document.querySelector('.main-nav');
  const header = nav.closest('.site-header');
  const menu = document.querySelector('.menu-toggle');
  const performances = document.querySelector('.performance-menu');
  const toggle = document.querySelector('.performance-toggle');
  const links = [...document.querySelectorAll('.dropdown a')];
  const mobile = matchMedia('(max-width: 860px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pinned = false;
  let closeTimer;
  let previousY = Math.max(0, scrollY);
  let travel = 0;
  let headerFrame = 0;

  function setPerformances(open) {
    clearTimeout(closeTimer);
    performances.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) header.classList.remove('is-hidden');
    if (!open) pinned = false;
  }

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) header.classList.remove('is-hidden');
    if (!open) setPerformances(false);
  }

  toggle.addEventListener('pointerenter', event => {
    if (!mobile.matches && event.pointerType === 'mouse') setPerformances(true);
  });
  performances.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  performances.addEventListener('pointerleave', event => {
    if (!mobile.matches && event.pointerType === 'mouse' && !pinned &&
        !performances.querySelector('.dropdown :focus')) {
      closeTimer = setTimeout(() => setPerformances(false), 160);
    }
  });
  toggle.addEventListener('click', () => {
    const open = mobile.matches ? toggle.getAttribute('aria-expanded') === 'true' : pinned;
    setPerformances(!open);
    pinned = !open;
  });
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  mobile.addEventListener('change', () => setMenu(false));
  header.addEventListener('focusin', () => {
    header.classList.remove('is-hidden');
    travel = 0;
  });
  addEventListener('scroll', () => {
    if (headerFrame) return;
    headerFrame = requestAnimationFrame(() => {
      headerFrame = 0;
      const y = Math.max(0, scrollY);
      const delta = y - previousY;
      previousY = y;
      if (y < 12 || header.querySelector(':focus-visible') ||
          nav.classList.contains('is-open') || performances.classList.contains('is-open')) {
        header.classList.remove('is-hidden');
        travel = 0;
        return;
      }
      if (!delta) return;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (travel > 24 && y > header.offsetHeight) {
        header.classList.add('is-hidden');
        travel = 0;
      } else if (travel < -14) {
        header.classList.remove('is-hidden');
        travel = 0;
      }
    });
  }, { passive: true });

  performances.addEventListener('focusout', event => {
    if (!performances.contains(event.relatedTarget) && !performances.matches(':hover')) setPerformances(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!performances.contains(event.target)) setPerformances(false);
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (toggle.getAttribute('aria-expanded') === 'true') {
        setPerformances(false);
        if (performances.contains(document.activeElement)) toggle.focus();
      } else if (menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menu.focus();
      }
    }
    if (!performances.contains(event.target) || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const previous = event.key === 'ArrowUp';
    const index = links.indexOf(event.target);
    const next = index === -1 ? (previous ? links.length - 1 : 0) :
      (index + (previous ? -1 : 1) + links.length) % links.length;
    setPerformances(true);
    links[next].focus();
  });

  const hero = document.querySelector('.hero-video');
  if (hero) {
    const control = document.querySelector('.motion-toggle');
    const icon = control.querySelector('span');
    let userPaused = false;

    function updateControl() {
      control.setAttribute('aria-label', hero.paused ? control.dataset.play : control.dataset.pause);
      icon.textContent = hero.paused ? '▶' : 'Ⅱ';
    }

    function playHero() {
      if (reduced.matches || userPaused) return;
      hero.defaultMuted = true;
      hero.muted = true;
      hero.defaultPlaybackRate = 0.85;
      hero.playbackRate = 0.85;
      if (!hero.hasAttribute('src')) {
        hero.preload = 'auto';
        hero.src = hero.dataset.src;
      }
      hero.play().catch(() => {
        if (reduced.matches || hero.error) return;
        control.hidden = false;
        updateControl();
      });
    }

    hero.addEventListener('playing', () => {
      const showFrame = () => {
        if (!hero.error && !reduced.matches) hero.classList.add('is-playing');
      };
      if ('requestVideoFrameCallback' in hero) hero.requestVideoFrameCallback(showFrame);
      else showFrame();
      control.hidden = false;
      updateControl();
    });
    hero.addEventListener('pause', updateControl);
    hero.addEventListener('error', () => {
      hero.classList.remove('is-playing');
      control.hidden = true;
    });
    control.addEventListener('click', () => {
      userPaused = !hero.paused;
      if (userPaused) hero.pause();
      else playHero();
    });
    reduced.addEventListener('change', () => {
      if (reduced.matches) {
        hero.pause();
        hero.classList.remove('is-playing');
      } else playHero();
    });
    playHero();
  }

  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    document.querySelectorAll('[data-reveal]').forEach(element => {
      if (element.getBoundingClientRect().top <= innerHeight) return;
      element.classList.add('reveal-pending');
      observer.observe(element);
    });
  }

  const player = document.querySelector('.video-dialog');
  if (player) {
    const expanded = player.querySelector('.expanded-video');
    const closePlayer = player.querySelector('.player-close');
    const playerTitle = player.querySelector('h2');
    const previews = [...document.querySelectorAll('.clip-launch')];
    let opener;
    let activePreview;
    let previewFrame = 0;

    function syncPreviews() {
      previewFrame = 0;
      let next;
      let best = 0;
      if (!reduced.matches && !player.open && !document.hidden) {
        const top = header.classList.contains('is-hidden') ? 0 : header.offsetHeight;
        for (const launch of previews) {
          const rect = launch.getBoundingClientRect();
          const height = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, top);
          const fraction = height / Math.min(rect.height, innerHeight - top);
          if (fraction < 0.56 || fraction < best || (fraction === best && next === activePreview)) continue;
          best = fraction;
          next = launch.querySelector('video');
        }
      }
      if (activePreview === next) return;
      activePreview?.pause();
      activePreview?.classList.remove('is-previewing');
      activePreview = next;
      if (!next) return;
      next.muted = true;
      if (!next.hasAttribute('src')) next.src = next.parentElement.href;
      next.play().catch(() => {});
    }

    function schedulePreviews() {
      if (!previewFrame) previewFrame = requestAnimationFrame(syncPreviews);
    }

    for (const launch of previews) {
      const preview = launch.querySelector('video');
      preview.addEventListener('playing', () => {
        if (activePreview === preview && !reduced.matches && !player.open) preview.classList.add('is-previewing');
      });
      preview.addEventListener('error', () => preview.classList.remove('is-previewing'));
      launch.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = launch;
        const poster = launch.querySelector('img');
        const ratio = Number(poster.getAttribute('width')) / Number(poster.getAttribute('height'));
        player.style.setProperty('--media-ratio', ratio);
        playerTitle.textContent = launch.getAttribute('aria-label');
        expanded.poster = poster.src;
        expanded.src = launch.href;
        expanded.muted = false;
        player.showModal();
        activePreview?.pause();
        activePreview?.classList.remove('is-previewing');
        activePreview = undefined;
        expanded.play().catch(() => {});
      });
    }

    closePlayer.addEventListener('click', () => player.close());
    player.addEventListener('click', event => {
      if (event.target === player) player.close();
    });
    player.addEventListener('close', () => {
      expanded.pause();
      expanded.removeAttribute('src');
      expanded.load();
      opener?.focus({ preventScroll: true });
      schedulePreviews();
    });
    addEventListener('scroll', schedulePreviews, { passive: true });
    addEventListener('resize', schedulePreviews);
    addEventListener('load', schedulePreviews);
    reduced.addEventListener('change', schedulePreviews);
    document.addEventListener('visibilitychange', schedulePreviews);
    schedulePreviews();
  }

  const form = document.querySelector('.booking-form');
  form?.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const template = JSON.parse(form.dataset.template);
    const language = document.documentElement.lang;
    const dateValue = data.get('date');
    const date = new Date(dateValue + 'T00:00:00Z');
    const formattedDate = language === 'kk' ? dateValue.split('-').reverse().join('.') : new Intl.DateTimeFormat(language, {
      dateStyle: 'long', timeZone: 'UTC',
    }).format(date);
    const message = [
      template[0], template[1] + formattedDate, template[2] + data.get('city').trim(),
      template[3] + data.get('format'), template[4],
    ].join('\n');
    location.assign(form.action + '?text=' + encodeURIComponent(message));
  });
})();

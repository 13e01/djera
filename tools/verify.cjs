const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { chromium } = require(path.join(process.env.DJ_MEDIA_TOOLS || path.join(os.tmpdir(), 'dj-era-tools', 'node_modules'), 'playwright-core'));
const output = path.join(os.tmpdir(), 'dj-era-review');
const entries = ['index', 'qyzyljar', 'otbasy', 'samgau', 'events', 'clubs', 'about', 'contacts', 'telegram'];
const languages = ['ru', 'kk', 'en'];
const filename = (entry, lang) => path.resolve(lang === 'ru' ? '' : lang, entry + '.html');
const url = (entry, lang = 'ru') => pathToFileURL(filename(entry, lang)).href;

async function verify() {
  const browser = await chromium.launch({
    executablePath: path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    headless: true,
  });
  const failures = [];
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 360, height: 740 }]) {
      const page = await browser.newPage({ viewport });
      page.on('pageerror', error => failures.push(error.message));
      page.on('requestfailed', request => {
        if (request.url().startsWith('file:') && request.failure().errorText !== 'net::ERR_ABORTED') {
          failures.push(request.url() + ': ' + request.failure().errorText);
        }
      });
      for (const lang of languages) {
        for (const entry of entries) {
          await page.goto(url(entry, lang));
          assert.equal(await page.locator('html').getAttribute('lang'), lang);
          assert.equal(await page.locator('h1').count(), 1);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());
          assert.deepEqual(await page.locator('.languages a').evaluateAll(links => links.map(link => link.href)), languages.map(target => url(entry, target)));
          assert.deepEqual(await page.locator('.dropdown a').evaluateAll(links => links.map(link => link.href)), entries.slice(1, 6).map(target => url(target, lang)));
          const broken = await page.locator('img').evaluateAll(async images => {
            await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); }));
            return images.filter(image => !image.naturalWidth).map(image => image.src);
          });
          assert.deepEqual(broken, []);
          assert.deepEqual(await page.locator('.footer-links img').evaluateAll(images => images.map(image => image.src.split('/').pop())), ['whatsapp.svg', 'instagram.svg']);
          if (entry === 'about') {
            assert.match(await page.locator('.about-portrait img').getAttribute('src'), /about-cover\.webp$/);
          }
          if (await page.locator('.gallery').count()) {
            assert.ok(await page.locator('.gallery figure img').evaluateAll(images => images.every(image =>
              Math.abs(image.width / image.height - image.naturalWidth / image.naturalHeight) < 0.02 &&
              image.hasAttribute('width') && image.hasAttribute('height'))), page.url());
          }
        }
      }
      await page.goto(url('index'));
      assert.equal(await page.locator('.hero-cities').textContent(), 'ПЕТРОПАВЛОВСК · АСТАНА · КОКШЕТАУ');
      assert.ok(await page.locator('.site-header .wordmark').evaluate(logo => logo.getBoundingClientRect().width >= 108));
      const hero = page.locator('.hero-video');
      await page.waitForFunction(() => document.querySelector('.hero-video').classList.contains('is-playing'));
      const firstTime = await hero.evaluate(video => video.currentTime);
      const firstFrames = await hero.evaluate(video => video.getVideoPlaybackQuality().totalVideoFrames);
      await page.waitForFunction(({ firstTime, firstFrames }) => {
        const video = document.querySelector('.hero-video');
        return video.currentTime - firstTime > 2 && video.getVideoPlaybackQuality().totalVideoFrames - firstFrames > 40;
      }, { firstTime, firstFrames });
      assert.equal(await hero.evaluate(video => video.videoWidth), 2560);
      assert.deepEqual(await hero.evaluate(video => [video.muted, video.loop, video.playsInline, video.playbackRate]), [true, true, true, 0.85]);
      await page.locator('.motion-toggle').click();
      assert.equal(await hero.evaluate(video => video.paused), true);
      await page.screenshot({ path: path.join(output, 'home-' + viewport.width + '.png'), animations: 'disabled' });
      await page.locator('.motion-toggle').click();
      await page.waitForFunction(() => !document.querySelector('.hero-video').paused);
      await page.evaluate(() => scrollTo({ top: 530, behavior: 'instant' }));
      await page.waitForFunction(() => document.querySelector('.site-header').classList.contains('is-hidden'));
      await page.evaluate(() => scrollTo({ top: 526, behavior: 'instant' }));
      await page.waitForTimeout(90);
      assert.ok(await page.locator('.site-header').evaluate(header => header.classList.contains('is-hidden')));
      await page.evaluate(() => scrollTo({ top: 460, behavior: 'instant' }));
      await page.waitForFunction(() => !document.querySelector('.site-header').classList.contains('is-hidden'));
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.keyboard.press('Tab');
      await page.locator('.site-header .wordmark').focus();
      await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
      await page.waitForTimeout(90);
      assert.ok(await page.locator('.site-header').evaluate(header => !header.classList.contains('is-hidden')));
      await page.locator('.site-header .wordmark').blur();
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

      if (viewport.width <= 760) {
        await page.locator('.menu-toggle').click();
        await page.locator('.performance-toggle').click();
      } else {
        await page.locator('.performance-toggle').hover();
        assert.equal(await page.locator('.performance-toggle').getAttribute('aria-expanded'), 'true');
        await page.mouse.move(1, 500);
        await page.waitForFunction(() => document.querySelector('.performance-toggle').getAttribute('aria-expanded') === 'false');
        await page.locator('.performance-toggle').focus();
        await page.keyboard.press('ArrowDown');
        assert.match(await page.locator(':focus').innerText(), /QYZYLJAR/);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.performance-toggle').getAttribute('aria-expanded'), 'false');
        await page.locator('.performance-toggle').click();
      }
      await page.evaluate(() => scrollTo({ top: 240, behavior: 'instant' }));
      await page.waitForTimeout(90);
      assert.ok(await page.locator('.site-header').evaluate(header => !header.classList.contains('is-hidden')));
      await page.locator('.dropdown a').first().click();
      assert.equal(page.url(), url('qyzyljar'));
      await page.locator('.languages [hreflang="kk"]').click();
      assert.equal(page.url(), url('qyzyljar', 'kk'));
      const favorite = page.locator('.clip-launch[href$="qyzyljar-video-3.mp4"]');
      assert.equal(await favorite.locator('video').getAttribute('src'), null);
      await favorite.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForFunction(() => [...document.querySelectorAll('.clip-preview')].some(video => video.currentTime > 0.1 && !video.paused));
      assert.equal(await page.locator('.clip-preview').evaluateAll(videos => videos.filter(video => !video.paused && video.muted).length), 1);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForFunction(() => [...document.querySelectorAll('.clip-preview')].every(video => video.paused));
      await favorite.click();
      const expanded = page.locator('.expanded-video');
      await page.waitForFunction(() => document.querySelector('.expanded-video').currentTime > 0.15);
      assert.equal(await expanded.evaluate(video => video.muted), false);
      assert.equal(await expanded.evaluate(video => video.controls && video.duration > 44), true);
      assert.ok(await expanded.evaluate(video => video.webkitAudioDecodedByteCount > 0));
      assert.equal(await page.locator('.clip-preview').evaluateAll(videos => videos.every(video => video.paused)), true);
      if (viewport.width > 860) {
        await expanded.evaluate(video => video.requestFullscreen());
        assert.ok(await expanded.evaluate(video => document.fullscreenElement === video));
        await page.evaluate(() => document.exitFullscreen());
        await page.keyboard.press('Escape');
      } else await page.locator('.player-close').click();
      await page.waitForFunction(() => {
        const video = document.querySelector('.expanded-video');
        return !video.closest('dialog').open && video.paused && !video.hasAttribute('src');
      });
      assert.ok(await favorite.evaluate(el => el === document.activeElement));

      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      if (viewport.width <= 860) await page.locator('.menu-toggle').click();
      await page.locator('.main-nav a[href$="telegram.html"]').click();
      assert.equal(page.url(), url('telegram', 'kk'));
      assert.equal(await page.locator('.telegram-link').getAttribute('href'), 'https://t.me/dj_eraa');
      const recording = page.locator('.telegram-device .clip-launch');
      await recording.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForFunction(() => document.querySelector('.phone video').currentTime > 0.15);
      assert.ok(await recording.locator('video').evaluate(video => video.muted && video.videoHeight > video.videoWidth));
      await page.screenshot({ path: path.join(output, 'telegram-' + viewport.width + '.png'), animations: 'disabled' });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.locator('.languages [hreflang="en"]').click();
      assert.equal(page.url(), url('telegram', 'en'));
      await page.close();
    }

    const narrow = await browser.newPage({ viewport: { width: 320, height: 650 }, colorScheme: 'dark' });
    for (const lang of languages) {
      for (const entry of ['index', 'contacts', 'telegram']) {
        await narrow.goto(url(entry, lang));
        assert.ok(await narrow.evaluate(() => document.documentElement.scrollWidth <= innerWidth), narrow.url());
        assert.equal(await narrow.locator('html').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
      }
    }
    await narrow.close();

    const blocked = await browser.newPage();
    await blocked.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.matches('.hero-video, .clip-preview') && !window.allowAutoplayForTest) {
          return Promise.reject(new DOMException('Autoplay blocked for this test', 'NotAllowedError'));
        }
        return play.call(this);
      };
    });
    await blocked.goto(url('index'));
    await blocked.locator('.motion-toggle').waitFor({ state: 'visible' });
    assert.equal(await blocked.locator('.hero-video').evaluate(video => !video.classList.contains('is-playing')), true);
    await blocked.evaluate(() => { window.allowAutoplayForTest = true; });
    await blocked.locator('.motion-toggle').click();
    await blocked.waitForFunction(() => document.querySelector('.hero-video').classList.contains('is-playing'));
    await blocked.goto(url('telegram'));
    await blocked.waitForFunction(() => document.querySelector('.clip-preview').hasAttribute('src'));
    assert.equal(await blocked.locator('.clip-preview').evaluate(video => video.paused && !video.classList.contains('is-previewing')), true);
    await blocked.locator('.clip-launch').click();
    await blocked.waitForFunction(() => document.querySelector('.expanded-video').currentTime > 0);
    await blocked.close();

    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto(url('index'));
    assert.equal(await page.locator('.hero-video').getAttribute('src'), null);
    assert.equal(await page.locator('.motion-toggle').isVisible(), false);
    assert.match(await page.locator('.hero').evaluate(el => getComputedStyle(el, '::before').backgroundImage), /hero\.webp/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.querySelector('.hero-video').currentTime > 0);
    await page.locator('.hero-video').evaluate(video => {
      video.src = 'missing.mp4';
      video.play().catch(() => {});
    });
    await page.waitForFunction(() => document.querySelector('.hero-video').error && document.querySelector('.motion-toggle').hidden);
    assert.match(await page.locator('.hero').evaluate(el => getComputedStyle(el, '::before').backgroundImage), /hero\.webp/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url('telegram'));
    const recording = page.locator('.telegram-device .clip-launch');
    await recording.scrollIntoViewIfNeeded();
    assert.equal(await recording.locator('video').getAttribute('src'), null);
    await recording.click();
    await page.waitForFunction(() => document.querySelector('.expanded-video').currentTime > 0);
    await page.locator('.player-close').click();

    for (const [lang, greeting] of Object.entries({ ru: 'Здравствуйте, Ерасыл!', kk: 'Сәлеметсіз бе, Ерасыл!', en: 'Hi ERASYL!' })) {
      await page.goto(url('contacts', lang));
      await page.locator('[name=date]').fill('2027-02-14');
      await page.locator('[name=city]').fill('Astana & friends');
      await page.locator('[name=format]').selectOption({ index: 2 });
      const format = await page.locator('[name=format]').inputValue();
      await page.route('https://wa.me/**', route => route.fulfill({ body: 'Intercepted locally' }));
      const [request] = await Promise.all([page.waitForRequest('https://wa.me/**'), page.locator('button[type=submit]').click()]);
      const target = new URL(request.url());
      assert.equal(target.origin + target.pathname, 'https://wa.me/77068086686');
      const message = target.searchParams.get('text');
      assert.ok(message.startsWith(greeting));
      assert.match(message, lang === 'kk' ? /14\.02\.2027/ : /14.*2027/);
      assert.ok(message.includes('Astana & friends'));
      assert.ok(message.includes(format));
      assert.equal(message.split('\n').length, 5);
      await page.unroute('https://wa.me/**');
    }
    assert.deepEqual(failures, []);
    console.log('27 pages at two widths. Header, hero frames, gallery proportions, expanded audio, Telegram and all booking languages passed.');
  } finally {
    await browser.close();
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });

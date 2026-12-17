const path = require('node:path');
const { readdirSync, writeFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { ffmpeg, photo, sharp } = require('./review-media.cjs');

const photos = {
  'General': { general: 'IMG_3773.JPG.jpeg' },
  'QYZYLJAR MUSIC FEST': { 'qyzyljar-cover': 'IMG_3311.JPG.jpeg', 'qyzyljar-1': 'IMG_3314.JPG.jpeg' },
  'OTBASY ASTANA FEST': { 'otbasy-cover': 'IMG_3627.JPG.jpeg', 'otbasy-1': 'IMG_3625.JPG.jpeg', 'otbasy-2': 'IMG_3633.JPG.jpeg', 'otbasy-3': 'IMG_3634.JPG.jpeg' },
  'SAMGAU': { 'samgau-cover': 'IMG_3310.JPG.jpeg', 'samgau-1': 'IMG_3305.JPG.jpeg', 'samgau-2': 'IMG_3312.JPG.jpeg', 'samgau-3': 'IMG_3313.JPG.jpeg', 'samgau-4': 'IMG_3316.JPG.jpeg' },
  'EVENTS': { 'events-cover': 'IMG_4663.JPG.jpeg', 'events-1': 'IMG_4662.JPG.jpeg' },
  'CLUBS': { 'clubs-1': 'IMG_2764.HEIC', 'clubs-2': 'IMG_2906.HEIC', 'clubs-3': 'IMG_3679.HEIC' },
  'ABOUT ME': { 'about-cover': 'IMG_4460.JPG.jpeg', 'about-1': 'IMG_3323.PNG', 'about-2': 'IMG_4184.JPG.jpeg' },
};

function run(args, capture = false) {
  const result = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', ...args], { maxBuffer: 16e6 });
  if (result.status !== 0) throw new Error(result.error?.message || result.stderr.toString());
  return capture ? result.stdout : undefined;
}

async function frame(name, source, second, size, quality = 86) {
  const jpeg = run(['-ss', String(second), '-i', source, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-'], true);
  await sharp(jpeg).resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality }).toFile('assets/' + name + '.webp');
}

async function video(name, folder, file, { start = 0, seconds, posterAt, scale = 1080, fps = 30, crf = 24, maxRate = '2300k', silent = false, filter = '' }) {
  const source = path.join(folder, file);
  const encode = ['-y', '-ss', String(start), '-i', source, ...(seconds ? ['-t', String(seconds)] : []),
    '-map', '0:v:0', ...(silent ? ['-an'] : ['-map', '0:a:0?', '-c:a', 'copy']),
    '-vf', `${filter}scale='trunc(iw*min(1,${scale}/max(iw,ih))/2)*2':'trunc(ih*min(1,${scale}/max(iw,ih))/2)*2',setsar=1,fps=${fps}`,
    '-c:v', 'libx264', '-preset', 'fast', '-threads', '4', '-crf', String(crf),
    '-maxrate', maxRate, '-bufsize', maxRate,
    '-pix_fmt', 'yuv420p', '-write_tmcd', '0', '-movflags', '+faststart', 'assets/' + name + '.mp4'];
  run(encode);
  await frame(name, name === 'hero' ? source : 'assets/' + name + '.mp4', posterAt, scale, name === 'hero' ? 93 : 88);
  console.log(name);
}

async function prepare() {
  for (const [file, name, value] of [['1.png', 'dark', 0], ['2.png', 'light', 255]]) {
    const { data, info } = await sharp(path.join('logos', file)).resize(1000).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const rgba = Buffer.alloc(info.width * info.height * 4, value);
    for (let i = 0; i < rgba.length / 4; i++) {
      const level = data[i * 3];
      rgba[i * 4 + 3] = value ? level : 255 - level;
    }
    await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
      .trim({ background: 'transparent', threshold: 6 }).png().toFile('assets/logo-' + name + '.png');
  }
  for (const [folder, items] of Object.entries(photos)) {
    for (const [name, file] of Object.entries(items)) {
      const size = name.endsWith('-cover') ? 1700 : 1280;
      const image = await photo(path.join(folder, file));
      await image.resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile('assets/' + name + '.webp');
    }
  }
  await frame('qyzyljar-2', path.join('QYZYLJAR MUSIC FEST', 'IMG_3216.MOV'), 5, 1280);
  await frame('clubs-cover', path.join('CLUBS', 'IMG_3991.MP4'), 10, 1550);
  await video('hero', 'QYZYLJAR MUSIC FEST', 'IMG_3218.MP4', {
    start: 0.55, seconds: 8.3, posterAt: 1.15, scale: 2560, fps: 60, crf: 18, maxRate: '10500k', silent: true,
  });
  await video('qyzyljar-video-1', 'QYZYLJAR MUSIC FEST', 'IMG_3216.MOV', { posterAt: 1 });
  await video('qyzyljar-video-2', 'QYZYLJAR MUSIC FEST', 'IMG_3239.MOV', { posterAt: 2 });
  await video('qyzyljar-video-3', 'QYZYLJAR MUSIC FEST', 'IMG_3799.MOV', { posterAt: 2 });
  await video('events-video-1', 'EVENTS', 'IMG_4667.MP4', { posterAt: 5 });
  await video('clubs-video-1', 'CLUBS', 'IMG_3991.MP4', { posterAt: 10 });
  await video('about-video-1', 'ABOUT ME', 'IMG_4683.MOV', { posterAt: 5 });
  await prepareTelegram();
}

async function prepareTelegram() {
  // Skip the old booking rates shown during this scroll so the site still directs price inquiries to WhatsApp.
  await video('telegram-preview', 'Telegram', 'IMG_4749.MP4', {
    posterAt: 0.45, scale: 1920, crf: 19, maxRate: '4100k', silent: true,
    filter: "select='not(between(t,13.0,14.24))',setpts=N/FRAME_RATE/TB,",
  });
}

async function writeSizes() {
  const sizes = {};
  for (const file of readdirSync('assets').filter(name => name.endsWith('.webp') || name.startsWith('logo-'))) {
    const { width, height } = await sharp(path.join('assets', file)).metadata();
    sizes[file] = [width, height];
  }
  writeFileSync('tools/media-sizes.json', JSON.stringify(sizes, null, 2) + '\n');
}

const prepareMedia = process.argv.includes('--telegram-only') ? prepareTelegram : prepare;
prepareMedia().then(writeSizes).catch(error => { console.error(error); process.exitCode = 1; });

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const kit = process.env.DJ_MEDIA_TOOLS || path.join(os.tmpdir(), 'dj-era-tools', 'node_modules');
const sharp = require(path.join(kit, 'sharp'));
const ffmpeg = path.join(kit, '@ffmpeg-installer', 'win32-x64', 'ffmpeg.exe');
const review = path.join(os.tmpdir(), 'dj-era-review');
const folders = ['General', 'ABOUT ME', 'QYZYLJAR MUSIC FEST', 'OTBASY ASTANA FEST', 'SAMGAU', 'EVENTS', 'CLUBS'];

async function photo(source) {
  if (/\.heic$/i.test(source)) {
    const decode = require(path.join(kit, 'heic-decode'));
    const { data, width, height } = await decode({ buffer: fs.readFileSync(source) });
    return sharp(data, { raw: { width, height, channels: 4 } });
  }
  return sharp(source).rotate();
}

async function reviewMedia() {
  fs.mkdirSync(review, { recursive: true });
  for (const [index, folder] of folders.entries()) {
    const tiles = [];
    for (const name of fs.readdirSync(folder)) {
      const source = path.join(folder, name);
      if (/\.(mp4|mov)$/i.test(name)) {
        for (const second of [1, 5, 10]) {
          const frame = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-ss', String(second), '-i', source, '-frames:v', '1', '-vf', 'scale=400:400:force_original_aspect_ratio=decrease', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-'], { maxBuffer: 8e6 });
          if (frame.stdout?.length) tiles.push([name + ' · ' + second + 's', sharp(frame.stdout)]);
        }
      } else {
        try { tiles.push([name, await photo(source)]); }
        catch (error) { console.warn(name, error.message); }
      }
    }
    const layers = [];
    for (const [i, [label, image]] of tiles.entries()) {
      const left = (i % 4) * 244;
      const top = Math.floor(i / 4) * 170;
      layers.push({ input: await image.resize(240, 144, { fit: 'contain', background: '#161616' }).jpeg().toBuffer(), left, top });
      layers.push({ input: Buffer.from('<svg width="240" height="26"><text x="6" y="17" fill="white" font-size="13" font-family="sans-serif">' + label + '</text></svg>'), left, top: top + 144 });
    }
    await sharp({ create: { width: 976, height: Math.ceil(tiles.length / 4) * 170, channels: 3, background: '#242424' } }).composite(layers).jpeg().toFile(path.join(review, index + '.jpg'));
  }
  console.log(review);
}

module.exports = { ffmpeg, photo, sharp };
if (require.main === module) reviewMedia().catch(error => { console.error(error); process.exitCode = 1; });

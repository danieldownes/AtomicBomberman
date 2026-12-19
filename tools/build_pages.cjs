// Create the Pages artifact without touching files used by file:// builds.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), web = path.join(root, 'web');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const read = file => fs.readFileSync(path.join(web, file), 'utf8');

function build(out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error('Use an empty output directory');
  const target = path.join(out, 'web');
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(path.join(root, 'index.html'), path.join(out, 'index.html'));
  fs.cpSync(web, target, { recursive: true, filter: p => p !== path.join(web, 'server') });
  fs.mkdirSync(path.join(target, 'assets'), { recursive: true });
  let html = read('index.html');
  const list = name => {
    const definition = html.match(new RegExp('const ' + name + ' = ([^;]+);'));
    if (!definition) throw Error('Missing boot list ' + name);
    return [...definition[1].matchAll(/'([\w/-]+\.js)'/g)].map(m => m[1]);
  };
  const data = list('DATA'), code = list('CODE'), sprites = 'data/sprites.js';
  if (!data.includes(sprites) || code.at(-1) !== 'js/main.js') throw Error('Unexpected boot order');
  const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  // The manifest still follows the release. Give each picture its own cache
  // key so a code-only release does not invalidate the whole HD library.
  const hdHashes = {};
  function indexArt(dir) {
    for (const entry of fs.readdirSync(path.join(web, dir), { withFileTypes: true })) {
      const src = dir + '/' + entry.name;
      if (entry.isDirectory()) indexArt(src);
      else if (/\.(webp|png)$/.test(src)) hdHashes[src] = digest(fs.readFileSync(path.join(web, src)));
    }
  }
  indexArt('hd');
  fs.appendFileSync(path.join(target, 'hd/manifest.js'), '\n;window.AB_HD_HASHES=' + JSON.stringify(hdHashes) + ';\n');
  function bundle(name, files) {
    const text = files.map(read).join('\n;\n');
    if (!text) throw Error('Empty bundle ' + name);
    const hash = digest(text);
    const src = 'assets/' + name + '-' + hash + '.js';
    new vm.Script(text, { filename: src }); // Fail the build on invalid concatenation.
    fs.writeFileSync(path.join(target, src), text);
    return [src, Buffer.byteLength(text)];
  }
  // Other data files extend AB_SPRITES. Keep the big atlas stable across code releases.
  const boot = [bundle('sprites', [sprites]), bundle('data', data.filter(p => p !== sprites)), bundle('engine', code)];
  const window = {};
  vm.runInNewContext(read('data/sounds.js'), { window });
  // Unlimited effect groups are picked every round. Random takes and voices stay on demand.
  const names = new Set(window.AB_SOUNDS.events.filter(e => e.kind === 'sfx' && !e.limit)
    .flatMap(e => e.groups.flatMap(g => g.clips)));
  const [effects] = bundle('effects', [...names].map(n => 'audio/clips/' + n + '.js'));
  const build = git('rev-list', '--count', 'HEAD'), commit = git('rev-parse', '--short=7', 'HEAD');
  const date = git('log', '-1', '--format=%cs');
  html = html.replace('__AB_BUILD__', build).replace('__AB_COMMIT__', commit).replace('__AB_DATE__', date)
    .replace('const BUNDLES = null;', 'const BUNDLES = ' + JSON.stringify({ boot, effects }) + ';');
  if (!html.includes("commit: '" + commit + "'") || !html.includes(effects) || /__AB_\w+__/.test(html)) {
    throw Error('Missing or unfilled release placeholders');
  }
  fs.writeFileSync(path.join(target, 'index.html'), html);
  console.log('Pages build', build, commit, date, boot, names.size, 'common effects');
}
if (require.main === module) build(path.resolve(process.argv[2] || '_site'));
module.exports = build;

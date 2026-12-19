import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const read = (file) => readFileSync('dist/' + file, 'utf8');
const assets = readdirSync('dist/assets');
const get = (prefix, ext) => assets.find((f) => f.startsWith(prefix + '-') && f.endsWith('.' + ext));
const data = (file, mime) =>
  'data:' + mime + ';base64,' + readFileSync('dist/' + file).toString('base64');
const main = get('index', 'js'),
  editor = get('monaco', 'js');
const workers = Object.fromEntries(
  assets
    .filter((f) => f.endsWith('.js') && ![main, editor].includes(f))
    .map((f) => [f, read('assets/' + f)]),
);
function rewrite(name) {
  return read('assets/' + name)
    .replaceAll('{type:"module"}', '{type:"classic"}')
    .replaceAll('"./' + main + '"', '"scl-main"')
    .replaceAll('"./' + editor + '"', '"scl-editor"')
    .replaceAll(/__vite__mapDeps\(\[[\d,]+\]\)/g, '[]')
    .replaceAll(
      /new URL\("([^"]+\.js)",import.meta.url\).href/g,
      (_, file) => 'window.sclBlobs[' + JSON.stringify(file) + ']',
    )
    .replaceAll('fetch("./FB_TestSCL.scl")', 'fetch("' + data('FB_TestSCL.scl', 'text/plain') + '")');
}
const css = [get('index', 'css'), get('monaco', 'css')]
  .map((f) => read('assets/' + f))
  .join('\n')
  .replaceAll(
    /url\([^)]*codicon[^)]*\.ttf[^)]*\)/g,
    'url(' + data('assets/' + get('codicon', 'ttf'), 'font/ttf') + ')',
  );
const literal = (o) => JSON.stringify(o).replaceAll('<', '\\u003c');
const loader = `<script>
function moduleURL(source){return URL.createObjectURL(new Blob([source],{type:'text/javascript'}))}
window.sclBlobs=Object.fromEntries(Object.entries(${literal(workers)}).map(([k,v])=>[k,moduleURL(v)]));
const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports:{'scl-main':moduleURL(${literal(rewrite(main))}),'scl-editor':moduleURL(${literal(rewrite(editor))})}});document.head.append(map)
</script><script type="module">import 'scl-main';</script>`;
const html = read('index.html')
  .replace(/<script type="module" crossorigin[^>]+><\/script>/, '')
  .replace(/<link[^>]+(manifest|stylesheet|icon)[^>]*>/g, '')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '</body>',
    () =>
      loader +
      '<script type="application/json" id="licenses">' +
      literal(read('NOTICE.txt')) +
      '</script></body>',
  );
writeFileSync(process.argv[2] || 'SCL-IDE-2.0.html', html);

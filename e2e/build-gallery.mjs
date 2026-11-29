// Builds e2e/shots/index.html with every print, grouped by device, for a local look
// before publishing (the titan-gallery itself only reads the PNGs and .png.title files).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join('e2e', 'shots')
if (!existsSync(root)) {
  console.error('Sem prints: rode `npm run e2e` antes.')
  process.exit(1)
}
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const titleOf = (dir, f) => {
  const t = path.join(root, dir, `${f}.title`)
  return existsSync(t) ? readFileSync(t, 'utf8').trim() : f.replace(/^\d+-/, '').replace(/\.png$/, '').replace(/-/g, ' ')
}
const devices = readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()
let total = 0
const sections = devices.map(d => {
  const files = readdirSync(path.join(root, d)).filter(f => f.endsWith('.png')).sort()
  total += files.length
  console.log(`${d}: ${files.length} prints`)
  const figures = files
    .map(f => `<figure><a href="${d}/${f}"><img src="${d}/${f}" loading="lazy" alt=""></a><figcaption><code>${f}</code><br>${esc(titleOf(d, f))}</figcaption></figure>`)
    .join('')
  return `<section class="${d}"><h2>${d} (${files.length})</h2><div class="grid">${figures}</div></section>`
})
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Conecta Sênior – telas para aprovação</title>
<style>body{font:14px system-ui;margin:24px;background:#f1f5f9;color:#0f172a}h1{margin:0 0 4px}h2{margin:32px 0 12px;text-transform:capitalize}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:20px}.mobile .grid{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
figure{margin:0;background:#fff;border-radius:12px;padding:10px;box-shadow:0 1px 3px #0002}img{width:100%;border-radius:6px;border:1px solid #0001}figcaption{margin-top:8px;font-weight:600}code{font-weight:400;color:#475569}</style>
<h1>Conecta Sênior – telas para aprovação</h1><p>Gerado em ${new Date().toLocaleString('pt-BR')} com a API simulada (${total} prints).</p>
${sections.join('')}
</html>`
writeFileSync(path.join(root, 'index.html'), html)
console.log(`Galeria: ${path.join(root, 'index.html')}`)

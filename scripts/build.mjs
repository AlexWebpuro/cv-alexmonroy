// Genera el CV web (ES y EN) y los PDF compatibles con ATS a partir de content/cv.json.
// Uso: npm run build   (salida en dist/)
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');
const cv = JSON.parse(await readFile(path.join(root, 'content/cv.json'), 'utf8'));
const pdfName = (lang) => `Alexander-Monroy-CV-${lang.toUpperCase()}.pdf`;
const an = cv.analytics || {};
const GA = (process.env.GA_MEASUREMENT_ID || an.ga4 || '').trim();
const GTM = (process.env.GTM_ID || an.gtm || '').trim();
const CLARITY = (process.env.CLARITY_ID || an.clarity || '').trim();
console.log(`${process.env.GITHUB_ACTIONS ? '::notice::' : '  '}Medición: GA4=${GA || '—'} GTM=${GTM || '—'} Clarity=${CLARITY || '—'}`);
console.log(`${process.env.GITHUB_ACTIONS ? '::notice::' : '  '}Formato válido: GA4=${/^G-[A-Z0-9]+$/.test(GA) ? 'sí' : 'no'} GTM=${/^GTM-[A-Z0-9]+$/.test(GTM) ? 'sí' : 'no'} Clarity=${/^[a-z0-9]+$/i.test(CLARITY) ? 'sí' : 'no'}`);

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bare = (u) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, 'img'), { recursive: true });
await mkdir(path.join(dist, 'en'), { recursive: true });

// 1. Capturas de proyectos: se descargan desde alexmonroy.com. Si falla, se enlazan en remoto.
for (const p of cv.projects) {
  p.slug = slug(p.name);
  p.src = '';
  if (!p.image) continue;
  const local = path.join(root, 'assets/img', `${p.slug}.webp`);
  if (existsSync(local)) {
    await copyFile(local, path.join(dist, 'img', `${p.slug}.webp`));
    p.src = `/img/${p.slug}.webp`;
    continue;
  }
  try {
    const res = await fetch(p.image, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(res.status);
    await writeFile(path.join(dist, 'img', `${p.slug}.webp`), Buffer.from(await res.arrayBuffer()));
    p.src = `/img/${p.slug}.webp`;
  } catch (e) {
    console.warn(`  ! No se pudo descargar ${p.image} (${e.message}); se usa la URL remota.`);
    p.src = p.image;
  }
}

// Medición: GA4 y Microsoft Clarity solo se incluyen si hay IDs (variables del repo).
function analyticsHead(lang) {
  let h = '';
  if (GTM && /^GTM-[A-Z0-9]+$/.test(GTM)) h += `
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js',cv_language:'${lang}'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM}');</script>`;
  if (GA && /^G-[A-Z0-9]+$/.test(GA)) h += `
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA}',{cv_language:'${lang}'});</script>`;
  if (CLARITY && /^[a-z0-9]+$/i.test(CLARITY)) h += `
<script>(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY}");clarity("set","cv_language","${lang}");</script>`;
  return h;
}
// Un solo script envía los clics marcados con data-ev a GA4 (y los etiqueta en Clarity).
const trackScript = (lang) => `<script>{
const lang=${JSON.stringify(lang)};
document.addEventListener('click',e=>{const a=e.target.closest('[data-ev]');if(!a)return;
const p={cv_language:lang,position:a.dataset.pos||'',label:a.dataset.label||'',link_url:a.href||''};
if(window.gtag)gtag('event',a.dataset.ev,p);else(window.dataLayer=window.dataLayer||[]).push(Object.assign({event:a.dataset.ev},p));if(window.clarity)clarity('event',a.dataset.ev);});
const v=document.querySelector('.frame video');if(v)v.addEventListener('play',()=>{if(window.gtag)gtag('event','video_start',{cv_language:lang});else(window.dataLayer=window.dataLayer||[]).push({event:'video_start',cv_language:lang});},{once:true});
}</script>`;
const ev = (name, pos = '', label = '') => ` data-ev="${name}"${pos ? ` data-pos="${pos}"` : ''}${label ? ` data-label="${esc(label)}"` : ''}`;

// 2. Página web
function web(lang) {
  const t = cv[lang], L = t.labels, c = cv.contact;
  const url = lang === 'es' ? `${cv.site}/` : `${cv.site}/en/`;
  const wa = `https://wa.me/${c.phone.replace(/\D/g, '')}?text=${encodeURIComponent(L.whatsappText)}`;
  const vid = (cv.video || {})[lang] || '';
  const video = !vid ? '' : `
  <section class="band tight" aria-labelledby="vid">
    <div class="wrap video">
      <div><h2 id="vid">${esc(L.video)}</h2><p class="lead">${esc(L.videoText)}</p></div>
      <div class="win frame">${/\.(mp4|webm)$/i.test(vid)
        ? `<video controls preload="metadata" playsinline src="${esc(vid)}"></video>`
        : `<iframe src="https://www.youtube-nocookie.com/embed/${esc(vid)}?enablejsapi=1" title="${esc(L.video)}" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe>`}</div>
    </div>
  </section>`;
  const jobs = t.experience.map((j) => `
      <article class="job">
        <h3>${esc(j.role)}</h3>
        <p class="meta">${esc(j.company)}${j.dates ? ` · ${esc(j.dates)}` : ''}${j.place ? ` · ${esc(j.place)}` : ''}</p>
        <ul>${j.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </article>`).join('');
  const skills = t.skills.map(([h, list], i) => `
      <div class="card"><h3>${esc(h)}</h3><div class="tags">${list.map((s) => `<span class="tag${i === 2 ? ' alt' : ''}">${esc(s)}</span>`).join('')}</div></div>`).join('');
  const projects = cv.projects.map((p) => `
      <article class="card proj${p.featured ? ' feat' : ''}">
        <a class="shot" href="${esc(p.url)}"${ev('project_click', 'grid', p.name)} aria-label="${esc(L.view)}: ${esc(p.name)}">
          <span class="tb"><i></i><i></i><i></i><span class="mono">${esc(bare(p.url))}</span></span>
          ${p.src
            ? `<img src="${esc(p.src)}" alt="${esc(p.name)}" width="1024" height="576" loading="lazy" decoding="async">`
            : `<span class="art mono" aria-hidden="true"><b>&lt;?php</b> register_block_type( 'am/leads' );<br>add_action( 'rest_api_init', 'am_routes' );<br>register_post_type( 'am_proyecto', $args );</span>`}
        </a>
        <div class="body">
          <div class="top"><h3>${esc(p.name)}</h3>${p.year ? `<span class="yr">${esc(p.year)}</span>` : ''}</div>
          <p>${esc(p[lang])}</p>
          <div class="tags">${p.tags.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</div>
        </div>
      </article>`).join('');
  const ld = {
    '@context': 'https://schema.org', '@type': 'Person', name: cv.name, jobTitle: t.title, email: `mailto:${c.email}`,
    telephone: c.phone, url, address: { '@type': 'PostalAddress', addressLocality: 'Bogotá', addressCountry: 'CO' },
    sameAs: [c.linkedin, c.github, c.website], knowsLanguage: ['es', 'en'],
    knowsAbout: t.skills.flatMap(([, l]) => l),
  };
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cv.name)} · ${esc(t.title)}</title>
<meta name="description" content="${esc(t.shareDescription)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="es" href="${cv.site}/">
<link rel="alternate" hreflang="en" href="${cv.site}/en/">
<link rel="alternate" hreflang="x-default" href="${cv.site}/">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="${esc(cv.name)}">
<meta property="og:locale" content="${lang === 'es' ? 'es_CO' : 'en_US'}">
<meta property="og:locale:alternate" content="${lang === 'es' ? 'en_US' : 'es_CO'}">
<meta property="og:title" content="${esc(cv.name)} · ${esc(t.title)}">
<meta property="og:description" content="${esc(t.shareDescription)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${cv.site}/og-${lang}.png">
<meta property="og:image:secure_url" content="${cv.site}/og-${lang}.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="627">
<meta property="og:image:alt" content="${esc(cv.name)}, ${esc(t.title)}">
<meta property="profile:first_name" content="Alexander">
<meta property="profile:last_name" content="Monroy">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(cv.name)} · ${esc(t.title)}">
<meta name="twitter:description" content="${esc(t.shareDescription)}">
<meta name="twitter:image" content="${cv.site}/og-${lang}.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
${analyticsHead(lang)}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<nav class="wrap bar" aria-label="CV">
  <a class="logo" href="${lang === 'es' ? '/' : '/en/'}">Alex Monroy</a>
  <div class="bar-r">
    <a class="lang" href="${L.otherLangHref}"${ev('language_switch', 'nav')} hreflang="${lang === 'es' ? 'en' : 'es'}">${esc(L.otherLang)}</a>
    <a class="btn" href="/${pdfName(lang)}" download${ev('pdf_download', 'nav')}>${esc(L.download)}</a>
  </div>
</nav>

<header class="wrap hero">
  <div>
    <h1>${esc(cv.name)}</h1>
    <p class="role">${esc(t.title)}</p>
    <p class="sub">${esc(t.subtitle)} · ${esc(t.location)}</p>
    <p class="lead">${esc(t.summary)}</p>
    <ul class="contact">
      <li><a class="cta" href="mailto:${esc(c.email)}"${ev('email_click', 'hero')}>${esc(c.email)}</a></li>
      <li><a class="wa" href="${esc(wa)}"${ev('whatsapp_click', 'hero')}>WhatsApp ${esc(c.phone)}</a></li>
      <li><a href="${esc(c.linkedin)}"${ev('profile_click', 'hero', 'linkedin')}>LinkedIn</a></li>
      <li><a href="${esc(c.github)}"${ev('profile_click', 'hero', 'github')}>GitHub</a></li>
      <li><a href="${esc(c.portfolio)}"${ev('all_projects_click', 'hero')}>${lang === 'es' ? 'Portafolio' : 'Portfolio'}</a></li>
    </ul>
  </div>
  <div class="win" aria-hidden="true">
    <div class="tb"><i></i><i></i><i></i><span class="mono">cv.alexmonroy.com</span></div>
    <div class="stats">${L.stats.map(([b, s]) => `<div class="stat"><b>${esc(b)}</b><small>${esc(s)}</small></div>`).join('')}</div>
<pre class="code mono"><span class="k">stack </span> WordPress · WooCommerce · Shopify
<span class="k">code  </span> PHP · JavaScript · React · Laravel
<span class="k">extras</span> SEO · Core Web Vitals · n8n · Linux</pre>
  </div>
</header>

<main>${video}
  <section class="band" aria-labelledby="exp">
    <div class="wrap grid2">
      <div>
        <h2 id="exp">${esc(L.experience)}</h2>${jobs}
      </div>
      <aside class="side" aria-label="${esc(L.skills)}">
        <h2 class="vh">${esc(L.skills)}</h2>${skills}
        <div class="card"><h3>${esc(L.languages)}</h3>${t.languages.map(([a, b]) => `<p><b>${esc(a)}</b>: ${esc(b)}</p>`).join('')}</div>
        <div class="card"><h3>${esc(L.education)}</h3>${t.education.map(([a, b]) => `<p><b>${esc(a)}</b>: ${esc(b)}</p>`).join('')}</div>
      </aside>
    </div>
  </section>

  <section class="band tight" aria-labelledby="proj">
    <div class="wrap">
      <h2 id="proj">${esc(L.projects)}</h2>
      <div class="projects">${projects}
      </div>
      <p class="more"><a class="btn" href="${esc(c.portfolio)}"${ev('all_projects_click', 'projects')}>${esc(L.allProjects)} →</a></p>
    </div>
  </section>

  <section class="band cta-band">
    <div class="wrap cta-in">
      <div><p class="cta-t">${esc(L.ctaTitle)}</p><p class="cta-s">${esc(L.ctaText)}</p></div>
      <div class="bar-r">
        <a class="btn wa-btn" href="${esc(wa)}"${ev('whatsapp_click', 'cta')}>${esc(L.whatsapp)}</a>
        <a class="btn light" href="${esc(c.portfolio)}"${ev('all_projects_click', 'cta')}>${esc(L.allProjects)} →</a>
        <a class="btn ghost" href="mailto:${esc(c.email)}"${ev('email_click', 'cta')}>${esc(c.email)}</a>
        <a class="btn ghost" href="/${pdfName(lang)}" download${ev('pdf_download', 'cta')}>${esc(L.download)}</a>
      </div>
    </div>
  </section>
</main>

<a class="wa-float" href="${esc(wa)}"${ev('whatsapp_click', 'float')} aria-label="${esc(L.whatsapp)}"><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.4A9.9 9.9 0 1 0 12.04 2Zm5.8 14c-.25.7-1.45 1.33-2 1.4-.53.08-1.2.11-1.93-.12-.45-.14-1.02-.33-1.75-.65-3.07-1.33-5.08-4.42-5.23-4.63-.15-.2-1.25-1.66-1.25-3.17s.79-2.25 1.07-2.56c.28-.3.62-.38.82-.38h.6c.19 0 .45-.07.7.53.25.62.87 2.12.94 2.27.08.15.13.33.03.53-.1.2-.15.33-.3.5l-.45.53c-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.46 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.68-.15.28.1 1.77.83 2.08.99.3.15.5.22.58.35.07.12.07.73-.18 1.43Z"/></svg><span>${esc(L.whatsapp)}</span></a>

<footer><div class="wrap"><span>${esc(cv.name)} · ${esc(t.location)}</span><span>${esc(L.footer)}</span></div></footer>
${trackScript(lang)}
</body>
</html>
`;
}

// 3. Versión para PDF: una columna, texto plano, títulos estándar. Pensada para filtros ATS.
function print(lang) {
  const t = cv[lang], L = t.labels, c = cv.contact;
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><title>${esc(cv.name)} - ${esc(t.title)}</title>
<style>
@page{size:A4;margin:16mm 17mm}
body{font-family:Arial,"Liberation Sans",Helvetica,sans-serif;font-size:10.5pt;line-height:1.42;color:#111;margin:0}
h1{font-size:20pt;margin:0}
.title{font-size:12pt;font-weight:bold;margin:2px 0 4px}
.contact{margin:0 0 4px}
h2{font-size:11.5pt;text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #111;padding-bottom:2px;margin:14px 0 6px}
h3{font-size:10.5pt;margin:8px 0 0}
p{margin:0 0 4px}ul{margin:2px 0 4px;padding-left:16px}li{margin:1px 0}
.meta{color:#333}
.proj{margin:0 0 5px;break-inside:avoid}.job{break-inside:avoid}
a{color:#111;text-decoration:none}
</style></head><body>
<h1>${esc(cv.name)}</h1>
<p class="title">${esc(t.title)}</p>
<p class="contact">${esc(t.location)}</p>
<p class="contact">${esc(c.email)} | ${esc(c.phone)} | ${bare(c.linkedin)} | ${bare(c.github)} | <a href="${cv.site}/${lang === 'en' ? 'en/' : ''}?utm_source=cv_pdf&amp;utm_medium=pdf&amp;utm_campaign=cv_${lang}">${bare(cv.site)}</a></p>

<h2>${esc(L.summary)}</h2>
<p>${esc(t.summary)}</p>

<h2>${esc(L.skills)}</h2>
${t.skills.map(([h, l]) => `<p><b>${esc(h)}:</b> ${l.map(esc).join(', ')}</p>`).join('')}

<h2>${esc(L.experience)}</h2>
${t.experience.map((j) => `<div class="job"><h3>${esc(j.role)}</h3><p class="meta">${esc(j.company)}${j.place ? `, ${esc(j.place)}` : ''}${j.dates ? ` | ${esc(j.dates)}` : ''}</p><ul>${j.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>`).join('')}

<h2>${esc(L.projects)}</h2>
${cv.projects.map((p) => `<p class="proj"><b>${esc(p.name)}</b>${p.year ? ` (${esc(p.year)})` : ''}: ${esc(p[lang])} ${esc(bare(p.url))}</p>`).join('')}

<h2>${esc(L.education)}</h2>
${t.education.map(([a, b]) => `<p><b>${esc(a)}</b>: ${esc(b)}</p>`).join('')}

<h2>${esc(L.languages)}</h2>
<p>${t.languages.map(([a, b]) => `${esc(a)}: ${esc(b)}`).join(' | ')}</p>
</body></html>`;
}

await writeFile(path.join(dist, 'index.html'), web('es'));
await writeFile(path.join(dist, 'en/index.html'), web('en'));
await copyFile(path.join(root, 'src/styles.css'), path.join(dist, 'styles.css'));
await writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${cv.site}/sitemap.xml\n`);
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${cv.site}/</loc></url><url><loc>${cv.site}/en/</loc></url></urlset>\n`);

// Imagen para compartir (LinkedIn y otras redes): 1200×627
function og(lang) {
  const t = cv[lang], L = t.labels;
  const shot = cv.projects.find((p) => p.src && p.src.startsWith('/img/'));
  const img = shot ? pathToFileURL(path.join(dist, shot.src)).href : '';
  const tags = ['WordPress', 'WooCommerce', 'Shopify', 'PHP', 'JavaScript'];
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;800&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:627px;overflow:hidden;font-family:Inter,"Liberation Sans",Arial,sans-serif;background:#1e1b4b;color:#fff;position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(700px 500px at 85% 20%,#4338ca 0,transparent 70%),radial-gradient(500px 400px at 0% 110%,#312e81 0,transparent 70%)}
.l{position:absolute;left:72px;top:64px;bottom:64px;width:${img ? 560 : 1000}px;display:flex;flex-direction:column}
.badge{align-self:flex-start;display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:999px;background:rgb(255 255 255 / .1);font-size:20px;font-weight:600;color:#c7d2fe}
.badge i{width:10px;height:10px;border-radius:50%;background:#4ade80}
h1{margin-top:36px;font-size:64px;line-height:1.02;letter-spacing:-.04em;font-weight:800}
.role{margin-top:18px;font-size:30px;line-height:1.2;font-weight:600;color:#a5b4fc}
.tags{margin-top:auto;display:flex;flex-wrap:wrap;gap:10px}
.tags span{padding:8px 14px;border-radius:9px;background:rgb(255 255 255 / .12);font-size:20px;font-weight:600}
.url{margin-top:22px;font:500 22px "JetBrains Mono",monospace;color:#c7d2fe}
.win{position:absolute;right:-40px;top:96px;width:560px;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 40px 80px -20px rgb(0 0 0 / .6);transform:rotate(-3deg)}
.tb{height:40px;display:flex;align-items:center;gap:8px;padding:0 16px;background:#eef0ff}
.tb i{width:12px;height:12px;border-radius:50%;background:#c7d2fe}
.win img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;object-position:top}
</style></head><body><div class="glow"></div>
<div class="l">
  <p class="badge"><i></i>${esc(L.ogBadge)}</p>
  <h1>${esc(cv.name)}</h1>
  <p class="role">${esc(t.title).replace(/(\S+-\S+)/g, '<span style="white-space:nowrap">$1</span>')}</p>
  <div class="tags">${tags.map((x) => `<span>${x}</span>`).join('')}</div>
  <p class="url">${bare(cv.site)}${lang === 'en' ? '/en' : ''}</p>
</div>
${img ? `<div class="win"><div class="tb"><i></i><i></i><i></i></div><img src="${img}"></div>` : ''}
</body></html>`;
}

// 4. PDF con Chromium (Playwright)
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
for (const lang of ['es', 'en']) {
  const tmp = path.join(dist, `_print-${lang}.html`);
  await writeFile(tmp, print(lang));
  await page.goto(pathToFileURL(tmp).href);
  await page.pdf({ path: path.join(dist, pdfName(lang)), format: 'A4', printBackground: false, preferCSSPageSize: true, tagged: true, outline: true });
  await rm(tmp);
  console.log(`  ✓ ${pdfName(lang)}`);
}
const shotPage = await browser.newPage({ viewport: { width: 1200, height: 627 } });
for (const lang of ['es', 'en']) {
  const tmp = path.join(dist, `_og-${lang}.html`);
  await writeFile(tmp, og(lang));
  await shotPage.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' }).catch(() => {});
  await shotPage.evaluate(() => document.fonts.ready);
  await shotPage.screenshot({ path: path.join(dist, `og-${lang}.png`) });
  await rm(tmp);
  console.log(`  ✓ og-${lang}.png`);
}
await browser.close();
console.log('Listo: dist/');

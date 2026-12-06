const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let user = null, tsKey = '', cats = [], cat = '', q = '', sort = '';
const cover = c => { const h = (cats.indexOf(c) * 55 + 15) % 360; return `background:linear-gradient(135deg,hsl(${h} 75% 45%),hsl(${(h + 40) % 360} 75% 24%))`; };
const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
async function api(url, opt = {}) {
  opt.headers = { 'X-Requested-With': 'garaje', ...(opt.body && !(opt.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) };
  if (opt.body && !(opt.body instanceof FormData)) opt.body = JSON.stringify(opt.body);
  const r = await fetch(url, opt), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status); return j;
}
function note(t, err) { $('#msg').innerHTML = t ? `<p class="note${err ? ' err' : ''}">${esc(t)}</p>` : ''; }
const run = f => async e => { try { note(''); await f(e); } catch (x) { note(x.message, true); } };

async function boot() {
  const r = await api('/api/me'); user = r.user; cats = r.cats; tsKey = r.ts;
  $('#acct').innerHTML = user ? `<span class="meta">${esc(user.name)}${user.role === 'admin' ? ' (admin)' : ''}${user.verified ? '' : ' · sin verificar'}</span>${user.verified ? '' : '<button data-a="resend">Reenviar correo de verificación</button>'}
    ${user.verified ? '<button data-a="new" class="btn p">Subir mod</button>' : ''}<button data-a="out">Salir</button>`
    : '<button data-a="in">Entrar</button><button data-a="reg" class="btn p">Crear cuenta</button>';
  const v = new URLSearchParams(location.search).get('verificado');
  if (v) { note(v === '1' ? 'Correo verificado. Ya puedes iniciar sesión.' : 'El enlace no es válido o ya se usó.', v !== '1'); history.replaceState(null, '', '/'); }
  const rt = location.hash.match(/^#reset=([a-f0-9]+)$/);
  if (rt) { history.replaceState(null, '', '/');
    modal('Elige una contraseña nueva', '<label for="p">Contraseña nueva (8+ caracteres)</label><input id="p" type="password" required minlength="8" autocomplete="new-password">',
      async () => { await api('/api/reset', { method: 'POST', body: { token: rt[1], password: v('p') } }); note('Contraseña cambiada. Ya puedes iniciar sesión con la nueva.'); boot(); }); }
  route();
}
async function route() { const m = location.hash.match(/^#mod-(\d+)$/); m ? detail(m[1]) : list(); }
addEventListener('hashchange', route);

async function list() {
  const rows = await api(`/api/mods?q=${encodeURIComponent(q)}&cat=${encodeURIComponent(cat)}&sort=${sort}`);
  app.innerHTML = `<h1>Mods de GTA V</h1><p class="meta">Para el modo historia. Cada mod tiene sus carpetas y archivos con SHA-256, y un admin lo revisa antes de publicarlo.</p>
  <nav class="cats" aria-label="Categorías"><button data-a="cat" data-c="" aria-pressed="${cat === ''}">Todos</button>${cats.map(c => `<button data-a="cat" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`).join('')}</nav>
  <div class="row bar"><div class="tabs"><button data-a="sort" data-s="" aria-pressed="${sort === ''}">Novedades</button><button data-a="sort" data-s="dl" aria-pressed="${sort === 'dl'}">Más descargados</button></div>
  <input id="q" type="search" placeholder="Buscar mods" value="${esc(q)}" aria-label="Buscar"></div>
  <div class="grid">${rows.map(m => `<a class="card" href="#mod-${m.id}"><div class="cv" style="${cover(m.cat)}"><span>${esc(m.cat)}</span>${m.status !== 'approved' ? '<span class="tag w">En revisión</span>' : ''}</div>
  <div class="cb"><h3>${esc(m.title)}</h3><p class="meta">por ${esc(m.author)}</p><p class="meta">${m.downloads} descargas · ${m.nfiles} archivos</p></div></a>`).join('') || '<p class="meta">No hay mods con esos filtros. Crea una cuenta y sube el primero.</p>'}</div>`;
  const qi = $('#q'); qi.onchange = () => { q = qi.value; list(); };
}

async function detail(id) {
  const m = await api('/api/mods/' + id), tree = {};
  m.files.forEach(f => (tree[f.folder || '(raíz)'] ||= []).push(f));
  const admin = user?.role === 'admin';
  app.innerHTML = `<p><a href="#">← Todos los mods</a></p><div class="cv big" style="${cover(m.cat)}"><span>${esc(m.cat)}</span>${m.status !== 'approved' ? '<span class="tag w">En revisión</span>' : ''}</div>
  <h1>${esc(m.title)}</h1><p class="meta">Por ${esc(m.author)} · ${m.downloads} descargas</p><p>${esc(m.descr)}</p>
  <div class="row">${admin ? `<button data-a="ap" data-id="${m.id}" data-v="${m.status === 'approved' ? 0 : 1}">${m.status === 'approved' ? 'Quitar publicación' : 'Aprobar y publicar'}</button>` : ''}
  ${m.canEdit ? `<button class="d" data-a="del" data-id="${m.id}">Eliminar mod</button>` : ''}</div>
  <h2>Carpetas y archivos</h2><p class="meta">Para descargar tendrás que aceptar los <a href="/terminos.html" target="_blank" rel="noopener">términos y condiciones</a> y superar una verificación de Cloudflare.</p>${Object.keys(tree).map(k => `<details open><summary>📁 ${esc(k)}</summary>${tree[k].map(f => `<div class="file"><div><strong>${esc(f.name)}</strong> <span class="meta">${kb(f.size)}</span><code>SHA-256 ${f.sha256}</code></div>
    <div class="row">${user?.verified ? `<button class="btn p" data-a="dl" data-id="${f.id}">Descargar</button>` : '<span class="meta">Inicia sesión para descargar</span>'}${m.canEdit ? `<button class="d" data-a="rmf" data-id="${f.id}">Borrar</button>` : ''}</div></div>`).join('')}</details>`).join('') || '<p class="meta">Este mod aún no tiene archivos.</p>'}
  ${m.canEdit ? `<h2>Añadir archivo</h2><form id="up"><label for="fo">Carpeta (ej. Texturas/Carreteras)</label><input id="fo" placeholder="Déjalo vacío para la raíz">
  <label for="fi">Archivo (máx. 200 MB)</label><input id="fi" type="file" required><p class="meta">Al subir archivos, el mod vuelve a revisión.</p><button class="btn p">Subir</button></form>` : ''}`;
  const up = $('#up'); if (up) up.onsubmit = run(async e => { e.preventDefault(); const fd = new FormData(); fd.append('folder', $('#fo').value); fd.append('file', $('#fi').files[0]); await api(`/api/mods/${id}/files`, { method: 'POST', body: fd }); note('Archivo subido. El mod queda pendiente de revisión.'); detail(id); });
}

let tsPromise;
const loadTS = () => tsPromise ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = ok; s.onerror = () => { tsPromise = null; no(new Error('No se pudo cargar la verificación de Cloudflare')); }; document.head.appendChild(s); });
function download(id) {
  let cf = '';
  modal('Antes de descargar', `<p>Este archivo lo ha subido un usuario y no es de los administradores ni de Rockstar Games. Descárgalo bajo tu responsabilidad, solo para el modo historia, y haz copia de seguridad de tu juego antes de instalarlo.</p>
    <label class="chk"><input type="checkbox" id="ok" required> He leído y acepto los <a href="/terminos.html" target="_blank" rel="noopener">términos y condiciones</a></label>
    <div id="ts" style="margin-top:12px;min-height:65px"></div>`,
    async () => { if (tsKey && !cf) throw new Error('Completa la verificación de que eres humano'); if (!$('#ok').checked) throw new Error('Acepta los términos para continuar');
      const r = await api(`/api/files/${id}/ticket`, { method: 'POST', body: { accepted: true, cf } }); location.href = `/api/files/${id}/download?t=${r.ticket}`; });
  if (tsKey) loadTS().then(() => turnstile.render('#ts', { sitekey: tsKey, theme: 'dark', callback: t => { cf = t; }, 'expired-callback': () => { cf = ''; } })).catch(x => note(x.message, true));
}
function modal(title, html, onsub) { $('#frm').innerHTML = `<h2>${title}</h2>${html}<div class="row" style="margin-top:16px"><button class="btn p">Aceptar</button><button type="button" id="x">Cancelar</button></div>`;
  $('#dlg').showModal(); $('#x').onclick = () => $('#dlg').close(); $('#frm').onsubmit = run(async e => { e.preventDefault(); await onsub(); $('#dlg').close(); }); }
const v = id => $('#' + id).value;
document.addEventListener('click', run(async e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
  if (a === 'out') { await api('/api/logout', { method: 'POST' }); location.hash = ''; boot(); }
  if (a === 'dl') download(b.dataset.id);
  if (a === 'cat') { cat = b.dataset.c; list(); }
  if (a === 'sort') { sort = b.dataset.s; list(); }
  if (a === 'resend') { await api('/api/resend', { method: 'POST' }); note('Te hemos enviado un nuevo enlace de verificación.'); }
  if (a === 'forgot') { $('#dlg').close(); modal('Recuperar contraseña', '<p class="meta">Escribe tu correo y te enviaremos un enlace para elegir una contraseña nueva. Caduca en 1 hora.</p><label for="e">Correo</label><input id="e" type="email" required autocomplete="email">',
    async () => { await api('/api/forgot', { method: 'POST', body: { email: v('e') } }); note('Si ese correo está registrado, recibirás un enlace en unos minutos. Revisa también la carpeta de spam.'); }); }
  if (a === 'in') modal('Entrar', '<label for="e">Correo</label><input id="e" type="email" required autocomplete="email"><label for="p">Contraseña</label><input id="p" type="password" required autocomplete="current-password"><p><button type="button" class="link" data-a="forgot">¿Olvidaste tu contraseña?</button></p>',
    async () => { await api('/api/login', { method: 'POST', body: { email: v('e'), password: v('p') } }); boot(); });
  if (a === 'reg') modal('Crear cuenta', '<label for="n">Nombre</label><input id="n" required minlength="2" autocomplete="nickname"><label for="e">Correo</label><input id="e" type="email" required autocomplete="email"><label for="p">Contraseña (8+ caracteres)</label><input id="p" type="password" required minlength="8" autocomplete="new-password">',
    async () => { await api('/api/register', { method: 'POST', body: { name: v('n'), email: v('e'), password: v('p') } }); note('Cuenta creada. Revisa tu correo y abre el enlace para verificarla.'); });
  if (a === 'new') modal('Subir un mod', `<label for="t">Título</label><input id="t" required minlength="3"><label for="k">Categoría</label><select id="k">${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select><label for="d">Descripción</label><textarea id="d" rows="4"></textarea>`,
    async () => { const r = await api('/api/mods', { method: 'POST', body: { title: v('t'), cat: v('k'), descr: v('d') } }); location.hash = '#mod-' + r.id; });
  if (a === 'ap') { await api(`/api/mods/${b.dataset.id}/approve`, { method: 'POST', body: { approve: b.dataset.v === '1' } }); detail(b.dataset.id); }
  if (a === 'del' && confirm('¿Eliminar este mod y todos sus archivos?')) { await api('/api/mods/' + b.dataset.id, { method: 'DELETE' }); location.hash = ''; }
  if (a === 'rmf' && confirm('¿Borrar este archivo?')) { await api('/api/files/' + b.dataset.id, { method: 'DELETE' }); route(); } }));
boot();

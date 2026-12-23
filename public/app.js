const $ = s => document.querySelector(s);
const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
let projects = [];
const projectDialog = $('#project-dialog');

function openProject(project) {
  $('#dialog-type').textContent = project.type === 'AI' ? '🤖 AI project' : '🌐 Web project';
  $('#dialog-title').textContent = project.title;
  $('#dialog-description').textContent = project.text;
  const extra = $('#dialog-extra');
  extra.textContent = typeof project.details === 'string' ? project.details : '';
  extra.hidden = !extra.textContent;

  const tags = $('#dialog-tags');
  tags.replaceChildren(...project.tags.map(tag => el('small', tag)));

  const liveLink = $('#dialog-live-link');
  const linkError = $('#dialog-link-error');
  liveLink.hidden = true;
  linkError.hidden = true;
  if (project.url) {
    let url;
    try {
      url = new URL(project.url);
    } catch {
      linkError.textContent = 'Add a valid hosted URL starting with https:// or http:// to enable this project link.';
      linkError.hidden = false;
    }
    if (url && (url.protocol === 'https:' || url.protocol === 'http:')) {
      liveLink.href = url.href;
      liveLink.hidden = false;
    } else if (url) {
      linkError.textContent = 'Project links must use https:// or http://.';
      linkError.hidden = false;
    }
  }
  projectDialog.showModal();
}

function draw(filter = 'All') {
  $('#grid').replaceChildren(...projects.filter(p => filter === 'All' || p.type === filter).map(p => {
    const card = el('article', '');
    if (p.image) {
      const preview = document.createElement('img');
      preview.className = 'project-preview';
      preview.src = p.image;
      preview.alt = `${p.title} screenshot`;
      preview.loading = 'lazy';
      card.append(preview);
    }
    const type = el('div', p.type === 'AI' ? '🤖 AI project' : '🌐 Web project');
    type.className = 'project-type';
    const tags = el('div', '');
    tags.className = 'project-tags';
    tags.append(...p.tags.map(t => el('small', t)));
    card.append(type, el('h3', p.title), el('p', p.text), tags);
    const button = el('button', 'View details →');
    button.className = 'project-open';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => openProject(p));
    card.append(button);
    return card;
  }));
}
$('.dialog-close').addEventListener('click', () => projectDialog.close());
projectDialog.addEventListener('click', e => {
  if (e.target === projectDialog) projectDialog.close();
});
const fetchProjects = async path => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load projects from ${path}.`);
  return response.json();
};
fetchProjects('/api/projects')
  .catch(() => fetchProjects('/projects.json'))
  .then(d => { projects = d; draw(); })
  .catch(() => $('#grid').textContent = 'Projects could not load. Refresh to try again.');
document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b));
  draw(b.dataset.f);
});
const seen = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('show')), { threshold: .1 });
document.querySelectorAll('.reveal').forEach(s => seen.observe(s));
const screen = $('.screen');
$('.stage').onpointermove = e => {
  const r = screen.getBoundingClientRect();
  screen.style.transform = `rotateY(${(e.clientX - r.x - r.width / 2) / 30}deg) rotateX(${(r.y + r.height / 2 - e.clientY) / 30}deg)`;
};
$('.stage').onpointerleave = () => screen.style.transform = '';
if (new URLSearchParams(location.search).get('success') === 'true') $('#status').textContent = 'Message sent.';
$('#form').onsubmit = async e => {
  e.preventDefault();
  const form = e.target, button = form.querySelector('button'), status = $('#status');
  button.disabled = true; status.textContent = 'Sending…';
  try {
    let response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    const contentType = response.headers.get('content-type') || '';
    if ((response.status === 404 || response.status === 405) && !contentType.includes('json')) {
      const body = new URLSearchParams(new FormData(form));
      body.set('form-name', 'contact');
      response = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString()
      });
      if (!response.ok) throw new Error('Message not sent. Try again.');
    } else {
      const result = contentType.includes('json') ? await response.json() : null;
      if (!response.ok) throw new Error(result?.error || 'Message not sent. Try again.');
      if (!result) throw new Error('The contact service returned an unexpected response.');
    }
    form.reset(); status.textContent = 'Message sent.';
  } catch (err) { status.textContent = err.message || 'Message not sent. Try again.'; }
  button.disabled = false;
};

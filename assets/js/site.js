const byId = id => document.getElementById(id);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = text => String(text ?? '').replace(/[&<>"]/g, c => ESCAPES[c]);

function link(url, text, cls = '') {
    return url
        ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"${cls ? ` class="${cls}"` : ''}>${text}</a>`
        : text;
}

// "Platform Recipes (Continuous Delivery Pty Ltd)" reads as "Platform Recipes" on a card.
const shortName = name => name.replace(/\s*\(.*\)$/, '');

const tags = (keywords, cls = '') => (keywords && keywords.length
    ? `<ul class="tags ${cls}">${keywords.map(k => `<li class="tag">${esc(k)}</li>`).join('')}</ul>`
    : '');

const rail = items => `<ul class="rail">${items.map(text => `<li>${esc(text)}</li>`).join('')}</ul>`;

/* Dialogs: the menu on small screens, and one sheet for project, service and video detail. */
const menu = byId('menu');
const sheet = byId('sheet');

byId('menu-open').addEventListener('click', () => menu.showModal());
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.close()));

[menu, sheet].forEach(dialog => {
    dialog.addEventListener('click', event => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
    });
});
// Stops an embedded video when the sheet closes.
sheet.addEventListener('close', () => byId('sheet-body').replaceChildren());

function openSheet(html) {
    byId('sheet-body').innerHTML = html;
    sheet.showModal();
    sheet.scrollTop = 0;
}

// Splits a node label over two lines at most, so neighbours never run into each other.
function wrapLabel(label, width) {
    const lines = [''];
    label.split(' ').forEach(word => {
        const line = lines[lines.length - 1];
        if (line && (line + ' ' + word).length > width && lines.length < 2) lines.push(word);
        else lines[lines.length - 1] = line ? `${line} ${word}` : word;
    });
    return lines;
}

const labelLines = (lines, y, step) =>
    lines.map((line, n) => `<text y="${y + n * step}">${esc(line)}</text>`).join('');

/* Graphs. { layers: [[label, ...], ...], edges: [[from, to], ...] } is drawn left
   to right, one column per layer. An edge that points back to an earlier layer
   arcs over the top, so a loop reads as a loop. */
function graphSvg(graph, title) {
    if (!graph || !graph.layers) return '';
    const W = 360;
    const H = 240;
    const at = new Map();
    const columns = graph.layers.length;
    graph.layers.forEach((layer, column) => {
        const x = columns === 1 ? W / 2 : 48 + column * (W - 96) / (columns - 1);
        layer.forEach((label, row) => {
            at.set(label, { x, y: 24 + (row + 1) * (H - 56) / (layer.length + 1), column });
        });
    });
    const edges = (graph.edges || []).filter(([from, to]) => at.has(from) && at.has(to));
    const paths = edges.map(([from, to]) => {
        const a = at.get(from);
        const b = at.get(to);
        const mid = (a.x + b.x) / 2;
        if (a.column < b.column) return `<path d="M${a.x} ${a.y}C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}"/>`;
        if (a.column === b.column) return `<path d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`;
        return `<path d="M${a.x} ${a.y}Q${mid} ${Math.min(a.y, b.y) - 110} ${b.x} ${b.y}"/>`;
    }).join('');
    const nodes = [...at].map(([label, p], i) => `
        <g transform="translate(${p.x} ${p.y})" style="--i:${i}">
            <circle class="halo" r="9"/><circle class="dot" r="4.5"/>
            ${labelLines(wrapLabel(label, 9), 19, 11)}
        </g>`).join('');
    const spoken = `${title}: ${edges.map(([from, to]) => `${from} to ${to}`).join(', ')}`;
    return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(spoken)}">
        <g class="edges">${paths}</g>${nodes}</svg>`;
}

/* CV data */
let cvData = null;

async function fetchCVData() {
    try {
        const [cv, services] = await Promise.all(
            ['./cv.json', './services.json'].map(url => fetch(url).then(r => r.json()))
        );
        cvData = { ...cv, services };
        renderCV();
        // Optional: delete featured.json to hide the hero video and the posts.
        fetch('./featured.json')
            .then(r => (r.ok ? r.json() : null))
            .then(renderFeatured)
            .catch(() => {});
    } catch (error) {
        console.error('Error loading CV data:', error);
    }
}

function renderCV() {
    const data = cvData;
    const { basics } = data;
    const profiles = basics.profiles.filter(p => p.url && p.url !== basics.url);

    // Every name, headline and place on the page is filled from cv.json through data-cv.
    const { city, region, countryCode } = basics.location || {};
    const country = countryCode ? new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode) : '';
    const fill = {
        name: basics.name,
        'first-name': basics.name.split(' ')[0],
        label: basics.label,
        place: [city, region, country].filter(Boolean).join(', '),
    };
    document.querySelectorAll('[data-cv]').forEach(el => { el.textContent = fill[el.dataset.cv]; });
    document.title = `${basics.name} - ${basics.label.split('|')[0].trim()}`;
    byId('hero-actions').insertAdjacentHTML('beforeend',
        profiles.map(p => link(p.url, esc(p.network), 'btn')).join(''));

    renderAbout(basics);
    renderExperience(data.work);
    renderProjects(data.projects);
    renderSkills(data.skills);
    renderEducation(data);
    renderLanguages(data.languages);
    renderServices(data.services, profiles);
    renderClosing(data.work, profiles);
}

/* Profile: the first paragraph of the summary is the lead; basics.facts are shown
   as tags and set in bold wherever the summary says the same words. */
function renderAbout(basics) {
    const facts = basics.facts || [];
    byId('facts').innerHTML = facts.map(fact => `<span class="tag tag-fact">${esc(fact)}</span>`).join('');
    byId('summary').innerHTML = basics.summary.split('\n').map((paragraph, i) => {
        let html = esc(paragraph);
        facts.forEach(fact => { html = html.replace(esc(fact), `<strong>${esc(fact)}</strong>`); });
        return `<p${i === 0 ? ' class="lead"' : ''}>${html}</p>`;
    }).join('');
}

/* Experience: one row per job. The card holds still while its highlights scroll past. */
const wideScreen = window.matchMedia('(min-width: 760px)');

function renderExperience(work) {
    const role = getRoleFromUrl();
    renderRoleChips(byId('role-filters'), collectRoles(work), role, () => renderExperience(work));
    syncRoleLinks();

    // On a phone the highlights start folded, so the page stays short.
    const open = wideScreen.matches;
    byId('experience-list').innerHTML = work.map((job, index) => {
        const items = highlightsFor(job, role);
        if (role && items.length === 0) return '';
        const groups = [];
        items.forEach(item => {
            const last = groups[groups.length - 1];
            if (last && last.tag === item.tag) last.texts.push(item.text);
            else groups.push({ tag: item.tag, texts: [item.text] });
        });
        return `
            <article class="job" id="job-${index}">
                <div class="card job-card">
                    <p class="meta">${formatRange(job.startDate, job.endDate)}</p>
                    <h3>${esc(job.position)}</h3>
                    <p class="org">${link(job.url, esc(shortName(job.name)))}</p>
                    ${job.location ? `<p class="where">${esc(job.location)}</p>` : ''}
                    ${job.summary ? `<p>${esc(job.summary)}</p>` : ''}
                </div>
                <details class="job-points"${open ? ' open' : ''}>
                    <summary><span class="btn btn-small">${items.length} highlight${items.length === 1 ? '' : 's'}</span></summary>
                    ${groups.map(group => `${group.tag ? `<h4>${esc(group.tag)}</h4>` : ''}${rail(group.texts)}`).join('')}
                </details>
            </article>`;
    }).join('');
}

/* Projects: each card carries the project's own graph and opens the detail. */
function tile(item, index, kind, text) {
    const shown = (item.keywords || []).slice(0, 5);
    const more = (item.keywords || []).length - shown.length;
    return `
        <article class="card tile">
            <div class="figure figure-${kind === 'project' ? 'night' : 'glow'}">${graphSvg(item.graph, item.name)}</div>
            <h3><button type="button" class="tile-open" data-${kind}="${index}">${esc(item.name)}</button></h3>
            <p>${text}</p>
            ${tags(more > 0 ? [...shown, `+${more}`] : shown)}
            <span class="tile-cta" aria-hidden="true"><i class="cue" style="--i:${index}"></i>See the details</span>
        </article>`;
}

function renderProjects(projects) {
    const grid = byId('projects-grid');
    grid.innerHTML = projects.map((project, i) => tile(project, i, 'project', esc(project.description))).join('');
    grid.addEventListener('click', event => {
        const button = event.target.closest('[data-project]');
        if (!button) return;
        const project = projects[button.dataset.project];
        const meta = [project.startDate ? `Since ${formatDate(project.startDate)}` : '', ...(project.roles || [])]
            .filter(Boolean).join(', ');
        openSheet(`
            <h2 id="sheet-title">${esc(project.name)}</h2>
            ${meta ? `<p class="meta">${esc(meta)}</p>` : ''}
            <div class="figure figure-night">${graphSvg(project.graph, project.name)}</div>
            <p>${esc(project.description)}</p>
            ${rail(project.highlights || [])}
            ${tags(project.keywords)}
            ${project.url ? `<div class="btn-row">${link(project.url, 'Open the project', 'btn btn-solid')}</div>` : ''}`);
    });
}

/* Skills: the rail on the still side lights the group being read (see site.css). */
function renderSkills(skills) {
    byId('skills-rail').innerHTML = skills.map((group, i) =>
        `<li style="animation-timeline: --skill-${i}"><a href="#skill-${i}">${esc(group.name)}</a></li>`).join('');
    byId('skills-list').innerHTML = skills.map((group, i) => `
        <div class="skill" id="skill-${i}" style="view-timeline-name: --skill-${i}">
            <h3>${esc(group.name)}</h3>
            <p>${group.keywords.map(k => `<span>${esc(k)}</span>`).join(' ')}</p>
        </div>`).join('');
}

/* Education. A YouTube resource becomes the video on the still side: nothing
   loads from YouTube until it is played, and it plays without sound. */
const youTubeId = url => (String(url).match(/(?:youtu\.be\/|[?&]v=)([\w-]{11})/) || [])[1];

function renderEducation({ education, awards = [], publications = [], certificates = [] }) {
    let video = null;
    byId('education-list').innerHTML = education.map(edu => {
        const links = (edu.resources || []).filter(item => {
            if (!video && youTubeId(item.url)) { video = item; return false; }
            return true;
        });
        return `
            <article class="card entry">
                <p class="meta">${formatRange(edu.startDate, edu.endDate)}${edu.score ? `, ${esc(edu.score)}` : ''}</p>
                <h3>${esc(edu.studyType)}, ${esc(edu.area)}</h3>
                <p class="org">${link(edu.url, esc(edu.institution))}</p>
                ${edu.courses ? rail(edu.courses) : ''}
                ${links.map(item => `<p>${link(item.url, esc(item.title))}</p>`).join('')}
            </article>`;
    }).join('');

    byId('awards-list').innerHTML = [
        ...awards.map(a => ({ title: a.title, by: a.awarder, date: a.date, text: a.summary })),
        ...publications.map(p => ({ title: p.name, by: p.publisher, date: p.releaseDate, text: p.summary, url: p.url }))
    ].map(item => `
        <article class="card entry">
            <p class="meta">${formatDate(item.date)}</p>
            <h3>${link(item.url, esc(item.title))}</h3>
            <p class="org">${esc(item.by)}</p>
            <p>${esc(item.text)}</p>
        </article>`).join('');

    byId('cert-list').innerHTML = certificates.map(cert => `
        <li><strong>${esc(cert.name)}</strong>
            <span>${esc([cert.issuer, formatDate(cert.date)].filter(Boolean).join(', '))}</span></li>`).join('');

    if (video) renderEducationVideo(video);
}

function renderEducationVideo(video) {
    const figure = byId('education-video');
    figure.innerHTML = `
        <button type="button" class="video-play">
            ${video.poster ? `<img src="${esc(video.poster)}" alt="" loading="lazy" width="1076" height="720" />` : ''}
            <span class="play" aria-hidden="true"></span>
            <span class="sr-only">Play the video without sound: ${esc(video.title)}</span>
        </button>
        <figcaption>
            <cite>${esc(video.title)}</cite>.
            ${video.credit ? `Video by ${esc(video.credit)}, ` : ''}${link(video.url, 'on YouTube')}. Plays without sound.
        </figcaption>`;
    figure.querySelector('button').addEventListener('click', event => {
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${youTubeId(video.url)}?autoplay=1&mute=1&playsinline=1&rel=0`;
        iframe.title = video.title;
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
        // YouTube refuses to play an embed that does not say which site it is on.
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allowFullscreen = true;
        event.currentTarget.replaceWith(iframe);
    });
    figure.hidden = false;
}

/* Languages: one word at a time, turned by the scroll (see .reel in site.css). */
function renderLanguages(languages) {
    const reel = byId('languages-reel');
    reel.style.setProperty('--count', languages.length);
    reel.innerHTML = languages.map(lang => `<span>${esc(lang.language)}</span>`).join('');
    byId('languages-levels').innerHTML = languages.map(lang =>
        `<span class="tag tag-fact">${esc(lang.language)}: ${esc(lang.fluency)}</span>`).join('');
}

function renderServices(services, profiles) {
    const contact = (profiles.find(p => p.network === 'LinkedIn') || profiles[0] || {}).url;
    const grid = byId('services-grid');
    grid.innerHTML = services.map((service, i) => tile(service, i, 'service',
        `Backed by ${esc(service.evidence.map(e => shortName(e.name)).join(', '))}`)).join('');
    grid.addEventListener('click', event => {
        const button = event.target.closest('[data-service]');
        if (!button) return;
        const service = services[button.dataset.service];
        openSheet(`
            <h2 id="sheet-title">${esc(service.name)}</h2>
            <div class="figure figure-glow">${graphSvg(service.graph, service.name)}</div>
            <p>${esc(service.description)}</p>
            <h3>Backed by</h3>
            <ul class="rail">${service.evidence.map(e =>
                `<li><strong>${esc(shortName(e.name))}</strong>: ${esc(e.detail)}</li>`).join('')}</ul>
            ${tags(service.keywords)}
            ${contact ? `<p>${link(contact, 'Ask me about this service on LinkedIn', 'btn btn-solid')}</p>` : ''}`);
    });
}

/* Closing: the career as a path graph. One node per employer in the order they
   were joined, and a last, open node for whoever is reading. */
const careerColumns = [
    [window.matchMedia('(min-width: 1000px)'), 6],
    [window.matchMedia('(min-width: 560px)'), 4]
];

function careerSvg(stops, columns) {
    const stepX = 150;
    const stepY = 104;
    const rows = Math.ceil(stops.length / columns);
    const at = stops.map((stop, i) => {
        const row = Math.floor(i / columns);
        const col = row % 2 ? columns - 1 - (i % columns) : i % columns;
        return { x: col * stepX + stepX / 2, y: row * stepY + 26 + (i % 2 ? 16 : 0) };
    });
    const edges = at.slice(1).map((p, i) =>
        `<path${stops[i + 1].open ? ' class="edge-open" pathLength="1"' : ''} d="M${at[i].x} ${at[i].y}L${p.x} ${p.y}"/>`).join('');
    const nodes = stops.map((stop, i) => `
        <a href="${esc(stop.href)}"${stop.open ? ' class="node-open" target="_blank" rel="noopener noreferrer"' : ''}
           transform="translate(${at[i].x} ${at[i].y})" style="--i:${i}">
            <circle class="halo" r="${stop.open ? 15 : 10}"/><circle class="dot" r="${stop.open ? 7 : 4.5}"/>
            ${labelLines(wrapLabel(stop.label, 16), 24, 13)}
            <text class="note" y="${24 + wrapLabel(stop.label, 16).length * 13}">${esc(stop.note)}</text>
        </a>`).join('');
    return `<svg class="graph" viewBox="0 0 ${columns * stepX} ${rows * stepY + 16}" role="img"
        aria-label="Career path: ${esc(stops.map(s => s.label).join(', then '))}">
        <g class="edges">${edges}</g>${nodes}</svg>`;
}

function renderClosing(work, profiles) {
    const contact = (profiles.find(p => p.network === 'LinkedIn') || profiles[0] || {}).url || '#';
    const seen = new Map();
    // work is newest first; walk it oldest first and keep each employer once, linked to its latest role.
    work.map((job, index) => ({ job, index })).reverse()
        .sort((a, b) => a.job.startDate.localeCompare(b.job.startDate))
        .forEach(({ job, index }) => {
            const label = shortName(job.name);
            const stop = seen.get(label) || { label, note: job.startDate.slice(0, 4) };
            seen.set(label, { ...stop, href: `#job-${index}` });
        });
    const stops = [...seen.values(), { label: 'Your team', note: 'next', href: contact, open: true }];

    const draw = () => {
        const columns = (careerColumns.find(([query]) => query.matches) || [null, 2])[1];
        byId('career-graph').innerHTML = careerSvg(stops, columns);
    };
    careerColumns.forEach(([query]) => query.addEventListener('change', draw));
    draw();

    byId('closing-actions').innerHTML = `
        ${link(contact, 'Connect on LinkedIn', 'btn btn-solid')}
        <button type="button" class="btn" data-signal-open${window.SignalWidget ? '' : ' hidden'}>Ask my CV about your role</button>
        <a href="views/cv.html" class="btn" data-role-link>View full CV</a>`;
    syncRoleLinks();
}

// The chat widget loads on its own; its button appears once it is there (signal-widget.js).
document.addEventListener('signal-ready', () => {
    document.querySelectorAll('[data-signal-open]').forEach(button => { button.hidden = false; });
});
document.addEventListener('click', event => {
    if (event.target.closest('[data-signal-open]') && window.SignalWidget) window.SignalWidget.open();
});

/* Featured video and posts, both played by LinkedIn's own embed. The posts load
   from that site only when the visitor opens one. */
const EMBED_ORIGIN = 'https://www.linkedin.com/embed/';

// A LinkedIn post address carries its activity number, which is all its embed needs.
function embedOf(item) {
    if (String(item.embed).startsWith(EMBED_ORIGIN)) return item.embed;
    const id = /activity-(\d+)/.exec(item.url || '');
    return id ? `${EMBED_ORIGIN}feed/update/urn:li:activity:${id[1]}?compact=1` : '';
}

// Plays the post on this page; the link under it is the source, for anyone who wants to check.
function openEmbed(item) {
    openSheet(`
        <h2 id="sheet-title">${esc(item.title)}</h2>
        <iframe class="embed" src="${esc(embedOf(item))}" title="${esc(item.title)}"
            style="height:${Number(item.height) || 399}px" allowfullscreen></iframe>
        <p>${esc(item.caption || item.description || '')} ${link(item.url, 'See the source on LinkedIn')}</p>`);
}

function renderFeatured(featured) {
    if (!featured) return;
    const { video, posts = [] } = featured;

    if (video && embedOf(video)) {
        const figure = byId('hero-video');
        figure.innerHTML = `
            <div class="hero-video">
                <button type="button" class="hero-poster">
                    ${video.poster ? `<img src="${esc(video.poster)}" alt="" width="1008" height="798" />` : ''}
                    <span class="play" aria-hidden="true"></span>
                    <span class="hero-video-text"><strong>${esc(video.title)}</strong><span>${esc(video.note || '')}</span></span>
                </button>
            </div>
            <figcaption>${link(video.url, 'See the source on LinkedIn')}</figcaption>`;
        if (video.poster) {
            const photo = new URL(video.poster, document.baseURI).href;
            document.querySelector('.hero-bg').style.setProperty('--photo', `url("${photo}")`);
        }
        // The player is fetched once the page itself has loaded, so one press on its play button
        // starts the video. With a pointer the portrait stays until the pointer reaches it; on a
        // touch screen the player takes its place as soon as it is ready. A visitor who asked
        // the browser to save data gets the player only on pressing the portrait.
        const card = figure.firstElementChild;
        const poster = card.firstElementChild;
        const reveal = () => {
            if (document.activeElement === poster) card.querySelector('iframe').focus();
            poster.remove();
        };
        const load = () => {
            if (card.querySelector('iframe')) return;
            const iframe = document.createElement('iframe');
            iframe.src = embedOf(video);
            iframe.title = video.title;
            iframe.allowFullscreen = true;
            iframe.addEventListener('load', () => {
                if (!window.matchMedia('(hover: hover)').matches || poster.matches(':hover')) reveal();
                else poster.addEventListener('pointerenter', reveal, { once: true });
            });
            card.prepend(iframe);
        };
        poster.addEventListener('click', () => { load(); reveal(); });
        if (!(navigator.connection && navigator.connection.saveData)) {
            if (document.readyState === 'complete') load();
            else window.addEventListener('load', load, { once: true });
        }
        figure.hidden = false;
    }

    if (posts.length) {
        byId('posts').innerHTML = `
            <h3>${esc(featured.title)}</h3>
            <div class="strips-row">${posts.map((post, i) => `
                <a class="strip" href="${esc(post.url)}" data-post="${i}" target="_blank" rel="noopener noreferrer">
                    <strong>${esc(post.title)}</strong><span>${esc(post.description)}</span>
                    <i class="cue" style="--i:${i}" aria-hidden="true"></i>
                </a>`).join('')}</div>`;
        // A plain click plays the post here; the link itself still leads to the source.
        byId('posts').addEventListener('click', event => {
            const strip = event.target.closest('[data-post]');
            const post = strip && posts[strip.dataset.post];
            if (!post || !embedOf(post) || event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            openEmbed(post);
        });
        byId('posts').hidden = false;
    }
}

/* Marks the menu link of the section being read. */
function watchSections() {
    const links = new Map();
    document.querySelectorAll('.nav a[href^="#"], .menu a[href^="#"]').forEach(a => {
        const id = a.getAttribute('href').slice(1);
        links.set(id, [...(links.get(id) || []), a]);
    });
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            links.forEach((anchors, id) => anchors.forEach(a => {
                if (id === entry.target.id) a.setAttribute('aria-current', 'location');
                else a.removeAttribute('aria-current');
            }));
            // On small screens the menu is closed, so the header names the section.
            const current = links.get(entry.target.id);
            byId('here').textContent = current ? current[0].textContent.trim() : '';
        });
    }, { rootMargin: '-30% 0px -65% 0px' });
    document.querySelectorAll('main > section').forEach(section => observer.observe(section));
}

byId('current-year').textContent = new Date().getFullYear();
watchSections();
fetchCVData();

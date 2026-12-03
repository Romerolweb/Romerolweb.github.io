const byId = id => document.getElementById(id);

/* Mobile navigation */
const navToggle = byId('nav-toggle');
const mobileNav = byId('mobile-nav');
const mobileClose = byId('mobile-nav-close');

function trapFocus(container) {
    return event => {
        if (event.key !== 'Tab') return;
        const focusable = Array.from(container.querySelectorAll('a, button'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };
}

const trapMobileNav = trapFocus(mobileNav);

function openMobileNav() {
    mobileNav.classList.add('is-open');
    navToggle.setAttribute('aria-expanded', 'true');
    mobileClose.focus();
    mobileNav.addEventListener('keydown', trapMobileNav);
}

function closeMobileNav() {
    mobileNav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.focus();
    mobileNav.removeEventListener('keydown', trapMobileNav);
}

navToggle.addEventListener('click', openMobileNav);
mobileClose.addEventListener('click', closeMobileNav);
mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMobileNav));

/* Services modal */
const modal = byId('modal');
const trapModal = trapFocus(modal);
let modalTrigger = null;

function openModal(service, trigger) {
    modalTrigger = trigger;
    byId('modalTitle').textContent = service.name;
    byId('modalContent').textContent = service.description;
    modal.classList.add('is-open');
    modal.querySelector('button').focus();
    modal.addEventListener('keydown', trapModal);
}

function closeModal() {
    modal.classList.remove('is-open');
    modal.removeEventListener('keydown', trapModal);
    if (modalTrigger) modalTrigger.focus();
    modalTrigger = null;
}

byId('modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', event => {
    if (event.target === modal) closeModal();
});
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (modal.classList.contains('is-open')) closeModal();
    if (mobileNav.classList.contains('is-open')) closeMobileNav();
});

/* CV data */
let cvData = null;

async function fetchCVData() {
    try {
        const [cv, services] = await Promise.all(
            ['./cv.json', './services.json'].map(url => fetch(url).then(r => r.json()))
        );
        cvData = { ...cv, services };
        renderCV();
        // Optional: delete featured.json to hide the section.
        fetch('./featured.json')
            .then(r => (r.ok ? r.json() : null))
            .then(renderFeatured)
            .catch(() => {});
    } catch (error) {
        console.error('Error loading CV data:', error);
    }
}

function link(url, text) {
    return url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>` : text;
}

function tags(keywords) {
    return keywords && keywords.length
        ? `<div class="tag-list">${keywords.map(k => `<span class="tag">${k}</span>`).join('')}</div>`
        : '';
}

function renderCV() {
    const data = cvData;
    if (!data) return;
    const { basics } = data;

    document.querySelector('.hero-name').textContent = basics.name;
    document.querySelector('.hero-label').textContent = basics.label;
    byId('about').querySelector('.about').innerHTML =
        basics.summary.split('\n').map(p => `<p>${p}</p>`).join('');
    renderSocialLinks(basics.profiles.filter(p => p.url));
    renderContact(basics);

    renderSkills(data.skills);
    renderExperience(data.work);
    renderProjects(data.projects);
    renderEducation(data.education);
    renderLanguages(data.languages);
    renderCertifications(data.certificates);
    renderServices(data.services);
}

function renderSocialLinks(profiles) {
    const html = profiles.map(p => `
        <a href="${p.url}" target="_blank" rel="noopener noreferrer" aria-label="${p.network}">
            <i class="${p.icon}" aria-hidden="true"></i>
        </a>`).join('');
    document.querySelectorAll('.social-links').forEach(el => { el.innerHTML = html; });
}

function renderContact(basics) {
    document.querySelector('.contact-card').innerHTML = `
        <p>I'm open to new opportunities and collaborations. Feel free to reach out.</p>
        ${basics.email ? `<a href="mailto:${basics.email}">${basics.email}</a>` : ''}
        ${basics.phone ? `<p>${basics.phone}</p>` : ''}`;
}

function renderSkills(skills) {
    byId('skills-grid').innerHTML = skills.map(group => `
        <div class="card skill-card">
            <h3>${group.name}</h3>
            ${tags(group.keywords)}
        </div>`).join('');
}

/* Each job shows its first few highlights; the rest open on request. */
const HIGHLIGHTS_SHOWN = 3;
let jobObserver;

function renderExperience(work) {
    const targetRole = getRoleFromUrl();
    renderRoleChips(byId('role-filters'), collectRoles(work), targetRole, renderCV);
    syncRoleLinks();

    const shown = [];
    byId('experience-list').innerHTML = work.map((job, index) => {
        const items = highlightsFor(job, targetRole);
        if (targetRole && items.length === 0) return '';
        shown.push({ job, index });
        const extra = items.length - HIGHLIGHTS_SHOWN;
        return `
            <article class="card entry" id="job-${index}">
                <h3>${job.position}</h3>
                <p class="org">${link(job.url, job.name)}</p>
                <p class="meta">${formatRange(job.startDate, job.endDate)}${job.location ? ` · ${job.location}` : ''}</p>
                ${job.summary ? `<p class="lede">${job.summary}</p>` : ''}
                ${items.length ? `<ul>${items.map((item, i) => `
                    <li${i >= HIGHLIGHTS_SHOWN ? ' hidden data-extra' : ''}>${item.tag ? `<span class="tag-small">${item.tag}</span>` : ''}${item.text}</li>`).join('')}</ul>` : ''}
                ${extra > 0 ? `<button type="button" class="entry-more" aria-expanded="false" data-count="${items.length}">Show all ${items.length} highlights</button>` : ''}
            </article>`;
    }).join('');

    renderExperienceIndex(shown);
}

/* The list of jobs beside the entries. Consecutive roles at one company share a line. */
function renderExperienceIndex(shown) {
    const year = date => (date ? date.slice(0, 4) : 'now');
    const groups = [];
    shown.forEach(({ job, index }) => {
        const name = job.name.replace(/\s*\(.*\)$/, '');
        const last = groups[groups.length - 1];
        if (last && last.name === name) {
            last.ids.push(index);
            last.start = year(job.startDate) < last.start ? year(job.startDate) : last.start;
        } else {
            groups.push({ name, ids: [index], start: year(job.startDate), end: year(job.endDate) });
        }
    });

    byId('experience-index').innerHTML = `<ol>${groups.map(group => `
        <li><a href="#job-${group.ids[0]}" data-jobs="${group.ids.join(' ')}">
            <span>${group.name}</span>
            <span class="exp-index-years">${group.start === group.end ? group.start : `${group.start} – ${group.end}`}</span>
        </a></li>`).join('')}</ol>`;

    if (jobObserver) jobObserver.disconnect();
    const anchors = [...byId('experience-index').querySelectorAll('a')];
    jobObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const id = entry.target.id.replace('job-', '');
            anchors.forEach(a => {
                if (a.dataset.jobs.split(' ').includes(id)) a.setAttribute('aria-current', 'location');
                else a.removeAttribute('aria-current');
            });
        });
    }, { rootMargin: '-30% 0px -65% 0px' });
    byId('experience-list').querySelectorAll('.entry').forEach(entry => jobObserver.observe(entry));
}

byId('experience-list').addEventListener('click', event => {
    const button = event.target.closest('.entry-more');
    if (!button) return;
    const entry = button.closest('.entry');
    const open = button.getAttribute('aria-expanded') !== 'true';
    entry.querySelectorAll('li[data-extra]').forEach(li => { li.hidden = !open; });
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Show fewer' : `Show all ${button.dataset.count} highlights`;
    // After closing a long list, bring the job back into view.
    if (!open && entry.getBoundingClientRect().top < 0) entry.scrollIntoView({ block: 'start' });
});

/* Marks the menu link of the section being read. */
function watchSections() {
    const links = new Map();
    document.querySelectorAll('.nav a[href^="#"], .mobile-nav a[href^="#"]').forEach(a => {
        const id = a.getAttribute('href').slice(1);
        if (!id) return;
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

function renderProjects(projects) {
    byId('projects-grid').innerHTML = projects.map(project => `
        <article class="card project-card">
            <h3>${project.url ? link(project.url, project.name) : project.name}</h3>
            ${project.entity ? `<p class="meta">${project.entity}</p>` : ''}
            <p>${project.description}</p>
            ${tags(project.keywords)}
        </article>`).join('');
}

function renderEducation(education) {
    byId('education-list').innerHTML = education.map(edu => `
        <article class="card entry">
            <h3>${edu.studyType}, ${edu.area}</h3>
            <p class="org">${link(edu.url, edu.institution)}</p>
            <p class="meta">${formatRange(edu.startDate, edu.endDate)}${edu.score ? ` · ${edu.score}` : ''}</p>
            ${edu.courses ? `<ul>${edu.courses.map(c => `<li>${c}</li>`).join('')}</ul>` : ''}
        </article>`).join('');
}

function renderLanguages(languages) {
    byId('language-pills').innerHTML = languages.map(lang => `
        <div class="pill"><strong>${lang.language}</strong><span>${lang.fluency}</span></div>`).join('');
}

function renderCertifications(certificates) {
    byId('cert-grid').innerHTML = certificates.map(cert => `
        <div class="cert">
            <strong>${cert.name}</strong>
            <span>${[cert.issuer, formatDate(cert.date)].filter(Boolean).join(' · ')}</span>
        </div>`).join('');
}

function renderServices(services) {
    const grid = byId('services-grid');
    grid.innerHTML = services.map((service, index) => `
        <article class="card project-card card-link" role="button" tabindex="0" data-index="${index}">
            <h3>${service.name}</h3>
            ${tags(service.keywords)}
        </article>`).join('');
    grid.querySelectorAll('.card-link').forEach(card => {
        const open = () => openModal(services[card.dataset.index], card);
        card.addEventListener('click', open);
        card.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open();
            }
        });
    });
}

/* Featured video and posts. The video is a third-party embed, so nothing
   loads from that site until the visitor presses play. */
const EMBED_ORIGIN = 'https://www.linkedin.com/embed/';

function renderFeatured(featured) {
    if (!featured || !featured.video) return;
    const { video, posts = [] } = featured;

    byId('featured-title').textContent = featured.title;
    byId('featured-caption').innerHTML =
        `${video.caption} ${link(video.url, 'Open the post on LinkedIn')}`;

    const frame = byId('featured-frame');
    frame.style.setProperty('--frame-h', `${video.height || 399}px`);
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'featured-play';
    if (video.poster) play.style.backgroundImage = `url("${video.poster}")`;
    play.innerHTML = `
        <span class="featured-play-icon" aria-hidden="true"></span>
        <span class="featured-play-text">
            <strong>${video.title}</strong>
            <span>${video.note || 'Plays from LinkedIn'}</span>
        </span>`;
    play.addEventListener('click', () => {
        if (!String(video.embed).startsWith(EMBED_ORIGIN)) return;
        const iframe = document.createElement('iframe');
        iframe.src = video.embed;
        iframe.title = video.title;
        iframe.loading = 'lazy';
        iframe.allowFullscreen = true;
        frame.replaceChildren(iframe);
        iframe.focus();
    });
    frame.replaceChildren(play);

    byId('featured-posts').innerHTML = posts.map(post => `
        <li>
            <h3>${link(post.url, post.title)}</h3>
            <p>${post.description}</p>
        </li>`).join('');

    byId('in-action').hidden = false;
    byId('hero-video-link').hidden = false;
}

byId('current-year').textContent = new Date().getFullYear();
watchSections();
fetchCVData();

// Signal chat widget, shared by index.html and views/cv.html.
// Loads https://signal.platform.recipes/embed.js (a launcher in the corner that
// opens this CV's chat in a panel). The greeting follows the ?role= filter, but
// only for known roles, so arbitrary URL text never reaches the page.
(function () {
    'use strict';

    const known = typeof roleAliases === 'undefined' ? [] : Object.values(roleAliases);
    const role = typeof getRoleFromUrl === 'function' ? getRoleFromUrl() : null;
    const greeting = role && known.includes(role)
        ? `Hiring for ${role}? Paste the job link and see how I fit.`
        : 'Recruiter? Paste a job link and see how I fit.';

    const script = document.createElement('script');
    script.src = 'https://signal.platform.recipes/embed.js';
    script.async = true;
    script.dataset.signal = 'sebastian-romerol';
    script.dataset.label = 'Ask about Sebastian';
    script.dataset.greeting = greeting;
    script.dataset.accent = '#b7410e'; // --color-brand-strong in tokens.css
    // Lets a page offer its own button for the chat (window.SignalWidget.open()).
    script.addEventListener('load', () => document.dispatchEvent(new Event('signal-ready')));
    document.body.appendChild(script);
})();

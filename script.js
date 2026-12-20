(() => {
  const themeToggle = document.getElementById('theme-toggle');
  if (!themeToggle) return;

  const themeIcon = themeToggle.querySelector('.theme-icon');
  const storageKey = 'profile-theme';
  const systemTheme = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
  const svgNamespace = 'http://www.w3.org/2000/svg';
  let sessionOverride = null;
  let currentTheme;

  function readSavedTheme() {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null;
    }
  }

  if (themeIcon) {
    // Suppress the CSS fallback glyph once SVG icons are available.
    const iconStyles = document.createElement('style');
    iconStyles.textContent = '#theme-toggle .theme-icon::before { content: none; } .theme-icon > svg { display: block; }';
    document.head.appendChild(iconStyles);
  }

  function renderIcon(theme) {
    if (!themeIcon) return;

    const svg = document.createElementNS(svgNamespace, 'svg');
    const attributes = {
      width: '24',
      height: '24',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    };
    for (const [name, value] of Object.entries(attributes)) {
      svg.setAttribute(name, value);
    }

    if (theme === 'dark') {
      const sun = document.createElementNS(svgNamespace, 'circle');
      sun.setAttribute('cx', '12');
      sun.setAttribute('cy', '12');
      sun.setAttribute('r', '4');
      const rays = document.createElementNS(svgNamespace, 'path');
      rays.setAttribute('d', 'M12 2v2 M12 20v2 M4.93 4.93l1.42 1.42 M17.65 17.65l1.42 1.42 M2 12h2 M20 12h2 M4.93 19.07l1.42-1.42 M17.65 6.35l1.42-1.42');
      svg.append(sun, rays);
    } else {
      const moon = document.createElementNS(svgNamespace, 'path');
      moon.setAttribute('d', 'M20.9 13.1A9 9 0 0 1 10.9 3.1a9 9 0 1 0 10 10Z');
      svg.appendChild(moon);
    }

    themeIcon.replaceChildren(svg);
  }

  function applyTheme(theme) {
    currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
    themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    renderIcon(theme);
  }

  applyTheme(readSavedTheme() || (systemTheme?.matches ? 'dark' : 'light'));

  themeToggle.addEventListener('click', () => {
    const theme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(theme);
    try {
      localStorage.setItem(storageKey, theme);
      sessionOverride = null;
    } catch {
      sessionOverride = theme;
    }
  });

  function handleSystemChange(event) {
    if (!readSavedTheme() && !sessionOverride) {
      applyTheme(event.matches ? 'dark' : 'light');
    }
  }

  if (typeof systemTheme?.addEventListener === 'function') {
    systemTheme.addEventListener('change', handleSystemChange);
  } else if (typeof systemTheme?.addListener === 'function') {
    systemTheme.addListener(handleSystemChange);
  }

  const copyEmailButton = document.getElementById('copy-email-btn');
  const downloadVcardButton = document.getElementById('download-vcard-btn');
  const toast = document.getElementById('toast');
  let timeoutId;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function copyWithTextarea(email) {
    const textarea = document.createElement('textarea');
    const previousFocus = document.activeElement;
    textarea.value = email;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    try {
      textarea.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      textarea.remove();
      previousFocus?.focus();
    }
  }

  if (copyEmailButton) {
    copyEmailButton.addEventListener('click', async () => {
      const email = copyEmailButton.dataset.email?.trim();
      if (!email) {
        showToast('Could not copy email');
        return;
      }

      let copied = false;
      try {
        await navigator.clipboard.writeText(email);
        copied = true;
      } catch {
        copied = copyWithTextarea(email);
      }
      showToast(copied ? 'Email copied to clipboard' : 'Could not copy email');
    });
  }

  function escapeVcard(value) {
    return value.replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  if (downloadVcardButton) {
    let downloadInProgress = false;
    downloadVcardButton.addEventListener('click', () => {
      if (downloadInProgress) return;
      downloadInProgress = true;

      const name = document.querySelector('.profile-card h1')?.textContent.trim() || 'Your Name';
      const role = document.querySelector('.role')?.textContent.trim() || 'Software Engineer';
      const email = copyEmailButton?.dataset.email?.trim() || '';
      const vcard = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:;' + escapeVcard(name) + ';;;',
        'FN:' + escapeVcard(name),
        'TITLE:' + escapeVcard(role),
        'EMAIL:' + escapeVcard(email),
        'END:VCARD',
        ''
      ].join('\r\n');
      const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'contact';
      let url;
      let link;
      let started = false;
      try {
        const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
        url = URL.createObjectURL(blob);
        link = document.createElement('a');
        link.href = url;
        link.download = slug + '.vcf';
        document.body.appendChild(link);
        link.click();
        started = true;
        showToast('Contact card downloaded');
      } catch {
        showToast('Could not download contact');
      } finally {
        link?.remove();
        const cleanup = () => {
          if (url) URL.revokeObjectURL(url);
          downloadInProgress = false;
        };
        if (started) {
          setTimeout(cleanup, 1000);
        } else {
          cleanup();
        }
      }
    });
  }
})();

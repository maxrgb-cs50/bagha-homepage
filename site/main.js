(() => {

  /* Header: hairline once the page scrolls */
  const header = document.querySelector('[data-header]');
  const onScroll = () => header.toggleAttribute('data-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* Mobile menu */
  const toggle = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-menu]');
  const scrim = document.querySelector('[data-menu-scrim]');
  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr-only').textContent = open ? 'Menü schließen' : 'Menü öffnen';
    menu.toggleAttribute('data-open', open);
    scrim.toggleAttribute('data-open', open);
    document.documentElement.toggleAttribute('data-menu-open', open);
    menu.inert = !open;
  };
  menu.inert = true;
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  scrim.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.hasAttribute('data-open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* Scroll reveal – once per container */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
      });
    }, { threshold: 0 });
    reveals.forEach((el) => io.observe(el));

    // A jump target must be ready on arrival, so its reveals start during the scroll, not after it
    const revealTarget = (hash) => {
      let target = null;
      try { target = hash && hash.length > 1 ? document.querySelector(hash) : null; } catch { return; }
      if (!target) return;
      const scope = target.closest('section') || target;
      scope.querySelectorAll('.reveal').forEach((el) => { el.classList.add('is-visible'); io.unobserve(el); });
    };
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (link) revealTarget(link.getAttribute('href'));
    });
    window.addEventListener('hashchange', () => revealTarget(location.hash));
    revealTarget(location.hash);
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  /* Digital timeline: connector fills with scroll, steps activate as the reading line passes */
  const flow = document.querySelector('[data-flow]');
  if (flow) {
    const steps = [...flow.querySelectorAll('.flow-step')];
    const nodes = steps.map((s) => s.querySelector('.flow-node'));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let ticking = false;
    const update = () => {
      ticking = false;
      const line = window.innerHeight * 0.6;
      steps.forEach((step, i) => {
        const n = nodes[i].getBoundingClientRect();
        step.classList.toggle('is-active', n.top + n.height / 2 <= line);
        const start = n.bottom + 8;
        const end = step.getBoundingClientRect().bottom - 8;
        const seg = Math.min(1, Math.max(0, (line - start) / Math.max(1, end - start)));
        step.style.setProperty('--seg', seg.toFixed(3));
      });
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    const showAll = () => steps.forEach((s) => { s.classList.add('is-active'); s.style.setProperty('--seg', '1'); });
    if (reduce.matches || !('IntersectionObserver' in window)) {
      showAll();
    } else {
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          window.addEventListener('scroll', onScroll, { passive: true });
          window.addEventListener('resize', onScroll);
          update();
        } else {
          window.removeEventListener('scroll', onScroll);
          window.removeEventListener('resize', onScroll);
          update();
        }
      }).observe(flow);
    }
  }

  /* Active section in nav */
  const navLinks = [...document.querySelectorAll('.main-nav a')];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => {
          if (a.getAttribute('href') === '#' + entry.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => spy.observe(s));
  }

  /* Tabs with clip-path highlight */
  const tabsRoot = document.querySelector('[data-tabs]');
  if (tabsRoot) {
    const tabs = [...tabsRoot.querySelectorAll('[role="tab"]')];
    const highlight = tabsRoot.querySelector('[data-tab-highlight]');
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));

    const clipTo = (tab, instant) => {
      const listWidth = highlight.offsetWidth;
      const left = tab.offsetLeft;
      const right = listWidth - (left + tab.offsetWidth);
      if (instant) highlight.setAttribute('data-instant', '');
      highlight.style.clipPath = `inset(0 ${right}px 0 ${left}px)`;
      if (instant) requestAnimationFrame(() => requestAnimationFrame(() => highlight.removeAttribute('data-instant')));
    };

    const select = (index, { focus = false, instant = false } = {}) => {
      tabs.forEach((t, i) => {
        const on = i === index;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panels[i].hidden = !on;
        panels[i].removeAttribute('data-entering');
      });
      const panel = panels[index];
      // Keyboard switching is instant: no highlight slide, no panel fade
      if (!instant) {
        void panel.offsetWidth;
        panel.setAttribute('data-entering', '');
      }
      clipTo(tabs[index], instant);
      document.dispatchEvent(new CustomEvent('audience', { detail: tabs[index].dataset.gruppe }));
      if (focus) {
        tabs[index].focus();
        tabs[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', (e) => select(i, { instant: e.detail === 0 }));
      tab.addEventListener('keydown', (e) => {
        const kb = { focus: true, instant: true };
        const map = { ArrowRight: 1, ArrowLeft: -1 };
        if (e.key in map) { e.preventDefault(); select((i + map[e.key] + tabs.length) % tabs.length, kb); }
        if (e.key === 'Home') { e.preventDefault(); select(0, kb); }
        if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, kb); }
      });
    });

    const current = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    clipTo(current(), true);
    document.fonts && document.fonts.ready.then(() => clipTo(current(), true));
    new ResizeObserver(() => clipTo(current(), true)).observe(tabsRoot);
  }

  /* Toasts */
  const region = document.querySelector('[data-toast-region]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Apple's momentum projection: where a flick would come to rest
  const project = (v, rate = 0.998) => (v / 1000) * rate / (1 - rate);
  const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));

  const toast = (title, text) => {
    region.querySelectorAll('.toast:not([data-removed])').forEach((t) => t.dismiss && t.dismiss());
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg><div><strong></strong><span></span></div>`;
    el.querySelector('strong').textContent = title;
    el.querySelector('span').textContent = text;
    region.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.setAttribute('data-mounted', '')));

    let remaining = 6000, started = Date.now(), timer, removed = false;
    const onVisibility = () => (document.hidden ? pause() : start());
    const dismiss = (fromY) => {
      if (removed) return;
      removed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      // Leave from wherever the finger let go, continuing downward
      if (fromY != null && !reduceMotion.matches) el.style.transform = `translateY(${Math.max(fromY, el.offsetHeight + 32)}px)`;
      el.setAttribute('data-removed', '');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 500);
    };
    el.dismiss = dismiss;
    let running = false;
    const start = () => {
      if (removed || running) return;
      running = true; started = Date.now(); timer = setTimeout(dismiss, Math.max(remaining, 1500));
    };
    const pause = () => {
      if (!running) return;
      running = false; clearTimeout(timer); remaining -= Date.now() - started;
    };
    // Pause while hovered or when the tab is hidden
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pause(); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag) start(); });
    document.addEventListener('visibilitychange', onVisibility);

    // Swipe down to dismiss: tracks 1:1, resists upward, releases with the finger's momentum
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (removed || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      // Start from the on-screen position, even if the entrance is still running
      const current = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 || 0;
      drag = { startY: e.clientY - current, y: current, samples: [{ y: current, t: e.timeStamp }] };
      el.setAttribute('data-mounted', '');
      el.setAttribute('data-dragging', '');
      el.style.transform = `translateY(${current}px)`;
      pause();
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const raw = e.clientY - drag.startY;
      drag.y = raw < 0 ? rubberband(raw, el.offsetHeight) : raw;
      el.style.transform = `translateY(${drag.y}px)`;
      drag.samples.push({ y: drag.y, t: e.timeStamp });
      if (drag.samples.length > 5) drag.samples.shift();
    });
    const release = (e) => {
      if (!drag) return;
      const { y, samples } = drag;
      drag = null;
      const a = samples[0], b = samples[samples.length - 1];
      const velocity = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0;
      el.removeAttribute('data-dragging');
      if (y + project(velocity) > el.offsetHeight * 0.5) { dismiss(y); return; }
      el.style.transform = '';
      if (!(e.pointerType === 'mouse' && el.matches(':hover'))) start();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    start();
  };

  /* Contact form → prepares an e-mail in the mail client (no backend yet) */
  // Segmented controls: the first choice fades the thumb in place; later choices slide it
  document.querySelectorAll('.segmented').forEach((group) => {
    group.addEventListener('change', () => {
      if (group.dataset.hasValue) return;
      group.dataset.hasValue = '1';
      group.setAttribute('data-instant', '');
      requestAnimationFrame(() => requestAnimationFrame(() => group.removeAttribute('data-instant')));
    });
    if (group.querySelector('input:checked')) group.dataset.hasValue = '1';
  });
  const form = document.querySelector('[data-contact-form]');
  if (form) {
    const MAIL = 'h.bagha@steuerkanzlei-bagha.de';
    const result = form.querySelector('[data-form-result]');
    const rules = [
      { el: form.elements.name, test: (v) => v.trim().length > 1 },
      { el: form.elements.email, test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) },
      { el: form.elements.nachricht, test: (v) => v.trim().length > 4 },
      { el: form.elements.consent, test: (_, el) => el.checked },
    ];
    const validate = (rule) => {
      const ok = rule.test(rule.el.value, rule.el);
      const field = rule.el.closest('.field');
      field.toggleAttribute('data-invalid', !ok);
      rule.el.setAttribute('aria-invalid', String(!ok));
      const err = field.querySelector('.field-error');
      if (err) rule.el.setAttribute('aria-describedby', err.id);
      return ok;
    };
    rules.forEach((rule) => {
      const evt = rule.el.type === 'checkbox' ? 'change' : 'input';
      rule.el.addEventListener(evt, () => { if (rule.el.closest('.field').hasAttribute('data-invalid')) validate(rule); });
      rule.el.addEventListener('blur', () => { if (rule.el.value) validate(rule); });
    });

    // Carry the audience chosen elsewhere on the page into "Ich bin", until the visitor picks one here
    let audienceTouched = false;
    const radios = [...form.elements.gruppe];
    radios.forEach((r) => r.addEventListener('change', () => { audienceTouched = true; }));
    const setAudience = (value) => {
      if (!value || audienceTouched) return;
      const radio = radios.find((r) => r.value === value);
      if (radio) radio.checked = true;
    };
    document.addEventListener('audience', (e) => setAudience(e.detail));
    document.querySelectorAll('[data-gruppe-link]').forEach((link) => {
      link.addEventListener('click', () => setAudience(link.dataset.gruppeLink));
    });

    let prepared = { subject: '', body: '' };
    const copy = async (text) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = Object.assign(document.createElement('textarea'), { value: text });
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
    };
    form.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.dataset.copy === 'address') {
          await copy(MAIL);
          toast('Adresse kopiert.', MAIL);
        } else {
          await copy(`An: ${MAIL}\nBetreff: ${prepared.subject}\n\n${prepared.body}`);
          toast('Nachricht kopiert.', 'Fügen Sie sie in eine neue E-Mail ein.');
        }
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const results = rules.map(validate);
      const firstBad = rules[results.indexOf(false)];
      if (firstBad) { firstBad.el.focus(); return; }

      const d = Object.fromEntries(new FormData(form));
      prepared.subject = `Anfrage über die Website – ${d.gruppe}`;
      prepared.body = [
        `Name: ${d.name}`,
        `E-Mail: ${d.email}`,
        d.telefon ? `Telefon: ${d.telefon}` : null,
        `Ich bin: ${d.gruppe}`,
        d.gespraech ? `Gespräch am liebsten: ${d.gespraech}` : null,
        '',
        d.nachricht,
      ].filter((l) => l !== null).join('\n');
      window.location.href = `mailto:${MAIL}?subject=${encodeURIComponent(prepared.subject)}&body=${encodeURIComponent(prepared.body)}`;
      // The form keeps its content; the visitor still has to send the mail themselves
      result.hidden = false;
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
})();

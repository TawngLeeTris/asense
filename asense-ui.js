/**
 * ASENSE Site-Wide UI, Koenigsegg Page Curtain & Interactive Controllers
 * - Full-screen obsidian Koenigsegg Page Transition Curtain (cubic-bezier(0.76, 0, 0.24, 1))
 * - Choreographed Koenigsegg expandables (Map Command Dock, ASENSOR #collect, #tech, Goal insights)
 * - About Us Roadmap progress spine, 3-Tier Isometric Stack sync & Character Selection Team Roster
 * - Map Spatial Data Command live HUD counters & dock toggle
 * - Zero scroll-hijacking, native 60fps performance
 */
(() => {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CURTAIN_KEY = 'asense:curtain:v1';

  /* ==========================================================================
   * 1. KOENIGSEGG PAGE TRANSITION CURTAIN (REGULAR WEB BROWSER ONLY!)
   *    - Completely bypassed (0ms delay) in Standalone Installed App Mode
   *      (html.is-installed-app) so iOS & Android apps switch tabs instantly.
   * ======================================================================== */
  function isStandaloneApp() {
    return document.documentElement.classList.contains('is-standalone-app')
      || window.matchMedia('(display-mode: standalone)').matches
      || navigator.standalone === true;
  }

  function initPageCurtain() {
    if (REDUCED_MOTION) return;

    const curtain = document.createElement('div');
    curtain.id = 'asense-curtain';
    curtain.className = 'asense-curtain';
    curtain.setAttribute('aria-hidden', 'true');
    curtain.innerHTML = `
      <div class="asense-curtain-inner">
        <span class="asense-curtain-mark">A<span>SENSE</span></span>
        <span class="asense-curtain-line"></span>
      </div>
    `;
    document.body.appendChild(curtain);

    let comingFromTransition = false;
    try {
      comingFromTransition = sessionStorage.getItem(CURTAIN_KEY) === '1';
      sessionStorage.removeItem(CURTAIN_KEY);
    } catch {}

    // Always start cleanly at top unless hash is explicitly targeted
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }

    // In Standalone App Mode, NEVER show the black web curtain
    if (comingFromTransition && !isStandaloneApp()) {
      curtain.classList.add('is-instant-cover');
      void curtain.offsetHeight;
      requestAnimationFrame(() => {
        curtain.classList.remove('is-instant-cover');
        curtain.classList.add('is-revealing');
        window.setTimeout(() => {
          curtain.classList.remove('is-revealing');
        }, 350);
      });
    }

    // Immediately clear curtain if user switches into Preview App Mode locally
    document.addEventListener('asense:platform-change', () => {
      if (isStandaloneApp()) {
        curtain.classList.remove('is-entering', 'is-instant-cover', 'is-revealing');
        try { sessionStorage.removeItem(CURTAIN_KEY); } catch {}
      }
    });

    // Handle bfcache back/forward navigation cleanly
    window.addEventListener('pageshow', () => {
      curtain.classList.remove('is-entering', 'is-instant-cover');
    });

    // Intercept internal same-origin navigation links (Browser Mode ONLY)
    document.addEventListener('click', (e) => {
      if (isStandaloneApp()) return; // 0ms instant navigation inside Installed App!
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element)) return;
      const link = e.target.closest('a[href]');
      if (!link) return;
      if (link.hasAttribute('download') || link.target === '_blank' || link.hasAttribute('data-aisense-open')) return;

      const rawHref = link.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) return;

      let targetUrl;
      try {
        targetUrl = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (targetUrl.origin !== window.location.origin) return;
      if (targetUrl.pathname === window.location.pathname && targetUrl.search === window.location.search) return;

      e.preventDefault();
      try {
        sessionStorage.setItem(CURTAIN_KEY, '1');
      } catch {}

      curtain.classList.remove('is-revealing', 'is-instant-cover');
      void curtain.offsetHeight;
      curtain.classList.add('is-entering');

      window.setTimeout(() => {
        window.location.href = targetUrl.href;
      }, 175);
    });
  }

  /* ==========================================================================
   * 2. AMBIENT STUDIO LAYERS
   * ======================================================================== */
  function ensureAmbientLayers() {
    const isMobile = window.matchMedia('(max-width: 860px)').matches;
    if (!isMobile && !document.querySelector('.asense-grain') && !REDUCED_MOTION) {
      const grain = document.createElement('div');
      grain.className = 'asense-grain';
      grain.setAttribute('aria-hidden', 'true');
      document.body.appendChild(grain);
    }

    const has3D = document.body.classList.contains('about-page');
    if (!has3D && !document.querySelector('.asense-studio-aura')) {
      const aura = document.createElement('div');
      aura.className = 'asense-studio-aura';
      aura.setAttribute('aria-hidden', 'true');
      document.body.prepend(aura);
    }
  }

  /* ==========================================================================
   * 3. KOENIGSEGG EXPANDABLE ACCORDIONS (Map, Check, Goal Details)
   * ======================================================================== */
  function initMapCommandCenter() {
    const sections = [...document.querySelectorAll('.map-panel > section')];
    sections.forEach((section, index) => {
      const heading = section.querySelector(':scope > h2');
      if (!heading || section.dataset.kAccordion === 'ready') return;
      section.dataset.kAccordion = 'ready';

      const bodyOuter = document.createElement('div');
      bodyOuter.className = 'k-expand-body';
      const bodyInner = document.createElement('div');
      bodyInner.className = 'k-expand-inner';

      const siblings = [...section.children].filter((el) => el !== heading);
      siblings.forEach((el) => bodyInner.appendChild(el));
      bodyOuter.appendChild(bodyInner);
      section.appendChild(bodyOuter);

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'k-expand-trigger';
      const isOpenInitially = index === 0;
      trigger.setAttribute('aria-expanded', String(isOpenInitially));

      const titleSlot = document.createElement('span');
      titleSlot.className = 'k-expand-title';
      const chevron = document.createElement('span');
      chevron.className = 'k-expand-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.innerHTML = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';

      const headerWrap = document.createElement('div');
      headerWrap.className = 'k-expand-heading';
      section.insertBefore(headerWrap, heading);
      titleSlot.appendChild(heading);
      trigger.append(titleSlot, chevron);
      headerWrap.appendChild(trigger);

      section.classList.add('k-expandable');
      section.classList.toggle('is-open', isOpenInitially);

      trigger.addEventListener('click', () => {
        const nextOpen = !section.classList.contains('is-open');
        section.classList.toggle('is-open', nextOpen);
        trigger.setAttribute('aria-expanded', String(nextOpen));
      });
    });

    const pType = document.getElementById('p-type');
    const measure = document.getElementById('measure');
    if (pType && measure) {
      measure.classList.add('k-smooth-fade');
      const syncMeasure = () => measure.classList.toggle('is-collapsed', pType.value === 'station');
      pType.addEventListener('change', syncMeasure);
      syncMeasure();
    }

    // Floating Command Dock collapse toggle (Desktop) & Fluid Bottom Sheet (Mobile <= 768px)
    const dockToggle = document.getElementById('map-dock-toggle');
    const sheetHandle = document.getElementById('map-sheet-handle');
    const mapPanel = document.querySelector('.map-panel');
    const mapEl = document.getElementById('map');
    const isMobileMap = () => window.matchMedia('(max-width: 768px)').matches;
    const isIOSPlatform = () => document.documentElement.classList.contains('platform-ios');

    const updateSheetAria = (detent) => {
      if (!mapPanel) return;
      const isOpen = detent !== 'peek';
      mapPanel.classList.toggle('is-sheet-open', isOpen);
      mapPanel.dataset.sheetDetent = detent;
      const en = document.documentElement.lang === 'en';
      if (sheetHandle) {
        sheetHandle.setAttribute('aria-expanded', String(isOpen));
        const label = sheetHandle.querySelector('strong');
        if (label) {
          label.textContent = isOpen
            ? (en ? 'Swipe down to view full map' : 'Vuốt xuống để xem toàn bản đồ')
            : (en ? 'View well list & Filters' : 'Xem danh sách điểm đo & Bộ lọc');
        }
      }
      if (dockToggle) dockToggle.setAttribute('aria-expanded', String(isOpen));
    };

    // Apple Fluid-Interface 1:1 Draggable Sheet (Interruptible Spring + Velocity Handoff + Rubber-banding)
    let sheetDetent = 'peek';
    let sheetSpring = null;
    const PEEK_VISIBLE_PX = 56;

    const getSheetDetents = () => {
      const h = mapPanel ? Math.max(260, mapPanel.offsetHeight || window.innerHeight * 0.64) : 480;
      const peekY = Math.max(120, h - PEEK_VISIBLE_PX);
      const halfY = Math.round(peekY * 0.48);
      return { open: 0, half: halfY, peek: peekY, height: h };
    };

    const applySheetY = (y) => {
      if (!mapPanel) return;
      mapPanel.style.setProperty('--sheet-y', `${y.toFixed(2)}px`);
      mapPanel.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    };

    const ensureSheetSpring = () => {
      if (sheetSpring || !window.asenseFluid) return sheetSpring;
      const { peek } = getSheetDetents();
      sheetSpring = window.asenseFluid.createSpring({
        initial: peek,
        response: 0.38,
        dampingRatio: 0.88,
        precision: 0.25,
        onUpdate(y) {
          if (isMobileMap() && isIOSPlatform()) applySheetY(y);
        },
      });
      return sheetSpring;
    };

    const goToDetent = (detent, velocityY = null, immediate = false) => {
      if (!mapPanel) return;
      sheetDetent = detent;
      updateSheetAria(detent);

      if (!isMobileMap() || !isIOSPlatform()) {
        mapPanel.style.transform = '';
        mapPanel.classList.remove('is-ios-dragging');
        return;
      }

      const spring = ensureSheetSpring();
      const targets = getSheetDetents();
      const targetY = targets[detent] ?? targets.peek;
      if (!spring) {
        applySheetY(targetY);
        return;
      }
      if (immediate) spring.snap(targetY);
      else spring.setTarget(targetY, velocityY);
    };

    const setSheetOpen = (open) => {
      goToDetent(open ? 'open' : 'peek');
    };

    // 1:1 Pointer Events Direct Manipulation on iOS Grabber Handle
    if (sheetHandle && mapPanel) {
      let dragState = null;
      let suppressHandleClick = false;
      const velTracker = window.asenseFluid?.createVelocityTracker(90);

      sheetHandle.addEventListener('pointerdown', (e) => {
        if (!isMobileMap() || !isIOSPlatform()) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const spring = ensureSheetSpring();
        if (!spring) return;

        // Interrupt spring mid-flight at its exact current pixel coordinate!
        spring.stop();
        const startY = spring.value;
        dragState = {
          pointerId: e.pointerId,
          startPointerY: e.clientY,
          grabOffset: e.clientY - startY,
          moved: false,
        };
        velTracker?.reset(e.clientY);
        mapPanel.classList.add('is-ios-dragging');
        try { sheetHandle.setPointerCapture(e.pointerId); } catch {}
      });

      sheetHandle.addEventListener('pointermove', (e) => {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        const spring = ensureSheetSpring();
        if (!spring || !window.asenseFluid) return;

        const dy = e.clientY - dragState.startPointerY;
        if (Math.abs(dy) > 4) dragState.moved = true;
        velTracker?.push(e.clientY);

        const { open, peek } = getSheetDetents();
        let rawY = e.clientY - dragState.grabOffset;

        // Apple UIScrollView Rubber-Banding past top (open) or bottom (peek)
        if (rawY < open) {
          rawY = open + window.asenseFluid.rubberBand(rawY - open, 140, 0.55);
        } else if (rawY > peek) {
          rawY = peek + window.asenseFluid.rubberBand(rawY - peek, 140, 0.55);
        }
        spring.snap(rawY);
      });

      const finishSheetDrag = (e) => {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        const wasMoved = dragState.moved;
        const pid = dragState.pointerId;
        dragState = null;
        mapPanel.classList.remove('is-ios-dragging');
        try {
          if (sheetHandle.hasPointerCapture(pid)) sheetHandle.releasePointerCapture(pid);
        } catch {}

        if (!wasMoved) return;
        suppressHandleClick = true;
        window.setTimeout(() => { suppressHandleClick = false; }, 220);

        const spring = ensureSheetSpring();
        const vy = velTracker ? velTracker.velocity() : 0;
        const { open, half, peek } = getSheetDetents();
        const currentY = spring ? spring.value : peek;
        const projectedY = currentY + (window.asenseFluid ? window.asenseFluid.projectMomentum(vy, 0.995) : 0);

        // Velocity-aware detent selection (flicking cleanly jumps to open / half / peek)
        const candidates = [
          { name: 'open', y: open },
          { name: 'half', y: half },
          { name: 'peek', y: peek },
        ];
        let best = candidates[0];
        let bestDist = Infinity;
        for (const c of candidates) {
          const dist = Math.abs(projectedY - c.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = c;
          }
        }
        if (vy < -650 && sheetDetent === 'peek') best = candidates[1];
        if (vy < -1250) best = candidates[0];
        if (vy > 650 && sheetDetent === 'open') best = candidates[1];
        if (vy > 1250) best = candidates[2];

        goToDetent(best.name, vy);
      };

      sheetHandle.addEventListener('pointerup', finishSheetDrag);
      sheetHandle.addEventListener('pointercancel', finishSheetDrag);

      sheetHandle.addEventListener('click', () => {
        if (suppressHandleClick) {
          suppressHandleClick = false;
          return;
        }
        if (isMobileMap() && isIOSPlatform()) {
          goToDetent(sheetDetent === 'peek' ? 'half' : sheetDetent === 'half' ? 'open' : 'peek');
        } else {
          setSheetOpen(!mapPanel.classList.contains('is-sheet-open'));
        }
      });

      const syncSheetOnLayout = () => {
        if (isMobileMap() && isIOSPlatform()) {
          goToDetent(sheetDetent, null, true);
        } else {
          mapPanel.style.transform = '';
          mapPanel.classList.remove('is-ios-dragging');
        }
      };
      window.addEventListener('resize', syncSheetOnLayout);
      document.addEventListener('asense:platform-change', syncSheetOnLayout);
      document.addEventListener('asense:lang-change', () => updateSheetAria(sheetDetent));
      requestAnimationFrame(syncSheetOnLayout);
    }

    if (dockToggle && mapPanel) {
      dockToggle.addEventListener('click', () => {
        if (isMobileMap()) {
          setSheetOpen(sheetDetent === 'peek');
        } else {
          const collapsed = mapPanel.classList.toggle('is-dock-collapsed');
          dockToggle.setAttribute('aria-expanded', String(!collapsed));
        }
      });
    }
    if (mapEl && mapPanel) {
      mapEl.addEventListener('click', () => {
        if (isMobileMap() && mapPanel.classList.contains('is-sheet-open')) {
          setSheetOpen(false);
        }
      });
    }

    // Live Spatial Telemetry HUD synced from #legend counters
    const hudTotal = document.getElementById('hud-total');
    const hudSafe = document.getElementById('hud-safe');
    const hudRisk = document.getElementById('hud-risk');
    const hudStations = document.getElementById('hud-stations');
    const legend = document.getElementById('legend');
    if (legend && hudTotal) {
      const syncHud = () => {
        const counts = [...legend.querySelectorAll('.n')].map((el) => parseInt(el.textContent || '0', 10) || 0);
        if (counts.length >= 5) {
          const [green, amber, red, unknown, station] = counts;
          hudTotal.textContent = String(green + amber + red + unknown + station);
          if (hudSafe) hudSafe.textContent = String(green);
          if (hudRisk) hudRisk.textContent = String(amber + red);
          if (hudStations) hudStations.textContent = String(station);
        }
      };
      new MutationObserver(syncHud).observe(legend, { childList: true, subtree: true, characterData: true });
      syncHud();
    }
  }

  function initCheckExpandables() {
    // ASENSOR Studio mode switcher (01 Kiểm tra nước giếng | 02 Đóng góp ảnh)
    const studioTabs = [...document.querySelectorAll('[data-studio-tab]')];
    const studioPanels = [...document.querySelectorAll('[data-studio-panel]')];
    if (studioTabs.length && studioPanels.length) {
      const switchTab = (key) => {
        studioTabs.forEach((t) => {
          const active = t.dataset.studioTab === key;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        studioPanels.forEach((p) => {
          p.classList.toggle('is-active', p.dataset.studioPanel === key);
        });
      };
      studioTabs.forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.studioTab)));
      if (window.location.hash === '#collect') switchTab('collect');
    }

    const resultBox = document.getElementById('result');
    if (resultBox) {
      new MutationObserver(() => {
        if (resultBox.style.display === 'block') {
          resultBox.classList.remove('k-reveal-pop');
          void resultBox.offsetWidth;
          resultBox.classList.add('k-reveal-pop');
        }
      }).observe(resultBox, { attributes: true, attributeFilter: ['style'] });
    }
  }

  function initGoalDetailExpandables() {
    document.querySelectorAll('.goal-detail-insights, [data-k-collapsible]').forEach((block) => {
      if (block.dataset.kAccordion === 'ready') return;
      const heading = block.querySelector(':scope > h3, :scope > h2');
      if (!heading) return;

      block.dataset.kAccordion = 'ready';
      const bodyOuter = document.createElement('div');
      bodyOuter.className = 'k-expand-body';
      const bodyInner = document.createElement('div');
      bodyInner.className = 'k-expand-inner';

      const siblings = [...block.children].filter((el) => el !== heading);
      siblings.forEach((el) => bodyInner.appendChild(el));
      bodyOuter.appendChild(bodyInner);
      block.appendChild(bodyOuter);

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'k-expand-trigger';
      trigger.setAttribute('aria-expanded', 'true');

      const titleSlot = document.createElement('span');
      titleSlot.className = 'k-expand-title';
      const chevron = document.createElement('span');
      chevron.className = 'k-expand-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.innerHTML = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';

      const headerWrap = document.createElement('div');
      headerWrap.className = 'k-expand-heading';
      block.insertBefore(headerWrap, heading);
      titleSlot.appendChild(heading);
      trigger.append(titleSlot, chevron);
      headerWrap.appendChild(trigger);

      block.classList.add('k-expandable', 'is-open');
      trigger.addEventListener('click', () => {
        const nextOpen = !block.classList.contains('is-open');
        block.classList.toggle('is-open', nextOpen);
        trigger.setAttribute('aria-expanded', String(nextOpen));
      });
    });
  }

  /* ==========================================================================
   * 4. ABOUT US: ROADMAP SPINE, 3-TIER ISOMETRIC STACK & CHARACTER SELECT TEAM
   * ======================================================================== */
  function initRoadmapTimeline() {
    const roadmap = document.querySelector('.roadmap-spine-track');
    const items = [...document.querySelectorAll('.roadmap-item')];
    if (!roadmap || !items.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('is-lit');
        });
      },
      { threshold: 0.25 }
    );
    items.forEach((item) => io.observe(item));

    const section = document.getElementById('journey');
    const fill = roadmap.querySelector('.roadmap-spine-fill');
    if (section && fill) {
      let ticking = false;
      const updateSpine = () => {
        ticking = false;
        const rect = section.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const progress = Math.max(0, Math.min(1, (vh * 0.65 - rect.top) / Math.max(rect.height * 0.72, 1)));
        fill.style.transform = `scaleY(${progress.toFixed(3)})`;
      };
      window.addEventListener(
        'scroll',
        () => {
          if (!ticking) {
            ticking = true;
            requestAnimationFrame(updateSpine);
          }
        },
        { passive: true }
      );
      updateSpine();
    }
  }

  function initTechIsometricStack() {
    const techDetail = document.querySelector('.tech-detail');
    const copies = techDetail ? [...techDetail.querySelectorAll('.tech-copy')] : [];
    const tiles = [...document.querySelectorAll('.tech-tile')];
    const layers = [...document.querySelectorAll('.iso-tier')];

    const triggerChoreo = () => {
      copies.forEach((copy) => {
        if (!copy.hidden) {
          copy.classList.remove('k-tech-enter');
          void copy.offsetWidth;
          copy.classList.add('k-tech-enter');
        }
      });
    };

    if (copies.length) {
      const obs = new MutationObserver(triggerChoreo);
      copies.forEach((c) => obs.observe(c, { attributes: true, attributeFilter: ['hidden'] }));
      triggerChoreo();
    }

    if (!layers.length || !tiles.length) return;

    // Map 4 tech tiles -> 3 isometric spatial layers (0->tier 0, 1&2->tier 1, 3->tier 2)
    const tileToLayer = [0, 1, 1, 2];
    const layerToTile = [0, 1, 3];

    const highlightLayer = (layerIdx) => {
      layers.forEach((layer, i) => layer.classList.toggle('is-active', i === layerIdx));
    };

    tiles.forEach((tile, idx) => {
      const sync = () => highlightLayer(tileToLayer[idx] ?? 0);
      tile.addEventListener('click', sync);
      tile.addEventListener('pointerenter', sync);
      tile.addEventListener('focus', sync);
    });

    layers.forEach((layer, idx) => {
      const activate = () => {
        highlightLayer(idx);
        const targetTile = tiles[layerToTile[idx]];
        if (targetTile) targetTile.click();
      };
      layer.addEventListener('click', activate);
      layer.addEventListener('pointerenter', activate);
    });
  }

  function initTeamCharacterSelect() {
    const stage = document.querySelector('.team-char-select');
    if (!stage) return;

    const cards = [...stage.querySelectorAll('.roster-card')];
    const spotNum = stage.querySelector('[data-cs-num]');
    const spotCode = stage.querySelector('[data-cs-code]');
    const spotName = stage.querySelector('[data-cs-name]');
    const spotRole = stage.querySelector('[data-cs-role]');
    const spotMajor = stage.querySelector('[data-cs-major]');
    const spotHonor = stage.querySelector('[data-cs-honor]');
    const spotBio = stage.querySelector('[data-cs-bio]');
    const spotTags = stage.querySelector('[data-cs-tags]');
    const statFills = [...stage.querySelectorAll('[data-cs-stat]')];
    const spotlight = stage.querySelector('.cs-spotlight');

    const selectMember = (card) => {
      const idx = cards.indexOf(card);
      if (idx < 0) return;

      cards.forEach((c, i) => {
        const active = i === idx;
        c.classList.toggle('is-selected', active);
        c.setAttribute('aria-pressed', String(active));
      });

      const d = card.dataset;
      if (spotNum) spotNum.textContent = d.num || `0${idx + 1}`;
      if (spotCode) spotCode.textContent = d.code || `AS-${idx + 1}`;
      if (spotName) spotName.textContent = d.name || '[Họ tên]';
      if (spotRole) spotRole.textContent = d.role || '[Vai trò]';
      if (spotMajor) spotMajor.textContent = d.major || '[Ngành học]';
      if (spotHonor) spotHonor.textContent = d.honor || '[Danh hiệu]';
      if (spotBio) spotBio.textContent = d.bio || '';
      if (spotlight && d.accent) {
        spotlight.style.setProperty('--cs-accent', d.accent);
        spotlight.classList.remove('is-swapping');
        void spotlight.offsetWidth;
        spotlight.classList.add('is-swapping');
      }

      if (spotTags) {
        const tags = (d.tags || '').split('|').filter(Boolean);
        spotTags.innerHTML = tags.map((t) => `<span class="cs-tag">${t}</span>`).join('');
      }

      const stats = (d.stats || '85,80,82,88').split(',').map((v) => Math.max(10, Math.min(100, Number(v) || 80)));
      statFills.forEach((el, i) => {
        const val = stats[i] ?? 80;
        const fill = el.querySelector('.cs-stat-fill');
        const num = el.querySelector('.cs-stat-val');
        if (fill) fill.style.width = `${val}%`;
        if (num) num.textContent = `${val}`;
      });
    };

    cards.forEach((card) => {
      card.addEventListener('click', () => selectMember(card));
      card.addEventListener('focus', () => selectMember(card));
    });

    if (cards[0]) selectMember(cards[0]);
  }

  /* ==========================================================================
   * 5. HARDWARE-ACCELERATED STAGGERED REVEALS
   * ======================================================================== */
  function initStaggeredReveals() {
    if (REDUCED_MOTION || !('IntersectionObserver' in window)) return;
    const targets = document.querySelectorAll(
      '.card, .goal-detail-hero, .goal-detail-metric, .goal-detail-card, .goal-detail-insights, .goal, .story-block, .fact-card, .cost-bar-row'
    );
    if (!targets.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        let delay = 0;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.style.setProperty('--k-delay', `${Math.min(delay, 220)}ms`);
            entry.target.classList.add('k-in');
            io.unobserve(entry.target);
            delay += 50;
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach((el) => {
      el.classList.add('k-reveal');
      io.observe(el);
    });
  }

  /* ==========================================================================
   * 6. ENHANCED INTERACTIONS: DROPZONES, SLIDER, 3D FLIP DOSSIERS, STRATA, CONDUIT & POURING FLASKS
   * ======================================================================== */
  function initCheckEnhancements() {
    // Drag & Drop highlight + filename feedback for .as-dropzone
    document.querySelectorAll('.as-dropzone').forEach((zone) => {
      const input = zone.querySelector('input[type="file"]');
      const title = zone.querySelector('[data-dropzone-name]');
      if (!input) return;

      const setDrag = (on) => zone.classList.toggle('is-dragover', on);
      ['dragenter', 'dragover'].forEach((ev) =>
        zone.addEventListener(ev, (e) => { e.preventDefault(); setDrag(true); })
      );
      ['dragleave', 'drop'].forEach((ev) =>
        zone.addEventListener(ev, () => setDrag(false))
      );
      input.addEventListener('change', () => {
        if (!title || !input.files || !input.files.length) return;
        title.textContent = input.files.length === 1
          ? `Đã chọn: ${input.files[0].name}`
          : `Đã chọn ${input.files.length} ảnh mẫu thực tế`;
        zone.classList.add('has-file');
      });
    });

    // Two-way Prior Arsenic Slider + Presets + Live Status Badge
    const slider = document.getElementById('prior-slider');
    const numInput = document.getElementById('prior');
    const badge = document.getElementById('prior-risk-badge');
    const presets = [...document.querySelectorAll('[data-prior-preset]')];
    if (slider && numInput) {
      const syncRisk = (val) => {
        const n = Math.max(0.1, Number(val) || 5);
        if (badge) {
          badge.classList.remove('is-safe', 'is-mid', 'is-risk');
          if (n <= 10) {
            badge.textContent = `An toàn WHO (${n} µg/L)`;
            badge.classList.add('is-safe');
          } else if (n <= 50) {
            badge.textContent = `Cần theo dõi (${n} µg/L)`;
            badge.classList.add('is-mid');
          } else {
            badge.textContent = `Cảnh báo cao (${n} µg/L)`;
            badge.classList.add('is-risk');
          }
        }
        presets.forEach((btn) => btn.classList.toggle('is-active', Number(btn.dataset.priorPreset) === Math.round(n)));
      };

      slider.addEventListener('input', () => {
        numInput.value = slider.value;
        syncRisk(slider.value);
      });
      numInput.addEventListener('input', () => {
        slider.value = String(Math.min(100, Math.max(1, Number(numInput.value) || 5)));
        syncRisk(numInput.value);
      });
      presets.forEach((btn) => {
        btn.addEventListener('click', () => {
          const v = btn.dataset.priorPreset;
          numInput.value = v;
          slider.value = v;
          syncRisk(v);
        });
      });
      syncRisk(numInput.value);
    }
  }

  function initGoalDossiers3D() {
    // Goal 1: Interactive Scenario Matrix + Before/After Comparison Slider
    const matrixTabs = [...document.querySelectorAll('[data-matrix-idx]')];
    const compareBox = document.getElementById('g1-compare');
    const baSlider = document.getElementById('g1-ba-slider');

    if (compareBox && baSlider) {
      const syncSlider = () => compareBox.style.setProperty('--ba-pos', `${baSlider.value}%`);
      baSlider.addEventListener('input', syncSlider);
      syncSlider();
    }

    if (matrixTabs.length) {
      const scenarios = [
        {
          badge: 'As ≤ 10 µg/L · Fe/As ≥ 250:1',
          badgeClass: 'is-safe',
          cost: 'Chi phí nâng cấp: 0 VNĐ',
          title: 'Kịch bản 01: Duy trì bể lọc cát hiện có',
          desc: 'Hàm lượng Sắt tự nhiên đủ đồng kết tủa Asen xuống ngưỡng an toàn. Hộ gia đình không cần mua máy lọc mới — chỉ rửa lớp cát bề mặt và kiểm tra định kỳ 3 tháng/lần.',
          imgBefore: 'https://images.unsplash.com/photo-1581093588401-fbb62a02f120?auto=format&fit=crop&w=900&q=80',
          imgAfter: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=900&q=80',
          tagBefore: 'TRƯỚC · ĐO BẰNG MẮT (68% SAI SỐ)',
          tagAfter: 'SAU · ĐẠT CHUẨN WHO (≤10 µg/L)',
          bars: [94, 100, 96],
        },
        {
          badge: 'As 10–50 µg/L · Fe/As < 250:1',
          badgeClass: 'is-mid',
          cost: 'Tiết kiệm 10× so với lắp máy RO',
          title: 'Kịch bản 02: Bổ sung vật liệu lọc chứa Sắt',
          desc: 'Nước giếng thiếu Sắt tự nhiên khiến bể cát suy giảm khả năng hấp phụ. ASENSE tính chính xác khối lượng cát phủ oxit sắt / hạt xúc tác cần bổ sung.',
          imgBefore: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=80',
          imgAfter: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=80',
          tagBefore: 'TRƯỚC · BỂ CÁT THIẾU SẮT (~22% LỌC)',
          tagAfter: 'SAU · BỔ SUNG Fe (>90% KHỬ ASEN)',
          bars: [91, 88, 92],
        },
        {
          badge: 'As > 50 µg/L · Nguy cơ cao',
          badgeClass: 'is-risk',
          cost: 'Cảnh báo đỏ · Dẫn đường GIS tức thì',
          title: 'Kịch bản 03: Ngừng uống & Chuyển nguồn nước',
          desc: 'Kích hoạt cảnh báo đỏ ngay lập tức, dẫn đường tới trạm cấp nước sạch gần nhất trên Bản đồ GIS và khuyến nghị xét nghiệm Lab đối chiếu để bảo vệ sức khỏe.',
          imgBefore: 'https://images.unsplash.com/photo-1519692933481-e162a57d6721?auto=format&fit=crop&w=900&q=80',
          imgAfter: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=900&q=80',
          tagBefore: 'TRƯỚC · GIẾNG VƯỢT NGƯỠNG >50 µg/L',
          tagAfter: 'SAU · CHUYỂN TRẠM NƯỚC SẠCH GIS',
          bars: [98, 75, 99],
        },
      ];

      const q = (sel) => document.querySelector(sel);
      const switchScenario = (idx) => {
        const s = scenarios[idx];
        if (!s) return;
        matrixTabs.forEach((t, i) => {
          t.classList.toggle('is-active', i === idx);
          t.setAttribute('aria-selected', String(i === idx));
        });
        if (q('[data-m-badge]')) {
          q('[data-m-badge]').textContent = s.badge;
          q('[data-m-badge]').className = `dossier-badge ${s.badgeClass}`;
        }
        if (q('[data-m-cost]')) q('[data-m-cost]').textContent = s.cost;
        if (q('[data-m-title]')) q('[data-m-title]').textContent = s.title;
        if (q('[data-m-desc]')) q('[data-m-desc]').textContent = s.desc;
        if (q('[data-m-img-before]')) q('[data-m-img-before]').src = s.imgBefore;
        if (q('[data-m-img-after]')) q('[data-m-img-after]').src = s.imgAfter;
        if (q('[data-m-tag-before]')) q('[data-m-tag-before]').textContent = s.tagBefore;
        if (q('[data-m-tag-after]')) q('[data-m-tag-after]').textContent = s.tagAfter;
        s.bars.forEach((val, i) => {
          const b = q(`[data-m-b${i + 1}]`);
          const v = q(`[data-m-v${i + 1}]`);
          if (b) b.style.width = `${val}%`;
          if (v) v.textContent = `${val}%`;
        });
      };

      matrixTabs.forEach((t) => t.addEventListener('click', () => switchScenario(Number(t.dataset.matrixIdx))));
    }

    // Goal 3: Interactive 3D Droplet Constellation expand/hover
    const cnNodes = [...document.querySelectorAll('[data-cn-node]')];
    if (cnNodes.length) {
      const expandNode = (target) => {
        cnNodes.forEach((n) => {
          const open = n === target;
          n.classList.toggle('is-expanded', open);
          const btn = n.querySelector('.cn-droplet-btn');
          if (btn) btn.setAttribute('aria-expanded', String(open));
        });
      };
      cnNodes.forEach((node) => {
        node.addEventListener('click', () => expandNode(node));
        node.addEventListener('pointerenter', () => expandNode(node));
      });
    }
  }

  function initGeologicalStrata() {
    const stage = document.querySelector('.strata-3d-stage');
    if (!stage) return;
    const slabs = [...stage.querySelectorAll('[data-strata-idx]')];
    const kicker = document.querySelector('[data-strata-kicker]');
    const title = document.querySelector('[data-strata-title]');
    const desc = document.querySelector('[data-strata-desc]');
    const m1 = document.querySelector('[data-strata-m1]');
    const m2 = document.querySelector('[data-strata-m2]');

    const data = [
      {
        kicker: 'TẦNG 01 · ĐỘ SÂU 0 – 10M',
        title: 'Bề mặt đất phù sa & Tọa độ hộ gia đình',
        desc: 'Ghi nhận trực tiếp kết quả đo từ bộ kit ASENSOR kèm tọa độ GPS, phương pháp đo (AI/Lab/Kit) và mốc thời gian cập nhật của từng hộ dân.',
        m1: 'GPS ±5m',
        m2: 'CSV / JSON',
      },
      {
        kicker: 'TẦNG 02 · ĐỘ SÂU 15 – 45M',
        title: 'Tầng trầm tích Holocen nhiễm Asen tự nhiên',
        desc: 'Vùng đất ven sông giàu hữu cơ dễ giải phóng Asen vào nước giếng khoan nông. Bản đồ tự động khoanh vùng điểm nóng theo ngưỡng WHO (10–50 µg/L).',
        m1: '10–50 µg/L',
        m2: 'Bayes Prior',
      },
      {
        kicker: 'TẦNG 03 · ĐỘ SÂU > 60M',
        title: 'Tầng chứa nước sâu & Mạng lưới cấp nước sạch',
        desc: 'Hiển thị các trạm cấp nước an toàn, giếng sâu đạt chuẩn và tổ chức hỗ trợ kỹ thuật gần nhất để chuyển hướng nguồn nước kịp thời.',
        m1: 'An toàn WHO',
        m2: 'Dẫn đường nhanh',
      },
    ];

    const selectStrata = (idx) => {
      slabs.forEach((s, i) => {
        s.classList.toggle('is-active', i === idx);
        s.setAttribute('aria-pressed', String(i === idx));
      });
      stage.dataset.activeStrata = String(idx);
      const item = data[idx];
      if (!item) return;
      if (kicker) kicker.textContent = item.kicker;
      if (title) title.textContent = item.title;
      if (desc) desc.textContent = item.desc;
      if (m1) m1.textContent = item.m1;
      if (m2) m2.textContent = item.m2;
    };

    slabs.forEach((s) => s.addEventListener('click', () => selectStrata(Number(s.dataset.strataIdx))));
  }

  function initVisualConduit() {
    const pipeline = document.querySelector('.conduit-pipeline');
    if (!pipeline) return;
    const beam = pipeline.querySelector('.conduit-beam');
    const nodes = [...pipeline.querySelectorAll('.conduit-node')];

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('is-lit'); });
      },
      { threshold: 0.25 }
    );
    nodes.forEach((n) => io.observe(n));

    if (beam) {
      let ticking = false;
      const update = () => {
        ticking = false;
        const r = pipeline.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const p = Math.max(0.08, Math.min(1, (vh * 0.7 - r.top) / Math.max(r.height * 0.75, 1)));
        beam.style.transform = `scaleY(${p.toFixed(3)})`;
      };
      window.addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
      }, { passive: true });
      update();
    }
  }

  function initPouringFlasks() {
    const diagram = document.querySelector('.tech-with-soil');
    if (!diagram) return;
    const flasks = [...diagram.querySelectorAll('.flask-tile')];
    if (!flasks.length) return;

    flasks.forEach((flask) => {
      const startPour = () => flasks.forEach((f) => f.classList.toggle('is-pouring', f === flask));
      const stopPour = () => flask.classList.remove('is-pouring');
      flask.addEventListener('pointerenter', startPour);
      flask.addEventListener('focus', startPour);
      flask.addEventListener('pointerleave', stopPour);
      flask.addEventListener('blur', stopPour);
      flask.addEventListener('click', startPour);
    });
  }

  function initHomeChapterRail() {
    const chapters = [...document.querySelectorAll('.home-chapter')];
    const dots = [...document.querySelectorAll('[data-chapter-dot]')];
    if (!chapters.length || !dots.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const idx = chapters.indexOf(entry.target);
        if (idx >= 0) dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
      });
    }, { threshold: 0.45 });
    chapters.forEach((ch) => io.observe(ch));
  }

  function boot() {
    initPageCurtain();
    ensureAmbientLayers();
    initHomeChapterRail();
    initMapCommandCenter();
    initCheckExpandables();
    initCheckEnhancements();
    initGoalDetailExpandables();
    initGoalDossiers3D();
    initGeologicalStrata();
    initVisualConduit();
    initRoadmapTimeline();
    initTechIsometricStack();
    initPouringFlasks();
    initTeamCharacterSelect();
    initStaggeredReveals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

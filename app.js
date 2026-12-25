/* ==========================================================================
   cinemetrics — Vanilla JavaScript Dashboard & Data Engine
   Standalone, zero-build script compatible with GitHub + Vercel static deploy.
   ========================================================================== */

(function (globalScope) {
  'use strict';

  const MONTH_LABELS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];

  const RATING_COLORS = {
    'PG-13': '#F8FAFC',
    R: '#DC2626',
    PG: '#7F1D1D',
  };

  const HERO_YEARS = [2026, 2025, 2024];

  const POSTER_THEMES = ['poster-theme-gold', 'poster-theme-crimson', 'poster-theme-silver'];

  const HERO_POSTERS = {
    // 2026 Top 3 official theatrical posters
    "Descendants: Wicked Wonderland": "./assets/wicked_wonderland.jpg",
    "Avatar Aang: The Last Airbender": "./assets/avatar_aang.jpg",
    "Spider-Man: Brand New Day": "./assets/spiderman.jpg",
    // 2025 Top 3 official theatrical posters
    "Jurassic World Rebirth": "./assets/jurassic.jpg",
    "Avatar: Fire and Ash": "./assets/avatar_fire.jpg",
    "Wicked: For Good": "./assets/wicked_for_good.jpg",
    // 2024 Top 3 official theatrical posters
    "Deadpool & Wolverine": "./assets/deadpool.jpg",
    "Mufasa: The Lion King": "./assets/mufasa.jpg",
    "Despicable Me 4": "./assets/despicable4.jpg",
  };

  /* ------------------------------------------------------------------------
     Pure Data & Formatting Functions (decoupled & unit-testable)
     ------------------------------------------------------------------------ */

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCompactUsd(amount, decimals) {
    const num = Number(amount) || 0;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);

    if (abs >= 1e9) {
      const d = typeof decimals === 'number' ? decimals : 2;
      return `${sign}$${(abs / 1e9).toFixed(d)}B`;
    }
    if (abs >= 1e6) {
      const d = typeof decimals === 'number' ? decimals : 1;
      return `${sign}$${(abs / 1e6).toFixed(d)}M`;
    }
    if (abs >= 1e3) {
      return `${sign}$${(abs / 1e3).toFixed(0)}K`;
    }
    return `${sign}$${abs.toFixed(0)}`;
  }

  function formatAxisUsd(amount) {
    const num = Number(amount) || 0;
    if (num === 0) return '$0';
    if (num >= 1e9) {
      const val = num / 1e9;
      return `$${Number.isInteger(val) ? val : val.toFixed(1)}B`;
    }
    if (num >= 1e6) {
      return `$${Math.round(num / 1e6)}M`;
    }
    return `$${Math.round(num)}`;
  }

  function formatNumber(value) {
    return new Intl.NumberFormat('id-ID').format(Math.round(Number(value) || 0));
  }

  function formatPercent(value, decimals = 1) {
    const num = Number(value) || 0;
    return `${num.toFixed(decimals)}%`;
  }

  function formatRating(value, decimals = 1) {
    const num = Number(value) || 0;
    return num.toFixed(decimals);
  }

  function filterMovies(movies, filters) {
    if (!Array.isArray(movies)) return [];
    const year = filters?.year && filters.year !== 'all' ? Number(filters.year) : null;
    const genre = filters?.genre && filters.genre !== 'all' ? String(filters.genre) : null;
    const rating = filters?.rating && filters.rating !== 'all' ? String(filters.rating) : null;

    return movies.filter((movie) => {
      if (year !== null && Number(movie.release_year) !== year) {
        return false;
      }
      if (genre !== null) {
        const movieGenres = Array.isArray(movie.genres) ? movie.genres : [];
        if (!movieGenres.includes(genre)) {
          return false;
        }
      }
      if (rating !== null && String(movie.content_rating) !== rating) {
        return false;
      }
      return true;
    });
  }

  function computeKpis(movies) {
    if (!Array.isArray(movies) || movies.length === 0) {
      return {
        totalMovies: 0,
        totalBoxOfficeUsd: 0,
        totalBudgetUsd: 0,
        totalProfitUsd: 0,
        avgRating: 0,
        avgRoiPct: 0,
      };
    }

    let totalBoxOfficeUsd = 0;
    let totalBudgetUsd = 0;
    let totalProfitUsd = 0;
    let ratingSum = 0;
    let roiSum = 0;

    for (const movie of movies) {
      const box = Number(movie.box_office_usd) || 0;
      const budget = Number(movie.budget_usd) || 0;
      const profit =
        movie.profit_usd !== undefined && movie.profit_usd !== null
          ? Number(movie.profit_usd)
          : box - budget;

      totalBoxOfficeUsd += box;
      totalBudgetUsd += budget;
      totalProfitUsd += profit;
      ratingSum += Number(movie.rating) || 0;
      roiSum += Number(movie.roi_pct) || 0;
    }

    const count = movies.length;
    return {
      totalMovies: count,
      totalBoxOfficeUsd,
      totalBudgetUsd,
      totalProfitUsd,
      avgRating: ratingSum / count,
      avgRoiPct: roiSum / count,
    };
  }

  function aggregateByGenre(movies, limit = 10) {
    if (!Array.isArray(movies) || movies.length === 0) return [];
    const map = new Map();

    for (const movie of movies) {
      const genres = Array.isArray(movie.genres) && movie.genres.length > 0
        ? movie.genres
        : [movie.primary_genre || 'Lainnya'];
      const box = Number(movie.box_office_usd) || 0;
      const budget = Number(movie.budget_usd) || 0;

      for (const rawGenre of genres) {
        const genre = String(rawGenre).trim();
        if (!genre) continue;
        if (!map.has(genre)) {
          map.set(genre, {
            genre,
            boxOfficeUsd: 0,
            budgetUsd: 0,
            profitUsd: 0,
            count: 0,
          });
        }
        const entry = map.get(genre);
        entry.boxOfficeUsd += box;
        entry.budgetUsd += budget;
        entry.profitUsd += box - budget;
        entry.count += 1;
      }
    }

    return Array.from(map.values())
      .sort((a, b) => b.boxOfficeUsd - a.boxOfficeUsd || a.genre.localeCompare(b.genre))
      .slice(0, limit);
  }

  function aggregateByMonth(movies) {
    const buckets = MONTH_LABELS.map((label, idx) => ({
      monthNum: idx + 1,
      label,
      boxOfficeUsd: 0,
      budgetUsd: 0,
      movieCount: 0,
    }));

    if (!Array.isArray(movies)) return buckets;

    for (const movie of movies) {
      const mNum = Number(movie.month_num);
      if (mNum >= 1 && mNum <= 12) {
        const bucket = buckets[mNum - 1];
        bucket.boxOfficeUsd += Number(movie.box_office_usd) || 0;
        bucket.budgetUsd += Number(movie.budget_usd) || 0;
        bucket.movieCount += 1;
      }
    }

    return buckets;
  }

  function aggregateByContentRating(movies, ratingOrder = ['PG-13', 'R', 'PG']) {
    const counts = new Map();
    for (const rating of ratingOrder) {
      counts.set(rating, 0);
    }

    const total = Array.isArray(movies) ? movies.length : 0;
    if (total > 0) {
      for (const movie of movies) {
        const key = String(movie.content_rating || 'Lainnya');
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }

    return Array.from(counts.entries()).map(([rating, count], idx) => ({
      rating,
      count,
      pct: total > 0 ? (count / total) * 100 : 0,
      color: RATING_COLORS[rating] || ['#F8FAFC', '#DC2626', '#7F1D1D'][idx % 3],
    }));
  }

  function getTopMovies(movies, limit = 10) {
    if (!Array.isArray(movies) || movies.length === 0) return [];
    return movies
      .slice()
      .sort(
        (a, b) =>
          (Number(b.box_office_usd) || 0) - (Number(a.box_office_usd) || 0) ||
          (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
          String(a.title || '').localeCompare(String(b.title || ''))
      )
      .slice(0, limit);
  }

  function getTopMoviesByYear(movies, years = HERO_YEARS, limit = 3) {
    if (!Array.isArray(movies) || movies.length === 0) return [];
    return years
      .map((year) => {
        const yearly = movies.filter((m) => Number(m.release_year) === Number(year));
        return {
          year: Number(year),
          movies: getTopMovies(yearly, limit),
        };
      })
      .filter((group) => group.movies.length > 0);
  }

  function rotateOrder(items, activeIndex) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const len = items.length;
    const start = ((activeIndex % len) + len) % len;
    const result = [];
    for (let i = 0; i < len; i += 1) {
      const originalIndex = (start + i) % len;
      result.push({
        item: items[originalIndex],
        rank: originalIndex + 1,
        originalIndex,
        isActive: i === 0,
      });
    }
    return result;
  }

  const CinemetricsCore = {
    MONTH_LABELS,
    RATING_COLORS,
    HERO_YEARS,
    escapeHtml,
    formatCompactUsd,
    formatAxisUsd,
    formatNumber,
    formatPercent,
    formatRating,
    filterMovies,
    computeKpis,
    aggregateByGenre,
    aggregateByMonth,
    aggregateByContentRating,
    getTopMovies,
    getTopMoviesByYear,
    rotateOrder,
  };

  // Expose for unit tests (Node / browser global)
  globalScope.CinemetricsCore = CinemetricsCore;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CinemetricsCore;
  }

  /* ------------------------------------------------------------------------
     Browser Dashboard Controller
     ------------------------------------------------------------------------ */
  if (typeof document === 'undefined') {
    return;
  }

  const DATA_URL = './movies_2024_2026_clean.json';

  const state = {
    metadata: null,
    allMovies: [],
    heroYearGroups: [],
    heroYearIndex: 0,
    heroActiveCardIndex: 0,
    filters: {
      year: 'all',
      genre: 'all',
      rating: 'all',
    },
    charts: {
      genreBar: null,
      monthlyTrend: null,
      ratingPie: null,
    },
  };

  const dom = {};

  function cacheDom() {
    dom.navbar = document.getElementById('navbar');
    dom.navToggle = document.getElementById('navToggle');
    dom.navLinks = document.getElementById('navLinks');
    dom.navLinkItems = Array.from(document.querySelectorAll('.nav-link'));

    dom.heroDescription = document.getElementById('heroDescription');
    dom.heroCarousel = document.getElementById('heroCarousel');
    dom.carouselStatus = document.getElementById('carouselStatus');
    dom.carouselRightHint = document.getElementById('carouselRightHint');

    dom.yearFilter = document.getElementById('yearFilter');
    dom.genreFilter = document.getElementById('genreFilter');
    dom.ratingFilter = document.getElementById('ratingFilter');
    dom.resetFiltersBtn = document.getElementById('resetFiltersBtn');
    dom.emptyResetBtn = document.getElementById('emptyResetBtn');
    dom.yearChipWrap = document.getElementById('yearChipWrap');
    dom.genreChipWrap = document.getElementById('genreChipWrap');
    dom.ratingChipWrap = document.getElementById('ratingChipWrap');
    dom.yearChipText = document.getElementById('yearChipText');
    dom.genreChipText = document.getElementById('genreChipText');
    dom.ratingChipText = document.getElementById('ratingChipText');
    dom.filterTriggers = Array.from(document.querySelectorAll('.filter-chip-trigger'));

    dom.errorBanner = document.getElementById('errorBanner');
    dom.errorMessage = document.getElementById('errorMessage');

    dom.kpiTotalMovies = document.getElementById('kpiTotalMovies');
    dom.kpiTotalMoviesSub = document.getElementById('kpiTotalMoviesSub');
    dom.kpiTotalBoxOffice = document.getElementById('kpiTotalBoxOffice');
    dom.kpiTotalBoxOfficeSub = document.getElementById('kpiTotalBoxOfficeSub');
    dom.kpiAvgRatingNum = document.getElementById('kpiAvgRatingNum');
    dom.kpiAvgRatingSub = document.getElementById('kpiAvgRatingSub');
    dom.kpiAvgRoi = document.getElementById('kpiAvgRoi');
    dom.kpiAvgRoiSub = document.getElementById('kpiAvgRoiSub');

    dom.emptyState = document.getElementById('emptyState');
    dom.emptyCopy = document.getElementById('emptyCopy');
    dom.chartsWrapper = document.getElementById('chartsWrapper');
    dom.topMoviesSection = document.getElementById('top-movies');

    dom.genreBarCanvas = document.getElementById('genreBarChart');
    dom.monthlyTrendCanvas = document.getElementById('monthlyTrendChart');
    dom.ratingPieCanvas = document.getElementById('ratingPieChart');
    dom.pieBreakdown = document.getElementById('pieBreakdown');

    dom.topMoviesBody = document.getElementById('topMoviesBody');
    dom.topMoviesSubtitle = document.getElementById('topMoviesSubtitle');
    dom.tableMeta = document.getElementById('tableMeta');
    dom.footerSource = document.getElementById('footerSource');
  }

  /* Navigation & Scroll Effects */
  function setupNavigation() {
    const sectionIds = ['overview', 'charts', 'trends', 'top-movies'];
    let lockedActiveId = null;
    let lockTimer = null;

    const setActiveNav = (activeId) => {
      dom.navLinkItems.forEach((link) => {
        const isMatch = Boolean(activeId) && link.getAttribute('href') === `#${activeId}`;
        link.classList.toggle('is-active', isMatch);
        if (isMatch) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    };

    const getScrollSpyActiveId = () => {
      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const viewportHeight = window.innerHeight;

      // Clear active pill near very top hero unless user explicitly locked one
      const overviewEl = document.getElementById('overview');
      if (overviewEl && scrollY + viewportHeight * 0.25 < overviewEl.offsetTop) {
        return null;
      }

      // Snap to last visible section at very bottom of page
      if (scrollY + viewportHeight >= docHeight - 24) {
        return 'top-movies';
      }

      // Use deterministic reading line just beneath the sticky navbar + control bar
      const navHeight = dom.navbar ? dom.navbar.getBoundingClientRect().height : 76;
      const controlBar = document.getElementById('controlBar');
      const controlPos = controlBar ? window.getComputedStyle(controlBar).position : '';
      const controlOffset =
        controlBar && controlPos === 'sticky' ? controlBar.getBoundingClientRect().height : 0;
      const probeY = scrollY + navHeight + controlOffset + 96;

      let currentId = sectionIds[0];
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el || el.classList.contains('is-hidden')) continue;
        // Skip wrapper check if section is collapsed
        const top = el.getBoundingClientRect().top + scrollY;
        if (top <= probeY) {
          currentId = id;
        }
      }
      return currentId;
    };

    const updateNavbarState = () => {
      if (dom.navbar) {
        dom.navbar.classList.toggle('is-scrolled', window.scrollY > 36);
      }
      if (!lockedActiveId) {
        setActiveNav(getScrollSpyActiveId());
      }
    };

    window.addEventListener('scroll', updateNavbarState, { passive: true });
    window.addEventListener('resize', updateNavbarState, { passive: true });

    if (dom.navToggle && dom.navLinks) {
      dom.navToggle.addEventListener('click', () => {
        const isOpen = dom.navLinks.classList.toggle('is-open');
        dom.navToggle.setAttribute('aria-expanded', String(isOpen));
        dom.navToggle.setAttribute(
          'aria-label',
          isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'
        );
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && dom.navLinks.classList.contains('is-open')) {
          dom.navLinks.classList.remove('is-open');
          dom.navToggle.setAttribute('aria-expanded', 'false');
          dom.navToggle.setAttribute('aria-label', 'Buka menu navigasi');
          dom.navToggle.focus();
        }
      });
    }

    // Lock active state immediately on click so smooth scroll lands on the exact button clicked
    dom.navLinkItems.forEach((link) => {
      link.addEventListener('click', () => {
        const href = link.getAttribute('href') || '';
        const targetId = href.startsWith('#') ? href.slice(1) : null;
        if (targetId) {
          lockedActiveId = targetId;
          setActiveNav(targetId);
          window.clearTimeout(lockTimer);
          lockTimer = window.setTimeout(() => {
            lockedActiveId = null;
          }, 950);
        }

        if (dom.navLinks && dom.navToggle) {
          dom.navLinks.classList.remove('is-open');
          dom.navToggle.setAttribute('aria-expanded', 'false');
          dom.navToggle.setAttribute('aria-label', 'Buka menu navigasi');
        }
      });
    });

    // Clear lock on manual wheel/touch scroll so spy stays responsive
    const releaseLockOnManualScroll = () => {
      if (lockedActiveId) {
        lockedActiveId = null;
        window.clearTimeout(lockTimer);
      }
    };
    window.addEventListener('wheel', releaseLockOnManualScroll, { passive: true });
    window.addEventListener('touchmove', releaseLockOnManualScroll, { passive: true });

    updateNavbarState();
  }

  /* Hero Carousel (Horizontal Scroll Track: 2026 -> 2025 -> 2024) */
  function renderHeroCarousel() {
    if (!dom.heroCarousel) return;
    const groups = state.heroYearGroups || [];
    if (groups.length === 0) {
      dom.heroCarousel.innerHTML = '';
      return;
    }

    // Flatten all year groups (2026 Top 3, 2025 Top 3, 2024 Top 3) into one horizontal scroll strip
    const flatMovies = [];
    groups.forEach((group) => {
      (group.movies || []).forEach((movie, idx) => {
        flatMovies.push({
          item: movie,
          rank: idx + 1,
          year: group.year,
        });
      });
    });

    if (dom.carouselStatus) {
      dom.carouselStatus.textContent = 'Top 3 Film Terlaris';
    }

    dom.heroCarousel.innerHTML = flatMovies
      .map(({ item, rank }, globalIdx) => {
        const isActive = globalIdx === state.heroActiveCardIndex;
        const themeClass = POSTER_THEMES[(rank - 1) % POSTER_THEMES.length];
        const title = escapeHtml(item.title);
        const year = escapeHtml(item.release_year);
        const genre = escapeHtml(item.primary_genre || (item.genres && item.genres[0]) || 'Film');
        const boxOffice = formatCompactUsd(item.box_office_usd, 1);
        const rating = formatRating(item.rating, 1);

        const posterSrc = HERO_POSTERS[item.title] || '';
        const posterImg = posterSrc
          ? `<img class="card-poster-img" src="${escapeHtml(posterSrc)}" alt="Poster resmi ${title}" referrerpolicy="no-referrer" loading="eager" />`
          : '';

        return `
          <button
            type="button"
            class="hero-movie-card ${themeClass} ${posterSrc ? 'has-poster' : ''} ${rank === 1 ? 'is-rank-one' : ''} ${isActive ? 'is-active' : ''}"
            data-card-index="${globalIdx}"
            data-year="${year}"
            aria-pressed="${isActive ? 'true' : 'false'}"
            aria-label="Sorot film #${rank} Box Office tahun ${year}: ${title}, ${boxOffice}, rating ${rating}"
          >
            ${posterImg}
            <div class="card-top">
              <p class="card-rank-label">#${rank} Box Office</p>
            </div>
            <div class="card-bottom">
              <h2 class="card-title">${title}</h2>
              <p class="card-meta">
                <span>${year}</span>
                <span aria-hidden="true">·</span>
                <span>${genre}</span>
              </p>
              <div class="card-metrics">
                <span class="card-box-office">${boxOffice}</span>
                <span class="card-rating">★ ${rating}</span>
              </div>
            </div>
          </button>
        `;
      })
      .join('');

    const cards = Array.from(dom.heroCarousel.querySelectorAll('.hero-movie-card'));
    cards.forEach((card) => {
      card.addEventListener('click', () => {
        if (dom.heroCarousel.dataset.justDragged === 'true') return;
        const idx = Number(card.getAttribute('data-card-index'));
        if (Number.isNaN(idx)) return;
        state.heroActiveCardIndex = idx;
        cards.forEach((c, cIdx) => {
          const active = cIdx === idx;
          c.classList.toggle('is-active', active);
          c.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      });
    });

    if (typeof state.syncCarouselHint === 'function') {
      state.syncCarouselHint();
    }
  }

  function setupCarouselControls() {
    const track = dom.heroCarousel;
    const rightHint = dom.carouselRightHint;
    if (!track) return;

    let momentumRaf = null;
    let glideRaf = null;

    const stopMotion = () => {
      if (momentumRaf !== null) {
        window.cancelAnimationFrame(momentumRaf);
        momentumRaf = null;
      }
      if (glideRaf !== null) {
        window.cancelAnimationFrame(glideRaf);
        glideRaf = null;
      }
    };

    const syncEdgeHint = () => {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const atEnd = maxScroll > 0 && track.scrollLeft >= maxScroll - 10;
      track.classList.toggle('is-at-end', atEnd);
      if (rightHint) {
        rightHint.classList.toggle('is-hidden-end', maxScroll <= 2 || atEnd);
      }
    };

    state.syncCarouselHint = syncEdgeHint;

    const smoothGlideTo = (targetLeft) => {
      stopMotion();
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const clamped = Math.max(0, Math.min(maxScroll, targetLeft));
      const startLeft = track.scrollLeft;
      const distance = clamped - startLeft;
      if (Math.abs(distance) < 1) return;

      const duration = 560;
      const startTime = performance.now();
      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

      const step = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        track.scrollLeft = startLeft + distance * easeOutCubic(t);
        syncEdgeHint();
        if (t < 1) {
          glideRaf = window.requestAnimationFrame(step);
        } else {
          glideRaf = null;
        }
      };
      glideRaf = window.requestAnimationFrame(step);
    };

    track.addEventListener('scroll', syncEdgeHint, { passive: true });
    window.addEventListener('resize', syncEdgeHint, { passive: true });

    if (rightHint) {
      rightHint.addEventListener('click', () => {
        smoothGlideTo(track.scrollLeft + track.clientWidth * 0.68);
      });
    }

    // Gentle keyboard glide
    track.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        smoothGlideTo(track.scrollLeft + track.clientWidth * 0.65);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        smoothGlideTo(track.scrollLeft - track.clientWidth * 0.65);
      }
    });

    // Fluid Shift+Wheel / trackpad horizontal momentum assist
    track.addEventListener(
      'wheel',
      (event) => {
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
          stopMotion();
          return;
        }
        if (event.shiftKey && Math.abs(event.deltaY) > 0) {
          event.preventDefault();
          smoothGlideTo(track.scrollLeft + event.deltaY * 1.4);
        }
      },
      { passive: false }
    );

    // Silky mouse-drag horizontal scroll with inertia momentum decay
    let isDragging = false;
    let didMove = false;
    let startX = 0;
    let startScroll = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0;

    track.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      stopMotion();
      isDragging = true;
      didMove = false;
      track.dataset.justDragged = 'false';
      startX = e.pageX;
      startScroll = track.scrollLeft;
      lastX = e.pageX;
      lastTime = performance.now();
      velocity = 0;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.pageX - startX;
      if (Math.abs(dx) > 5) {
        didMove = true;
        track.classList.add('is-dragging');
      }
      if (!didMove) return;

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const instantVelocity = (lastX - e.pageX) / dt;
      velocity = velocity * 0.4 + instantVelocity * 0.6;
      lastX = e.pageX;
      lastTime = now;

      track.scrollLeft = startScroll - dx;
      syncEdgeHint();
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      track.classList.remove('is-dragging');

      if (didMove) {
        track.dataset.justDragged = 'true';
        window.setTimeout(() => {
          track.dataset.justDragged = 'false';
        }, 60);

        // Apply smooth inertial glide after release
        let v = Math.max(-2.6, Math.min(2.6, velocity));
        let prevTime = performance.now();
        const coast = (now) => {
          const dt = Math.min(32, now - prevTime);
          prevTime = now;
          if (Math.abs(v) < 0.03) {
            momentumRaf = null;
            return;
          }
          const next = track.scrollLeft + v * dt;
          const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
          track.scrollLeft = Math.max(0, Math.min(maxScroll, next));
          syncEdgeHint();
          if (track.scrollLeft <= 0 || track.scrollLeft >= maxScroll) {
            momentumRaf = null;
            return;
          }
          v *= Math.pow(0.93, dt / 16);
          momentumRaf = window.requestAnimationFrame(coast);
        };
        if (Math.abs(v) > 0.08) {
          momentumRaf = window.requestAnimationFrame(coast);
        }
      }
    });

    syncEdgeHint();
  }

  /* Filter Controls */
  function populateFilterOptions() {
    const meta = state.metadata || {};
    const years = Array.isArray(meta.years) ? meta.years : [];
    const genres = Array.isArray(meta.genres) ? meta.genres : [];
    const ratings = Array.isArray(meta.content_ratings) ? meta.content_ratings : [];

    dom.yearFilter.innerHTML =
      '<option value="all">Semua Tahun</option>' +
      years.map((y) => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join('');

    dom.genreFilter.innerHTML =
      '<option value="all">Semua Genre</option>' +
      genres.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');

    dom.ratingFilter.innerHTML =
      '<option value="all">Semua Rating</option>' +
      ratings.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
  }

  function hasActiveFilter() {
    return (
      state.filters.year !== 'all' ||
      state.filters.genre !== 'all' ||
      state.filters.rating !== 'all'
    );
  }

  function describeActiveFilters() {
    const parts = [];
    if (state.filters.year !== 'all') parts.push(`Tahun ${state.filters.year}`);
    if (state.filters.genre !== 'all') parts.push(state.filters.genre);
    if (state.filters.rating !== 'all') parts.push(`Rating ${state.filters.rating}`);
    return parts.length > 0 ? parts.join(' · ') : 'Semua rilisan 2024–2026';
  }

  function resetAllFilters() {
    state.filters = { year: 'all', genre: 'all', rating: 'all' };
    dom.yearFilter.value = 'all';
    dom.genreFilter.value = 'all';
    dom.ratingFilter.value = 'all';
    updateDashboard();
  }

  function setupCustomDropdowns() {
    const triggers = dom.filterTriggers || [];
    if (triggers.length === 0) return;

    let menuEl = document.getElementById('customDropdownMenu');
    if (!menuEl) {
      menuEl = document.createElement('div');
      menuEl.id = 'customDropdownMenu';
      menuEl.className = 'custom-dd-menu';
      menuEl.setAttribute('role', 'listbox');
      menuEl.hidden = true;
      document.body.appendChild(menuEl);
    }

    let activeTrigger = null;
    let activeSelect = null;

    const closeMenu = (restoreFocus = false) => {
      if (!menuEl || menuEl.hidden) return;
      menuEl.hidden = true;
      menuEl.classList.remove('is-open');
      if (activeTrigger) {
        activeTrigger.setAttribute('aria-expanded', 'false');
        activeTrigger.closest('.filter-chip-wrap')?.classList.remove('is-open');
        if (restoreFocus) activeTrigger.focus();
      }
      activeTrigger = null;
      activeSelect = null;
    };

    const positionMenu = (trigger) => {
      if (!trigger || menuEl.hidden) return;
      const rect = trigger.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobile = vw <= 640;
      const minW = Math.max(rect.width, isMobile ? 148 : 190);
      menuEl.style.minWidth = `${minW}px`;
      menuEl.style.maxWidth = `${Math.min(270, vw - 24)}px`;

      const menuW = menuEl.offsetWidth || minW;
      const menuH = Math.min(menuEl.scrollHeight + 12, isMobile ? 228 : 280);
      let left = rect.left;
      if (left + menuW > vw - 12) left = vw - 12 - menuW;
      if (left < 12) left = 12;

      let top = rect.bottom + 8;
      if (top + menuH > vh - 12 && rect.top - menuH - 8 >= 12) {
        top = rect.top - menuH - 8;
      }
      menuEl.style.left = `${Math.round(left)}px`;
      menuEl.style.top = `${Math.round(top)}px`;
    };

    const openMenu = (trigger) => {
      const selectId = trigger.getAttribute('data-select-id');
      const select = selectId ? document.getElementById(selectId) : null;
      if (!select) return;

      if (activeTrigger === trigger && !menuEl.hidden) {
        closeMenu();
        return;
      }

      if (activeTrigger) {
        activeTrigger.setAttribute('aria-expanded', 'false');
        activeTrigger.closest('.filter-chip-wrap')?.classList.remove('is-open');
      }

      activeTrigger = trigger;
      activeSelect = select;

      const options = Array.from(select.options);
      menuEl.innerHTML = options
        .map((opt) => {
          const isSelected = opt.value === select.value;
          const val = escapeHtml(opt.value);
          const text = escapeHtml(opt.text);
          return `<button type="button" class="custom-dd-option ${isSelected ? 'is-selected' : ''}" role="option" aria-selected="${isSelected ? 'true' : 'false'}" data-value="${val}"><span>${text}</span></button>`;
        })
        .join('');

      menuEl.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      trigger.closest('.filter-chip-wrap')?.classList.add('is-open');
      positionMenu(trigger);
      requestAnimationFrame(() => menuEl.classList.add('is-open'));

      const selectedBtn = menuEl.querySelector('.custom-dd-option.is-selected');
      if (selectedBtn && typeof selectedBtn.scrollIntoView === 'function') {
        selectedBtn.scrollIntoView({ block: 'nearest' });
      }
    };

    menuEl.addEventListener('click', (e) => {
      const optionBtn = e.target.closest('.custom-dd-option');
      if (!optionBtn || !activeSelect) return;
      const val = optionBtn.getAttribute('data-value');
      if (val !== null) {
        activeSelect.value = val;
        activeSelect.dispatchEvent(new Event('change'));
      }
      closeMenu(true);
    });

    menuEl.addEventListener('keydown', (e) => {
      const items = Array.from(menuEl.querySelectorAll('.custom-dd-option'));
      if (items.length === 0) return;
      const currentIdx = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = items[(currentIdx + 1) % items.length];
        next.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = items[(currentIdx - 1 + items.length) % items.length];
        prev.focus();
      }
    });

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu(trigger);
      });
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openMenu(trigger);
          const first = menuEl.querySelector('.custom-dd-option.is-selected') || menuEl.querySelector('.custom-dd-option');
          if (first) first.focus();
        } else if (e.key === 'Escape') {
          closeMenu();
        }
      });
    });

    document.addEventListener('click', (e) => {
      if (menuEl.hidden) return;
      if (!menuEl.contains(e.target) && !e.target.closest('.filter-chip-trigger')) {
        closeMenu();
      }
    });

    window.addEventListener('resize', () => closeMenu());
    window.addEventListener('scroll', () => closeMenu(), { passive: true });
    document.querySelector('.filters-group')?.addEventListener('scroll', () => closeMenu(), { passive: true });
  }

  function setupFilterControls() {
    dom.yearFilter.addEventListener('change', (e) => {
      state.filters.year = e.target.value;
      updateDashboard();
    });
    dom.genreFilter.addEventListener('change', (e) => {
      state.filters.genre = e.target.value;
      updateDashboard();
    });
    dom.ratingFilter.addEventListener('change', (e) => {
      state.filters.rating = e.target.value;
      updateDashboard();
    });
    dom.resetFiltersBtn.addEventListener('click', resetAllFilters);
    dom.emptyResetBtn.addEventListener('click', resetAllFilters);
    setupCustomDropdowns();
  }

  /* KPI Rendering */
  function renderKpis(filteredMovies) {
    const kpis = computeKpis(filteredMovies);
    const totalDataset = state.allMovies.length;
    const isFiltered = hasActiveFilter();

    dom.kpiTotalMovies.textContent = formatNumber(kpis.totalMovies);
    dom.kpiTotalMoviesSub.textContent = isFiltered
      ? `dari ${formatNumber(totalDataset)} film AS`
      : 'Rilis AS unik 2024–2026';

    dom.kpiTotalBoxOffice.textContent = formatCompactUsd(kpis.totalBoxOfficeUsd);
    dom.kpiTotalBoxOfficeSub.textContent =
      kpis.totalMovies > 0
        ? `USD · Profit ${formatCompactUsd(kpis.totalProfitUsd)}`
        : 'USD (tidak ada data)';

    dom.kpiAvgRatingNum.textContent =
      kpis.totalMovies > 0 ? formatRating(kpis.avgRating, 2) : '0.00';
    dom.kpiAvgRatingSub.textContent =
      kpis.totalMovies > 0 ? `Dari ${formatNumber(kpis.totalMovies)} film terfilter` : 'Belum ada sampel';

    dom.kpiAvgRoi.textContent =
      kpis.totalMovies > 0 ? formatPercent(kpis.avgRoiPct, 1) : '0.0%';
    dom.kpiAvgRoiSub.textContent =
      kpis.totalMovies > 0
        ? `Budget total ${formatCompactUsd(kpis.totalBudgetUsd)}`
        : 'Return on Investment rata-rata';

    dom.resetFiltersBtn.disabled = !isFiltered;
  }

  /* Chart.js Helpers */
  function configureChartDefaults() {
    if (typeof window.Chart === 'undefined') return false;
    window.Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
    window.Chart.defaults.color = 'rgba(255, 255, 255, 0.78)';
    window.Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.14)';
    return true;
  }

  function showChartLibraryFallback() {
    const wraps = document.querySelectorAll('.chart-canvas-wrap');
    wraps.forEach((wrap) => {
      wrap.innerHTML =
        '<p class="chart-subtitle" style="padding:24px 0;text-align:center;">Visualisasi grafik membutuhkan koneksi CDN Chart.js. Data ringkasan dan tabel Top 10 tetap dapat digunakan.</p>';
    });
  }

  function buildGoldAreaGradient(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
    gradient.addColorStop(0.65, 'rgba(255, 255, 255, 0.09)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0.01)');
    return gradient;
  }

  function commonTooltipStyle() {
    return {
      backgroundColor: 'rgba(20, 23, 31, 0.90)',
      titleColor: '#FFFFFF',
      bodyColor: '#E2E8F0',
      borderColor: 'rgba(255, 255, 255, 0.24)',
      borderWidth: 1,
      padding: 13,
      cornerRadius: 12,
      displayColors: true,
      titleFont: { family: "'Montserrat', sans-serif", weight: '700', size: 13 },
      bodyFont: { family: "'Plus Jakarta Sans', sans-serif", size: 12 },
    };
  }

  function renderGenreBarChart(filteredMovies) {
    if (!dom.genreBarCanvas || typeof window.Chart === 'undefined') return;
    const rows = aggregateByGenre(filteredMovies, 10);
    const labels = rows.map((r) => r.genre);
    const boxValues = rows.map((r) => r.boxOfficeUsd);
    const budgetValues = rows.map((r) => r.budgetUsd);

    if (state.charts.genreBar) {
      const chart = state.charts.genreBar;
      chart.$genreRows = rows;
      chart.data.labels = labels;
      chart.data.datasets[0].data = boxValues;
      chart.data.datasets[1].data = budgetValues;
      chart.update();
      return;
    }

    const chart = new window.Chart(dom.genreBarCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Total Box Office',
            data: boxValues,
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
            hoverBackgroundColor: '#FFFFFF',
            borderRadius: { topLeft: 6, topRight: 6 },
            borderSkipped: 'bottom',
            maxBarThickness: 32,
          },
          {
            label: 'Total Budget',
            data: budgetValues,
            backgroundColor: '#DC2626',
            hoverBackgroundColor: '#EF4444',
            borderColor: 'rgba(255, 255, 255, 0.24)',
            borderWidth: 1,
            borderRadius: { topLeft: 6, topRight: 6 },
            borderSkipped: 'bottom',
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltipStyle(),
            callbacks: {
              title(items) {
                if (!items.length) return '';
                const idx = items[0].dataIndex;
                const row = items[0].chart.$genreRows?.[idx];
                return row ? `${row.genre} (${formatNumber(row.count)} film)` : items[0].label;
              },
              label(ctx) {
                return ` ${ctx.dataset.label}: ${formatCompactUsd(ctx.parsed.y)}`;
              },
              afterBody(items) {
                if (!items.length) return '';
                const idx = items[0].dataIndex;
                const row = items[0].chart.$genreRows?.[idx];
                if (!row) return '';
                return `Selisih Profit: ${formatCompactUsd(row.profitUsd)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: 'rgba(255, 255, 255, 0.88)', font: { weight: '600', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.14)' },
            border: { display: false },
            ticks: {
              color: 'rgba(255, 255, 255, 0.78)',
              callback: (value) => formatAxisUsd(value),
            },
          },
        },
      },
    });

    chart.$genreRows = rows;
    state.charts.genreBar = chart;
  }

  function renderMonthlyTrendChart(filteredMovies) {
    if (!dom.monthlyTrendCanvas || typeof window.Chart === 'undefined') return;
    const months = aggregateByMonth(filteredMovies);
    const labels = months.map((m) => m.label);
    const boxValues = months.map((m) => m.boxOfficeUsd);
    const countValues = months.map((m) => m.movieCount);

    if (state.charts.monthlyTrend) {
      const chart = state.charts.monthlyTrend;
      chart.data.labels = labels;
      chart.data.datasets[0].data = boxValues;
      chart.data.datasets[1].data = countValues;
      chart.update();
      return;
    }

    const ctx = dom.monthlyTrendCanvas.getContext('2d');
    const goldFill = buildGoldAreaGradient(ctx);

    state.charts.monthlyTrend = new window.Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Total Box Office',
            data: boxValues,
            yAxisID: 'y',
            borderColor: '#FFFFFF',
            backgroundColor: goldFill,
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: '#FFFFFF',
            pointBorderColor: '#1E2430',
            pointBorderWidth: 1.8,
          },
          {
            label: 'Jumlah Film',
            data: countValues,
            yAxisID: 'y1',
            borderColor: '#EF4444',
            backgroundColor: '#EF4444',
            borderWidth: 2.4,
            borderDash: [6, 5],
            fill: false,
            tension: 0.35,
            pointRadius: 3.4,
            pointHoverRadius: 5.8,
            pointBackgroundColor: '#EF4444',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 1.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              color: 'rgba(255, 255, 255, 0.90)',
              boxWidth: 12,
              boxHeight: 12,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 16,
              font: { size: 12, weight: '600' },
            },
          },
          tooltip: {
            ...commonTooltipStyle(),
            callbacks: {
              label(ctx) {
                if (ctx.datasetIndex === 0) {
                  return ` Box Office: ${formatCompactUsd(ctx.parsed.y)}`;
                }
                return ` Jumlah Film: ${formatNumber(ctx.parsed.y)} judul`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: 'rgba(255, 255, 255, 0.88)', font: { size: 12, weight: '600' } },
          },
          y: {
            type: 'linear',
            position: 'left',
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.14)' },
            border: { display: false },
            ticks: {
              color: '#FFFFFF',
              callback: (value) => formatAxisUsd(value),
            },
          },
          y1: {
            type: 'linear',
            position: 'right',
            beginAtZero: true,
            grid: { drawOnChartArea: false },
            border: { display: false },
            ticks: {
              color: '#FECACA',
              precision: 0,
              callback: (value) => `${value}`,
            },
          },
        },
      },
    });
  }

  function renderRatingPieChart(filteredMovies) {
    const order =
      state.metadata && Array.isArray(state.metadata.content_ratings)
        ? state.metadata.content_ratings
        : ['PG-13', 'R', 'PG'];
    const slices = aggregateByContentRating(filteredMovies, order);

    // Synchronized clean breakdown legend directly below the pie chart
    if (dom.pieBreakdown) {
      dom.pieBreakdown.innerHTML = slices
        .map(
          (slice) => `
          <li class="pie-row">
            <span class="pie-row-label">
              <span class="pie-row-swatch" style="background:${escapeHtml(slice.color)}" aria-hidden="true"></span>
              <span>${escapeHtml(slice.rating)}</span>
            </span>
            <span class="pie-row-values">
              ${formatNumber(slice.count)} film
              <strong>${formatPercent(slice.pct, 1)}</strong>
            </span>
          </li>
        `
        )
        .join('');
    }

    if (!dom.ratingPieCanvas || typeof window.Chart === 'undefined') return;
    const labels = slices.map((s) => s.rating);
    const counts = slices.map((s) => s.count);
    const colors = slices.map((s) => s.color);

    if (state.charts.ratingPie) {
      const chart = state.charts.ratingPie;
      chart.$ratingSlices = slices;
      chart.data.labels = labels;
      chart.data.datasets[0].data = counts;
      chart.data.datasets[0].backgroundColor = colors;
      chart.update();
      return;
    }

    const chart = new window.Chart(dom.ratingPieCanvas.getContext('2d'), {
      type: 'pie',
      data: {
        labels,
        datasets: [
          {
            data: counts,
            backgroundColor: colors,
            borderColor: 'rgba(30, 35, 46, 0.5)',
            borderWidth: 2,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltipStyle(),
            callbacks: {
              label(ctx) {
                const slice = ctx.chart.$ratingSlices?.[ctx.dataIndex];
                const pct = slice ? formatPercent(slice.pct, 1) : '0.0%';
                return ` ${ctx.label}: ${formatNumber(ctx.parsed)} film (${pct})`;
              },
            },
          },
        },
      },
    });

    chart.$ratingSlices = slices;
    state.charts.ratingPie = chart;
  }

  /* Top 10 Table */
  function renderTopMoviesTable(filteredMovies) {
    const top10 = getTopMovies(filteredMovies, 10);

    if (dom.tableMeta) {
      dom.tableMeta.textContent =
        top10.length > 0 ? `Menampilkan ${top10.length} dari ${formatNumber(filteredMovies.length)} film` : '';
    }

    dom.topMoviesBody.innerHTML = top10
      .map((movie, idx) => {
        const rank = idx + 1;
        const title = escapeHtml(movie.title);
        const studio = escapeHtml(movie.production_company || '');
        const year = escapeHtml(movie.release_year);
        const genre = escapeHtml(movie.primary_genre || (movie.genres && movie.genres[0]) || '—');
        const ageRating = escapeHtml(movie.content_rating || '—');
        const score = formatRating(movie.rating, 1);
        const budget = formatCompactUsd(movie.budget_usd, 1);
        const boxOffice = formatCompactUsd(movie.box_office_usd, 1);
        const roiValue = Number(movie.roi_pct) || 0;
        const roi = formatPercent(roiValue, 1);
        const roiClass = roiValue >= 150 ? 'roi-cell is-high' : 'roi-cell';

        return `
          <tr>
            <td class="col-rank">
              <span class="rank-badge">${rank}</span>
            </td>
            <td class="col-title">
              <span class="movie-title-main">${title}</span>
              ${studio ? `<span class="movie-studio-sub">${studio}</span>` : ''}
            </td>
            <td class="col-num cell-year" data-label="Tahun">${year}</td>
            <td class="col-genre cell-genre" data-label="Genre">${genre}</td>
            <td class="col-rating-age cell-rating-age" data-label="Rating">${ageRating}</td>
            <td class="col-num score-cell cell-score" data-label="Skor">★ ${score}</td>
            <td class="col-num cell-budget" data-label="Budget">${budget}</td>
            <td class="col-num box-office-cell cell-box-office" data-label="Box Office">${boxOffice}</td>
            <td class="col-num ${roiClass} cell-roi" data-label="ROI (%)">${roi}</td>
          </tr>
        `;
      })
      .join('');
  }

  function syncFilterChipLabels() {
    const pairs = [
      { select: dom.yearFilter, wrap: dom.yearChipWrap, label: dom.yearChipText },
      { select: dom.genreFilter, wrap: dom.genreChipWrap, label: dom.genreChipText },
      { select: dom.ratingFilter, wrap: dom.ratingChipWrap, label: dom.ratingChipText },
    ];
    pairs.forEach(({ select, wrap, label }) => {
      if (!select || !label) return;
      const selectedOption = select.options[select.selectedIndex];
      label.textContent = selectedOption ? selectedOption.text : '';
      if (wrap) {
        wrap.classList.toggle('has-value', select.value !== 'all');
      }
    });
  }

  /* Main Dashboard Update Cycle */
  function updateDashboard() {
    syncFilterChipLabels();
    const filtered = filterMovies(state.allMovies, state.filters);
    renderKpis(filtered);

    const isEmpty = filtered.length === 0;
    dom.emptyState.classList.toggle('is-hidden', !isEmpty);
    dom.chartsWrapper.classList.toggle('is-hidden', isEmpty);
    dom.topMoviesSection.classList.toggle('is-hidden', isEmpty);

    if (isEmpty) {
      dom.emptyCopy.textContent = `Kombinasi ${describeActiveFilters()} menghasilkan 0 film. Coba ubah salah satu filter atau tekan Reset Filter untuk menampilkan seluruh ${formatNumber(state.allMovies.length)} film.`;
      dom.topMoviesBody.innerHTML = '';
      return;
    }

    renderGenreBarChart(filtered);
    renderMonthlyTrendChart(filtered);
    renderRatingPieChart(filtered);
    renderTopMoviesTable(filtered);
  }

  function hydrateMetadataCopy() {
    const meta = state.metadata || {};
    const kpis = computeKpis(state.allMovies);
    const genreCount = Array.isArray(meta.genres) ? meta.genres.length : 15;

    if (dom.heroDescription) {
      dom.heroDescription.textContent = `Eksplorasi performa ${formatNumber(kpis.totalMovies)} film Amerika Serikat (2024–2026) dengan total pendapatan Box Office ${formatCompactUsd(kpis.totalBoxOfficeUsd)} dan tren industri lintas ${genreCount} genre.`;
    }

    if (dom.footerSource && meta.source) {
      dom.footerSource.textContent = `Sumber data: ${meta.source}`;
    }
  }

  function showLoadError(message) {
    if (dom.errorBanner && dom.errorMessage) {
      dom.errorMessage.textContent = message;
      dom.errorBanner.classList.remove('is-hidden');
    }
  }

  async function init() {
    cacheDom();
    setupNavigation();
    setupCarouselControls();
    setupFilterControls();

    const chartReady = configureChartDefaults();

    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} saat memuat ${DATA_URL}`);
      }
      const dataset = await response.json();
      if (!dataset || !Array.isArray(dataset.movies)) {
        throw new Error('Format JSON dataset tidak valid.');
      }

      state.metadata = dataset.metadata || {};
      state.allMovies = dataset.movies;
      state.heroYearGroups = getTopMoviesByYear(state.allMovies, HERO_YEARS, 3);
      state.heroYearIndex = 0;
      state.heroActiveCardIndex = 0;

      populateFilterOptions();
      hydrateMetadataCopy();
      renderHeroCarousel();

      if (!chartReady) {
        showChartLibraryFallback();
      }

      updateDashboard();
    } catch (error) {
      showLoadError(
        `Tidak dapat memuat dataset lokal (${error instanceof Error ? error.message : 'kesalahan jaringan'}). Pastikan file movies_2024_2026_clean.json tersedia di root folder.`
      );
      dom.chartsWrapper.classList.add('is-hidden');
      dom.topMoviesSection.classList.add('is-hidden');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);

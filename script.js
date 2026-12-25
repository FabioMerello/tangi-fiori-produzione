document.documentElement.classList.add("js");

(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.getElementById("site-header");
  const progressBar = document.getElementById("progress-bar");
  const btnTop = document.getElementById("btn-top");
  const parallaxEls = Array.from(document.querySelectorAll("[data-parallax]"));

  const yearEl = document.getElementById("anno-corrente");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Scroll UI: sticky header, progress bar, back-to-top, parallax
  let ticking = false;
  const onScroll = () => {
    const y = window.scrollY || 0;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    if (header) header.classList.toggle("is-scrolled", y > 28);
    if (progressBar) progressBar.style.transform = `scaleX(${Math.min(1, y / maxScroll)})`;

    if (btnTop) {
      if (y > 460) {
        btnTop.hidden = false;
        requestAnimationFrame(() => btnTop.classList.add("is-visible"));
      } else {
        btnTop.classList.remove("is-visible");
        btnTop.hidden = true;
      }
    }

    if (!prefersReduced.matches && parallaxEls.length) {
      for (const el of parallaxEls) {
        const speed = parseFloat(el.dataset.parallax || "0");
        const shift = Math.max(-60, Math.min(60, y * speed));
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      }
    } else if (prefersReduced.matches) {
      for (const el of parallaxEls) el.style.transform = "";
    }
  };

  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => {
        onScroll();
        ticking = false;
      });
    }
  }, { passive: true });
  onScroll();

  if (btnTop) {
    btnTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReduced.matches ? "auto" : "smooth" });
    });
  }

  // Reveal on scroll with IntersectionObserver
  const revealEls = document.querySelectorAll("[data-reveal]");
  if (revealEls.length) {
    if (prefersReduced.matches || !("IntersectionObserver" in window)) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    } else {
      const observer = new IntersectionObserver((entries, obs) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        }
      }, { threshold: 0.14, rootMargin: "0px 0px -36px 0px" });
      revealEls.forEach((el) => observer.observe(el));
    }
  }

  // Accessible mobile drawer with Esc and focus trap
  const toggleBtn = document.getElementById("menu-toggle");
  const drawer = document.getElementById("mobile-drawer");
  const closeBtn = document.getElementById("drawer-close");
  const backdrop = document.getElementById("drawer-backdrop");
  let lastFocused = null;

  const getFocusable = (root) =>
    Array.from(root.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'));

  const openDrawer = () => {
    if (!drawer || !toggleBtn) return;
    lastFocused = document.activeElement;
    drawer.hidden = false;
    toggleBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      drawer.classList.add("is-open");
      if (closeBtn) closeBtn.focus();
    });
  };

  const closeDrawer = () => {
    if (!drawer || !toggleBtn || drawer.hidden) return;
    drawer.classList.remove("is-open");
    toggleBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    const finish = () => {
      drawer.hidden = true;
      if (lastFocused instanceof HTMLElement) lastFocused.focus();
    };
    if (prefersReduced.matches) finish();
    else setTimeout(finish, 320);
  };

  if (toggleBtn && drawer) {
    toggleBtn.addEventListener("click", () => {
      if (toggleBtn.getAttribute("aria-expanded") === "true") closeDrawer();
      else openDrawer();
    });
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    if (backdrop) backdrop.addEventListener("click", closeDrawer);
    drawer.querySelectorAll("a[href]").forEach((link) => {
      link.addEventListener("click", closeDrawer);
    });

    document.addEventListener("keydown", (e) => {
      if (drawer.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeDrawer();
        return;
      }
      if (e.key === "Tab") {
        const items = getFocusable(drawer);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  // Copy phone button with visual feedback
  const copyBtn = document.getElementById("btn-copia-tel");
  const copyFeedback = document.getElementById("copy-feedback");

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  };

  if (copyBtn) {
    let feedbackTimer;
    copyBtn.addEventListener("click", async () => {
      const value = copyBtn.dataset.phone || "";
      if (!value) return;
      try {
        await copyText(value);
        copyBtn.textContent = "Copiato";
        if (copyFeedback) copyFeedback.textContent = `Numero copiato: ${value}`;
      } catch {
        if (copyFeedback) copyFeedback.textContent = "Copia non disponibile su questo browser.";
      }
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => {
        copyBtn.textContent = "Copia numero";
        if (copyFeedback) copyFeedback.textContent = "";
      }, 2600);
    });
  }

  // Load dati-attivita.json and compute live status (Europe/Rome)
  const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  };

  const getRomeNow = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Rome",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(new Date());
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    const wk = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[map.weekday] ?? new Date().getDay();
    const hour = map.hour === "24" ? 0 : Number(map.hour);
    return { dayIndex: wk, minutes: hour * 60 + Number(map.minute) };
  };

  const evaluateStatus = (orari) => {
    const byCode = new Map(orari.map((d) => [d.codice, d]));
    const { dayIndex, minutes } = getRomeNow();
    const todayKey = dayKeys[dayIndex];
    const today = byCode.get(todayKey);

    if (today && Array.isArray(today.fasce) && today.fasce.length) {
      for (const [start, end] of today.fasce) {
        const s = toMinutes(start);
        const e = toMinutes(end);
        if (minutes >= s && minutes < e) {
          return { state: "open", text: `Aperto ora · Chiude alle ${end}`, short: "Aperto ora", todayKey };
        }
      }
      const nextToday = today.fasce.find(([start]) => toMinutes(start) > minutes);
      if (nextToday) {
        const firstEnd = today.fasce[0]?.[1];
        const isLunchPause = firstEnd && minutes >= toMinutes(firstEnd);
        return {
          state: isLunchPause ? "pause" : "closed",
          text: isLunchPause
            ? `Pausa pranzo · Riapre alle ${nextToday[0]}`
            : `Chiuso ora · Apre oggi alle ${nextToday[0]}`,
          short: isLunchPause ? `Riapre ${nextToday[0]}` : `Apre ${nextToday[0]}`,
          todayKey
        };
      }
    }

    for (let offset = 1; offset <= 7; offset++) {
      const nextDay = byCode.get(dayKeys[(dayIndex + offset) % 7]);
      if (nextDay && Array.isArray(nextDay.fasce) && nextDay.fasce.length) {
        const label = offset === 1 ? "domani" : nextDay.giorno.toLowerCase();
        return {
          state: "closed",
          text: `Chiuso ora · Riapre ${label} alle ${nextDay.fasce[0][0]}`,
          short: "Chiuso ora",
          todayKey
        };
      }
    }

    return { state: "closed", text: "Orari non disponibili", short: "Chiuso", todayKey };
  };

  const applyData = (data) => {
    const telText = data.telefono || "";
    const telHref = data.telefonoHref || "";
    if (telText) {
      const negTel = document.getElementById("negozio-tel");
      const contTel = document.getElementById("contatto-tel");
      if (negTel) negTel.textContent = telText;
      if (contTel) contTel.textContent = telText;
      if (copyBtn) copyBtn.dataset.phone = telText;
    }
    const linkTel = document.getElementById("link-tel");
    if (linkTel && telHref) linkTel.setAttribute("href", `tel:${telHref}`);

    const linkWa = document.getElementById("link-wa");
    if (linkWa && data.whatsapp) linkWa.setAttribute("href", `https://wa.me/${data.whatsapp}`);

    const linkIg = document.getElementById("link-ig");
    const contIg = document.getElementById("contatto-ig");
    if (data.social?.instagram) {
      if (linkIg) linkIg.setAttribute("href", data.social.instagram);
      if (contIg) {
        const handle = data.social.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\/?/i, "").replace(/\/$/, "");
        contIg.textContent = handle ? `@${handle}` : data.social.instagram;
      }
    }

    if (Array.isArray(data.orari) && data.orari.length) {
      const status = evaluateStatus(data.orari);
      const pill = document.getElementById("stato-apertura");
      const pillText = document.getElementById("stato-testo");
      const badge = document.getElementById("orari-badge");
      if (pill) pill.dataset.state = status.state;
      if (pillText) pillText.textContent = status.text;
      if (badge) badge.textContent = status.short;

      const list = document.getElementById("orari-lista");
      if (list) {
        list.textContent = "";
        for (const item of data.orari) {
          const li = document.createElement("li");
          li.dataset.day = item.codice;
          if (item.codice === status.todayKey) li.classList.add("is-today");
          const closed = !item.fasce || !item.fasce.length;
          if (closed) li.classList.add("is-closed");

          const daySpan = document.createElement("span");
          daySpan.textContent = item.codice === status.todayKey ? `${item.giorno} (oggi)` : item.giorno;

          const timeSpan = document.createElement("span");
          timeSpan.textContent = closed ? "Chiuso" : item.fasce.map(([s, e]) => `${s}–${e}`).join(", ");

          li.append(daySpan, timeSpan);
          list.appendChild(li);
        }
      }
    }
  };

  fetch("dati-attivita.json", { cache: "no-cache" })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error("HTTP"))))
    .then(applyData)
    .catch(() => {
      // Fallback HTML già presente e leggibile
    });
})();

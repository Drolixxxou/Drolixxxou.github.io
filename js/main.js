(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const hasGsap = typeof window.gsap !== "undefined";

  /* ---------- Projets et galerie (données dans js/projects.js) ---------- */
  const thumbOf = (p) => p.image || (p.youtube ? `https://i.ytimg.com/vi/${p.youtube}/hqdefault.jpg` : "");

  const list = $(".projects__list");
  (window.PROJECTS || []).forEach((p, i) => {
    if (p.vedette) return;
    const li = document.createElement("li");
    li.className = "project";
    const tag = p.youtube || p.video ? "button" : p.lien ? "a" : "div";
    const el = document.createElement(tag);
    el.className = "project__link";
    el.dataset.index = i;
    if (tag === "a") { el.href = p.lien; el.target = "_blank"; el.rel = "noopener"; }
    if (tag === "button") { el.type = "button"; el.setAttribute("aria-label", `${p.titre}, lire la vidéo`); }
    el.innerHTML = `
      <span class="project__title"></span>
      <span class="project__meta"></span>
      <span class="project__year"></span>`;
    el.querySelector(".project__title").textContent = p.titre;
    el.querySelector(".project__meta").textContent = `${p.type}. ${p.role}`;
    el.querySelector(".project__year").textContent = p.annee;
    li.appendChild(el);
    list.appendChild(li);
  });

  // Étalonnage : les vidéos en haut, les images en dessous, même carte et même légende.
  const media = [...(window.GRADE_VIDEOS || []).filter((g) => g.video), ...(window.GRADES || [])];
  const vTrack = $(".gallery__track--video"), iTrack = $(".gallery__track--image");
  media.forEach((g, i) => {
    const has = Boolean(g.video || g.image);
    const fig = document.createElement("figure");
    fig.className = "shot" + (g.video ? " shot--video" : "");
    const frame = document.createElement(has ? "button" : "div");
    frame.className = "shot__frame" + (has ? "" : " is-empty");
    const credit = g.auteur ? `Pris par ${g.auteur}` : "";
    if (has) { frame.type = "button"; frame.dataset.index = i; frame.setAttribute("aria-label", `Agrandir : ${g.legende}${credit ? `, ${credit.toLowerCase()}` : ""}`); }
    if (g.video) {
      const v = document.createElement("video");
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
      if (g.affiche) v.poster = g.affiche;
      v.src = g.video;
      frame.appendChild(v);
    } else if (g.image) {
      const img = document.createElement("img");
      img.src = g.image; img.alt = g.legende; img.loading = "lazy"; img.draggable = false;
      frame.appendChild(img);
    }
    if (has && credit) {
      const cr = document.createElement("span");
      cr.className = "shot__credit"; cr.textContent = credit; cr.setAttribute("aria-hidden", "true");
      frame.appendChild(cr);
    }
    const cap = document.createElement("figcaption");
    cap.textContent = g.legende;
    fig.append(frame, cap);
    (g.video ? vTrack : iTrack).appendChild(fig);
  });
  if (!vTrack.children.length) vTrack.hidden = true;

  // Les vidéos tournent en boucle seulement quand on les voit (sinon pause, pour la batterie).
  if (!reduce && "IntersectionObserver" in window) {
    const vio = new IntersectionObserver((entries) => entries.forEach(({ target: v, isIntersecting }) => {
      if (isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
    }), { threshold: 0.25 });
    $$(".shot video").forEach((v) => vio.observe(v));
  }

  /* Logo introuvable : on garde l'alignement sans image cassée */
  $$(".tools__list img").forEach((img) => {
    const hide = () => { img.style.visibility = "hidden"; };
    if (img.complete && img.naturalWidth === 0) hide(); else img.addEventListener("error", hide);
  });

  /* ---------- Défilement doux ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
    if (!window.__siteReady) { lenis.stop(); document.addEventListener("site:ready", () => lenis.start(), { once: true }); }
    if (hasGsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  } else if (hasGsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = a.getAttribute("href") === "#top" ? 0 : $(a.getAttribute("href"));
      if (target === null) return;
      e.preventDefault();
      if (lenis) { lenis.scrollTo(target, { offset: -20, duration: 1.4 }); return; }
      const top = target === 0 ? 0 : target.getBoundingClientRect().top + scrollY - 20;
      window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
    });
  });

  /* ---------- Curseur « viseur » : les coins d'un cadre de caméra ----------
     Au repos, un petit cadre suit la souris avec un léger retard.
     Sur un lien, un bouton ou une image, il fait la mise au point dessus et l'entoure. */
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, seen: false };
  const cursor = $(".cursor"), dot = $(".cursor__dot"), box = $(".cursor__box");
  const vf = { x: mouse.x - 20, y: mouse.y - 20, w: 40, h: 40 };
  let lagX = mouse.x, lagY = mouse.y, target = null;

  if (fine) {
    document.documentElement.classList.add("has-cursor");
    addEventListener("pointermove", (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (!mouse.seen) { mouse.seen = true; lagX = mouse.x; lagY = mouse.y; vf.x = mouse.x - 20; vf.y = mouse.y - 20; }
    });
    document.addEventListener("pointerleave", () => cursor.classList.add("is-hidden"));
    document.addEventListener("pointerenter", () => cursor.classList.remove("is-hidden"));

    // Éléments sur lesquels le viseur fait la mise au point (s'ils ne sont pas trop grands)
    const lockSel = "a, button, .magnetic, label";
    const hoverSel = "a, button, .magnetic, .compare, .gallery__track, .leaflet-container, .setup__canvas";
    document.addEventListener("pointerover", (e) => {
      cursor.classList.toggle("is-hover", Boolean(e.target.closest(hoverSel)));
      const el = e.target.closest(lockSel);
      if (el) {
        const r = el.getBoundingClientRect();
        target = r.width < innerWidth * 0.7 && r.height < innerHeight * 0.7 ? el : null;
      } else target = null;
    });

    // Une fenêtre ouverte en grand (photo, vidéo) passe au-dessus de toute la page :
    // le curseur y est déplacé pour rester visible par-dessus.
    const cursorHome = cursor.parentNode;
    function placeCursor() {
      const host = document.querySelector("dialog[open]") || cursorHome;
      if (cursor.parentNode === host) return;
      if (host === cursorHome) cursorHome.prepend(cursor);
      else host.append(cursor);
    }

    (function loop() {
      placeCursor();
      if (target && !target.isConnected) target = null;
      dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
      const k = reduce ? 1 : 0.25;
      lagX += (mouse.x - lagX) * k; lagY += (mouse.y - lagY) * k;
      let tx, ty, tw, th;
      if (target) {
        const r = target.getBoundingClientRect();
        tx = r.left - 8; ty = r.top - 8; tw = r.width + 16; th = r.height + 16;
      } else { tw = th = 40; tx = lagX - 20; ty = lagY - 20; }
      const f = reduce ? 1 : target ? 0.2 : 0.3;
      vf.x += (tx - vf.x) * f; vf.y += (ty - vf.y) * f;
      vf.w += (tw - vf.w) * f; vf.h += (th - vf.h) * f;
      box.style.transform = `translate(${vf.x}px, ${vf.y}px)`;
      box.style.width = `${vf.w}px`; box.style.height = `${vf.h}px`;
      box.classList.toggle("is-lock", Boolean(target));
      requestAnimationFrame(loop);
    })();

    /* Boutons « magnétiques » qui suivent légèrement la souris */
    if (!reduce) {
      $$(".magnetic").forEach((el) => {
        el.addEventListener("pointermove", (e) => {
          const r = el.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
          el.style.transform = `translate(${dx * 0.22}px, ${dy * 0.3}px)`;
        });
        el.addEventListener("pointerleave", () => {
          el.style.transition = "transform .5s cubic-bezier(.22,1,.36,1)";
          el.style.transform = "";
          setTimeout(() => (el.style.transition = ""), 500);
        });
      });
    }
  }

  /* ---------- Accueil : le nom réagit à la souris ---------- */
  const chars = [];
  $$("[data-split]").forEach((line) => {
    const text = line.textContent;
    line.textContent = "";
    for (const ch of text) {
      const s = document.createElement("span");
      s.className = "char"; s.textContent = ch; s.setAttribute("aria-hidden", "true");
      line.appendChild(s); chars.push(s);
    }
  });

  if (fine && !reduce) {
    const weights = chars.map(() => 500);
    (function weightLoop() {
      chars.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        let target = 500;
        if (r.bottom > 0 && r.top < innerHeight && mouse.seen) {
          const d = Math.hypot(mouse.x - (r.left + r.width / 2), mouse.y - (r.top + r.height / 2));
          target = 500 + 300 * Math.max(0, 1 - d / 420);
        }
        weights[i] += (target - weights[i]) * 0.12;
        c.style.fontWeight = weights[i].toFixed(0);
      });
      requestAnimationFrame(weightLoop);
    })();
  }

  // L'accueil s'anime quand l'écran de lancement s'efface (voir index.html).
  const whenReady = (fn) => (window.__siteReady ? fn() : document.addEventListener("site:ready", fn, { once: true }));
  if (hasGsap && !reduce) {
    const tl = gsap.timeline({ defaults: { ease: "expo.out" }, paused: true });
    whenReady(() => tl.play());
    tl.from(chars, { yPercent: 110, opacity: 0, duration: 1.4, stagger: 0.045 })
      .from(".hero__intro > *", { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, "-=0.9")
      .from(".nav", { y: -20, opacity: 0, duration: 0.8 }, "-=0.9");
  }

  /* ---------- Titres révélés au défilement ---------- */
  if (hasGsap && window.ScrollTrigger && !reduce) {
    $$("[data-reveal]").forEach((h) => {
      const inner = document.createElement("span");
      inner.className = "reveal-line";
      while (h.firstChild) inner.appendChild(h.firstChild);
      h.appendChild(inner);
      gsap.from(inner, {
        yPercent: 105, duration: 1.2, ease: "expo.out",
        scrollTrigger: { trigger: h, start: "top 88%", once: true }
      });
    });
  }

  /* ---------- Comparateur log / étalonné ---------- */
  const compare = $(".compare"), range = $(".compare__range");
  const setPos = (v) => compare.style.setProperty("--pos", v + "%");
  let touched = false;
  range.addEventListener("input", () => { touched = true; setPos(range.value); });
  if (hasGsap && window.ScrollTrigger && !reduce) {
    const state = { v: 50 };
    ScrollTrigger.create({
      trigger: compare, start: "top 70%", once: true,
      onEnter: () => {
        if (touched) return;
        gsap.timeline()
          .to(state, { v: 92, duration: 1.1, ease: "power3.inOut" })
          .to(state, { v: 8, duration: 1.4, ease: "power3.inOut" })
          .to(state, { v: 50, duration: 1, ease: "power3.out" })
          .eventCallback("onUpdate", function () {
            if (touched) { this.kill(); return; }
            setPos(state.v); range.value = state.v;
          });
      }
    });
  }

  /* ---------- Aperçu qui suit le curseur sur les projets ---------- */
  const preview = $(".preview"), previewInner = $(".preview__inner");
  if (fine) {
    let px = 0, py = 0, tx = 0, ty = 0, active = false;
    $$(".project__link").forEach((el) => {
      el.addEventListener("pointerenter", () => {
        // Aperçu seulement pour les projets qui ont une image ou une vidéo (sinon, pas d'écran vide).
        const src = thumbOf(window.PROJECTS[el.dataset.index]);
        if (!src) return;
        previewInner.style.backgroundImage = `url("${src}")`;
        preview.classList.add("is-on"); active = true;
      });
      el.addEventListener("pointerleave", () => { preview.classList.remove("is-on"); active = false; });
    });
    (function follow() {
      tx = mouse.x + 40; ty = mouse.y;
      px += (tx - px) * 0.14; py += (ty - py) * 0.14;
      if (active || preview.classList.contains("is-on")) {
        preview.style.left = px + "px"; preview.style.top = py + "px";
      }
      requestAnimationFrame(follow);
    })();
  }

  /* ---------- Lecteur YouTube intégré ---------- */
  const player = $(".player"), frame = $(".player__frame");
  const closePlayer = () => { player.close(); };
  let musicWasOn = false;
  player.addEventListener("close", () => {
    frame.innerHTML = "";
    if (musicWasOn) { musicWasOn = false; toggleSound(true); }
  });
  $(".player__close").addEventListener("click", closePlayer);
  player.addEventListener("click", (e) => { if (e.target === player) closePlayer(); });
  function openVideo(p) {
    if (p.video) {
      frame.innerHTML = `<video src="${p.video}" poster="${p.image || ""}" controls autoplay playsinline></video>`;
    } else {
      const start = p.debut ? `&start=${p.debut}` : "";
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${p.youtube}?autoplay=1&rel=0${start}" title="${p.titre}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    }
    if (window.Ambient && Ambient.isOn) { musicWasOn = true; toggleSound(false); }
    player.showModal();
  }
  $$("button.project__link").forEach((el) => {
    el.addEventListener("click", () => openVideo(window.PROJECTS[el.dataset.index]));
  });

  /* Bande-annonce mise en avant : boucle muette quand elle est visible, clic = lecture avec le son */
  const featureBtn = $(".feature__play"), loop = $(".feature__loop");
  if (featureBtn) {
    featureBtn.addEventListener("click", () => {
      const p = window.PROJECTS.find((x) => x.vedette) || {};
      if (p.videoComplete) { window.open(p.videoComplete, "_blank", "noopener"); return; }
      loop.pause();
      openVideo(p);
    });
    player.addEventListener("close", () => { if (!reduce) loop.play().catch(() => {}); });
    if (!reduce && "IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !player.open) loop.play().catch(() => {}); else loop.pause();
      }, { threshold: 0.35 }).observe(loop);
    }
  }

  /* ---------- Galerie : attraper et glisser, clic = vidéo ou image en grand ---------- */
  const shots = media.filter((g) => g.video || g.image);
  const lightbox = $(".lightbox"), lbImg = $(".lightbox__img"), lbVid = $(".lightbox__vid"), lbCap = $(".lightbox__cap"), lbCredit = $(".lightbox__media .shot__credit");
  let lbIndex = 0;
  function showShot(i) {
    lbIndex = (i + shots.length) % shots.length;
    const g = shots[lbIndex];
    lbCap.textContent = g.legende;
    lbCredit.textContent = g.auteur ? `Pris par ${g.auteur}` : "";
    lbCredit.hidden = !g.auteur;
    if (g.video) {
      lbImg.hidden = true; lbImg.removeAttribute("src");
      lbVid.hidden = false; lbVid.poster = g.affiche || ""; lbVid.src = g.video;
      lbVid.setAttribute("aria-label", g.legende);
      lbVid.play().catch(() => {});
    } else {
      lbVid.pause(); lbVid.hidden = true; lbVid.removeAttribute("src"); lbVid.load();
      lbImg.hidden = false; lbImg.src = g.image; lbImg.alt = g.legende;
    }
  }
  function openShot(i) { showShot(i); if (!lightbox.open) lightbox.showModal(); }
  $(".lightbox__close").addEventListener("click", () => lightbox.close());
  $(".lightbox__prev").addEventListener("click", () => showShot(lbIndex - 1));
  $(".lightbox__next").addEventListener("click", () => showShot(lbIndex + 1));
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) lightbox.close(); });
  lightbox.addEventListener("close", () => lbVid.pause());
  lightbox.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") showShot(lbIndex - 1);
    if (e.key === "ArrowRight") showShot(lbIndex + 1);
  });
  const openFrom = (b) => openShot(shots.indexOf(media[b.dataset.index]));

  $$(".gallery__track").forEach((track) => {
    // clavier / tactile : clic normal sur le bouton
    track.addEventListener("click", (e) => {
      const b = e.target.closest("button.shot__frame");
      if (b && !track.dataset.dragged) openFrom(b);
    });

    let dragging = false, startX = 0, startScroll = 0, downShot = null;
    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      downShot = e.target.closest("button.shot__frame");
      dragging = true; startX = e.clientX; startScroll = track.scrollLeft;
      delete track.dataset.dragged;
      track.classList.add("is-drag"); track.setPointerCapture(e.pointerId);
    });
    track.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      if (Math.abs(e.clientX - startX) > 6) track.dataset.dragged = "1";
      track.scrollLeft = startScroll - (e.clientX - startX) * 1.2;
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false; track.classList.remove("is-drag");
      // souris : un clic sans glisser ouvre en grand (la capture du pointeur avale le « click »)
      if (e.type === "pointerup" && downShot && !track.dataset.dragged) {
        openFrom(downShot);
        track.dataset.dragged = "1"; // évite un second déclenchement par « click »
        setTimeout(() => delete track.dataset.dragged, 0);
      }
      downShot = null;
    };
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
  });

  /* ---------- Carte des lycées ---------- */
  const SCHOOLS = {
    nancy: { ll: [48.69099, 6.17866], nom: "Lycée Henri-Poincaré", ville: "Nancy", now: true },
    laroche: { ll: [46.67576, -1.40635], nom: "Lycée Jean de Lattre de Tassigny", ville: "La Roche-sur-Yon", now: false }
  };
  if (window.L) {
    const map = L.map($(".map"), { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      className: "map-tiles",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    const markers = {};
    Object.entries(SCHOOLS).forEach(([key, s]) => {
      const icon = L.divIcon({ className: "", html: `<div class="pin${s.now ? " is-now" : ""}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
      markers[key] = L.marker(s.ll, { icon, title: s.nom }).addTo(map)
        .bindPopup(`<strong>${s.nom}</strong><br>${s.ville}${s.now ? ", aujourd'hui" : ""}`);
    });
    L.polyline([SCHOOLS.laroche.ll, SCHOOLS.nancy.ll], { color: "#FFFF00", weight: 2, opacity: .8, dashArray: "6 8" }).addTo(map);
    const all = L.latLngBounds([SCHOOLS.laroche.ll, SCHOOLS.nancy.ll]);
    map.fitBounds(all, { padding: [60, 60] });

    $$(".school").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$(".school").forEach((b) => b.classList.toggle("is-active", b === btn));
        const s = SCHOOLS[btn.dataset.school];
        if (reduce) map.setView(s.ll, 15); else map.flyTo(s.ll, 15, { duration: 1.8 });
        markers[btn.dataset.school].openPopup();
      });
    });
  }

  /* ---------- Timecode lié au défilement ---------- */
  const tc = $(".timecode");
  const TOTAL = 180, FPS = 25; // la page entière = 3 minutes de timeline
  const pad = (n) => String(n).padStart(2, "0");
  function updateTimecode() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const frames = Math.round((max > 0 ? scrollY / max : 0) * TOTAL * FPS);
    const f = frames % FPS, s = Math.floor(frames / FPS);
    tc.textContent = `00:${pad(Math.floor(s / 60))}:${pad(s % 60)}:${pad(f)}`;
  }

  /* ---------- Navigation ---------- */
  const nav = $(".nav");
  const navLinks = $$(".nav__links a");
  function onScroll() {
    nav.classList.toggle("is-scrolled", scrollY > 40);
    updateTimecode();
    let current = null;
    navLinks.forEach((a) => {
      const sec = $(a.getAttribute("href"));
      if (sec && sec.getBoundingClientRect().top < innerHeight * 0.4) current = a;
    });
    navLinks.forEach((a) => a.classList.toggle("is-current", a === current));
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Son ---------- */
  const soundBtn = $(".sound");
  function toggleSound(force) {
    if (!window.Ambient) return;
    const want = typeof force === "boolean" ? force : !Ambient.isOn;
    want ? Ambient.start() : Ambient.stop();
    soundBtn.setAttribute("aria-pressed", String(want));
    soundBtn.setAttribute("aria-label", want ? "Couper la musique d'ambiance" : "Activer la musique d'ambiance");
  }
  soundBtn.addEventListener("click", () => toggleSound());

  /* Musique éteinte par défaut : le visiteur l'allume avec le bouton « Son ». */
  toggleSound(false);

  /* ---------- Formulaire : message vers bekdasn85@gmail.com ----------
     Avec une clé Web3Forms, le message part directement depuis le site.
     Sans clé, ou si l'envoi échoue, le message est préparé dans la messagerie
     du visiteur (ou dans Gmail) : il n'est jamais perdu. */
  const MAIL = "bekdasn85@gmail.com";
  const WEB3FORMS_KEY = "f1d4bc77-6bdd-48d6-a097-64433e469141"; // clé publique Web3Forms liée à MAIL (faite pour être dans la page)
  const form = $(".form"), status = $(".form__status");

  const say = (text, isError, links = []) => {
    status.classList.toggle("is-error", !!isError);
    status.textContent = text;
    links.forEach(([label, href, blank]) => {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = label;
      if (blank) { a.target = "_blank"; a.rel = "noopener"; }
      status.append(" ", a);
    });
  };

  const drafts = ({ nom, email, message }) => {
    const su = encodeURIComponent(`Portfolio : message de ${nom}`);
    const body = encodeURIComponent(`${message}\n\n${nom}, ${email}`.replace(/\r?\n/g, "\r\n"));
    return {
      mailto: `mailto:${MAIL}?subject=${su}&body=${body}`,
      gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(MAIL)}&su=${su}&body=${body}`
    };
  };

  const send = ({ nom, email, message }) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    return fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY, subject: `Portfolio : message de ${nom}`,
        from_name: "Portfolio de Naïl Bekdas", name: nom, email, replyto: email, message, botcheck: ""
      }),
      signal: ctrl.signal
    })
      .then((r) => r.json().then((j) => {
        if (!r.ok || String(j.success) !== "true") throw new Error(j.message || "refus");
      }))
      .finally(() => clearTimeout(timer));
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const nom = String(data.get("nom") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();
    if (!nom || !email || !message) { say("Remplis ton nom, ton e-mail et ton message.", true); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say("Cette adresse e-mail n'a pas l'air complète. Vérifie-la.", true); return; }
    if (String(data.get("_honey") || "")) return; // champ piège : rempli seulement par les robots
    const d = drafts({ nom, email, message });
    const links = [["Ouvrir ma messagerie", d.mailto], ["Ouvrir Gmail", d.gmail, true]];
    if (!WEB3FORMS_KEY) {
      say("Ton message est prêt. Il reste à l'envoyer depuis ta messagerie. Rien ne s'est ouvert ?", false, links);
      location.href = d.mailto;
      return;
    }
    say("Envoi en cours…");
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    send({ nom, email, message })
      .then(() => { form.reset(); say("Message envoyé. Je te réponds vite."); })
      .catch(() => say("Le message n'est pas parti. Il est déjà écrit, envoie-le depuis :", true, links))
      .finally(() => { btn.disabled = false; });
  });
})();

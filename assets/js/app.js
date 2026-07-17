/* ============================================================
   Public gallery — โหลด works.json แล้วเรนเดอร์ / ฟิลเตอร์ / modal
   ============================================================ */
(function () {
  "use strict";

  var state = { site: {}, items: [], filter: "all" };

  var el = {
    siteTitle: document.getElementById("siteTitle"),
    siteIntro: document.getElementById("siteIntro"),
    footTitle: document.getElementById("footTitle"),
    filters: document.getElementById("filters"),
    grid: document.getElementById("grid"),
    empty: document.getElementById("empty"),
    modal: document.getElementById("modal"),
    mClose: document.getElementById("mClose"),
    mMedia: document.getElementById("mMedia"),
    mCat: document.getElementById("mCat"),
    mTitle: document.getElementById("mTitle"),
    mDesc: document.getElementById("mDesc"),
    mTags: document.getElementById("mTags"),
    mLinks: document.getElementById("mLinks")
  };

  // ---- helpers ----
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function initial(t) { return (String(t || "?").trim()[0] || "?").toUpperCase(); }
  function safeUrl(u) {
    u = String(u || "").trim();
    return /^https?:\/\//i.test(u) ? u : "";
  }

  // ---- load ----
  fetch("data/works.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("โหลดข้อมูลไม่สำเร็จ"); return r.json(); })
    .then(function (data) {
      state.site = data.site || {};
      state.items = (data.items || []).slice().sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      });
      renderSite();
      renderFilters();
      renderGrid();
    })
    .catch(function (err) {
      el.grid.innerHTML = '<p class="empty">' + esc(err.message) + "</p>";
    });

  function renderSite() {
    var t = state.site.title || "Portfolio";
    document.title = t;
    el.siteTitle.textContent = t;
    el.siteIntro.textContent = state.site.intro || "";
    el.footTitle.textContent = t;
  }

  function renderFilters() {
    var cats = ["all"].concat(state.site.categories || []);
    el.filters.innerHTML = "";
    cats.forEach(function (cat) {
      var b = document.createElement("button");
      b.className = "chip" + (state.filter === cat ? " is-active" : "");
      b.textContent = cat === "all" ? "ทั้งหมด" : cat;
      b.addEventListener("click", function () {
        state.filter = cat;
        renderFilters();
        renderGrid();
      });
      el.filters.appendChild(b);
    });
  }

  function visibleItems() {
    if (state.filter === "all") return state.items;
    return state.items.filter(function (i) { return i.category === state.filter; });
  }

  function renderGrid() {
    var items = visibleItems();
    el.grid.innerHTML = "";
    el.empty.hidden = items.length > 0;

    items.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "card reveal";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", item.title || "");

      var media = safeUrl(item.thumb) || item.thumb
        ? '<img src="' + esc(item.thumb) + '" alt="' + esc(item.title) + '" loading="lazy" />'
        : '<div class="card__ph">' + esc(initial(item.title)) + "</div>";

      card.innerHTML =
        '<div class="card__media">' + media + "</div>" +
        '<div class="card__body">' +
          (item.category ? '<span class="card__cat">' + esc(item.category) + "</span>" : "") +
          '<h2 class="card__title">' + esc(item.title) + "</h2>" +
          (item.summary ? '<p class="card__summary">' + esc(item.summary) + "</p>" : "") +
        "</div>";

      card.addEventListener("click", function () { openModal(item); });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModal(item); }
      });
      el.grid.appendChild(card);
    });

    revealOnScroll();
  }

  // ---- reveal on scroll ----
  var io = ("IntersectionObserver" in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
        });
      }, { threshold: 0.12 })
    : null;

  function revealOnScroll() {
    var cards = el.grid.querySelectorAll(".reveal");
    if (!io) { cards.forEach(function (c) { c.classList.add("is-in"); }); return; }
    cards.forEach(function (c, idx) {
      c.style.transitionDelay = Math.min(idx * 60, 300) + "ms";
      io.observe(c);
    });
  }

  // ---- modal ----
  function openModal(item) {
    el.mMedia.innerHTML = (safeUrl(item.thumb) || item.thumb)
      ? '<img src="' + esc(item.thumb) + '" alt="' + esc(item.title) + '" />'
      : '<div class="modal__ph">' + esc(initial(item.title)) + "</div>";
    el.mCat.textContent = item.category || "";
    el.mTitle.textContent = item.title || "";
    el.mDesc.textContent = item.description || item.summary || "";

    el.mTags.innerHTML = (item.tags || []).map(function (t) {
      return '<span class="tag">' + esc(t) + "</span>";
    }).join("");

    var links = (item.links || []).filter(function (l) { return safeUrl(l.url); });
    el.mLinks.innerHTML = links.map(function (l, i) {
      var cls = i === 0 ? "btn" : "btn btn--ghost";
      return '<a class="' + cls + '" href="' + esc(safeUrl(l.url)) +
        '" target="_blank" rel="noopener noreferrer">' + esc(l.label || "เปิด") + " →</a>";
    }).join("");

    el.modal.hidden = false;
    requestAnimationFrame(function () { el.modal.classList.add("is-open"); });
    document.body.style.overflow = "hidden";
    el.mClose.focus();
  }

  function closeModal() {
    el.modal.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(function () { el.modal.hidden = true; }, 350);
  }

  el.mClose.addEventListener("click", closeModal);
  el.modal.addEventListener("click", function (e) {
    if (e.target === el.modal) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && el.modal.classList.contains("is-open")) closeModal();
  });
})();

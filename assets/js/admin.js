/* ============================================================
   Admin — แก้ works.json แล้ว commit เข้า GitHub ผ่าน Contents API
   ข้อมูลเก็บใน state; รูปย่อในเบราว์เซอร์แล้ว commit เป็นไฟล์ใน images/
   ============================================================ */
(function () {
  "use strict";

  var DATA_PATH = "data/works.json";
  var LS = "portfolio_admin_cfg";

  var cfg = { owner: "", repo: "", branch: "main", token: "" };
  var data = { site: { title: "", intro: "", categories: [] }, items: [] };
  var sha = null;                 // sha ของ works.json ปัจจุบัน (ไว้ทำ update)
  var pendingImages = {};         // itemId -> { base64, filename, dataUrl }
  var editingId = null;

  var $ = function (id) { return document.getElementById(id); };

  // ---------------- utils ----------------
  function b64EncodeUtf8(str) { return btoa(unescape(encodeURIComponent(str))); }
  function b64DecodeUtf8(b64) { return decodeURIComponent(escape(atob(b64.replace(/\s/g, "")))); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function slug(s) {
    return String(s || "item").toLowerCase().trim()
      .replace(/[^a-z0-9ก-๙]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "item";
  }
  function uid() { return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  var toastTimer;
  function toast(msg, isErr) {
    var t = $("toast");
    t.textContent = msg;
    t.className = "toast show" + (isErr ? " toast--err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = "toast"; }, isErr ? 5000 : 2800);
  }

  function setConn(kind, text) {
    var s = $("connStatus");
    s.textContent = text;
    s.className = "status status--" + kind;
  }

  // ---------------- GitHub API ----------------
  function apiUrl(path) {
    return "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) +
      "/" + encodeURIComponent(cfg.repo) + "/contents/" + path;
  }
  function headers() {
    return {
      "Authorization": "Bearer " + cfg.token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }
  function ghGet(path) {
    return fetch(apiUrl(path) + "?ref=" + encodeURIComponent(cfg.branch), { headers: headers() })
      .then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) return r.json().then(function (e) { throw new Error(gerr(r, e)); });
        return r.json();
      });
  }
  function ghPut(path, contentB64, message, prevSha) {
    var body = { message: message, content: contentB64, branch: cfg.branch };
    if (prevSha) body.sha = prevSha;
    return fetch(apiUrl(path), { method: "PUT", headers: headers(), body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(gerr(r, j));
          return j;
        });
      });
  }
  function gerr(r, j) {
    if (r.status === 401) return "token ไม่ถูกต้อง หรือหมดอายุ (401)";
    if (r.status === 403) return "ไม่มีสิทธิ์ / โดนจำกัด (403) — เช็คสิทธิ์ Contents ของ token";
    if (r.status === 404) return "ไม่พบ repo หรือ path (404) — เช็ค owner/repo/branch";
    if (r.status === 409) return "ข้อมูลชนกัน (409) — กด 'เชื่อม & โหลดข้อมูล' ใหม่แล้วลองอีกครั้ง";
    return (j && j.message ? j.message : "ผิดพลาด") + " (" + r.status + ")";
  }

  // ---------------- config ----------------
  function loadCfg() {
    try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(LS) || "{}")); } catch (e) {}
    $("ghOwner").value = cfg.owner || "";
    $("ghRepo").value = cfg.repo || "";
    $("ghBranch").value = cfg.branch || "main";
    $("ghToken").value = cfg.token || "";
  }
  function saveCfg() {
    cfg.owner = $("ghOwner").value.trim();
    cfg.repo = $("ghRepo").value.trim();
    cfg.branch = $("ghBranch").value.trim() || "main";
    cfg.token = $("ghToken").value.trim();
    localStorage.setItem(LS, JSON.stringify(cfg));
  }

  // ---------------- connect + load ----------------
  function connect() {
    saveCfg();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      toast("กรอก owner / repo / token ให้ครบ", true); return;
    }
    setConn("busy", "กำลังโหลด…");
    ghGet(DATA_PATH)
      .then(function (res) {
        if (res && res.content) {
          data = normalize(JSON.parse(b64DecodeUtf8(res.content)));
          sha = res.sha;
        } else {
          // ไฟล์ยังไม่มีใน repo — เริ่มจาก state ปัจจุบัน (จาก data/works.json ที่ deploy ไว้)
          sha = null;
          toast("ยังไม่มี works.json ใน repo — จะสร้างให้เมื่อกดบันทึก");
        }
        setConn("on", "เชื่อมแล้ว: " + cfg.owner + "/" + cfg.repo);
        showPanels(true);
        renderSite(); renderItems();
      })
      .catch(function (err) {
        setConn("off", "เชื่อมไม่ได้");
        toast(err.message, true);
      });
  }

  function normalize(d) {
    d = d || {};
    d.site = d.site || {};
    d.site.title = d.site.title || "";
    d.site.intro = d.site.intro || "";
    d.site.categories = Array.isArray(d.site.categories) ? d.site.categories : [];
    d.items = Array.isArray(d.items) ? d.items : [];
    d.items.forEach(function (it) {
      it.id = it.id || uid();
      it.links = Array.isArray(it.links) ? it.links : [];
      it.tags = Array.isArray(it.tags) ? it.tags : [];
    });
    d.items.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    return d;
  }

  function showPanels(on) {
    ["sitePanel", "itemsPanel", "backupPanel", "saveBar"].forEach(function (id) {
      $(id).hidden = !on;
    });
  }

  // ---------------- render: site ----------------
  function renderSite() {
    $("siteTitle").value = data.site.title;
    $("siteIntro").value = data.site.intro;
    $("siteCats").value = (data.site.categories || []).join(", ");
  }
  function pullSite() {
    data.site.title = $("siteTitle").value.trim();
    data.site.intro = $("siteIntro").value.trim();
    data.site.categories = $("siteCats").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  }

  // ---------------- render: items list ----------------
  function renderItems() {
    var list = $("itemList");
    $("itemCount").textContent = data.items.length;
    list.innerHTML = "";
    data.items.forEach(function (it, idx) {
      var row = document.createElement("div");
      var thumb = pendingImages[it.id] ? pendingImages[it.id].dataUrl : it.thumb;
      row.className = "item";
      row.innerHTML =
        '<div class="item__thumb">' +
          (thumb ? '<img src="' + esc(thumb) + '" alt="" />' : esc((it.title || "?").trim()[0] || "?")) +
        "</div>" +
        '<div class="item__main">' +
          "<strong>" + esc(it.title || "(ยังไม่มีชื่อ)") + "</strong>" +
          "<span>" + esc(it.category || "—") + " · " + (it.links || []).filter(function (l) { return l.url; }).length + " ลิงก์</span>" +
        "</div>" +
        '<div class="item__ctrls">' +
          '<button class="icobtn" data-act="up" ' + (idx === 0 ? "disabled" : "") + ' title="เลื่อนขึ้น">↑</button>' +
          '<button class="icobtn" data-act="down" ' + (idx === data.items.length - 1 ? "disabled" : "") + ' title="เลื่อนลง">↓</button>' +
          '<button class="icobtn" data-act="edit" title="แก้ไข">✎</button>' +
          '<button class="icobtn" data-act="del" title="ลบ">🗑</button>' +
        "</div>";
      row.querySelector('[data-act="up"]').onclick = function () { move(idx, -1); };
      row.querySelector('[data-act="down"]').onclick = function () { move(idx, 1); };
      row.querySelector('[data-act="edit"]').onclick = function () { editingId = (editingId === it.id ? null : it.id); renderItems(); };
      row.querySelector('[data-act="del"]').onclick = function () { delItem(it.id); };
      list.appendChild(row);

      if (editingId === it.id) list.appendChild(buildEditor(it));
    });
  }

  function move(idx, dir) {
    var j = idx + dir;
    if (j < 0 || j >= data.items.length) return;
    var tmp = data.items[idx]; data.items[idx] = data.items[j]; data.items[j] = tmp;
    renderItems();
  }
  function delItem(id) {
    if (!confirm("ลบผลงานนี้?")) return;
    data.items = data.items.filter(function (i) { return i.id !== id; });
    delete pendingImages[id];
    if (editingId === id) editingId = null;
    renderItems();
  }
  function addItem() {
    var it = { id: uid(), title: "", category: (data.site.categories[0] || ""), thumb: "", summary: "", description: "", tags: [], links: [] };
    data.items.push(it);
    editingId = it.id;
    renderItems();
    var ed = document.querySelector(".editor");
    if (ed) ed.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ---------------- item editor ----------------
  function buildEditor(it) {
    var wrap = document.createElement("div");
    wrap.className = "editor";

    var cats = data.site.categories || [];
    var catOpts = '<option value="">— เลือกหมวด —</option>' + cats.map(function (c) {
      return '<option value="' + esc(c) + '"' + (it.category === c ? " selected" : "") + ">" + esc(c) + "</option>";
    }).join("");
    // เผื่อหมวดเดิมไม่อยู่ในลิสต์
    if (it.category && cats.indexOf(it.category) === -1) {
      catOpts += '<option value="' + esc(it.category) + '" selected>' + esc(it.category) + " (นอกลิสต์)</option>";
    }

    var thumb = pendingImages[it.id] ? pendingImages[it.id].dataUrl : it.thumb;

    wrap.innerHTML =
      '<div class="field"><label>ชื่อผลงาน</label><input data-f="title" value="' + esc(it.title) + '" /></div>' +
      '<div class="row2">' +
        '<div class="field"><label>หมวดหมู่</label><select data-f="category">' + catOpts + "</select></div>" +
        '<div class="field"><label>Tags (คั่นด้วย ,)</label><input data-f="tags" value="' + esc((it.tags || []).join(", ")) + '" /></div>' +
      "</div>" +
      '<div class="field"><label>คำโปรยสั้น (ใต้รูปในการ์ด)</label><input data-f="summary" value="' + esc(it.summary) + '" /></div>' +
      '<div class="field"><label>คำอธิบายแบบยาว (ในหน้ารายละเอียด)</label><textarea data-f="description">' + esc(it.description) + "</textarea></div>" +
      '<div class="field"><label>รูปหน้าปก</label>' +
        '<input type="file" accept="image/*" data-f="imgfile" />' +
        '<p class="hint">ระบบจะย่อรูปให้อัตโนมัติ · หรือวางลิงก์รูปตรงๆ ด้านล่างก็ได้</p>' +
        '<input data-f="thumb" placeholder="images/... หรือ https://..." value="' + esc(pendingImages[it.id] ? "" : (it.thumb || "")) + '" />' +
        (thumb ? '<img class="imgprev" src="' + esc(thumb) + '" alt="preview" />' : "") +
      "</div>" +
      '<div class="field"><label>ลิงก์ (label + URL — มีได้หลายอัน)</label><div data-links></div>' +
        '<button class="btn btn--sm btn--muted" data-add-link>+ เพิ่มลิงก์</button></div>' +
      '<div class="btnbar" style="margin-top:6px"><button class="btn btn--sm" data-done>เสร็จ (ปิดฟอร์ม)</button></div>';

    // bind text fields -> state
    wrap.querySelectorAll("[data-f]").forEach(function (inp) {
      var f = inp.getAttribute("data-f");
      if (f === "imgfile") { inp.addEventListener("change", function (e) { onPickImage(it, e.target.files[0]); }); return; }
      inp.addEventListener("input", function () {
        var v = inp.value;
        if (f === "tags") it.tags = v.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
        else if (f === "thumb") { it.thumb = v.trim(); if (v.trim()) delete pendingImages[it.id]; }
        else it[f] = v;
        if (f === "title") { var s = wrap.parentNode; } // ชื่อจะอัปเดตในลิสต์ตอน render ครั้งถัดไป
      });
    });

    // links
    var linksBox = wrap.querySelector("[data-links]");
    function renderLinks() {
      linksBox.innerHTML = "";
      (it.links || []).forEach(function (lk, li) {
        var r = document.createElement("div");
        r.className = "linkrow";
        r.innerHTML =
          '<input placeholder="label เช่น หน้าลูกค้า" value="' + esc(lk.label || "") + '" data-lk="label" />' +
          '<input placeholder="https://..." value="' + esc(lk.url || "") + '" data-lk="url" />' +
          '<button class="icobtn" title="ลบลิงก์">✕</button>';
        r.querySelector('[data-lk="label"]').addEventListener("input", function (e) { lk.label = e.target.value; });
        r.querySelector('[data-lk="url"]').addEventListener("input", function (e) { lk.url = e.target.value.trim(); });
        r.querySelector(".icobtn").onclick = function () { it.links.splice(li, 1); renderLinks(); };
        linksBox.appendChild(r);
      });
    }
    renderLinks();
    wrap.querySelector("[data-add-link]").onclick = function () { it.links.push({ label: "", url: "" }); renderLinks(); };
    wrap.querySelector("[data-done]").onclick = function () { editingId = null; renderItems(); };

    return wrap;
  }

  // ---------------- image resize ----------------
  function onPickImage(it, file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var max = 1400;
        var w = img.width, h = img.height;
        if (w > max || h > max) {
          if (w >= h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        var c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        var dataUrl = c.toDataURL("image/jpeg", 0.82);
        var base64 = dataUrl.split(",")[1];
        pendingImages[it.id] = {
          base64: base64,
          dataUrl: dataUrl,
          filename: "images/" + slug(it.title || it.id) + "-" + Date.now() + ".jpg"
        };
        it.thumb = "";  // จะเซ็ตเป็น path จริงตอน save
        renderItems();
        toast("เตรียมรูปแล้ว — จะอัปตอนกดบันทึก");
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // ---------------- save to GitHub ----------------
  function save() {
    pullSite();
    if (!cfg.token) { toast("ยังไม่ได้เชื่อม GitHub", true); return; }

    var btn = $("btnSave");
    btn.disabled = true;
    setConn("busy", "กำลังบันทึก…");

    // 1) อัปรูปที่ค้างอยู่ก่อน
    var ids = Object.keys(pendingImages);
    var chain = Promise.resolve();
    ids.forEach(function (id) {
      chain = chain.then(function () {
        var p = pendingImages[id];
        var item = data.items.filter(function (i) { return i.id === id; })[0];
        if (!item) { delete pendingImages[id]; return; }
        return ghGet(p.filename).then(function (existing) {
          return ghPut(p.filename, p.base64, "admin: upload image " + p.filename, existing ? existing.sha : null);
        }).then(function () {
          item.thumb = p.filename;
          delete pendingImages[id];
        });
      });
    });

    // 2) เขียนลำดับ + ตัดฟิลด์ชั่วคราวออก แล้ว PUT works.json
    chain.then(function () {
      data.items.forEach(function (it, i) { it.order = i + 1; });
      var out = { site: data.site, items: data.items.map(cleanItem) };
      var json = JSON.stringify(out, null, 2) + "\n";
      return ghPut(DATA_PATH, b64EncodeUtf8(json), "admin: update works.json", sha);
    })
    .then(function (res) {
      sha = res.content.sha;      // อัป sha ใหม่เผื่อบันทึกต่อ
      setConn("on", "เชื่อมแล้ว: " + cfg.owner + "/" + cfg.repo);
      renderItems();
      toast("บันทึกแล้ว ✓ เว็บจะอัปเดตใน ~1 นาที");
    })
    .catch(function (err) {
      setConn("on", "เชื่อมแล้ว (บันทึกไม่สำเร็จ)");
      toast(err.message, true);
    })
    .then(function () { btn.disabled = false; });
  }

  function cleanItem(it) {
    return {
      id: it.id,
      title: it.title || "",
      category: it.category || "",
      thumb: it.thumb || "",
      summary: it.summary || "",
      description: it.description || "",
      tags: (it.tags || []).filter(Boolean),
      links: (it.links || []).filter(function (l) { return (l.label || l.url); })
        .map(function (l) { return { label: l.label || "", url: (l.url || "").trim() }; }),
      featured: !!it.featured,
      order: it.order || 0
    };
  }

  // ---------------- backup ----------------
  function exportJson() {
    pullSite();
    data.items.forEach(function (it, i) { it.order = i + 1; });
    var out = { site: data.site, items: data.items.map(cleanItem) };
    var blob = new Blob([JSON.stringify(out, null, 2) + "\n"], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "works.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  function importJson(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function (e) {
      try {
        data = normalize(JSON.parse(e.target.result));
        pendingImages = {}; editingId = null;
        renderSite(); renderItems();
        toast("นำเข้าแล้ว — กดบันทึกเพื่อขึ้น GitHub");
      } catch (err) { toast("ไฟล์ไม่ถูกต้อง: " + err.message, true); }
    };
    r.readAsText(file);
  }

  // ---------------- wire up ----------------
  loadCfg();
  $("btnConnect").onclick = connect;
  $("btnForget").onclick = function () {
    cfg.token = ""; $("ghToken").value = ""; saveCfg(); toast("ล้าง token แล้ว");
  };
  $("btnAdd").onclick = addItem;
  $("btnSave").onclick = save;
  $("btnExport").onclick = exportJson;
  $("importFile").onchange = function (e) { importJson(e.target.files[0]); };

  // auto-connect ถ้ามี config ครบแล้ว
  if (cfg.owner && cfg.repo && cfg.token) connect();
})();

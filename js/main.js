// 健身房器械使用指南 - 页面逻辑
(function () {
  "use strict";

  // ---------- 工具 ----------
  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $$(sel, root) {
    return Array.from((root || document).querySelectorAll(sel));
  }
  function levelClass(lv) {
    return lv === "初级" ? "lv-1" : lv === "中级" ? "lv-2" : "lv-3";
  }
  // 锁定滚动并补偿滚动条宽度，避免页面抖动
  function lockScroll() {
    const w = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (w > 0) document.body.style.paddingRight = w + "px";
  }
  function unlockScroll() {
    document.body.style.overflow = "";
    document.body.style.paddingRight = "";
  }

  // ---------- 渲染分类说明条 ----------
  function renderCatIntro() {
    const el = $("#cat-intro");
    el.innerHTML = CATEGORIES.map(
      (c) =>
        '<a class="item" href="#cat-' +
        c.id +
        '"><div class="icon">' +
        c.icon +
        '</div><h3>' +
        c.name +
        '</h3><p>' +
        c.desc +
        "</p></a>"
    ).join("");
  }

  // ---------- 渲染分类区块 ----------
  const mainEl = $("#main-content");

  // 器械排序优先级：舒华→固定器械/史密斯机→杠铃→哑铃→绳索→其他
  const EQUIP_RANK = {
    "固定器械": 1, "史密斯机": 1,
    "杠铃": 2, "哑铃": 3, "绳索": 4,
    "单双杠": 5, "壶铃": 6, "徒手": 7
  };
  function equipRank(ex) {
    if (ex.name.indexOf("舒华") !== -1) return 0;
    return EQUIP_RANK[ex.equipment] !== undefined ? EQUIP_RANK[ex.equipment] : 8;
  }

  // 拉伸板块「今天我练了哪个部位」筛选状态
  let relaxFilter = "";

  function renderCategories() {
    const frag = document.createDocumentFragment();

    CATEGORIES.forEach((cat) => {
      const items = EXERCISES.filter((e) => e.cat === cat.id).slice().sort(function (a, b) {
        return equipRank(a) - equipRank(b);
      });
      if (!items.length) return;

      const section = document.createElement("section");
      section.className = "section";
      section.id = "cat-" + cat.id;

      const head = document.createElement("div");
      head.className = "section-head";
      head.innerHTML =
        '<h2>' +
        cat.icon +
        " " +
        cat.name +
        '</h2><span class="count">' +
        items.length +
        " 个动作</span><span class=\"desc\">" +
        cat.desc +
        "</span>";
      section.appendChild(head);

      const advice = document.createElement("p");
      advice.className = "advice";
      advice.textContent = "💡 训练建议：" + cat.advice;
      section.appendChild(advice);

      // 拉伸板块：按训练部位筛选推荐
      if (cat.id === "stretch") {
        const relaxBar = document.createElement("div");
        relaxBar.className = "relax-bar";
        const todayCat = CATEGORIES.filter(function (c) {
          return c.id !== "stretch" && c.id !== "warmup";
        });
        relaxBar.innerHTML =
          '<span class="relax-label">🧘 今天我练了哪个部位：</span>' +
          '<button class="relax-chip on" data-relax="">全部</button>' +
          todayCat
            .map(function (c) {
              return '<button class="relax-chip" data-relax="' + c.id + '">' + c.icon + " " + c.name.replace("训练", "") + "</button>";
            })
            .join("");
        section.appendChild(relaxBar);
        relaxBar.addEventListener("click", function (e) {
          const chip = e.target.closest(".relax-chip");
          if (!chip) return;
          $$(".relax-chip", relaxBar).forEach(function (c) { c.classList.remove("on"); });
          chip.classList.add("on");
          relaxFilter = chip.dataset.relax;
          applyFilter();
        });
      }

      const grid = document.createElement("div");
      grid.className = "grid";
      items.forEach((ex) => grid.appendChild(buildCard(ex)));
      section.appendChild(grid);
      frag.appendChild(section);
    });

    mainEl.appendChild(frag);
  }

  function buildCard(ex) {
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.exId = ex.id;

    const tags = ex.target.slice(0, 3).map((t) => "<span>" + t + "</span>").join("");

    card.innerHTML =
      '<div class="media">' +
      '<img src="' + ex.gif + '" alt="' + ex.name + " 动作演示" + '" loading="lazy">' +
      '<button class="fav-btn' + (isFav(ex.id) ? " on" : "") + '" data-fav="' + ex.id + '" aria-label="收藏">' +
      (isFav(ex.id) ? "❤️" : "🤍") + "</button>" +
      '<span class="play-badge">▶ 动图演示</span>' +
      "</div>" +
      '<div class="info">' +
      "<h3>" + (ex.name.indexOf("舒华") !== -1 ? '<span class="shua-badge">舒华</span>' : "") + ex.name + "</h3>" +
      '<span class="en">' + ex.en + "</span>" +
      '<div class="meta"><span class="badge equip">' + ex.equipment + '</span><span class="badge level ' + levelClass(ex.level) + '">' + ex.level + "</span></div>" +
      '<div class="tags">' + tags + "</div>" +
      '<span class="more">查看使用指南 <span class="arrow">→</span></span>' +
      "</div>";

    card.addEventListener("click", function (e) {
      if (e.target.closest(".fav-btn")) return; // 收藏按钮不打开弹窗
      openModal(ex);
    });
    return card;
  }

  // ---------- 收藏夹 ----------
  const FAV_KEY = "jianshen-favs";
  let favs = new Set();
  try {
    favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]"));
  } catch (e) {
    favs = new Set();
  }

  function saveFavs() {
    localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favs)));
  }
  function isFav(id) {
    return favs.has(id);
  }

  let currentEx = null;
  const modalFav = $("#modal-fav");

  function refreshFavBtn(id) {
    const on = favs.has(id);
    $$('.fav-btn[data-fav="' + id + '"]').forEach(function (b) {
      b.classList.toggle("on", on);
      b.textContent = on ? "❤️" : "🤍";
    });
    if (currentEx && currentEx.id === id) {
      modalFav.textContent = on ? "❤️" : "🤍";
      modalFav.classList.toggle("on", on);
    }
  }

  let favOnly = false;
  function toggleFav(id) {
    if (favs.has(id)) favs.delete(id);
    else favs.add(id);
    saveFavs();
    refreshFavBtn(id);
    if (favOnly) applyFilter();
    updateFavNav();
  }

  const navFav = $("#nav-fav");
  const favCount = $("#fav-count");
  const tabMe = $("#tab-me");
  const tabMeCount = $("#tab-me-count");
  function updateFavNav() {
    const n = favs.size > 99 ? "99+" : favs.size;
    favCount.hidden = favs.size === 0;
    favCount.textContent = n;
    tabMeCount.hidden = favs.size === 0;
    tabMeCount.textContent = n;
  }
  function setActiveTab(tabEl) {
    $$(".tab-item").forEach(function (t) { t.classList.remove("on"); });
    navFav.classList.remove("on");
    if (tabEl) tabEl.classList.add("on");
  }
  function setFavOnly(on) {
    favOnly = on;
    applyFilter();
  }
  navFav.addEventListener("click", function () {
    const next = !favOnly;
    setFavOnly(next);
    setActiveTab(next ? tabMe : $("#tab-train"));
  });

  $("#main-content").addEventListener("click", function (e) {
    const btn = e.target.closest(".fav-btn");
    if (btn) toggleFav(btn.dataset.fav);
  });

  // ---------- 详情弹窗 ----------
  const overlay = $("#modal-overlay");
  const modalTitle = $("#modal-title");
  const modalEn = $("#modal-en");
  const modalMedia = $("#modal-media");
  const modalMeta = $("#modal-meta");
  const modalTarget = $("#modal-target");
  const modalSteps = $("#modal-steps");
  const modalTips = $("#modal-tips");
  const modalMistakes = $("#modal-mistakes");
  let lastFocus = null;

  function openModal(ex) {
    currentEx = ex;
    lastFocus = document.activeElement;
    modalTitle.innerHTML = (ex.name.indexOf("舒华") !== -1 ? '<span class="shua-badge">舒华</span>' : "") + ex.name;
    modalEn.textContent = ex.en;

    modalMedia.innerHTML = '<img src="' + ex.gif + '" alt="' + ex.name + " 动作演示" + '">';

    modalMeta.innerHTML =
      '<span class="badge equip">' + ex.equipment + '</span><span class="badge level ' + levelClass(ex.level) + '">' + ex.level + "</span>";

    modalTarget.innerHTML = ex.target
      .map(function (t) {
        return "<span>" + t + "</span>";
      })
      .join("");

    modalSteps.innerHTML = ex.steps
      .map(function (s, i) {
        return "<li><b>" + (i + 1) + ".</b> " + s + "</li>";
      })
      .join("");

    modalTips.innerHTML = ex.tips.map(function (s) {
      return "<li>" + s + "</li>";
    }).join("");

    modalMistakes.innerHTML = ex.mistakes.map(function (s) {
      return "<li>" + s + "</li>";
    }).join("");

    overlay.classList.add("open");
    lockScroll();
    modalFav.textContent = isFav(ex.id) ? "❤️" : "🤍";
    modalFav.classList.toggle("on", isFav(ex.id));
    $("#modal-close").focus();
  }

  modalFav.addEventListener("click", function () {
    if (currentEx) toggleFav(currentEx.id);
  });

  function closeModal() {
    overlay.classList.remove("open");
    unlockScroll();
    if (lastFocus) lastFocus.focus();
  }

  $("#modal-close").addEventListener("click", closeModal);
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (overlay.classList.contains("open")) closeModal();
    else if (logOverlay.classList.contains("open")) closeLogOverlay();
  });

  // ---------- 导航高亮 ----------
  const navLinks = $$(".header-nav a");
  const sections = $$(".section");

  function updateNav() {
    const scrollPos = window.scrollY + 120;
    let currentId = "";
    sections.forEach(function (sec) {
      if (sec.offsetTop <= scrollPos) currentId = sec.id;
    });
    navLinks.forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("href") === "#" + currentId);
    });
  }

  // ---------- 回到顶部 ----------
  const backTop = $("#back-top");
  function updateBackTop() {
    backTop.classList.toggle("show", window.scrollY > 400);
  }
  backTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // ---------- 搜索与筛选 ----------
  const EQUIPMENTS = Array.from(new Set(EXERCISES.map((e) => e.equipment))).sort();
  const eqSelect = $("#filter-equipment");
  eqSelect.innerHTML =
    '<option value="">全部器械</option>' +
    EQUIPMENTS.map((e) => '<option value="' + e + '">' + e + "</option>").join("");

  const searchInput = $("#search-input");
  const levelSelect = $("#filter-level");
  const exById = {};
  EXERCISES.forEach((e) => (exById[e.id] = e));

  function matchesFilter(ex) {
    const kw = searchInput.value.trim().toLowerCase();
    if (kw) {
      const hay = (ex.name + " " + ex.en + " " + ex.target.join(" ")).toLowerCase();
      if (hay.indexOf(kw) === -1) return false;
    }
    if (eqSelect.value && ex.equipment !== eqSelect.value) return false;
    if (levelSelect.value && ex.level !== levelSelect.value) return false;
    if (favOnly && !favs.has(ex.id)) return false;
    if (ex.cat === "stretch" && relaxFilter && (ex.relax || []).indexOf(relaxFilter) === -1) return false;
    return true;
  }

  function applyFilter() {
    $$(".section").forEach(function (sec) {
      let secVisible = 0;
      $$(".card", sec).forEach(function (card) {
        const show = matchesFilter(exById[card.dataset.exId]);
        card.style.display = show ? "" : "none";
        if (show) secVisible++;
      });
      // 拉伸板块选了推荐部位时保留筛选条，便于随时切换
      sec.style.display = secVisible || (sec.id === "cat-stretch" && relaxFilter) ? "" : "none";
    });
  }

  searchInput.addEventListener("input", applyFilter);
  eqSelect.addEventListener("change", applyFilter);
  levelSelect.addEventListener("change", applyFilter);

  // ---------- 训练记录 ----------
  const LOG_KEY = "jianshen-logs";
  function getLogs() {
    try {
      return JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    } catch (e) {
      return [];
    }
  }
  function saveLogs(logs) {
    localStorage.setItem(LOG_KEY, JSON.stringify(logs));
  }

  const logOverlay = $("#log-overlay");
  const logExercise = $("#log-exercise");
  const logDate = $("#log-date");
  const logSets = $("#log-sets");
  const logReps = $("#log-reps");
  const logWeight = $("#log-weight");
  const logSave = $("#log-save");
  const logMsg = $("#log-msg");
  const logStats = $("#log-stats");
  const logList = $("#log-list");

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function weekStartStr() {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // 本周一
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  // 动作下拉（按分类分组）
  logExercise.innerHTML =
    '<option value="">选择动作…</option>' +
    CATEGORIES.map(function (c) {
      const items = EXERCISES.filter(function (e) { return e.cat === c.id; }).slice().sort(function (a, b) { return equipRank(a) - equipRank(b); });
      if (!items.length) return "";
      return '<optgroup label="' + c.name + '">' +
        items.map(function (e) { return '<option value="' + e.id + '">' + e.name + "</option>"; }).join("") +
        "</optgroup>";
    }).join("");

  function openLogOverlay() {
    logDate.value = todayStr();
    logMsg.textContent = "";
    renderLogs();
    logOverlay.classList.add("open");
    lockScroll();
  }
  function closeLogOverlay() {
    logOverlay.classList.remove("open");
    unlockScroll();
    setActiveTab($("#tab-train"));
  }
  $("#nav-logs").addEventListener("click", openLogOverlay);
  $("#tab-train").addEventListener("click", function () {
    setActiveTab(this);
    if (favOnly) setFavOnly(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#log-close").addEventListener("click", closeLogOverlay);
  logOverlay.addEventListener("click", function (e) {
    if (e.target === logOverlay) closeLogOverlay();
  });

  // ---------- 我的（记录/收藏/下载）弹窗 ----------
  const meOverlay = $("#me-overlay");
  function openMeOverlay() {
    meOverlay.classList.add("open");
    lockScroll();
  }
  function closeMeOverlay() {
    meOverlay.classList.remove("open");
    unlockScroll();
    if (favOnly) setFavOnly(false);
  }
  $("#tab-me").addEventListener("click", function () {
    setActiveTab(this);
    openMeOverlay();
  });
  $("#me-close").addEventListener("click", function () {
    closeMeOverlay();
    setActiveTab($("#tab-train"));
  });
  meOverlay.addEventListener("click", function (e) {
    if (e.target === meOverlay) {
      closeMeOverlay();
      setActiveTab($("#tab-train"));
    }
  });
  $("#me-logs").addEventListener("click", function () {
    closeMeOverlay();
    openLogOverlay();
  });
  $("#me-fav").addEventListener("click", function () {
    closeMeOverlay();
    setFavOnly(true);
    setActiveTab(tabMe);
  });

  // ---------- 分类快捷跳转弹窗 ----------
  const catOverlay = $("#cat-overlay");
  const catGrid = $("#cat-grid");
  catGrid.innerHTML = CATEGORIES.map(function (c) {
    const count = EXERCISES.filter(function (ex) { return ex.cat === c.id; }).length;
    return '<a class="cat-chip" href="#cat-' + c.id + '" data-cat="' + c.id + '">' +
      '<span class="cat-chip-ico">' + c.icon + "</span>" +
      '<span class="cat-chip-name">' + c.name + "</span>" +
      '<span class="cat-chip-n">' + count + " 个动作</span></a>";
  }).join("");
  function openCatOverlay() {
    catOverlay.classList.add("open");
    lockScroll();
  }
  function closeCatOverlay() {
    catOverlay.classList.remove("open");
    unlockScroll();
  }
  $("#tab-cat").addEventListener("click", function () {
    setActiveTab(this);
    openCatOverlay();
  });
  $("#cat-close").addEventListener("click", function () {
    closeCatOverlay();
    setActiveTab($("#tab-train"));
  });
  catOverlay.addEventListener("click", function (e) {
    if (e.target === catOverlay) {
      closeCatOverlay();
      setActiveTab($("#tab-train"));
    }
  });
  catGrid.addEventListener("click", function (e) {
    const chip = e.target.closest(".cat-chip");
    if (!chip) return;
    closeCatOverlay();
    setActiveTab($("#tab-train"));
  });

  logSave.addEventListener("click", function () {
    const exId = logExercise.value;
    const sets = parseInt(logSets.value, 10);
    const reps = parseInt(logReps.value, 10);
    const weight = logWeight.value !== "" ? parseFloat(logWeight.value) : null;
    const date = logDate.value || todayStr();
    if (!exId) { logMsg.textContent = "请先选择动作"; return; }
    if (!sets || !reps || sets < 1 || reps < 1) {
      logMsg.textContent = "组数和次数需为大于 0 的数字";
      return;
    }
    if (weight !== null && (isNaN(weight) || weight < 0)) {
      logMsg.textContent = "重量格式不正确";
      return;
    }
    const logs = getLogs();
    logs.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      exId: exId,
      date: date,
      sets: sets,
      reps: reps,
      weight: weight,
      ts: Date.now()
    });
    saveLogs(logs);
    logMsg.textContent = "已保存 ✓";
    logSets.value = "";
    logReps.value = "";
    logWeight.value = "";
    renderLogs();
  });

  logList.addEventListener("click", function (e) {
    const del = e.target.closest(".log-del");
    if (!del) return;
    const id = del.dataset.log;
    saveLogs(getLogs().filter(function (l) { return l.id !== id; }));
    renderLogs();
  });

  function renderLogs() {
    const logs = getLogs().slice().sort(function (a, b) { return b.ts - a.ts; });
    const exName = function (id) {
      const e = exById[id];
      return e ? e.name : "未知动作";
    };
    const days = new Set(logs.map(function (l) { return l.date; }));
    const weekCount = logs.filter(function (l) { return l.date >= weekStartStr(); }).length;
    logStats.innerHTML =
      '<span>累计记录 <b>' + logs.length + '</b> 次</span>' +
      '<span>训练天数 <b>' + days.size + '</b> 天</span>' +
      '<span>本周训练 <b>' + weekCount + '</b> 次</span>';
    if (!logs.length) {
      logList.innerHTML = '<p class="log-empty">还没有训练记录，先记一笔吧 💪</p>';
      return;
    }
    const byDate = {};
    logs.forEach(function (l) {
      (byDate[l.date] = byDate[l.date] || []).push(l);
    });
    logList.innerHTML = Object.keys(byDate).map(function (date) {
      return '<div class="log-day"><h5>' + date + "</h5>" +
        byDate[date].map(function (l) {
          return '<div class="log-item"><div class="log-info"><b>' + exName(l.exId) + "</b><span>" +
            l.sets + " 组 × " + l.reps + " 次" +
            (l.weight ? " · " + l.weight + " kg" : " · 自重") +
            '</span></div><button class="log-del" data-log="' + l.id + '" aria-label="删除">🗑</button></div>';
        }).join("") + "</div>";
    }).join("");
  }

  // ---------- 初始化 ----------
  // 在原生 App（Capacitor）内隐藏"下载安卓 App"入口
  if (typeof window.Capacitor !== "undefined" && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    const meDownload = $("#me-download");
    if (meDownload) meDownload.style.display = "none";
  }
  $("#stat-total").textContent = EXERCISES.length;
  $("#stat-cat").textContent = CATEGORIES.length;
  renderCatIntro();
  renderCategories();
  updateFavNav();
  updateNav();
  updateBackTop();

  window.addEventListener("scroll", function () {
    updateNav();
    updateBackTop();
  }, { passive: true });

  // ---------- 下拉刷新 ----------
  const ptrEl = document.createElement("div");
  ptrEl.id = "ptr-indicator";
  ptrEl.innerHTML = '<span class="ptr-arrow">↓</span><span class="ptr-text">下拉刷新</span>';
  document.body.appendChild(ptrEl);

  let ptrStartY = 0;
  let ptrPulling = false;
  let ptrDist = 0;
  const ptrThreshold = 70;

  document.addEventListener("touchstart", function (e) {
    if (window.scrollY > 5) return;
    ptrStartY = e.touches[0].clientY;
    ptrPulling = true;
    ptrDist = 0;
  }, { passive: true });

  document.addEventListener("touchmove", function (e) {
    if (!ptrPulling) return;
    let dy = e.touches[0].clientY - ptrStartY;
    if (dy < 0) { ptrPulling = false; return; }
    ptrDist = dy;
    ptrEl.style.opacity = Math.min(1, dy / ptrThreshold);
    ptrEl.style.transform = "translateY(" + Math.min(dy * 0.45, 120) + "px)";
    ptrEl.querySelector(".ptr-arrow").textContent = dy >= ptrThreshold ? "↻" : "↓";
    ptrEl.querySelector(".ptr-text").textContent = dy >= ptrThreshold ? "释放刷新" : "下拉刷新";
  }, { passive: true });

  document.addEventListener("touchend", function () {
    if (!ptrPulling) return;
    ptrPulling = false;
    if (ptrDist >= ptrThreshold) {
      ptrEl.querySelector(".ptr-arrow").textContent = "↻";
      ptrEl.querySelector(".ptr-text").textContent = "刷新中…";
      ptrEl.style.opacity = "1";
      ptrEl.style.transform = "translateY(54px)";
      location.reload();
    } else {
      ptrEl.style.opacity = "0";
      ptrEl.style.transform = "translateY(-60px)";
    }
    ptrDist = 0;
  }, { passive: true });
})();

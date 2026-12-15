// 技術科 授業アプリ集
// 掲載一覧は data/items.json だけで管理する。掲載を追加するときにこのファイルを直す必要はない。
(function () {
  "use strict";

  var UNITS = [
    { code: "all", label: "すべて" },
    { code: "A", label: "A 材料と加工の技術" },
    { code: "B", label: "B 生物育成の技術" },
    { code: "C", label: "C エネルギー変換の技術" },
    { code: "D", label: "D 情報の技術" },
    { code: "other", label: "その他" }
  ];
  var UNIT_CODES = ["A", "B", "C", "D", "other"];
  var TYPES = { app: "自作アプリ", site: "外部サイト" };

  var state = { unit: "all", query: "" };
  var items = [];

  var $ = function (id) { return document.getElementById(id); };
  var grid = $("grid"), filters = $("filters"), search = $("search");
  var count = $("count"), message = $("message"), toast = $("toast");

  function unitLabel(code) {
    for (var i = 0; i < UNITS.length; i++) if (UNITS[i].code === code) return UNITS[i].label;
    return "その他";
  }

  // 全角／半角、大文字／小文字、ひらがな／カタカナの違いを気にせず検索できるようにする
  function normalize(s) {
    return String(s || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }

  // apps/〇〇/ のような相対パスを、配布できる完全なURL（https://…）に直す
  function absoluteUrl(url) {
    return new URL(url, document.baseURI).href;
  }

  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderFilters() {
    filters.innerHTML = "";
    UNITS.forEach(function (u) {
      var n = u.code === "all" ? items.length : items.filter(function (it) { return it.unit === u.code; }).length;
      var b = el("button", "filter-btn", u.label);
      b.type = "button";
      b.appendChild(el("span", "num", "(" + n + ")"));
      b.setAttribute("aria-pressed", String(state.unit === u.code));
      b.addEventListener("click", function () {
        state.unit = u.code;
        renderFilters();
        render();
      });
      filters.appendChild(b);
    });
  }

  function makeCard(item) {
    var card = el("article", "card");
    card.style.setProperty("--unit-color", "var(--unit-" + item.unit + ")");

    var tags = el("div", "tags");
    tags.appendChild(el("span", "tag tag-unit", unitLabel(item.unit)));
    tags.appendChild(el("span", "tag tag-type" + (item.type === "app" ? " is-app" : ""), TYPES[item.type]));

    var open = el("a", "btn btn-open", "開く");
    open.href = item.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.setAttribute("aria-label", item.name + " を新しいタブで開く");

    var copy = el("button", "btn btn-copy", "URLをコピー");
    copy.type = "button";
    copy.setAttribute("aria-label", item.name + " のURLをコピー");
    var resetTimer;
    copy.addEventListener("click", function () {
      copyText(absoluteUrl(item.url)).then(function () {
        copy.textContent = "コピーしました";
        copy.classList.add("is-done");
        showToast("コピーしました：" + item.name);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () {
          copy.textContent = "URLをコピー";
          copy.classList.remove("is-done");
        }, 2000);
      }, function () {
        showToast("コピーできませんでした。「開く」で開いたページのURLを使ってください。");
      });
    });

    var actions = el("div", "actions");
    actions.appendChild(open);
    actions.appendChild(copy);

    card.appendChild(el("h2", null, item.name));
    card.appendChild(tags);
    card.appendChild(el("p", null, item.description));
    card.appendChild(actions);
    return card;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    // https でない環境・古いブラウザ向けの予備の方法
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) resolve(); else reject();
    });
  }

  var toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2200);
  }

  function matches(item) {
    if (state.unit !== "all" && item.unit !== state.unit) return false;
    var words = normalize(state.query).split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    var hay = normalize([item.name, item.description, unitLabel(item.unit), TYPES[item.type]].join(" "));
    return words.every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function render() {
    var shown = items.filter(matches);
    grid.innerHTML = "";
    shown.forEach(function (it) { grid.appendChild(makeCard(it)); });
    count.textContent = shown.length + " 件を表示中（全 " + items.length + " 件）";
    message.className = "message";
    message.textContent = "条件に合うものがありません。単元やキーワードを変えてみてください。";
    message.hidden = shown.length !== 0;
  }

  function showError(text) {
    count.textContent = "";
    message.className = "message is-error";
    message.textContent = text;
    message.hidden = false;
  }

  // データの書き間違いがあっても、正しい項目だけで表示を続ける
  function clean(data) {
    if (!Array.isArray(data)) throw new SyntaxError("items.json は [ ] で囲んだ一覧にしてください");
    var out = [];
    data.forEach(function (it, i) {
      if (!it || !it.name || !it.url) {
        console.warn("items.json の " + (i + 1) + " 件目に name か url がないため表示していません", it);
        return;
      }
      if (UNIT_CODES.indexOf(it.unit) === -1) {
        console.warn("items.json の " + (i + 1) + " 件目の unit が正しくないため「その他」に入れました", it);
      }
      out.push({
        name: String(it.name),
        description: String(it.description || ""),
        unit: UNIT_CODES.indexOf(it.unit) !== -1 ? it.unit : "other",
        type: it.type === "app" ? "app" : "site",
        url: String(it.url)
      });
    });
    return out;
  }

  search.addEventListener("input", function () {
    state.query = search.value.trim();
    render();
  });

  renderFilters();

  if (location.protocol === "file:") {
    showError("このページはファイルを直接開いても一覧が表示されません。GitHub Pages で公開したURLから開いてください。");
    return;
  }

  fetch("data/items.json", { cache: "no-cache" })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (data) {
      items = clean(data);
      renderFilters();
      render();
    })
    .catch(function (e) {
      console.error(e);
      showError(e instanceof SyntaxError
        ? "掲載一覧（data/items.json）の書き方に誤りがあり、表示できません。カンマや括弧を確認してください。"
        : "掲載一覧を読み込めませんでした。時間をおいて再読み込みしてください。");
    });
})();

/* =====================================================================
 *  충북 청년 나침반 — 애플리케이션 로직
 *  핵심기능 ① AI 입지 추천·업종 컨설팅
 *  핵심기능 ② 정밀 상권 분석 + 빈 점포·중개 원스톱 연결
 * ===================================================================== */

/* ---------- 유틸 ---------- */
const $  = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const regionById = (id) => REGIONS.find((r) => r.id === id);

/* 지표 정규화: 모든 지표를 0~1 의 "좋음" 방향으로 통일
 *  - 높을수록 좋은 지표(foot/survival/access)는 그대로 min-max
 *  - 낮을수록 좋은 지표(competition/rent)는 반전
 *  - 공실률(vacancy)은 "기회(임대 협상·진입 여지)" 관점에서 높을수록 가점
 */
function normalize() {
  const keys = ["foot", "competition", "vacancy", "survival", "rent", "access"];
  const ranges = {};
  keys.forEach((k) => {
    const vals = REGIONS.map((r) => r[k]);
    ranges[k] = { min: Math.min(...vals), max: Math.max(...vals) };
  });
  const norm = {};
  REGIONS.forEach((r) => {
    const n = {};
    keys.forEach((k) => {
      const { min, max } = ranges[k];
      let v = max === min ? 0.5 : (r[k] - min) / (max - min);
      if (k === "competition" || k === "rent") v = 1 - v; // 낮을수록 좋음 → 반전
      n[k] = v;
    });
    norm[r.id] = n;
  });
  return norm;
}
const NORM = normalize();

/* 업종별 입지 적합도 점수(0~100) + 지표별 기여도 산출 */
function scoreRegion(regionId, industryKey) {
  const w = INDUSTRIES[industryKey].weights;
  const n = NORM[regionId];
  let total = 0, wsum = 0;
  const breakdown = {};
  Object.keys(w).forEach((k) => {
    if (n[k] === undefined) return;
    const contrib = n[k] * w[k];
    breakdown[k] = contrib;
    total += contrib;
    wsum += w[k];
  });
  const score = Math.round((total / wsum) * 100);
  return { score, breakdown };
}

/* 모든 지역 순위 산출 */
function rankRegions(industryKey, budget) {
  return REGIONS.map((r) => {
    const { score, breakdown } = scoreRegion(r.id, industryKey);
    // 예산(임대료) 적합도 보정: 예산 미만이면 가점, 초과하면 감점
    let budgetFit = 0;
    if (budget) {
      const monthly = Math.round(r.rent * 8); // 대략적인 월 임대료 환산(만원)
      budgetFit = monthly <= budget ? 4 : -Math.min(12, Math.round((monthly - budget) / 8));
    }
    return { region: r, score: Math.max(0, Math.min(100, score + budgetFit)), rawScore: score, breakdown };
  }).sort((a, b) => b.score - a.score);
}

/* 지표 라벨 */
const METRIC_LABEL = {
  foot: "유동인구", competition: "경쟁 여유도", vacancy: "공실 기회",
  survival: "생존율", rent: "임대료 경쟁력", access: "교통 접근성",
};

/* ---------- AI 자연어 컨설팅 생성기 ----------
 * 스코어링 결과(정량)를 LLM 스타일 자연어 리포트(정성)로 변환.
 * 실제 서비스에서는 LLM API에 지표 컨텍스트를 주입해 생성합니다.
 */
function buildConsulting(top, industryKey) {
  const ind = INDUSTRIES[industryKey];
  const r = top.region;
  const b = top.breakdown;
  // 가장 기여도 높은 지표 2개, 약점 1개
  const sorted = Object.entries(b).sort((a, c) => c[1] - a[1]);
  const strong = sorted.slice(0, 2).map(([k]) => METRIC_LABEL[k]);
  const weak = sorted[sorted.length - 1][0];

  const grade = top.score >= 80 ? "매우 우수" : top.score >= 65 ? "우수" : top.score >= 50 ? "양호" : "신중 검토";

  return `**${r.name}**를 ${ind.label} 창업 1순위로 추천합니다. 입지 적합도 **${top.score}점(${grade})**입니다.

이 지역은 특히 **${strong.join("**과 **")}** 측면에서 강점을 보입니다. ${r.name}의 유동인구 지수는 ${r.foot}, 5년 생존율은 ${r.survival}%로 분석되었으며, 평균 임대료는 3.3㎡당 ${r.rent}만원 수준입니다. ${ind.tip}

다만 **${METRIC_LABEL[weak]}** 지표는 상대적으로 보완이 필요합니다. ${r.note}

현재 ${r.name}의 공실률은 ${r.vacancy}%로, 빈 점포 협상 시 임대 조건에서 유리한 위치를 확보할 수 있습니다. 아래 '빈 점포 · 중개 연결'에서 실제 매물을 확인하고 중개인 상담까지 원스톱으로 진행하세요.`;
}

/* ====================================================================
 *  렌더링 — 네비게이션 / 섹션 전환
 * ==================================================================== */
function initNav() {
  $$(".nav-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showSection(link.dataset.section);
    });
  });
  $$("[data-goto]").forEach((btn) =>
    btn.addEventListener("click", () => showSection(btn.dataset.goto))
  );
}

/* 섹션 전환 — 차트가 숨김 상태(0px)에서 초기화된 경우 표시 직후 리사이즈 */
function showSection(target) {
  $$(".nav-link").forEach((l) => l.classList.toggle("active", l.dataset.section === target));
  $$(".section").forEach((s) => s.classList.toggle("active", s.id === target));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (target === "dashboard") {
    // 숨김 상태에서는 차트 컨테이너가 0px이므로, 레이아웃이 확정되어
    // 실제 폭이 잡힐 때까지 rAF로 기다린 뒤 차트를 그린다.
    whenSized($(".chart-box"), () => renderDashboard($("#dashIndustry").value || "cafe"));
  }
}

/* el 의 폭이 0보다 커질 때까지 rAF로 대기한 후 콜백 실행(최대 ~1초) */
function whenSized(el, cb, tries = 60) {
  if (!el) return;
  if (el.clientWidth > 0 || tries <= 0) { cb(); return; }
  requestAnimationFrame(() => whenSized(el, cb, tries - 1));
}

/* ====================================================================
 *  기능 ① AI 입지 추천
 * ==================================================================== */
let lastRanking = null;

function initRecommender() {
  // 업종 칩 렌더
  const chipWrap = $("#industryChips");
  Object.entries(INDUSTRIES).forEach(([key, v], i) => {
    const chip = document.createElement("button");
    chip.className = "chip" + (i === 0 ? " selected" : "");
    chip.dataset.key = key;
    chip.innerHTML = `<span>${v.icon}</span>${v.label}`;
    chip.addEventListener("click", () => {
      $$(".chip", chipWrap).forEach((c) => c.classList.remove("selected"));
      chip.classList.add("selected");
    });
    chipWrap.appendChild(chip);
  });

  $("#recommendBtn").addEventListener("click", runRecommend);
}

function runRecommend() {
  const industryKey = $(".chip.selected", $("#industryChips"))?.dataset.key || "cafe";
  const budget = parseInt($("#budgetInput").value, 10) || 0;
  const ranking = rankRegions(industryKey, budget);
  lastRanking = { ranking, industryKey };

  // AI 컨설팅 카드
  const top = ranking[0];
  $("#consultCard").innerHTML = `
    <div class="consult-head">
      <div class="ai-badge">🧭 AI 컨설팅</div>
      <div class="consult-score">
        <div class="score-num">${top.score}</div>
        <div class="score-lbl">적합도</div>
      </div>
    </div>
    <div class="consult-body">${mdToHtml(buildConsulting(top, industryKey))}</div>
  `;

  // 순위 리스트
  const list = $("#rankList");
  list.innerHTML = "";
  ranking.forEach((item, i) => {
    const r = item.region;
    const bars = Object.entries(item.breakdown)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => {
        const pct = Math.round((v / Math.max(...Object.values(item.breakdown))) * 100);
        return `<div class="mini-metric"><span>${METRIC_LABEL[k]}</span>
                  <div class="mini-bar"><i style="width:${pct}%"></i></div></div>`;
      }).join("");
    const row = document.createElement("div");
    row.className = "rank-row" + (i === 0 ? " best" : "");
    row.innerHTML = `
      <div class="rank-no">${i + 1}</div>
      <div class="rank-main">
        <div class="rank-name">${r.name} ${i === 0 ? '<span class="tag-best">1순위</span>' : ""}</div>
        <div class="rank-note">${r.note}</div>
        <div class="mini-metrics">${bars}</div>
      </div>
      <div class="rank-score">
        <div class="rs-num">${item.score}</div>
        <div class="rs-ring" style="--p:${item.score}"></div>
      </div>`;
    list.appendChild(row);
  });

  $("#recResult").classList.add("show");
  // 지도/대시보드 동기화
  renderMap(industryKey);
  $("#mapIndustryLabel").textContent = INDUSTRIES[industryKey].label;
}

/* 간단 마크다운(**bold**, 줄바꿈) → HTML */
function mdToHtml(s) {
  return s
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .split("\n\n").map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
}

/* ====================================================================
 *  기능 ① 지도 시각화 — 공실률 핀 + 지역별 순위
 * ==================================================================== */
function initMap() {
  renderMap("cafe");
  renderVacancyRanking();
}

function renderMap(industryKey) {
  const layer = $("#mapPins");
  layer.innerHTML = "";
  const ranking = rankRegions(industryKey, 0);
  const scoreMap = {};
  ranking.forEach((it) => (scoreMap[it.region.id] = it.score));

  REGIONS.forEach((r) => {
    const score = scoreMap[r.id];
    const pin = document.createElement("button");
    // 점수 → 색상(낮음 빨강 ~ 높음 초록)
    const hue = Math.round((score / 100) * 130);
    pin.className = "map-pin";
    pin.style.left = r.pos.x + "%";
    pin.style.top = r.pos.y + "%";
    pin.style.setProperty("--c", `hsl(${hue} 70% 45%)`);
    pin.style.setProperty("--size", 24 + Math.round(r.vacancy * 1.4) + "px");
    pin.innerHTML = `<span class="pin-dot"></span><span class="pin-label">${r.name}<b>${score}</b></span>`;
    pin.addEventListener("click", () => showRegionPopup(r, score, industryKey));
    layer.appendChild(pin);
  });
}

function showRegionPopup(r, score, industryKey) {
  const stores = VACANT_STORES.filter((s) => s.region === r.id);
  $("#regionPopup").innerHTML = `
    <button class="popup-close" onclick="document.getElementById('regionPopup').classList.remove('show')">✕</button>
    <h3>${r.name} <span class="pop-score">적합도 ${score}</span></h3>
    <p class="pop-note">${r.note}</p>
    <div class="pop-grid">
      <div><b>${r.vacancy}%</b><span>공실률</span></div>
      <div><b>${r.foot}</b><span>유동인구</span></div>
      <div><b>${r.survival}%</b><span>생존율</span></div>
      <div><b>${r.rent}만</b><span>임대료/3.3㎡</span></div>
    </div>
    <div class="pop-stores">${stores.length ? `빈 점포 ${stores.length}건` : "등록된 빈 점포 없음"}</div>
  `;
  $("#regionPopup").classList.add("show");
}

function renderVacancyRanking() {
  const sorted = [...REGIONS].sort((a, b) => b.vacancy - a.vacancy);
  const max = sorted[0].vacancy;
  $("#vacancyRank").innerHTML = sorted.map((r, i) => `
    <div class="vac-row">
      <span class="vac-no">${i + 1}</span>
      <span class="vac-name">${r.name}</span>
      <div class="vac-bar"><i style="width:${(r.vacancy / max) * 100}%"></i></div>
      <span class="vac-val">${r.vacancy}%</span>
    </div>`).join("");
}

/* ====================================================================
 *  기능 ② 상권 분석 대시보드 (Chart.js)
 * ==================================================================== */
let charts = {};
function initDashboard() {
  const sel = $("#dashIndustry");
  Object.entries(INDUSTRIES).forEach(([k, v]) => {
    const o = document.createElement("option");
    o.value = k; o.textContent = `${v.icon} ${v.label}`;
    sel.appendChild(o);
  });
  sel.addEventListener("change", () => renderDashboard(sel.value));
  renderDashboard("cafe");
}

function renderDashboard(industryKey) {
  const months = ["1","2","3","4","5","6","7","8","9","10","11","12"];
  const survival = [...REGIONS].sort((a, b) => b.survival - a.survival);
  const rentSorted = [...REGIONS].sort((a, b) => a.rent - b.rent);

  drawChart("seasonChart", "line", {
    labels: months.map((m) => m + "월"),
    datasets: [{
      label: INDUSTRIES[industryKey].label + " 수요 지수",
      data: SEASONALITY[industryKey],
      borderColor: "#2f6fed", backgroundColor: "rgba(47,111,237,.12)",
      fill: true, tension: .4, pointRadius: 3,
    }],
  }, { yTitle: "지수(100=평균)" });

  drawChart("survivalChart", "bar", {
    labels: survival.map((r) => r.name),
    datasets: [{ label: "5년 생존율(%)", data: survival.map((r) => r.survival),
      backgroundColor: survival.map((_, i) => i < 3 ? "#1f9d6b" : "#9fc7b3") }],
  }, { yTitle: "%" });

  drawChart("rentChart", "bar", {
    labels: rentSorted.map((r) => r.name),
    datasets: [{ label: "임대료(만원/3.3㎡)", data: rentSorted.map((r) => r.rent),
      backgroundColor: rentSorted.map((_, i) => i < 3 ? "#2f6fed" : "#a9c0ef") }],
  }, { yTitle: "만원" });

  // 매출 추정(유동인구·생존율·업종가중 기반 간이 추정)
  const w = INDUSTRIES[industryKey].weights;
  const sales = [...REGIONS].map((r) => ({
    name: r.name,
    val: Math.round((r.foot * 0.6 + r.survival * 0.4) * (1 + (w.foot || 0)) * 12),
  })).sort((a, b) => b.val - a.val);
  drawChart("salesChart", "bar", {
    labels: sales.map((r) => r.name),
    datasets: [{ label: "월 매출 추정 지수", data: sales.map((r) => r.val),
      backgroundColor: sales.map((_, i) => i < 3 ? "#e08a1e" : "#f0cd9a") }],
  }, { yTitle: "지수" });
}

function drawChart(id, type, data, opts = {}) {
  const ctx = document.getElementById(id);
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(ctx, {
    type, data,
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: true, labels: { font: { size: 11 } } } },
      scales: {
        y: { beginAtZero: type === "bar", title: { display: !!opts.yTitle, text: opts.yTitle, font: { size: 10 } },
             ticks: { font: { size: 10 } } },
        x: { ticks: { font: { size: 10 }, maxRotation: 60, minRotation: 0 } },
      },
    },
  });
}

/* ====================================================================
 *  기능 ② 빈 점포 · 부동산 중개 원스톱 연결
 * ==================================================================== */
function initStores() {
  const filter = $("#storeFilter");
  const o0 = document.createElement("option");
  o0.value = ""; o0.textContent = "전체 업종";
  filter.appendChild(o0);
  Object.entries(INDUSTRIES).forEach(([k, v]) => {
    const o = document.createElement("option");
    o.value = k; o.textContent = `${v.icon} ${v.label}`;
    filter.appendChild(o);
  });
  filter.addEventListener("change", () => renderStores(filter.value));
  renderStores("");
}

function renderStores(industryKey) {
  const list = industryKey ? VACANT_STORES.filter((s) => s.suit.includes(industryKey)) : VACANT_STORES;
  $("#storeList").innerHTML = list.map((s) => {
    const r = regionById(s.region);
    const tags = s.suit.map((k) => `<span class="suit-tag">${INDUSTRIES[k].icon} ${INDUSTRIES[k].label}</span>`).join("");
    return `
    <div class="store-card">
      <div class="store-top">
        <div>
          <div class="store-region">${r.name}</div>
          <div class="store-name">${s.name}</div>
        </div>
        <div class="store-vac">공실률 ${r.vacancy}%</div>
      </div>
      <div class="store-specs">
        <span>📐 ${s.area}평</span>
        <span>💰 월 ${s.rent}만원</span>
        <span>🔑 보증 ${s.deposit}만원</span>
      </div>
      <div class="store-suits">${tags}</div>
      <div class="store-broker">
        <div><b>${s.broker}</b><span>${s.phone}</span></div>
        <button class="broker-btn" onclick="connectBroker('${s.broker}','${s.phone}','${s.name}')">상담 연결</button>
      </div>
    </div>`;
  }).join("") || `<p class="empty">해당 업종에 적합한 빈 점포가 없습니다.</p>`;
}

function connectBroker(broker, phone, store) {
  alert(`📞 원스톱 중개 연결\n\n중개사무소: ${broker}\n연락처: ${phone}\n대상 매물: ${store}\n\n실제 서비스에서는 인앱 채팅·상담 예약·계약 진행까지 연결됩니다.`);
}

/* ====================================================================
 *  공공데이터 출처 테이블
 * ==================================================================== */
function initSources() {
  $("#sourceTable").innerHTML = DATA_SOURCES.map((d) => `
    <tr>
      <td><b>${d.name}</b></td>
      <td>${d.field}</td>
      <td>${d.freq}</td>
      <td>${d.org}<br><span class="src-url">${d.url}</span></td>
      <td><span class="src-weight ${d.weight === "핵심" ? "core" : ""}">${d.weight}</span></td>
    </tr>`).join("");
}

/* ---------- 부팅 ---------- */
window.addEventListener("DOMContentLoaded", () => {
  initNav();
  initRecommender();
  initMap();
  initDashboard();
  initStores();
  initSources();
  runRecommend(); // 초기 추천 1회 실행
});

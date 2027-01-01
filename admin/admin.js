/* ==========================================================================
   사장님 AI 관리자 (BOSS AI Admin) 로직
   · 본 앱과 같은 localStorage(boss_ai_v1)를 공유 → 요금제·공지 수정이 앱에 실시간 반영
   · 첫 접속 시 안내용 샘플 시드 1회 생성 (실제 데이터와 합산)
   ========================================================================== */
(function () {
  'use strict';

  var D = window.BOSS_DATA;
  var LS_KEY = 'boss_ai_v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function monthKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function comma(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
  function won(n) { return comma(Math.round(Number(n) || 0)) + '원'; }
  function uid(p) { return (p || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function pct(a, b) { return b ? Math.round(a / b * 1000) / 10 + '%' : '0%'; }

  // ---------- 상태 ----------
  function defaultSettings() { return { copyCost: 12, imageCost: 85, shortsCost: 1800, smsCost: 18, serverCost: 330000 }; }
  function defaultAdmin() { return { seeded: false, seed: null, settings: defaultSettings() }; }
  function blankState() {
    return {
      v: 1, createdAt: new Date().toISOString(), plans: D.defaultPlans(),
      notices: [
        { id: 'n_welcome', title: '사장님 AI 1단계 서비스 오픈!', body: '홍보는 AI에게, 사장님은 매출에 집중하세요!\n\n• AI 광고 이미지 만들기 — 상품 사진·가격 그대로 고화질 PNG\n• AI 홍보글 작성 — 블로그·인스타·문자 등 12개 채널\n• 할인 쿠폰 발행 — 고유번호 + QR, 사용 처리까지\n• 단골고객·예약·매출 관리와 AI 상담\n\n지금 무료 요금제로 바로 시작해 보세요.', date: '2027-01-01', read: false },
        { id: 'n_ext', title: '외부 연동이 필요한 기능 안내', body: '실제 결제(PG), 문자 발송, 소셜 로그인, AI 배경·영상 생성, 우리동네 모아 연동은 외부 서비스 연결 후 제공됩니다.\n현재 버전은 이 기기 브라우저에 저장되는 1단계 체험판입니다.', date: '2027-01-01', read: false }
      ],
      users: [], stores: [], storeData: {}, payments: [], currentUserId: null, currentStoreId: null,
      admin: defaultAdmin()
    };
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return blankState();
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return blankState();
      var d = blankState();
      Object.keys(d).forEach(function (k) { if (s[k] == null) s[k] = d[k]; });
      if (!Array.isArray(s.plans) || s.plans.length !== 4) s.plans = d.plans;
      s.plans.forEach(function (p) { if (!p.limits) p.limits = { copy: 0, image: 0, shorts: 0, sms: 0 }; if (p.id === 'premium' && p.recommended == null) p.recommended = true; });
      if (!s.admin || typeof s.admin !== 'object') s.admin = defaultAdmin();
      if (!s.admin.settings) s.admin.settings = defaultSettings();
      if (!Array.isArray(s.notices)) s.notices = d.notices;
      if (!Array.isArray(s.users)) s.users = [];
      if (!Array.isArray(s.stores)) s.stores = [];
      if (!s.storeData || typeof s.storeData !== 'object') s.storeData = {};
      if (!Array.isArray(s.payments)) s.payments = [];
      return s;
    } catch (e) { return blankState(); }
  }
  var state = blankState();
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); return true; }
    catch (e) { toast('저장 공간이 부족해요. 샘플 초기화를 시도해 주세요.', 'err'); return false; }
  }

  // ---------- 안내용 샘플 시드 (1회) ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var BASE_PRICES = { free: 0, basic: 9900, premium: 29900, business: 49900 };
  var BASE_PLAN_NAMES = { free: '무료', basic: '베이직', premium: '프리미엄', business: '비즈니스' };

  function buildSeed() {
    var rnd = mulberry32(20270101);
    var names = ['김찬호', '이미경', '박성호', '최영자', '정대성', '강미숙', '조현우', '윤서연', '장동혁', '임정희', '한지훈', '오은영', '서동주', '신유리', '권태호', '황보라', '안재현', '송미란', '전우성', '홍지영'];
    var regions = ['안산시 단원구', '안산시 상록구', '수원시 권선구', '시흥시', '안양시 만안구', '화성시', '부천시', '인천시 남동구'];
    var prefixes = ['오리온', '단원', '중앙', '행복', '우리', '정성', '한결', '새봄', '동네', '큰집', '소담', '미소', '하늘', '온누리', '늘봄', '참좋은', '해맑은', '다온', '가온', '보람'];
    var today = new Date();
    var members = [], payments = [];
    var N = 68;
    for (var i = 0; i < N; i++) {
      var cat = D.CATEGORIES[Math.floor(rnd() * D.CATEGORIES.length)];
      var daysAgo = Math.floor(rnd() * 170);
      var jd = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
      var r = rnd();
      var planId = r < 0.70 ? 'free' : (r < 0.85 ? 'basic' : (r < 0.95 ? 'premium' : 'business'));
      var region = regions[Math.floor(rnd() * regions.length)];
      var m = {
        id: 'sm_' + (i + 1), sample: true,
        name: names[Math.floor(rnd() * names.length)],
        storeName: prefixes[Math.floor(rnd() * prefixes.length)] + ' ' + cat.name.split('·')[0],
        category: cat.name, region: region, planId: planId,
        joinedAt: todayStr(jd), restricted: false,
        phone: '010-' + (1000 + Math.floor(rnd() * 9000)) + '-' + (1000 + Math.floor(rnd() * 9000))
      };
      members.push(m);
      if (planId !== 'free') {
        var y = jd.getFullYear(), mo = jd.getMonth();
        var guard = 0;
        while (guard++ < 24 && (y < today.getFullYear() || (y === today.getFullYear() && mo <= today.getMonth()))) {
          var day = Math.min(jd.getDate(), 28);
          var pd = new Date(y, mo, day);
          if (pd <= today) {
            payments.push({ id: 'sp_' + (payments.length + 1), date: todayStr(pd), memberId: m.id, memberName: m.name, storeName: m.storeName, planId: planId, planName: BASE_PLAN_NAMES[planId], amount: BASE_PRICES[planId], sample: true });
          }
          mo++; if (mo > 11) { mo = 0; y++; }
        }
      }
    }
    // 오늘(현재 날짜) 결제가 하나도 없으면 샘플 결제 2건 추가
    var tStr = todayStr(today);
    if (!payments.some(function (p) { return p.date === tStr; })) {
      payments.push({ id: 'sp_t1', date: tStr, memberId: members[1].id, memberName: members[1].name, storeName: members[1].storeName, planId: 'premium', planName: '프리미엄', amount: BASE_PRICES.premium, sample: true });
      payments.push({ id: 'sp_t2', date: tStr, memberId: members[2].id, memberName: members[2].name, storeName: members[2].storeName, planId: 'basic', planName: '베이직', amount: BASE_PRICES.basic, sample: true });
    }
    return { createdAt: new Date().toISOString(), members: members, payments: payments, usage: { copy: 1180, image: 512, shorts: 17, sms: 1620 } };
  }
  function ensureSeed() {
    if (!state.admin) state.admin = defaultAdmin();
    if (!state.admin.settings) state.admin.settings = defaultSettings();
    if (!state.admin.seeded || !state.admin.seed) {
      state.admin.seed = buildSeed();
      state.admin.seeded = true;
      save();
    }
  }

  // ---------- 데이터 접근 ----------
  function findPlan(id) { for (var i = 0; i < state.plans.length; i++) if (state.plans[i].id === id) return state.plans[i]; return null; }
  function planName(id) { var p = findPlan(id); return p ? p.name : id; }
  function planPrice(id) { var p = findPlan(id); return p ? (Number(p.price) || 0) : 0; }
  function isPaidMember(m) { return m.planId !== 'free' && planPrice(m.planId) > 0; }
  function realMembers() {
    var out = [], usersById = {}, seen = {};
    (state.users || []).forEach(function (u) { usersById[u.id] = u; });
    (state.stores || []).forEach(function (st) {
      var u = usersById[st.ownerId]; if (!u) return;
      seen[u.id] = 1;
      var d = state.storeData && state.storeData[st.id] ? state.storeData[st.id] : null;
      out.push({ id: 'real_' + st.id, sample: false, userId: u.id, storeId: st.id, name: st.ownerName || u.name || '회원', storeName: st.name || '(이름 없음)', category: st.category || '기타 업종', region: D.regionOf(st.address || ''), planId: d && d.planId ? d.planId : 'free', joinedAt: String(u.createdAt || st.createdAt || '').slice(0, 10), restricted: !!u.restricted, phone: u.phone || '' });
    });
    (state.users || []).forEach(function (u) {
      if (seen[u.id]) return;
      out.push({ id: 'real_u_' + u.id, sample: false, userId: u.id, storeId: null, name: u.name || '회원', storeName: '(매장 미등록)', category: '기타 업종', region: '-', planId: 'free', joinedAt: String(u.createdAt || '').slice(0, 10), restricted: !!u.restricted, phone: u.phone || '' });
    });
    return out;
  }
  function allMembers() { return (state.admin.seed ? state.admin.seed.members : []).concat(realMembers()); }
  function allPayments() {
    var sp = (state.admin.seed ? state.admin.seed.payments : []).map(function (p) { return { id: p.id, date: p.date, memberName: p.memberName, storeName: p.storeName, planId: p.planId, planName: p.planName || planName(p.planId), amount: Number(p.amount) || 0, sample: true }; });
    var rp = (state.payments || []).map(function (p) { return { id: p.id, date: String(p.date || '').slice(0, 10), memberName: p.storeName || '실제 회원', storeName: p.storeName || '-', planId: p.planId, planName: p.planName || planName(p.planId), amount: Number(p.amount) || 0, sample: false }; });
    return sp.concat(rp);
  }
  function usageTotals() {
    var base = { copy: 0, image: 0, shorts: 0, sms: 0 };
    if (state.admin.seed && state.admin.seed.usage) Object.keys(base).forEach(function (k) { base[k] = Number(state.admin.seed.usage[k]) || 0; });
    var mk = monthKey();
    Object.keys(state.storeData || {}).forEach(function (sid) {
      var d = state.storeData[sid];
      var u = d && d.usage && d.usage[mk] ? d.usage[mk] : null;
      if (u) Object.keys(base).forEach(function (k) { base[k] += Number(u[k]) || 0; });
    });
    return base;
  }
  function costSummary() {
    var s = state.admin.settings, u = usageTotals();
    var ai = u.copy * (Number(s.copyCost) || 0) + u.image * (Number(s.imageCost) || 0) + u.shorts * (Number(s.shortsCost) || 0);
    var sms = u.sms * (Number(s.smsCost) || 0);
    var server = Number(s.serverCost) || 0;
    return { u: u, ai: ai, sms: sms, server: server, total: ai + sms + server };
  }

  // ---------- UI helpers ----------
  var toastTimer = null;
  function toast(msg, kind) {
    var el = $('#adToast'); if (!el) return;
    el.textContent = msg;
    el.className = 'ad-toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }
  var modalCb = null;
  function adConfirm(title, body, okText, cb) {
    modalCb = cb;
    $('#adModalTitle').textContent = title;
    $('#adModalBody').textContent = body;
    $('#adModalFoot').innerHTML = '<button type="button" class="ad-btn ad-btn-outline" data-act="modal-no">취소</button><button type="button" class="ad-btn ad-btn-primary" data-act="modal-yes">' + esc(okText || '확인') + '</button>';
    $('#adModal').classList.add('show');
  }
  function adModalClose() { $('#adModal').classList.remove('show'); modalCb = null; }
  function kpi(label, value, sub, cls) {
    return '<div class="ad-kpi' + (cls ? ' ' + cls : '') + '"><div class="kl">' + label + '</div><div class="kv">' + value + '</div><div class="ks">' + (sub || '') + '</div></div>';
  }
  function hbars(items) {
    var max = Math.max.apply(null, items.map(function (i) { return i.count; }).concat([1]));
    return items.map(function (it) {
      return '<div class="hbar"><span class="hl">' + esc(it.label) + '</span><div class="hb"><i style="width:' + (it.count > 0 ? Math.max(3, Math.round(it.count / max * 100)) : 0) + '%"></i></div><span class="hv">' + it.count + '명 · ' + it.pct + '</span></div>';
    }).join('');
  }

  // ---------- 대시보드 ----------
  function renderDash() {
    var members = allMembers(), pays = allPayments();
    var today = todayStr(), mk = monthKey(), yr = today.slice(0, 4);
    var sum = function (arr) { return arr.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0); };
    var total = members.length;
    var newMonth = members.filter(function (m) { return String(m.joinedAt || '').slice(0, 7) === mk; }).length;
    var paidMembers = members.filter(isPaidMember);
    var paid = paidMembers.length, free = total - paid;
    var conv = total ? (paid / total * 100) : 0;
    var todayPays = pays.filter(function (p) { return p.date === today; });
    var monthPays = pays.filter(function (p) { return String(p.date).slice(0, 7) === mk; });
    var yearPays = pays.filter(function (p) { return String(p.date).slice(0, 4) === yr; });
    var todayRev = sum(todayPays), monthRev = sum(monthPays), yearRev = sum(yearPays);

    $('#dashKpis').innerHTML = [
      kpi('👥 전체 가입자', comma(total) + '<small>명</small>', '실제 ' + realMembers().length + '명 · 샘플 ' + (state.admin.seed ? state.admin.seed.members.length : 0) + '명'),
      kpi('🆕 이번 달 신규', comma(newMonth) + '<small>명</small>', mk.replace('-', '.') + ' 가입'),
      kpi('🆓 무료 회원', comma(free) + '<small>명</small>', '전체의 ' + pct(free, total)),
      kpi('⭐ 유료 회원', comma(paid) + '<small>명</small>', '베이직·프리미엄·비즈니스'),
      kpi('📈 유료 전환율', conv.toFixed(1) + '<small>%</small>', '유료 ' + paid + ' / 전체 ' + total),
      kpi('💰 오늘 결제금액', won(todayRev), today + ' · ' + todayPays.length + '건'),
      kpi('📅 이번 달 결제금액', won(monthRev), monthPays.length + '건', 'brand'),
      kpi('🗓️ 올해 결제금액', won(yearRev), yr + '년 누적 · 전체 ' + won(sum(pays)))
    ].join('');

    var cs = costSummary();
    var profit = monthRev - cs.total;
    $('#dashCosts').innerHTML = [
      kpi('이번 달 매출', won(monthRev), monthPays.length + '건'),
      kpi('🤖 AI 비용', won(cs.ai), '홍보글 ' + comma(cs.u.copy) + ' · 이미지 ' + comma(cs.u.image) + ' · 쇼츠 ' + comma(cs.u.shorts)),
      kpi('✉️ 문자 비용', won(cs.sms), comma(cs.u.sms) + '건 × ' + won(state.admin.settings.smsCost)),
      kpi('🖥️ 서버비', won(cs.server), '월 고정'),
      kpi('📊 예상 영업이익', won(profit), profit >= 0 ? '매출 − (AI·문자·서버비)' : '비용이 매출보다 큽니다', profit >= 0 ? 'profit' : 'neg')
    ].join('');
    $('#dashCostNote').textContent = '※ 이번 달 사용량 = 샘플 사용량(홍보글 ' + comma(cs.u.copy) + '·이미지 ' + comma(cs.u.image) + '·쇼츠 ' + comma(cs.u.shorts) + '·문자 ' + comma(cs.u.sms) + ') 기준 추정. 단가는 [원가·단가] 탭에서 바꿀 수 있으며 비용·세금 제외 단순 추정입니다.';

    // 월별 결제금액 막대 그래프 (최근 12개월)
    var cols = [], now = new Date();
    for (var j = 11; j >= 0; j--) {
      var dm = new Date(now.getFullYear(), now.getMonth() - j, 1);
      var key = dm.getFullYear() + '-' + pad2(dm.getMonth() + 1);
      var v = sum(pays.filter(function (p) { return String(p.date).slice(0, 7) === key; }));
      cols.push({ label: (dm.getMonth() === 0 ? String(dm.getFullYear()).slice(2) + '.' : '') + (dm.getMonth() + 1) + '월', val: v, isNow: j === 0 });
    }
    var maxRev = Math.max.apply(null, cols.map(function (c) { return c.val; }).concat([1]));
    $('#dashRevChart').innerHTML = cols.map(function (c) {
      var h = c.val > 0 ? Math.max(6, Math.round(c.val / maxRev * 120)) : 3;
      var vt = c.val > 0 ? (c.val >= 10000 ? Math.round(c.val / 10000) + '만' : comma(c.val)) : '';
      return '<div class="col' + (c.isNow ? ' now' : '') + '"><div class="cv">' + vt + '</div><div class="cb" style="height:' + h + 'px"></div><div class="cl">' + esc(c.label) + '</div></div>';
    }).join('');
    $('#dashRevChartNote').textContent = '이번 달 ' + won(monthRev) + ' (최대 ' + won(maxRev) + ')';

    // 요금제별 분포
    var planOrder = state.plans.map(function (p) { return p.id; });
    var planCounts = {};
    members.forEach(function (m) { planCounts[m.planId] = (planCounts[m.planId] || 0) + 1; });
    $('#dashPlanDist').innerHTML = hbars(planOrder.map(function (id) {
      var c = planCounts[id] || 0;
      return { label: planName(id) + (id === 'free' ? '' : ' (' + won(planPrice(id)) + ')'), count: c, pct: pct(c, total) };
    }));

    // 업종별 TOP 6
    var catCounts = {};
    members.forEach(function (m) { catCounts[m.category || '기타 업종'] = (catCounts[m.category || '기타 업종'] || 0) + 1; });
    var catArr = Object.keys(catCounts).map(function (k) { return { label: k, count: catCounts[k] }; }).sort(function (a, b) { return b.count - a.count; });
    var catTop = catArr.slice(0, 6);
    if (catArr.length > 6) {
      var rest = catArr.slice(6).reduce(function (a, b) { return a + b.count; }, 0);
      catTop.push({ label: '그 외 ' + (catArr.length - 6) + '개 업종', count: rest });
    }
    $('#dashCatDist').innerHTML = hbars(catTop.map(function (c) { return { label: c.label, count: c.count, pct: pct(c.count, total) }; }));

    // 지역별 TOP 6
    var regCounts = {};
    members.forEach(function (m) { var k = m.region || '-'; regCounts[k] = (regCounts[k] || 0) + 1; });
    var regArr = Object.keys(regCounts).map(function (k) { return { label: k, count: regCounts[k] }; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
    $('#dashRegionDist').innerHTML = hbars(regArr.map(function (c) { return { label: c.label, count: c.count, pct: pct(c.count, total) }; }));

    // 최근 결제 내역
    var recent = pays.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)); }).slice(0, 8);
    $('#dashRecentPay').innerHTML = '<thead><tr><th>결제일</th><th>회원</th><th>상호</th><th>요금제</th><th class="num">금액</th><th>구분</th></tr></thead><tbody>' +
      (recent.length ? recent.map(function (p) {
        return '<tr><td class="mut">' + esc(p.date) + '</td><td><b>' + esc(p.memberName) + '</b></td><td class="mut">' + esc(p.storeName) + '</td><td>' + esc(p.planName) + '</td><td class="num">' + won(p.amount) + '</td><td><span class="ad-pill ' + (p.sample ? 'light' : '') + '">' + (p.sample ? '샘플' : '실제') + '</span></td></tr>';
      }).join('') : '<tr><td colspan="6" class="mut">결제 내역이 없습니다.</td></tr>') + '</tbody>';

    $('#dashUpdated').textContent = '기준: ' + today + ' ' + pad2(new Date().getHours()) + ':' + pad2(new Date().getMinutes());
  }

  // ---------- 회원 관리 ----------
  var memFilter = { q: '', tab: 'all' };
  function renderMembers() {
    var all = allMembers();
    var q = memFilter.q.trim().toLowerCase();
    var list = all.filter(function (m) {
      if (memFilter.tab === 'free' && isPaidMember(m)) return false;
      if (memFilter.tab === 'paid' && !isPaidMember(m)) return false;
      if (memFilter.tab === 'restricted' && !m.restricted) return false;
      if (q) {
        var hay = (m.storeName + ' ' + m.name + ' ' + m.category + ' ' + m.region + ' ' + m.phone).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    $('#membersCount').textContent = '표시 ' + list.length + '명 / 전체 ' + all.length + '명 (실제 ' + realMembers().length + '명)';
    var opts = state.plans.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + (p.price > 0 ? ' ' + won(p.price) : '') + '</option>'; }).join('');
    $('#memTable').innerHTML = '<thead><tr><th>상호명 / 대표</th><th>업종</th><th>지역</th><th>요금제</th><th>가입일</th><th>상태</th><th>구분</th></tr></thead><tbody>' +
      (list.length ? list.map(function (m) {
        var sel = opts.replace('value="' + m.planId + '"', 'value="' + m.planId + '" selected');
        return '<tr>' +
          '<td><b>' + esc(m.storeName) + '</b><div class="mut">' + esc(m.name) + ' · ' + esc(m.phone || '-') + '</div></td>' +
          '<td data-l="업종">' + esc(m.category) + '</td>' +
          '<td data-l="지역" class="mut">' + esc(m.region) + '</td>' +
          '<td data-l="요금제"><select data-act="mem-plan" data-id="' + esc(m.id) + '" aria-label="요금제 변경">' + sel + '</select></td>' +
          '<td data-l="가입일" class="mut">' + esc(m.joinedAt) + '</td>' +
          '<td data-l="상태"><button type="button" class="ad-btn ad-btn-xs ' + (m.restricted ? 'ad-btn-danger' : 'ad-btn-outline') + '" data-act="mem-restrict" data-id="' + esc(m.id) + '">' + (m.restricted ? '이용 제한 중' : '정상') + '</button></td>' +
          '<td data-l="구분"><span class="ad-pill ' + (m.sample ? 'light' : '') + '">' + (m.sample ? '샘플' : '실제') + '</span></td>' +
          '</tr>';
      }).join('') : '<tr><td colspan="7" class="mut" style="padding:24px;text-align:center">조건에 맞는 회원이 없습니다.</td></tr>') + '</tbody>';
  }
  function setMemberPlan(id, planId) {
    var seed = state.admin.seed;
    if (seed && id.indexOf('sm_') === 0) {
      var m = null;
      for (var i = 0; i < seed.members.length; i++) if (seed.members[i].id === id) m = seed.members[i];
      if (!m) return;
      var old = m.planId;
      m.planId = planId;
      if (planId !== 'free' && planPrice(planId) > 0 && old !== planId) {
        seed.payments.push({ id: 'sp_' + Date.now() + '_' + Math.floor(Math.random() * 99), date: todayStr(), memberId: m.id, memberName: m.name, storeName: m.storeName, planId: planId, planName: planName(planId), amount: planPrice(planId), sample: true });
      }
      save(); renderAll();
      toast(m.storeName + ' → ' + planName(planId) + ' 요금제로 변경했어요.', 'ok');
      return;
    }
    // 실제 회원
    var members = realMembers(), mem = null;
    for (var j = 0; j < members.length; j++) if (members[j].id === id) mem = members[j];
    if (!mem) return;
    if (mem.storeId) {
      var st = null;
      for (var k = 0; k < state.stores.length; k++) if (state.stores[k].id === mem.storeId) st = state.stores[k];
      if (!st) return;
      if (!state.storeData[mem.storeId]) state.storeData[mem.storeId] = {};
      state.storeData[mem.storeId].planId = planId;
      state.storeData[mem.storeId].planSince = todayStr();
      if (planId !== 'free' && planPrice(planId) > 0) {
        state.payments = state.payments || [];
        state.payments.push({ id: uid('pay'), storeId: st.id, storeName: st.name, planId: planId, planName: planName(planId), amount: planPrice(planId), date: new Date().toISOString(), sim: true });
      }
    } else if (mem.userId) {
      // 매장 미등록 회원은 무료 고정 (변경 불가 처리)
      toast('매장을 등록하지 않은 회원은 요금제를 바꿀 수 없어요. (무료 유지)', 'err');
      renderAll();
      return;
    }
    save(); renderAll();
    toast(mem.storeName + ' → ' + planName(planId) + ' 요금제로 변경했어요. (본 앱에 바로 반영)', 'ok');
  }
  function toggleRestrict(id) {
    var members = allMembers(), mem = null;
    for (var i = 0; i < members.length; i++) if (members[i].id === id) mem = members[i];
    if (!mem) return;
    if (mem.sample) {
      var seed = state.admin.seed;
      for (var a = 0; a < seed.members.length; a++) if (seed.members[a].id === id) seed.members[a].restricted = !seed.members[a].restricted;
    } else {
      for (var u = 0; u < state.users.length; u++) if (state.users[u].id === mem.userId) state.users[u].restricted = !state.users[u].restricted;
    }
    save(); renderAll();
    toast(mem.storeName + ' 이용 상태를 ' + (!mem.restricted ? '제한으로' : '정상으로') + ' 바꿨어요.', 'ok');
  }

  // ---------- 요금제·한도 ----------
  function renderPlans() {
    $('#plansEditor').innerHTML = state.plans.map(function (p) {
      var isReco = p.recommended === true || (p.id === 'premium' && p.recommended !== false);
      return '<div class="ad-plan' + (isReco ? ' reco' : '') + '" data-plan="' + p.id + '">' +
        '<div class="ad-plan-head"><b>' + esc(p.name) + ' <span class="ad-sub">(' + esc(p.id) + ')</span></b>' + (isReco ? '<span class="ad-pill">추천</span>' : '') + '</div>' +
        '<div class="ad-form grid2">' +
        '<div class="ad-field span2"><label>월 요금 (원)</label><input class="ad-input" data-plan-field="price" type="number" min="0" step="100" value="' + (Number(p.price) || 0) + '"></div>' +
        '<div class="ad-field"><label>AI 홍보글 월 한도 (회)</label><input class="ad-input" data-plan-field="copy" type="number" min="0" step="1" value="' + (p.limits.copy || 0) + '"></div>' +
        '<div class="ad-field"><label>AI 광고 이미지 월 한도 (회)</label><input class="ad-input" data-plan-field="image" type="number" min="0" step="1" value="' + (p.limits.image || 0) + '"></div>' +
        '<div class="ad-field"><label>AI 쇼츠 월 한도 (편)</label><input class="ad-input" data-plan-field="shorts" type="number" min="0" step="1" value="' + (p.limits.shorts || 0) + '"></div>' +
        '<div class="ad-field"><label>홍보 문자 월 한도 (건)</label><input class="ad-input" data-plan-field="sms" type="number" min="0" step="1" value="' + (p.limits.sms || 0) + '"></div>' +
        '<div class="ad-field span2"><label>요금제 소개 문구</label><input class="ad-input" data-plan-field="tag" value="' + esc(p.tag || '') + '"></div>' +
        '<label class="ad-check span2"><input type="checkbox" data-plan-field="recommended"' + (isReco ? ' checked' : '') + '> 추천 배지 표시</label>' +
        '</div></div>';
    }).join('');
  }
  function savePlans() {
    $$('#plansEditor .ad-plan').forEach(function (card) {
      var id = card.getAttribute('data-plan'), p = findPlan(id); if (!p) return;
      function num(field) {
        var el = card.querySelector('[data-plan-field="' + field + '"]');
        var v = Number(el && el.value);
        if (!isFinite(v) || v < 0) v = 0;
        return Math.round(v);
      }
      p.price = num('price');
      p.limits = { copy: num('copy'), image: num('image'), shorts: num('shorts'), sms: num('sms') };
      var tg = card.querySelector('[data-plan-field="tag"]'); if (tg) p.tag = tg.value.trim();
      var rc = card.querySelector('[data-plan-field="recommended"]'); p.recommended = !!(rc && rc.checked);
    });
    save(); renderAll();
    toast('요금제를 저장했어요. 본 앱의 요금제·결제 화면에 바로 반영됩니다.', 'ok');
  }

  // ---------- 공지사항 ----------
  var noticeEditingId = null;
  function renderNotices() {
    var list = state.notices.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    $('#noticeList').innerHTML = list.length ? list.map(function (n) {
      return '<div class="ad-notice"><div class="nt">' + esc(n.title) + (n.read ? '' : ' <span class="ad-pill">새 공지</span>') + '</div><div class="nd">' + esc(n.date || '') + '</div><div class="nb">' + esc(n.body || '') + '</div>' +
        '<div class="na"><button type="button" class="ad-btn ad-btn-xs ad-btn-light" data-act="notice-edit" data-id="' + esc(n.id) + '">✏️ 수정</button><button type="button" class="ad-btn ad-btn-xs ad-btn-danger" data-act="notice-del" data-id="' + esc(n.id) + '">삭제</button></div></div>';
    }).join('') : '<div class="ad-card" style="text-align:center;color:var(--muted)">등록된 공지사항이 없습니다.</div>';
    var btn = document.querySelector('[data-act="notice-save"]');
    if (btn) btn.textContent = noticeEditingId ? '💾 공지 수정 저장' : '📢 공지 등록';
    $('#noticeEditorTitle').textContent = noticeEditingId ? '공지 수정' : '새 공지 작성';
    $('#noticeEditState').textContent = noticeEditingId ? '수정 중' : '';
    var cancel = $('#noticeCancelBtn'); if (cancel) cancel.hidden = !noticeEditingId;
  }
  function resetNoticeEditor() {
    noticeEditingId = null;
    $('#ntTitle').value = ''; $('#ntBody').value = ''; $('#ntDate').value = todayStr();
    renderNotices();
  }
  function saveNotice() {
    var title = $('#ntTitle').value.trim(), body = $('#ntBody').value.trim(), date = $('#ntDate').value || todayStr();
    if (!title) { toast('공지 제목을 입력해 주세요.', 'err'); $('#ntTitle').focus(); return; }
    if (!body) { toast('공지 내용을 입력해 주세요.', 'err'); $('#ntBody').focus(); return; }
    if (noticeEditingId) {
      for (var i = 0; i < state.notices.length; i++) if (state.notices[i].id === noticeEditingId) {
        state.notices[i].title = title; state.notices[i].body = body; state.notices[i].date = date; state.notices[i].read = false;
      }
      toast('공지사항을 수정했어요.', 'ok');
    } else {
      state.notices.unshift({ id: uid('n'), title: title, body: body, date: date, read: false });
      toast('공지사항을 등록했어요. 본 앱 홈·알림에 표시됩니다.', 'ok');
    }
    save();
    resetNoticeEditor();
    renderAll();
  }

  // ---------- 원가·단가 ----------
  function renderCosts() {
    var s = state.admin.settings;
    $('#costCopy').value = s.copyCost; $('#costImage').value = s.imageCost; $('#costShorts').value = s.shortsCost; $('#costSms').value = s.smsCost; $('#costServer').value = s.serverCost;
    var cs = costSummary(), u = cs.u;
    var monthRev = allPayments().filter(function (p) { return String(p.date).slice(0, 7) === monthKey(); }).reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
    $('#costUsageNote').textContent = monthKey().replace('-', '.') + ' 사용량 (샘플+실제)';
    $('#costCalc').innerHTML = '<table class="ad-table"><thead><tr><th>항목</th><th class="num">사용량</th><th class="num">단가</th><th class="num">금액</th></tr></thead><tbody>' +
      '<tr><td>AI 홍보글</td><td class="num">' + comma(u.copy) + '회</td><td class="num">' + won(s.copyCost) + '</td><td class="num">' + won(u.copy * s.copyCost) + '</td></tr>' +
      '<tr><td>AI 광고 이미지</td><td class="num">' + comma(u.image) + '장</td><td class="num">' + won(s.imageCost) + '</td><td class="num">' + won(u.image * s.imageCost) + '</td></tr>' +
      '<tr><td>AI 쇼츠</td><td class="num">' + comma(u.shorts) + '편</td><td class="num">' + won(s.shortsCost) + '</td><td class="num">' + won(u.shorts * s.shortsCost) + '</td></tr>' +
      '<tr><td>홍보 문자</td><td class="num">' + comma(u.sms) + '건</td><td class="num">' + won(s.smsCost) + '</td><td class="num">' + won(u.sms * s.smsCost) + '</td></tr>' +
      '<tr><td>서버·운영비</td><td class="num">월 고정</td><td class="num">—</td><td class="num">' + won(cs.server) + '</td></tr>' +
      '<tr><td><b>합계 비용</b></td><td></td><td></td><td class="num"><b>' + won(cs.total) + '</b></td></tr>' +
      '<tr><td><b>이번 달 매출</b></td><td></td><td></td><td class="num"><b>' + won(monthRev) + '</b></td></tr>' +
      '<tr><td><b>예상 영업이익</b></td><td></td><td></td><td class="num"><b style="color:' + (monthRev - cs.total >= 0 ? 'var(--green)' : 'var(--red)') + '">' + won(monthRev - cs.total) + '</b></td></tr>' +
      '</tbody></table>';
  }
  function saveCosts() {
    var s = state.admin.settings;
    function num(id, def) { var v = Number($(id).value); return isFinite(v) && v >= 0 ? Math.round(v) : def; }
    s.copyCost = num('#costCopy', 12);
    s.imageCost = num('#costImage', 85);
    s.shortsCost = num('#costShorts', 1800);
    s.smsCost = num('#costSms', 18);
    s.serverCost = num('#costServer', 330000);
    save(); renderAll();
    toast('단가를 저장했어요. 대시보드 비용·영업이익에 반영됩니다.', 'ok');
  }

  // ---------- CSV ----------
  function csvCell(c) {
    var s = String(c == null ? '' : c);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(rows) { return '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'); }
  function downloadText(filename, text) {
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 2500);
    var note = $('#exportNote'); if (note) note.textContent = '마지막 다운로드: ' + filename + ' (' + new Date().toLocaleTimeString('ko-KR') + ')';
  }
  function exportMembers() {
    var rows = [['구분', '회원ID', '대표자', '상호명', '업종', '지역', '요금제', '월요금(원)', '가입일', '상태', '연락처']];
    allMembers().forEach(function (m) {
      rows.push([m.sample ? '샘플' : '실제', m.id, m.name, m.storeName, m.category, m.region, planName(m.planId), planPrice(m.planId), m.joinedAt, m.restricted ? '이용 제한' : '정상', m.phone || '']);
    });
    downloadText('boss_ai_members_' + todayStr() + '.csv', toCsv(rows));
    toast('회원 목록 CSV를 다운로드했어요 (' + (rows.length - 1) + '명)', 'ok');
  }
  function exportPayments() {
    var rows = [['결제일', '회원', '상호명', '요금제', '금액(원)', '구분']];
    allPayments().slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (p) {
      rows.push([p.date, p.memberName, p.storeName, p.planName, p.amount, p.sample ? '샘플' : '실제']);
    });
    downloadText('boss_ai_payments_' + todayStr() + '.csv', toCsv(rows));
    toast('결제 내역 CSV를 다운로드했어요 (' + (rows.length - 1) + '건)', 'ok');
  }
  function exportReport() {
    var pays = allPayments(), members = allMembers(), now = new Date();
    var rows = [['월', '결제금액(원)', '결제건수', '유료회원수']];
    for (var j = 11; j >= 0; j--) {
      var dm = new Date(now.getFullYear(), now.getMonth() - j, 1);
      var key = dm.getFullYear() + '-' + pad2(dm.getMonth() + 1);
      var mp = pays.filter(function (p) { return String(p.date).slice(0, 7) === key; });
      var amount = mp.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
      var fam = {};
      mp.forEach(function (p) { fam[p.memberName + '|' + p.storeName] = p.planId; });
      var paidCount = Object.keys(fam).filter(function (k) { return fam[k] !== 'free'; }).length;
      rows.push([key, amount, mp.length, paidCount]);
    }
    downloadText('boss_ai_monthly_report_' + todayStr() + '.csv', toCsv(rows));
    toast('월별 매출 리포트 CSV를 다운로드했어요 (최근 12개월)', 'ok');
  }
  function exportCosts() {
    var cs = costSummary(), s = state.admin.settings, u = cs.u;
    var rows = [['항목', '사용량', '단위', '단가(원)', '금액(원)']];
    rows.push(['AI 홍보글', u.copy, '회', s.copyCost, u.copy * s.copyCost]);
    rows.push(['AI 광고 이미지', u.image, '장', s.imageCost, u.image * s.imageCost]);
    rows.push(['AI 쇼츠', u.shorts, '편', s.shortsCost, u.shorts * s.shortsCost]);
    rows.push(['홍보 문자', u.sms, '건', s.smsCost, u.sms * s.smsCost]);
    rows.push(['서버·운영비', '', '월 고정', '', cs.server]);
    rows.push(['합계 비용', '', '', '', cs.total]);
    rows.push(['기준 월', monthKey(), '', '', '']);
    downloadText('boss_ai_cost_report_' + todayStr() + '.csv', toCsv(rows));
    toast('이번 달 원가 리포트 CSV를 다운로드했어요', 'ok');
  }

  // ---------- 렌더 ----------
  function renderAll() {
    renderDash();
    renderMembers();
    renderPlans();
    renderNotices();
    renderCosts();
  }

  // ---------- 액션 ----------
  var ACTIONS = {
    'reset-seed': function () {
      adConfirm('샘플 데이터를 초기화할까요?', '안내용 샘플 회원·결제 데이터가 새로 만들어집니다. 실제 가입 데이터와 설정(요금제·단가·공지)은 그대로 유지됩니다.', '초기화', function () {
        state.admin.seed = buildSeed();
        state.admin.seeded = true;
        save(); renderAll();
        toast('샘플 데이터를 초기화했어요.', 'ok');
      });
    },
    'modal-yes': function () { var cb = modalCb; modalCb = null; $('#adModal').classList.remove('show'); if (cb) cb(); },
    'modal-no': function () { adModalClose(); },
    'mem-filter': function (t) {
      memFilter.tab = t.getAttribute('data-val');
      $$('#memFilter button').forEach(function (b) { b.classList.toggle('on', b === t); });
      renderMembers();
    },
    'mem-restrict': function (t) { toggleRestrict(t.getAttribute('data-id')); },
    'plans-save': savePlans,
    'notice-save': saveNotice,
    'notice-reset': resetNoticeEditor,
    'notice-edit': function (t) {
      var id = t.getAttribute('data-id'), n = null;
      for (var i = 0; i < state.notices.length; i++) if (state.notices[i].id === id) n = state.notices[i];
      if (!n) return;
      noticeEditingId = n.id;
      $('#ntTitle').value = n.title || ''; $('#ntBody').value = n.body || ''; $('#ntDate').value = n.date || todayStr();
      renderNotices();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    'notice-del': function (t) {
      var id = t.getAttribute('data-id');
      adConfirm('공지사항을 삭제할까요?', '삭제한 공지는 되돌릴 수 없습니다.', '삭제', function () {
        state.notices = state.notices.filter(function (n) { return n.id !== id; });
        if (noticeEditingId === id) { noticeEditingId = null; $('#ntTitle').value = ''; $('#ntBody').value = ''; }
        save(); renderAll();
        toast('공지사항을 삭제했어요.', 'ok');
      });
    },
    'costs-save': saveCosts,
    'csv-members': exportMembers,
    'csv-payments': exportPayments,
    'csv-report': exportReport,
    'csv-costs': exportCosts
  };

  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-act]') : null;
      if (t) {
        var act = t.getAttribute('data-act');
        if (ACTIONS[act]) { try { ACTIONS[act](t, e); } catch (err) { console.error(err); } }
        return;
      }
      var tab = e.target.closest ? e.target.closest('.ad-tab') : null;
      if (tab) {
        var name = tab.getAttribute('data-tab');
        $$('.ad-tab').forEach(function (b) { b.classList.toggle('on', b === tab); });
        $$('.ad-panel').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-panel') === name); });
        window.scrollTo(0, 0);
      }
    });
    document.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      if (el.getAttribute('data-act') === 'mem-plan') { setMemberPlan(el.getAttribute('data-id'), el.value); }
    });
    var ms = $('#memSearch');
    if (ms) ms.addEventListener('input', function () { memFilter.q = ms.value; renderMembers(); });
    var mm = $('#adModal');
    if (mm) mm.addEventListener('mousedown', function (e) { if (e.target === mm) adModalClose(); });
    window.addEventListener('storage', function (e) {
      if (e.key !== LS_KEY) return;
      state = loadState();
      if (!state.admin || !state.admin.seed) { ensureSeed(); }
      renderAll();
    });
  }

  function init() {
    state = loadState();
    ensureSeed();
    bind();
    renderAll();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

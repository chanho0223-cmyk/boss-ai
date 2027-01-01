/* ==========================================================================
   사장님 AI (BOSS AI) — 1단계 MVP 앱 로직
   localStorage(boss_ai_v1) · 매장별 데이터 분리(storeId) · 해시 라우터
   ========================================================================== */
(function () {
  'use strict';

  var D = window.BOSS_DATA, QR = window.BOSS_QR;
  var APP = D.APP;
  var LS_KEY = 'boss_ai_v1';
  var FONT_STACK = '"Pretendard Variable","Pretendard","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';

  // ---------- 유틸 ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function nowStr() { var d = new Date(); return todayStr(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function monthKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function addDays(dateStr, n) { var p = String(dateStr).split('-').map(Number); var d = new Date(p[0], p[1] - 1, p[2] + n); return todayStr(d); }
  function comma(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
  function won(n) { return comma(Math.round(Number(n) || 0)) + '원'; }
  function uid(p) { return (p || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function parseNum(v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }
  function digits(v) { return String(v || '').replace(/\D/g, ''); }
  function fmtPhone(v) {
    var d = digits(v).slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 7) return d.slice(0, 3) + '-' + d.slice(3);
    if (d.length <= 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  }
  function fmtBizNo(v) {
    var d = digits(v).slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 5) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }
  function fmtDateKR(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-').map(Number);
    if (p.length < 3 || !p[0]) return String(iso);
    var d = new Date(p[0], p[1] - 1, p[2]);
    var dow = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return p[0] + '년 ' + p[1] + '월 ' + p[2] + '일 (' + dow + ')';
  }
  function monthDay(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-').map(Number);
    return p[1] + '월 ' + p[2] + '일';
  }
  function fmtShortDate(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-').map(Number);
    return p[1] + '.' + pad2(p[2]);
  }
  function daysBetween(a, b) {
    var pa = String(a).slice(0, 10).split('-').map(Number), pb = String(b).slice(0, 10).split('-').map(Number);
    if (pa.length < 3 || pb.length < 3) return 0;
    var da = new Date(pa[0], pa[1] - 1, pa[2]), db = new Date(pb[0], pb[1] - 1, pb[2]);
    return Math.round((db - da) / 86400000);
  }
  function safeFile(s) { return String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 30) || '광고'; }

  // ==========================================================================
  // 상태 저장
  // ==========================================================================
  function defaultStoreData() {
    return { planId: 'free', planSince: todayStr(), usage: {}, ads: [], copies: [], coupons: [], customers: [], reservations: [], sales: [], snsQueue: [], misc: {} };
  }
  function defaultState() {
    return {
      v: 1,
      createdAt: new Date().toISOString(),
      plans: D.defaultPlans(),
      notices: [
        { id: 'n_welcome', title: '사장님 AI 1단계 서비스 오픈!', body: '홍보는 AI에게, 사장님은 매출에 집중하세요!\n\n• AI 광고 이미지 만들기 — 상품 사진·가격 그대로 고화질 PNG\n• AI 홍보글 작성 — 블로그·인스타·문자 등 12개 채널\n• 할인 쿠폰 발행 — 고유번호 + QR, 사용 처리까지\n• 단골고객·예약·매출 관리와 AI 상담\n\n지금 무료 요금제로 바로 시작해 보세요.', date: '2027-01-01', read: false },
        { id: 'n_ext', title: '외부 연동이 필요한 기능 안내', body: '실제 결제(PG), 문자 발송, 소셜 로그인, AI 배경·영상 생성, 우리동네 모아 연동은 외부 서비스 연결 후 제공됩니다.\n현재 버전은 이 기기 브라우저에 저장되는 1단계 체험판입니다.', date: '2027-01-01', read: false }
      ],
      users: [], stores: [], storeData: {}, payments: [],
      currentUserId: null, currentStoreId: null,
      admin: { seeded: false, seed: null, settings: { copyCost: 12, imageCost: 85, shortsCost: 1800, smsCost: 18, serverCost: 330000 } }
    };
  }
  var state = defaultState();

  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return defaultState();
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return defaultState();
      var d = defaultState();
      Object.keys(d).forEach(function (k) { if (!(k in s) || s[k] == null) s[k] = d[k]; });
      if (!Array.isArray(s.plans) || s.plans.length !== 4) s.plans = d.plans;
      s.plans.forEach(function (p) {
        if (!p.limits) p.limits = { copy: 0, image: 0, shorts: 0, sms: 0 };
        if (p.id === 'premium' && p.recommended == null) p.recommended = true;
      });
      if (!s.admin || typeof s.admin !== 'object') s.admin = d.admin;
      if (!s.admin.settings) s.admin.settings = d.admin.settings;
      if (!Array.isArray(s.notices)) s.notices = d.notices;
      if (!Array.isArray(s.users)) s.users = [];
      if (!Array.isArray(s.stores)) s.stores = [];
      if (!s.storeData || typeof s.storeData !== 'object') s.storeData = {};
      if (!Array.isArray(s.payments)) s.payments = [];
      return s;
    } catch (e) { return defaultState(); }
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); return true; }
    catch (e) { toast('저장 공간이 부족해요. 보관함의 오래된 항목을 지워 주세요.', 'err'); return false; }
  }
  function curUser() { for (var i = 0; i < state.users.length; i++) if (state.users[i].id === state.currentUserId) return state.users[i]; return null; }
  function curStore() { for (var i = 0; i < state.stores.length; i++) if (state.stores[i].id === state.currentStoreId) return state.stores[i]; return null; }
  function userStores(uidv) { return state.stores.filter(function (s) { return s.ownerId === uidv; }); }
  function sd(storeId) {
    storeId = storeId || state.currentStoreId;
    if (!state.storeData[storeId]) state.storeData[storeId] = defaultStoreData();
    var d = state.storeData[storeId];
    var base = defaultStoreData();
    Object.keys(base).forEach(function (k) { if (d[k] == null) d[k] = base[k]; });
    if (!d.misc || typeof d.misc !== 'object') d.misc = {};
    return d;
  }
  function planById(id) { for (var i = 0; i < state.plans.length; i++) if (state.plans[i].id === id) return state.plans[i]; return state.plans[0]; }
  function curPlan() { return planById(sd().planId); }
  function usage() {
    var d = sd(); var mk = monthKey();
    if (!d.usage[mk]) d.usage[mk] = { copy: 0, image: 0, shorts: 0, sms: 0 };
    var u = d.usage[mk];
    ['copy', 'image', 'shorts', 'sms'].forEach(function (k) { if (typeof u[k] !== 'number') u[k] = 0; });
    return u;
  }
  function storeHoursText(st) {
    if (!st) return '';
    var h = st.hours || {};
    if (!h.open && !h.close) return '';
    var t = (h.open || '') + (h.close ? ' ~ ' + h.close : '');
    if (h.holiday) t += ' · ' + h.holiday + ' 휴무';
    return t.trim();
  }

  // ---------- UI 상태 ----------
  var ui = {
    splashDone: false, authTab: 'login', codeSent: false,
    storeAddMode: false, stPhoto: null, stCat: null, stBizType: 'individual',
    adPhoto: null, adStyle: 'blue', adKind: 'product', adSize: 'square', adDraft: null, adEditingId: null,
    cwChannels: ['blog'], cwLength: 'normal', cwStyle: 'friendly', cwResult: null,
    shDur: '30', shRatio: '9:16', shResult: null,
    smsStyle: 'friendly', smsLen: 'sms', smsMsg: null,
    cpType: 'amount', cpFilter: 'all',
    calMonth: null, calSelDate: null,
    salesTab: 'daily',
    consultLog: [],
    sqrScan: null, sqrScanning: false, sqrStream: null, sqrTimer: null, sqrFocus: null,
    smPhoto: null, smBizType: 'individual',
    custEditId: null, blockedShown: false,
    su: { step: 1, name: '', phone: '', code: '', codeSent: false, bizType: 'individual', bizNo: '', storeName: '', ownerName: '', address: '', storePhone: '', homepage: '', catId: null, photo: null, open: '09:00', close: '18:00', holiday: '', agree1: false, agree2: false }
  };
  function suDefault() {
    return { step: 1, name: '', phone: '', code: '', codeSent: false, bizType: 'individual', bizNo: '', storeName: '', ownerName: '', address: '', storePhone: '', homepage: '', catId: null, photo: null, open: '09:00', close: '18:00', holiday: '', agree1: false, agree2: false };
  }

  // ---------- 토스트 / 시트 ----------
  var toastTimer = null;
  function toast(msg, kind) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }
  var confirmResolver = null;
  function openSheet(opts) {
    $('#sheetTitle').textContent = opts.title || '';
    $('#sheetBody').innerHTML = opts.body || '';
    $('#sheetFoot').innerHTML = opts.foot || '';
    $('#sheetFoot').style.display = opts.foot ? 'flex' : 'none';
    var ov = $('#overlay');
    ov.classList.add('show'); ov.setAttribute('aria-hidden', 'false');
    if (opts.onOpen) opts.onOpen();
  }
  function closeSheet() {
    var ov = $('#overlay'); ov.classList.remove('show'); ov.setAttribute('aria-hidden', 'true');
    if (confirmResolver) { var r = confirmResolver; confirmResolver = null; r(false); }
  }
  function confirmSheet(o) {
    return new Promise(function (resolve) {
      confirmResolver = resolve;
      openSheet({
        title: o.title || '확인',
        body: '<p>' + String(o.body || '').replace(/\n/g, '<br>') + '</p>',
        foot: '<button type="button" class="btn btn-outline" data-act="confirm-no">' + esc(o.cancelText || '취소') + '</button>' +
              '<button type="button" class="btn ' + (o.danger ? 'btn-danger-solid' : 'btn-primary') + '" data-act="confirm-yes">' + esc(o.okText || '확인') + '</button>'
      });
    });
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      function fallback() {
        try {
          var ta = document.createElement('textarea');
          ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.top = '0'; ta.style.left = '0';
          document.body.appendChild(ta); ta.focus(); ta.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          resolve(ok);
        } catch (e) { resolve(false); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, fallback);
      } else fallback();
    });
  }
  function downloadDataUrl(dataUrl, filename) {
    var a = document.createElement('a');
    a.href = dataUrl; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); }, 200);
  }

  // ---------- 이미지 유틸 ----------
  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error('이미지를 불러올 수 없어요.')); };
      im.src = src;
    });
  }
  function compressImageFile(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('파일이 없어요.'));
      if (!/^image\//.test(file.type)) return reject(new Error('이미지 파일만 올릴 수 있어요.'));
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var sc = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
          cv.getContext('2d').drawImage(img, 0, 0, cw, ch);
          resolve(cv.toDataURL('image/jpeg', quality || 0.84));
        };
        img.onerror = function () { reject(new Error('이미지를 읽을 수 없어요.')); };
        img.src = fr.result;
      };
      fr.onerror = function () { reject(new Error('파일을 읽을 수 없어요.')); };
      fr.readAsDataURL(file);
    });
  }

  // ---------- SVG 아이콘 ----------
  var BELL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>';
  var BACK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>';

  // ==========================================================================
  // 라우터
  // ==========================================================================
  var ROUTES = ['auth', 'signup', 'store', 'home', 'menu', 'create', 'ad-maker', 'copy-writer', 'shorts', 'sns', 'sms', 'coupons', 'customers', 'store-manage', 'store-qr', 'reservations', 'sales', 'local-promo', 'ai-consult', 'pricing', 'settings'];
  var PARENT = { signup: 'auth', menu: 'home', create: 'home', 'ad-maker': 'create', 'copy-writer': 'create', shorts: 'create', sns: 'create', sms: 'create', coupons: 'create', customers: 'home', 'store-manage': 'menu', 'store-qr': 'menu', reservations: 'customers', sales: 'home', 'local-promo': 'home', 'ai-consult': 'home', pricing: 'menu', settings: 'menu' };
  var TAB_OF = { home: 'home', create: 'create', 'ad-maker': 'create', 'copy-writer': 'create', shorts: 'create', sns: 'create', sms: 'create', coupons: 'create', customers: 'customers', reservations: 'customers', sales: 'sales', menu: 'menu', settings: 'menu', 'store-manage': 'menu', 'store-qr': 'menu', pricing: 'menu', 'local-promo': 'home', 'ai-consult': 'home' };
  var TITLES = { signup: '회원가입', menu: '전체메뉴', create: 'AI 제작', 'ad-maker': 'AI 광고 만들기', 'copy-writer': 'AI 홍보글 작성', shorts: 'AI 쇼츠 제작', sns: 'SNS 홍보', sms: '홍보 문자', coupons: '할인 쿠폰', customers: '단골고객 관리', 'store-manage': '매장 관리', 'store-qr': '앱 설치 QR · 스캔', reservations: '예약 관리', sales: '매출 분석', 'local-promo': '우리동네 홍보', 'ai-consult': 'AI 상담', pricing: '요금제·결제', settings: '설정' };
  var currentRoute = null;

  function parseHash() { return (location.hash || '').replace(/^#\/?/, '').split(/[?&]/)[0] || ''; }
  function resolveRoute() {
    var r = parseHash();
    var u = curUser(), st = curStore();
    if (!u) return (r === 'signup') ? 'signup' : 'auth';
    if (u.restricted) return 'auth';
    if (r === 'auth' || r === 'signup') return 'home';
    if (r === 'store') return (st && !ui.storeAddMode) ? 'home' : 'store';
    if (!st) return 'store';
    if (ROUTES.indexOf(r) < 0) return 'home';
    return r;
  }
  function go(route, replace) {
    if (!route) route = 'home';
    if (parseHash() === route) { renderRoute(); return; }
    if (replace) {
      try { history.replaceState(null, '', '#' + route); } catch (e) { location.hash = route; return; }
      renderRoute();
    } else {
      location.hash = route;
    }
  }

  function renderTopbar(r) {
    var tb = $('#topbar'); if (!tb) return;
    tb.innerHTML = '';
    if (r === 'auth' || r === 'store' || r === 'signup') return;
    if (r === 'home') {
      var st = curStore(), u = curUser();
      var unread = state.notices.filter(function (n) { return !n.read; }).length;
      tb.innerHTML = '<div class="home-head">' +
        '<div class="brand"><img class="brand-logo" src="assets/icon-192.png" alt="사장님 AI 로고"><div class="brand-txt"><span class="brand-name">사장님 AI</span><span class="brand-store">' + esc(st ? st.name : '') + '</span></div></div>' +
        '<div class="head-acts">' +
        '<button type="button" class="icon-btn" data-act="open-notices" aria-label="알림">' + BELL_SVG + (unread ? '<span class="dot-badge">' + unread + '</span>' : '') + '</button>' +
        '<button type="button" class="icon-btn avatar-btn" data-act="profile" aria-label="회원정보">' + esc((u && u.name ? u.name : '사').slice(-1)) + '</button>' +
        '</div></div>';
      return;
    }
    tb.innerHTML = '<div class="subbar"><button type="button" class="icon-btn" data-act="back" aria-label="뒤로">' + BACK_SVG + '</button><h1 class="subbar-title">' + esc(TITLES[r] || '') + '</h1><div class="subbar-right"></div></div>';
  }

  var SCREEN_RENDER = {};
  function renderRoute() {
    var r = resolveRoute();
    currentRoute = r;
    if (parseHash() !== r) { try { history.replaceState(null, '', '#' + r); } catch (e) {} }
    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.getAttribute('data-route') === r); });
    var bare = (r === 'auth' || r === 'store' || r === 'signup');
    document.body.classList.toggle('is-bare', bare);
    renderTopbar(r);
    var tab = TAB_OF[r] || '';
    $$('#bottomNav .nav-item').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === tab); });
    var sideMap = { home: 'home', create: 'create', 'ad-maker': 'create', 'copy-writer': 'create', shorts: 'create', sns: 'create', sms: 'create', coupons: 'create', customers: 'customers', 'store-manage': 'store-manage', 'store-qr': 'store-manage', reservations: 'reservations', sales: 'sales', pricing: 'pricing', settings: 'settings', menu: 'menu' };
    $$('#sideNav .sn-item').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-route') === sideMap[r]); });
    if (r !== 'store-qr' && ui.sqrScanning) stopQrScan();
    window.scrollTo(0, 0);
    if (SCREEN_RENDER[r]) SCREEN_RENDER[r]();
    var u = curUser();
    if (u && u.restricted && !ui.blockedShown) {
      ui.blockedShown = true;
      openSheet({
        title: '이용이 제한된 계정입니다',
        body: '<p>관리자에 의해 이 계정의 이용이 제한되었습니다. 문의: chanho0223@gmail.com</p>',
        foot: '<button type="button" class="btn btn-primary" data-act="logout-now">로그아웃</button>'
      });
    }
  }
  window.addEventListener('hashchange', renderRoute);

  // ==========================================================================
  // 스플래시
  // ==========================================================================
  function initSplash() {
    var sp = $('#splash'); if (!sp) return;
    var hidden = false;
    function hide() {
      if (hidden) return; hidden = true;
      sp.classList.add('hide');
      setTimeout(function () { sp.style.display = 'none'; }, 420);
    }
    setTimeout(hide, 2000);
    sp.addEventListener('click', hide);
  }

  // ==========================================================================
  // 로그인 / 간편가입
  // ==========================================================================
  function renderAuth() {
    var signup = ui.authTab === 'signup';
    $$('#authTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === ui.authTab); });
    var lf = $('#authLoginFields'), si = $('#authSignupIntro');
    if (lf) lf.hidden = signup;
    if (si) si.hidden = !signup;
    $('#btnAuthGo').textContent = signup ? '회원가입 시작하기 (5단계) →' : '로그인';
    $('#authLead').innerHTML = signup
      ? '5단계 회원가입은 이 기기에서 체험용으로 진행됩니다.'
      : '처음이신가요? <b>간편가입</b>을 누르고 휴대폰 번호만 입력하면 바로 매장을 등록할 수 있어요.';
    $('#codeHint').hidden = !ui.codeSent;
  }
  function createDemoAccount() {
    var u = state.users.filter(function (x) { return x.phoneDigits === '01000000000'; })[0];
    if (!u) {
      u = { id: 'u_demo', phone: '010-0000-0000', phoneDigits: '01000000000', name: '체험 사장님', provider: 'demo', test: true, createdAt: new Date().toISOString() };
      state.users.push(u);
    }
    var st = state.stores.filter(function (s) { return s.ownerId === u.id; })[0];
    if (!st) {
      st = {
        id: 'st_demo', ownerId: u.id, bizType: 'individual', bizNo: '123-45-67890', name: '오리온 분식', ownerName: '체험 사장님',
        address: '경기 안산시 단원구 중앙대로 123', phone: '031-123-4567', homepage: '', category: '식당·맛집', categoryId: 'food',
        photo: null, hours: { open: '10:00', close: '21:00', breakText: '15:00~16:00', holiday: '매주 월요일' },
        products: [{ id: 'p1', name: '등심 돈까스', price: 11000, desc: '국내산 등심 200g' }, { id: 'p2', name: '김치찌개', price: 9000, desc: '돼지고기 듬뿍' }],
        reservation: { enabled: false }, demo: true, createdAt: new Date().toISOString()
      };
      state.stores.push(st);
      state.storeData[st.id] = defaultStoreData();
    }
    state.currentUserId = u.id; state.currentStoreId = st.id;
    save();
  }
  function doAuth() {
    if (ui.authTab === 'signup') { ui.su = suDefault(); go('signup'); return; }
    var phone = fmtPhone($('#authPhone').value);
    var d = digits(phone);
    if (d.length < 10 || d.slice(0, 2) !== '01') { toast('휴대폰 번호를 정확히 입력해 주세요.', 'err'); $('#authPhone').focus(); return; }
    if (!ui.codeSent) { toast('먼저 [인증번호 받기]를 눌러 주세요.', 'err'); return; }
    if (digits($('#authCode').value) !== '123456') { toast('테스트 인증번호 123456을 입력해 주세요.', 'err'); $('#authCode').focus(); return; }
    var u = state.users.filter(function (x) { return x.phoneDigits === d; })[0];
    if (!u) {
      ui.authTab = 'signup'; renderAuth();
      toast('등록된 회원이 아니에요. [회원가입 시작하기]를 눌러 5단계 회원가입을 진행해 주세요.', '');
      return;
    }
    state.currentUserId = u.id;
    var stores = userStores(u.id);
    state.currentStoreId = stores.length ? stores[stores.length - 1].id : null;
    save();
    ui.codeSent = false;
    go(stores.length ? 'home' : 'store');
    toast('다시 오신 걸 환영해요, ' + (u.name || '사장님') + '님!', 'ok');
  }

  // ==========================================================================
  // 매장 등록 / 추가
  // ==========================================================================
  function buildCatGrid() {
    var g = $('#catGrid'); if (!g) return;
    g.innerHTML = D.CATEGORIES.map(function (c) {
      return '<button type="button" class="chip cat' + (ui.stCat === c.id ? ' on' : '') + '" data-act="pick-cat" data-val="' + c.id + '"><span class="ci">' + c.emoji + '</span><span class="cn">' + esc(c.name) + '</span></button>';
    }).join('');
  }
  function renderStoreScreen() {
    var u = curUser();
    var adding = !!(u && userStores(u.id).length);
    $('#storeHeadTitle').textContent = adding ? '매장 추가' : '매장 등록';
    $('#storeHeadLead').textContent = adding ? '새 매장 정보를 입력하면 매장별로 데이터가 따로 관리돼요.' : '매장 정보를 입력하면 업종에 맞는 AI 홍보를 바로 시작할 수 있어요.';
    $('#storeBackRow').hidden = !adding;
    if (u && u.name && !$('#stOwner').value) $('#stOwner').value = u.name;
    buildCatGrid();
    $('#stCatPick').textContent = ui.stCat ? (D.CATEGORY_MAP[ui.stCat] ? D.CATEGORY_MAP[ui.stCat].name : '선택됨') : '아래에서 1개 선택';
    $$('#bizTypeRow .chip').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.stBizType); });
    var th = $('#stPhotoThumb');
    th.innerHTML = ui.stPhoto ? '<img src="' + ui.stPhoto + '" alt="매장 대표 사진">' : '사진 없음';
    $('#stPhotoClear').hidden = !ui.stPhoto;
  }
  function fillStoreSample() {
    $('#stBizNo').value = '123-45-67890';
    $('#stName').value = '오리온 분식';
    var u = curUser();
    $('#stOwner').value = (u && u.name) ? u.name : '김찬호';
    $('#stAddress').value = '경기 안산시 단원구 중앙대로 123';
    $('#stPhone').value = '031-123-4567';
    $('#stHomepage').value = '';
    ui.stCat = 'food';
    $('#stAgree1').checked = true;
    $('#stAgree2').checked = true;
    renderStoreScreen();
    toast('예시 값을 채웠어요. 필요하면 고쳐서 등록하세요.');
  }
  function submitStoreForm() {
    var bizNo = fmtBizNo($('#stBizNo').value);
    var name = $('#stName').value.trim();
    var ownerName = $('#stOwner').value.trim();
    var address = $('#stAddress').value.trim();
    var phone = $('#stPhone').value.trim();
    var homepage = $('#stHomepage').value.trim();
    if (digits(bizNo).length !== 10) { toast('사업자등록번호 10자리를 입력해 주세요.', 'err'); $('#stBizNo').focus(); return; }
    if (!name) { toast('상호명을 입력해 주세요.', 'err'); $('#stName').focus(); return; }
    if (!ownerName) { toast('대표자명을 입력해 주세요.', 'err'); $('#stOwner').focus(); return; }
    if (!address) { toast('매장 주소를 입력해 주세요.', 'err'); $('#stAddress').focus(); return; }
    if (!phone) { toast('매장 전화번호를 입력해 주세요.', 'err'); $('#stPhone').focus(); return; }
    if (!ui.stCat) { toast('업종을 선택해 주세요.', 'err'); return; }
    if (!$('#stAgree1').checked || !$('#stAgree2').checked) { toast('개인정보 수집·이용 및 이용약관에 동의해 주세요.', 'err'); return; }
    var cat = D.CATEGORY_MAP[ui.stCat] || D.CATEGORIES[D.CATEGORIES.length - 1];
    var st = {
      id: uid('st'), ownerId: state.currentUserId, bizType: ui.stBizType, bizNo: bizNo, name: name, ownerName: ownerName,
      address: address, phone: phone, homepage: homepage, category: cat.name, categoryId: cat.id, photo: ui.stPhoto || null,
      hours: { open: '09:00', close: '18:00', breakText: '', holiday: '' },
      products: [], reservation: { enabled: false }, createdAt: new Date().toISOString()
    };
    state.stores.push(st);
    state.storeData[st.id] = defaultStoreData();
    state.currentStoreId = st.id;
    ui.storeAddMode = false; ui.stPhoto = null; ui.stCat = null; ui.stBizType = 'individual';
    save();
    // 폼 초기화
    ['stBizNo', 'stName', 'stOwner', 'stAddress', 'stPhone', 'stHomepage'].forEach(function (id) { $('#' + id).value = ''; });
    $('#stAgree1').checked = false; $('#stAgree2').checked = false;
    $('#stPhotoInput').value = '';
    go('home');
    toast('매장이 등록되었어요! AI 홍보를 시작해 보세요.', 'ok');
  }

  // ==========================================================================
  // 홈
  // ==========================================================================
  function activeCouponCount() {
    var today = todayStr();
    return (sd().coupons || []).filter(function (c) {
      var rem = (Number(c.qty) || 1) - (Number(c.usedCount) || 0);
      if (rem <= 0) return false;
      if (c.endDate && today > c.endDate) return false;
      return true;
    }).length;
  }
  function miniBarsHtml(plan, u) {
    var keys = [['copy', '홍보글'], ['image', '광고 이미지'], ['shorts', '쇼츠'], ['sms', '문자']];
    return '<div class="quota-bars">' + keys.map(function (k) {
      var used = u[k[0]] || 0, limit = (plan.limits && plan.limits[k[0]]) || 0;
      var pct = limit > 0 ? Math.min(100, Math.round(used / limit * 100)) : (used > 0 ? 100 : 0);
      var cls = pct >= 100 ? 'full' : (pct >= 80 ? 'warn' : '');
      return '<div class="qbar"><span>' + k[1] + '</span><div class="bar"><i class="' + cls + '" style="width:' + pct + '%"></i></div><span class="qv">' + used + '/' + (limit > 0 ? limit : '불가') + '</span></div>';
    }).join('') + '</div>';
  }
  function recentItems() {
    var d = sd(), items = [];
    (d.ads || []).forEach(function (a) {
      items.push({ type: 'ad', id: a.id, title: (a.form && a.form.product) || '광고 이미지', sub: (D.AD_STYLE_MAP[a.form.style] || D.AD_STYLES[0]).name + ' · ' + fmtShortDate(a.createdAt), thumb: a.thumb || '', createdAt: a.createdAt || '', ref: a });
    });
    (d.copies || []).forEach(function (c) {
      items.push({ type: 'copy', id: c.id, title: (c.product || '홍보글') + ' · ' + c.channelName, sub: 'AI 홍보글 · ' + fmtShortDate(c.createdAt), emoji: c.emoji || '📝', createdAt: c.createdAt || '', ref: c });
    });
    items.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    return items;
  }
  function recentItemHtml(it, inSheet) {
    var thumb = it.type === 'ad' && it.thumb ? '<span class="recent-thumb"><img src="' + it.thumb + '" alt=""></span>' : '<span class="recent-thumb">' + (it.emoji || '🎨') + '</span>';
    return '<button type="button" class="recent-item' + (inSheet ? ' recent-sheet-item' : '') + '" style="' + (inSheet ? 'border:0;box-shadow:none;border-radius:0;padding:10px 0;background:transparent' : '') + '" data-act="recent-open" data-type="' + it.type + '" data-id="' + esc(it.id) + '">' + thumb +
      '<span class="recent-main"><b>' + esc(it.title) + '</b><small>' + esc(it.sub) + '</small></span><span class="chev">›</span></button>';
  }
  function openRecentDetail(type, id) {
    var d = sd();
    if (type === 'ad') {
      var a = null; (d.ads || []).forEach(function (x) { if (x.id === id) a = x; });
      if (!a) return;
      openSheet({ title: a.form.product || '광고 이미지', body: '<div class="canvas-frame" style="border-radius:12px"><img src="' + a.thumb + '" alt="광고 미리보기" style="display:block;width:100%"></div><p class="hint" style="margin-top:8px">' + esc((D.AD_STYLE_MAP[a.form.style] || D.AD_STYLES[0]).name) + ' · ' + esc(fmtDateKR(a.createdAt)) + '</p>', foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">닫기</button><button type="button" class="btn btn-primary" data-act="recent-edit-ad" data-id="' + a.id + '">✏️ 편집하기</button>' });
    } else {
      var c = null; (d.copies || []).forEach(function (x) { if (x.id === id) c = x; });
      if (!c) return;
      openSheet({ title: (c.emoji || '📝') + ' ' + c.channelName + ' 홍보글', body: '<div class="copy-body" style="max-height:46vh">' + esc(c.text) + '</div><p class="hint" style="margin-top:8px">' + esc(c.product || '') + ' · ' + esc(fmtDateKR(c.createdAt)) + '</p>', foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">닫기</button><button type="button" class="btn btn-primary" data-act="recent-copy-text" data-id="' + c.id + '">📋 복사</button>' });
    }
  }
  function openRecentAll() {
    var items = recentItems();
    var body = items.length ? items.slice(0, 20).map(function (it) { return recentItemHtml(it, true); }).join('') : '<div class="empty"><div class="ei">🎨</div>아직 제작물이 없어요.</div>';
    openSheet({ title: '전체 제작물 (' + items.length + '개)', body: body, foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>' });
  }

  function renderHome() {
    var st = curStore(); if (!st) return;
    var cat = D.catByName(st.category);
    var now = new Date();
    var dayIdx = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    var tip = cat.tips[dayIdx % cat.tips.length];
    var dateTxt = (now.getMonth() + 1) + '월 ' + now.getDate() + '일 (' + ['일', '월', '화', '수', '목', '금', '토'][now.getDay()] + ')';
    var plan = curPlan(), u = usage();
    var uName = curUser() ? (curUser().name || '사장님') : '사장님';
    var nameTxt = uName.slice(-1) === '님' ? uName : uName + '님';
    var gradeTxt = plan.name === '무료' ? '무료회원' : plan.name + '회원';

    // 2) 회원 환영 및 이용 상태
    var keys = [['copy', '홍보글', '회'], ['image', '광고 이미지', '회'], ['shorts', '쇼츠', '편'], ['sms', '문자', '건']];
    var remainHtml = keys.map(function (k) {
      var limit = (plan.limits && plan.limits[k[0]]) || 0, used = u[k[0]] || 0, rem = Math.max(0, limit - used);
      return '<div class="usage-chip' + (rem === 0 ? ' zero' : '') + '"><div class="uv">' + rem + '<small>' + k[2] + '</small></div><div class="ul2">' + k[1] + '</div></div>';
    }).join('');
    $('#homeWelcome').innerHTML =
      '<div class="welcome-top"><div><div class="welcome-hi">사장님, 안녕하세요!</div>' +
      '<div class="welcome-store">' + cat.emoji + ' ' + esc(st.name) + ' <span class="badge badge-blue">' + esc(gradeTxt) + '</span> <span class="hint">' + esc(nameTxt) + '</span></div></div></div>' +
      '<div class="welcome-usage"><div class="ul"><span>남은 AI 이용량</span><span>' + esc(plan.name) + ' 요금제</span></div><div class="usage-chips">' + remainHtml + '</div></div>' +
      '<div class="welcome-tip"><b>💡 오늘의 AI 추천 홍보</b>' + esc(tip) + '</div>' +
      '<div class="welcome-acts"><button type="button" class="btn btn-light btn-sm" data-act="nav" data-route="pricing">요금제 확인</button><button type="button" class="btn btn-outline btn-sm" data-act="hero-copy">추천 홍보글 만들기</button></div>';

    // 6) 오늘의 매장 현황 — 실제 데이터만 (없으면 0 또는 데이터 없음)
    var today = todayStr();
    var todaySales = (sd().sales || []).filter(function (s) { return s.date === today; });
    var todaySalesSum = todaySales.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
    var newCust = (sd().customers || []).filter(function (c) { return String(c.createdAt || '').slice(0, 10) === today; }).length;
    var todayRes = (sd().reservations || []).filter(function (r) { return r.date === today && r.status !== 'rejected'; }).length;
    var cps = sd().coupons || [];
    var todayUsed = 0;
    cps.forEach(function (c) { (c.usedLog || []).forEach(function (log) { if (String(log).slice(0, 10) === today) todayUsed += 1; }); });
    var activeCp = activeCouponCount();
    $('#todayDate').textContent = dateTxt;
    $('#homeToday').innerHTML =
      '<div class="today-item"><div class="tl">💰 오늘 매출</div>' + (todaySales.length ? '<div class="tv">' + won(todaySalesSum) + '</div><div class="ts">기록 ' + todaySales.length + '건</div>' : '<div class="tv none">데이터 없음</div><div class="ts">매출 분석에서 입력해 보세요</div>') + '</div>' +
      '<div class="today-item"><div class="tl">👤 신규 고객</div><div class="tv">' + newCust + '<small style="font-size:12px;font-weight:750;color:var(--muted)">명</small></div><div class="ts">오늘 등록된 고객</div></div>' +
      '<div class="today-item"><div class="tl">📅 오늘 예약</div><div class="tv">' + todayRes + '<small style="font-size:12px;font-weight:750;color:var(--muted)">건</small></div><div class="ts">' + (resEnabled() ? '접수·승인 포함' : '예약 받기 꺼짐') + '</div></div>' +
      '<div class="today-item"><div class="tl">🎟️ 쿠폰 사용 현황</div>' + (cps.length ? '<div class="tv">' + todayUsed + '<small style="font-size:12px;font-weight:750;color:var(--muted)">건 사용</small></div><div class="ts">사용 가능 ' + activeCp + '개</div>' : '<div class="tv none">데이터 없음</div><div class="ts">쿠폰을 발행해 보세요</div>') + '</div>';

    // 7) 최근 제작물 (최대 3개)
    var items = recentItems();
    $('#homeRecent').innerHTML = items.length
      ? items.slice(0, 3).map(function (it) { return recentItemHtml(it, false); }).join('')
      : '<div class="card empty" style="padding:18px 14px"><div class="ei">🎨</div>아직 제작물이 없어요.<br>‘AI 홍보물 만들기’로 첫 홍보물을 만들어 보세요.</div>';

    // 8) 공지사항 (최신 2개)
    var notices = state.notices.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); }).slice(0, 2);
    $('#homeNotices').innerHTML = notices.length
      ? notices.map(function (n) { return '<button type="button" class="notice-mini" data-act="open-notices"><span class="ni2">📢</span><span class="nm"><b>' + esc(n.title) + '</b><small>' + esc(n.date || '') + ' · ' + esc(String(n.body || '').replace(/\n/g, ' ').slice(0, 46)) + '</small></span></button>'; }).join('')
      : '<div class="empty" style="padding:12px">등록된 공지사항이 없어요.</div>';

    // PC 오른쪽 보조 영역: AI 추천 홍보 · 이용량 · 오늘 일정
    var tipBox = $('#homeAsideTip');
    if (tipBox) tipBox.innerHTML = '<h3>✨ AI 추천 홍보 <span class="badge badge-blue">' + dateTxt + '</span></h3>' +
      '<span class="cat">' + cat.emoji + ' ' + esc(cat.name) + '</span>' +
      '<div class="tt">“' + esc(cat.sample) + '” 오늘 홍보해 보세요</div>' +
      '<div class="td">' + esc(tip) + '</div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="hero-copy">📝 추천 홍보글 만들기</button>' +
      '<button type="button" class="btn btn-light btn-block" data-act="hero-ad" style="margin-top:7px">🎨 광고 이미지 만들기</button>';
    var usageBox = $('#homeAsideUsage');
    if (usageBox) usageBox.innerHTML = '<h3>이용량 <span class="badge badge-blue">' + esc(plan.name) + ' 요금제</span></h3>' + miniBarsHtml(plan, u) +
      '<button type="button" class="btn btn-light btn-sm btn-block" data-act="nav" data-route="pricing" style="margin-top:10px">요금제 확인</button>';
    var schedBox = $('#homeAsideSchedule');
    if (schedBox) {
      var todayList = (sd().reservations || []).filter(function (r) { return r.date === today; }).sort(function (a, b) { return String(a.time || '').localeCompare(String(b.time || '')); });
      schedBox.innerHTML = '<h3>오늘 일정 <span class="hint">' + today.slice(5).replace('-', '.') + '</span></h3>' +
        (todayList.length ? todayList.slice(0, 4).map(function (r) { return '<div class="sched-row"><span class="st2">' + esc(r.time || '') + '</span><span class="sn2">' + esc(r.name) + (r.memo ? ' · ' + esc(r.memo) : '') + '</span></div>'; }).join('') : '<div class="hint" style="margin-bottom:4px">오늘 예약 일정이 없어요.</div>') +
        '<button type="button" class="btn btn-light btn-sm btn-block" data-act="nav" data-route="reservations" style="margin-top:10px">예약 관리</button>';
    }
  }

  // ==========================================================================
  // 전체메뉴
  // ==========================================================================
  function renderMenu() {
    var st = curStore(), u = curUser(); if (!st || !u) return;
    var plan = curPlan(), cat = D.catByName(st.category);
    var ms = $('#menuSummary');
    if (ms) ms.innerHTML = '<div class="welcome-card" style="padding:13px 15px"><div class="welcome-top"><div><div class="welcome-hi" style="font-size:17px">' + esc(u.name || '사장님') + '님</div><div class="welcome-store">' + cat.emoji + ' ' + esc(st.name) + ' <span class="badge badge-blue">' + esc(plan.name === '무료' ? '무료회원' : plan.name + '회원') + '</span></div></div><button type="button" class="btn btn-light btn-sm" data-act="profile">내 정보</button></div></div>';
    var pl = $('#menuPlanLine'); if (pl) pl.textContent = plan.name + ' 요금제 · 월 ' + won(plan.price);
    var ul = $('#menuUserLine'); if (ul) ul.textContent = (u.name || '회원') + ' · ' + (u.phone || '');
    var unread = state.notices.filter(function (n) { return !n.read; }).length;
    var nl = $('#menuNoticeLine'); if (nl) nl.textContent = unread ? '읽지 않은 공지 ' + unread + '건' : '새 소식 확인';
  }

  // ==========================================================================
  // 5단계 회원가입
  // ==========================================================================
  var SU_STEPS = ['회원 기본정보', '사업자 정보', '매장 정보', '약관 동의', '가입 완료'];
  function captureSignupStep() {
    var s = ui.su;
    function val(id) { var el = $('#' + id); return el ? el.value : undefined; }
    if ($('#suName')) s.name = val('suName').trim();
    if ($('#suPhone')) s.phone = val('suPhone');
    if ($('#suCode')) s.code = val('suCode');
    if ($('#suBizNo')) s.bizNo = val('suBizNo');
    if ($('#suStoreName')) s.storeName = val('suStoreName').trim();
    if ($('#suOwnerName')) s.ownerName = val('suOwnerName').trim();
    if ($('#suAddress')) s.address = val('suAddress').trim();
    if ($('#suStorePhone')) s.storePhone = val('suStorePhone').trim();
    if ($('#suHomepage')) s.homepage = val('suHomepage').trim();
    if ($('#suOpen')) s.open = val('suOpen');
    if ($('#suClose')) s.close = val('suClose');
    if ($('#suHoliday')) s.holiday = val('suHoliday').trim();
    if ($('#suAgree1')) s.agree1 = $('#suAgree1').checked;
    if ($('#suAgree2')) s.agree2 = $('#suAgree2').checked;
  }
  function renderSignup() {
    var s = ui.su;
    var step = Math.max(1, Math.min(5, s.step || 1));
    s.step = step;
    $('#suStepNo').textContent = step + ' / 5';
    $('#suProgress').style.width = (step * 20) + '%';
    $('#suSteps').innerHTML = SU_STEPS.map(function (nm, i) {
      var n = i + 1;
      return '<span class="' + (n === step ? 'on' : (n < step ? 'done' : '')) + '"><b>' + (n < step ? '✓' : n) + '</b>' + nm + '</span>';
    }).join('');
    var body = $('#suBody');
    var chk = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
    if (step === 1) {
      body.innerHTML = '<div class="su-title">회원 기본정보</div><p class="su-lead">휴대폰 번호로 본인 확인을 한 뒤 매장을 등록해요. (테스트 모드 · 인증번호 123456)</p>' +
        '<div class="card"><div class="field"><label for="suName">이름 (대표자명) <span class="req">*</span></label><input class="input" id="suName" value="' + esc(s.name) + '" placeholder="예: 김찬호" autocomplete="name"></div>' +
        '<div class="field"><label for="suPhone">휴대폰 번호 <span class="req">*</span></label><input class="input" id="suPhone" type="tel" inputmode="numeric" value="' + esc(s.phone) + '" placeholder="010-0000-0000" autocomplete="tel"></div>' +
        '<div class="field" style="margin-bottom:0"><label for="suCode">인증번호 <span class="req">*</span></label><div class="inline-input"><input class="input" id="suCode" type="tel" inputmode="numeric" maxlength="6" value="' + esc(s.code) + '" placeholder="6자리 숫자"><button type="button" class="btn btn-light" data-act="su-send-code" style="flex:none">인증번호 받기</button></div></div>' +
        (s.codeSent ? '<div class="code-hint"><span>테스트 인증번호가 발급됐어요</span><b>123456</b></div>' : '') +
        '</div><div class="su-actions"><button type="button" class="btn btn-outline" data-act="su-prev">이전</button><button type="button" class="btn btn-primary" data-act="su-next">다음 단계 →</button></div>';
    } else if (step === 2) {
      body.innerHTML = '<div class="su-title">사업자 정보</div><p class="su-lead">개인사업자·법인사업자 구분과 사업자등록번호를 입력해 주세요.</p>' +
        '<div class="card"><div class="section-title" style="margin-top:0"><h2>사업자 정보</h2><button type="button" class="btn btn-light btn-xs" data-act="su-sample">예시 값 채우기</button></div>' +
        '<div class="field"><span class="field-label">사업자 구분 <span class="req">*</span></span><div class="chip-row">' +
        '<button type="button" class="chip' + (s.bizType === 'individual' ? ' on' : '') + '" data-act="su-biztype" data-val="individual">개인사업자</button>' +
        '<button type="button" class="chip' + (s.bizType === 'corporate' ? ' on' : '') + '" data-act="su-biztype" data-val="corporate">법인사업자</button></div></div>' +
        '<div class="field"><label for="suBizNo">사업자등록번호 <span class="req">*</span></label><input class="input" id="suBizNo" inputmode="numeric" value="' + esc(s.bizNo) + '" placeholder="000-00-00000"><div class="hint">사업자등록증 첨부는 정식 오픈 시 서버에서 받습니다. <span class="badge badge-ext">외부 연동 필요</span></div></div>' +
        '<div class="row-2"><div class="field"><label for="suStoreName">상호명 <span class="req">*</span></label><input class="input" id="suStoreName" value="' + esc(s.storeName) + '" placeholder="예: 오리온 분식"></div>' +
        '<div class="field"><label for="suOwnerName">대표자명 <span class="req">*</span></label><input class="input" id="suOwnerName" value="' + esc(s.ownerName) + '" placeholder="예: 김찬호"></div></div></div>' +
        '<div class="su-actions"><button type="button" class="btn btn-outline" data-act="su-prev">← 이전</button><button type="button" class="btn btn-primary" data-act="su-next">다음 단계 →</button></div>';
    } else if (step === 3) {
      var cats = D.CATEGORIES.map(function (c) { return '<button type="button" class="chip cat' + (s.catId === c.id ? ' on' : '') + '" data-act="su-cat" data-val="' + c.id + '"><span class="ci">' + c.emoji + '</span><span class="cn">' + esc(c.name) + '</span></button>'; }).join('');
      body.innerHTML = '<div class="su-title">매장 정보</div><p class="su-lead">매장 정보를 입력하면 업종에 맞는 AI 홍보를 바로 추천해 드려요.</p>' +
        '<div class="card"><div class="field"><label for="suAddress">매장 주소 <span class="req">*</span></label><input class="input" id="suAddress" value="' + esc(s.address) + '" placeholder="예: 경기 안산시 단원구 중앙대로 123"></div>' +
        '<div class="row-2"><div class="field"><label for="suStorePhone">매장 전화번호 <span class="req">*</span></label><input class="input" id="suStorePhone" type="tel" value="' + esc(s.storePhone) + '" placeholder="예: 031-123-4567"></div>' +
        '<div class="field"><label for="suHomepage">홈페이지·SNS <span class="opt">선택</span></label><input class="input" id="suHomepage" value="' + esc(s.homepage) + '" placeholder="예: blog.naver.com/..."></div></div>' +
        '<div class="photo-pick" style="margin-top:14px"><div class="photo-thumb" id="suPhotoThumb">' + (s.photo ? '<img src="' + s.photo + '" alt="매장 사진">' : '사진 없음') + '</div><div class="photo-actions"><button type="button" class="btn btn-light btn-sm" data-act="su-photo">📷 매장 대표 사진 선택</button>' + (s.photo ? '<button type="button" class="btn btn-ghost btn-xs" data-act="su-photo-clear">사진 지우기</button>' : '') + '<span class="hint">자동 리사이즈·압축 저장</span></div><input type="file" id="suPhotoInput" accept="image/*" hidden></div>' +
        '</div>' +
        '<div class="card"><div class="section-title" style="margin-top:0"><h2>업종 선택 <span class="req">*</span></h2><span class="hint">' + (s.catId && D.CATEGORY_MAP[s.catId] ? esc(D.CATEGORY_MAP[s.catId].name) : '1개 선택') + '</span></div><div class="chip-grid-20">' + cats + '</div></div>' +
        '<div class="card"><div class="section-title" style="margin-top:0"><h2>영업시간 <span class="opt">선택</span></h2></div><div class="row-2"><div class="field"><label for="suOpen">영업 시작</label><input class="input" id="suOpen" type="time" value="' + esc(s.open) + '"></div><div class="field"><label for="suClose">영업 종료</label><input class="input" id="suClose" type="time" value="' + esc(s.close) + '"></div></div><div class="field" style="margin-top:14px;margin-bottom:0"><label for="suHoliday">휴무일 <span class="opt">선택</span></label><input class="input" id="suHoliday" value="' + esc(s.holiday) + '" placeholder="예: 매주 월요일"></div></div>' +
        '<div class="su-actions"><button type="button" class="btn btn-outline" data-act="su-prev">← 이전</button><button type="button" class="btn btn-primary" data-act="su-next">다음 단계 →</button></div>';
    } else if (step === 4) {
      body.innerHTML = '<div class="su-title">이용약관 동의</div><p class="su-lead">서비스 이용을 위해 아래 약관에 동의해 주세요.</p>' +
        '<div class="card">' +
        '<label class="check-row"><input type="checkbox" id="suAll"><span class="check-box">' + chk + '</span><span class="check-txt"><b>전체 동의</b></span></label>' +
        '<label class="check-row" style="border-top:1px solid var(--line)"><input type="checkbox" id="suAgree1"' + (s.agree1 ? ' checked' : '') + '><span class="check-box">' + chk + '</span><span class="check-txt"><b>(필수)</b> 개인정보 수집·이용 동의 <button type="button" class="lk" data-act="open-privacy">내용 보기</button> — 상호·연락처·매장 정보를 서비스 제공 목적으로 이 기기에만 저장합니다.</span></label>' +
        '<label class="check-row"><input type="checkbox" id="suAgree2"' + (s.agree2 ? ' checked' : '') + '><span class="check-box">' + chk + '</span><span class="check-txt"><b>(필수)</b> 서비스 이용약관 동의 <button type="button" class="lk" data-act="open-terms">내용 보기</button></span></label>' +
        '</div>' +
        '<div class="su-actions"><button type="button" class="btn btn-outline" data-act="su-prev">← 이전</button><button type="button" class="btn btn-primary" data-act="su-next">가입 완료 단계로 →</button></div>';
      var allEl = $('#suAll'); if (allEl) allEl.checked = !!(s.agree1 && s.agree2);
    } else {
      var catNm = s.catId && D.CATEGORY_MAP[s.catId] ? D.CATEGORY_MAP[s.catId].name : '-';
      var pf = planById('free');
      body.innerHTML = '<div class="su-done"><div class="ok">🎉</div><h2>가입 준비가 끝났어요!</h2><p>아래 정보로 <b>무료회원</b> 매장을 시작합니다.</p></div>' +
        '<div class="su-summary" style="margin-top:14px">' +
        '<div class="srow"><span>회원</span><b>' + esc(s.name) + ' · ' + esc(s.phone) + '</b></div>' +
        '<div class="srow"><span>사업자</span><b>' + (s.bizType === 'corporate' ? '법인사업자' : '개인사업자') + ' · ' + esc(s.bizNo) + '</b></div>' +
        '<div class="srow"><span>매장</span><b>' + esc(s.storeName) + ' · ' + esc(catNm) + '</b></div>' +
        '<div class="srow"><span>주소</span><b>' + esc(s.address) + '</b></div>' +
        '<div class="srow"><span>전화</span><b>' + esc(s.storePhone) + '</b></div>' +
        '<div class="srow"><span>요금제</span><b>무료회원 (월 0원 · 홍보글 월 ' + pf.limits.copy + '회 / 광고 이미지 월 ' + pf.limits.image + '회)</b></div>' +
        '</div>' +
        '<div class="notice notice-blue" style="margin-top:12px"><span class="ni">🎁</span><div>무료회원은 AI 홍보글 월 ' + pf.limits.copy + '회, AI 광고 이미지 월 ' + pf.limits.image + '회를 바로 사용할 수 있어요. 언제든 유료 요금제로 바꿀 수 있습니다.</div></div>' +
        '<div class="su-actions"><button type="button" class="btn btn-outline" data-act="su-prev">← 이전</button><button type="button" class="btn btn-primary" data-act="su-finish">무료회원으로 시작하기</button></div>';
    }
  }
  function signupNext() {
    captureSignupStep();
    var s = ui.su, step = s.step;
    if (step === 1) {
      if (!s.name) { toast('이름을 입력해 주세요.', 'err'); return; }
      var d = digits(s.phone);
      if (d.length < 10 || d.slice(0, 2) !== '01') { toast('휴대폰 번호를 정확히 입력해 주세요.', 'err'); return; }
      if (!s.codeSent) { toast('먼저 [인증번호 받기]를 눌러 주세요.', 'err'); return; }
      if (digits(s.code) !== '123456') { toast('테스트 인증번호 123456을 입력해 주세요.', 'err'); return; }
      if (state.users.some(function (x) { return x.phoneDigits === d; })) {
        toast('이미 가입된 번호예요. 로그인으로 이동합니다.', '');
        ui.authTab = 'login'; $('#authPhone').value = fmtPhone(s.phone); go('auth'); return;
      }
      s.phone = fmtPhone(s.phone);
      if (!s.ownerName) s.ownerName = s.name;
    } else if (step === 2) {
      if (digits(s.bizNo).length !== 10) { toast('사업자등록번호 10자리를 입력해 주세요.', 'err'); return; }
      if (!s.storeName) { toast('상호명을 입력해 주세요.', 'err'); return; }
      if (!s.ownerName) { toast('대표자명을 입력해 주세요.', 'err'); return; }
      s.bizNo = fmtBizNo(s.bizNo);
    } else if (step === 3) {
      if (!s.address) { toast('매장 주소를 입력해 주세요.', 'err'); return; }
      if (!s.storePhone) { toast('매장 전화번호를 입력해 주세요.', 'err'); return; }
      if (!s.catId) { toast('업종을 선택해 주세요.', 'err'); return; }
    } else if (step === 4) {
      if (!(s.agree1 && s.agree2)) { toast('개인정보 수집·이용 및 이용약관에 모두 동의해 주세요.', 'err'); return; }
    }
    if (step < 5) { s.step = step + 1; renderSignup(); window.scrollTo(0, 0); }
  }
  function signupPrev() {
    captureSignupStep();
    if (ui.su.step <= 1) { go('auth'); return; }
    ui.su.step -= 1; renderSignup(); window.scrollTo(0, 0);
  }
  function finishSignup() {
    var s = ui.su;
    var d = digits(s.phone);
    if (state.users.some(function (x) { return x.phoneDigits === d; })) { toast('이미 가입된 번호예요. 로그인해 주세요.', 'err'); ui.su.step = 1; renderSignup(); return; }
    var cat = D.CATEGORY_MAP[s.catId] || D.CATEGORIES[D.CATEGORIES.length - 1];
    var user = { id: uid('u'), phone: fmtPhone(s.phone), phoneDigits: d, name: s.name, provider: 'phone', test: true, createdAt: new Date().toISOString() };
    var st = { id: uid('st'), ownerId: user.id, bizType: s.bizType, bizNo: s.bizNo, name: s.storeName, ownerName: s.ownerName || s.name, address: s.address, phone: s.storePhone, homepage: s.homepage || '', category: cat.name, categoryId: cat.id, photo: s.photo || null, hours: { open: s.open || '09:00', close: s.close || '18:00', breakText: '', holiday: s.holiday || '' }, products: [], reservation: { enabled: false }, createdAt: new Date().toISOString() };
    state.users.push(user); state.stores.push(st); state.storeData[st.id] = defaultStoreData();
    state.currentUserId = user.id; state.currentStoreId = st.id;
    save();
    ui.su = suDefault();
    go('home');
    toast('환영합니다, ' + user.name + '님! 무료회원으로 시작했어요.', 'ok');
  }

  // ==========================================================================
  // AI 제작 허브
  // ==========================================================================
  function renderCreate() {
    var plan = curPlan(), u = usage();
    $('#createUsage').innerHTML =
      '<div class="status-head"><h2>이번 달 사용 현황</h2><span class="badge badge-blue">' + esc(plan.name) + ' 요금제</span></div>' +
      miniBarsHtml(plan, u) +
      '<button type="button" class="btn btn-light btn-sm btn-block" data-act="nav" data-route="pricing" style="margin-top:11px">요금제·남은 한도 자세히 보기</button>';
  }

  // ==========================================================================
  // AI 광고 만들기 — Canvas 합성 엔진
  // ==========================================================================
  var AD_PALETTES = {
    blue: { bg1: '#3486FF', bg2: '#1D6BF3', bg3: '#0A47BE', ink: '#FFFFFF', sub: 'rgba(255,255,255,.9)', pillBg: '#FFFFFF', pillInk: '#0B4FD1', price: '#FFE14D', strike: 'rgba(255,255,255,.68)', card: 'rgba(255,255,255,.16)', strip: 'rgba(4,36,110,.38)', chipBg: 'rgba(255,255,255,.94)', chipInk: '#0B4FD1', photoBorder: 'rgba(255,255,255,.3)', badgeBg: '#FF5B2E', badgeInk: '#FFFFFF' },
    clean: { bg1: '#FFFFFF', bg2: '#F2F7FF', bg3: '#E6F0FF', ink: '#0E1B33', sub: '#5B6B85', pillBg: '#1D6BF3', pillInk: '#FFFFFF', price: '#1D6BF3', strike: '#9AA8BF', card: '#F1F6FE', strip: '#F1F6FD', chipBg: '#EAF1FF', chipInk: '#0B4FD1', photoBorder: '#E2EAF5', badgeBg: '#FF5B2E', badgeInk: '#FFFFFF' },
    premium: { bg1: '#0B0E14', bg2: '#141A26', bg3: '#0A0D13', ink: '#FFFFFF', sub: '#B9C2D0', pillBg: 'rgba(216,179,106,.18)', pillInk: '#E6C98C', price: '#E9C77F', strike: '#7E889A', card: '#1A2030', strip: 'rgba(216,179,106,.14)', chipBg: 'rgba(216,179,106,.18)', chipInk: '#E6C98C', photoBorder: 'rgba(216,179,106,.55)', badgeBg: '#D8B36A', badgeInk: '#1A1408' },
    warm: { bg1: '#FFF8EE', bg2: '#FFEBD5', bg3: '#FFD9B4', ink: '#4A2A10', sub: '#7B573A', pillBg: '#E06A1E', pillInk: '#FFFFFF', price: '#E06A1E', strike: '#A47F63', card: '#FFF3E3', strip: '#FFDDBB', chipBg: '#FFFFFF', chipInk: '#B3530F', photoBorder: '#FFFFFF', badgeBg: '#FF5B2E', badgeInk: '#FFFFFF' }
  };

  function rrPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fillRR(ctx, x, y, w, h, r, fill) { rrPath(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }
  function strokeRR(ctx, x, y, w, h, r, stroke, lw) { rrPath(ctx, x, y, w, h, r); ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  function ellipsize(ctx, text, maxW) {
    var t = String(text == null ? '' : text);
    if (ctx.measureText(t).width <= maxW) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function wrapLines(ctx, text, maxWidth) {
    var out = [];
    String(text == null ? '' : text).split(/\n/).forEach(function (par) {
      par = par.trim();
      if (!par) { out.push(''); return; }
      var words = par.split(/\s+/);
      var line = '';
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width <= maxWidth) { line = test; return; }
        if (line) { out.push(line); line = ''; }
        if (ctx.measureText(w).width <= maxWidth) { line = w; return; }
        var cur = '';
        for (var i = 0; i < w.length; i++) {
          var ch = w[i];
          if (ctx.measureText(cur + ch).width <= maxWidth) cur += ch;
          else { if (cur) out.push(cur); cur = ch; }
        }
        line = cur;
      });
      if (line) out.push(line);
    });
    return out;
  }
  function fitLines(ctx, text, maxWidth, maxLines, startSize, minSize, weight) {
    var size = startSize;
    while (size >= minSize) {
      ctx.font = weight + ' ' + size + 'px ' + FONT_STACK;
      var lines = wrapLines(ctx, text, maxWidth);
      if (lines.length <= maxLines) return { lines: lines, size: size };
      size -= 2;
    }
    ctx.font = weight + ' ' + minSize + 'px ' + FONT_STACK;
    var ls = wrapLines(ctx, text, maxWidth);
    if (ls.length > maxLines) {
      ls = ls.slice(0, maxLines);
      ls[maxLines - 1] = ellipsize(ctx, ls[maxLines - 1] + '…', maxWidth);
    }
    return { lines: ls, size: minSize };
  }
  function drawFitText(ctx, text, x, y, maxW, size, weight, minSize, color) {
    var s = size;
    ctx.font = weight + ' ' + s + 'px ' + FONT_STACK;
    while (ctx.measureText(text).width > maxW && s > minSize) {
      s -= 2; ctx.font = weight + ' ' + s + 'px ' + FONT_STACK;
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(ellipsize(ctx, text, maxW), x, y);
    return s;
  }
  function drawCover(ctx, img, x, y, w, h, r) {
    ctx.save(); rrPath(ctx, x, y, w, h, r); ctx.clip();
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var sc = Math.max(w / iw, h / ih);
    var sw = w / sc, sh = h / sc;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
    ctx.restore();
  }
  function drawPeriodChip(ctx, text, rightX, centerY, maxW, P) {
    var full = '행사기간 ' + text;
    var size = 27;
    ctx.font = '700 ' + size + 'px ' + FONT_STACK;
    while (ctx.measureText(full).width + 44 > maxW && size > 19) { size -= 1; ctx.font = '700 ' + size + 'px ' + FONT_STACK; }
    var label = full;
    if (ctx.measureText(label).width + 44 > maxW) label = ellipsize(ctx, label, Math.max(60, maxW - 44));
    var tw = ctx.measureText(label).width + 44;
    var h = 58;
    var x = rightX - tw, y = centerY - h / 2;
    if (x < 64) { x = 64; }
    fillRR(ctx, x, y, tw, h, 29, P.chipBg);
    ctx.fillStyle = P.chipInk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + tw / 2, centerY + 1);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  }

  async function drawAdToCanvas(canvas, form) {
    var W = 1080, H = form.size === 'portrait' ? 1350 : 1080;
    var portrait = form.size === 'portrait';
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var P = AD_PALETTES[form.style] || AD_PALETTES.blue;
    var kind = D.AD_KIND_MAP[form.kind] || D.AD_KINDS[0];
    var img = null;
    if (form.photo) { try { img = await loadImage(form.photo); } catch (e) { img = null; } }

    // 1) 배경
    if (form.style === 'clean') {
      ctx.fillStyle = P.bg1; ctx.fillRect(0, 0, W, H);
      var g1 = ctx.createRadialGradient(W - 110, 70, 20, W - 110, 70, 620);
      g1.addColorStop(0, 'rgba(29,107,243,.17)'); g1.addColorStop(1, 'rgba(29,107,243,0)');
      ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
      var g2 = ctx.createRadialGradient(70, H - 30, 10, 70, H - 30, 480);
      g2.addColorStop(0, 'rgba(29,107,243,.10)'); g2.addColorStop(1, 'rgba(29,107,243,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      strokeRR(ctx, 30, 30, W - 60, H - 60, 40, '#E4ECF8', 3);
      fillRR(ctx, 64, 0, 190, 14, 7, '#1D6BF3');
    } else if (form.style === 'premium') {
      var bgp = ctx.createLinearGradient(0, 0, W, H);
      bgp.addColorStop(0, P.bg1); bgp.addColorStop(0.55, P.bg2); bgp.addColorStop(1, P.bg3);
      ctx.fillStyle = bgp; ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.strokeStyle = 'rgba(216,179,106,.16)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W - 50, 40, 370, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(216,179,106,.09)';
      ctx.beginPath(); ctx.arc(30, H - 30, 290, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      strokeRR(ctx, 26, 26, W - 52, H - 52, 38, 'rgba(216,179,106,.5)', 2.5);
    } else if (form.style === 'warm') {
      var bgw = ctx.createLinearGradient(0, 0, W, H);
      bgw.addColorStop(0, P.bg1); bgw.addColorStop(0.55, P.bg2); bgw.addColorStop(1, P.bg3);
      ctx.fillStyle = bgw; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(100, 60, 250, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(W - 30, H - 50, 240, 0, Math.PI * 2); ctx.fill();
    } else {
      var bgb = ctx.createLinearGradient(0, 0, W, H);
      bgb.addColorStop(0, P.bg1); bgb.addColorStop(0.5, P.bg2); bgb.addColorStop(1, P.bg3);
      ctx.fillStyle = bgb; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.arc(W - 40, 20, 390, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.arc(40, H - 10, 310, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W - 180, 180, 120, 0, Math.PI * 2); ctx.stroke();
    }

    // 2) 레이아웃 치수
    var headerBase = 80;
    var photoX = 64, photoW = 952, photoY = 116;
    var photoH = portrait ? 640 : 480;
    var photoBottom = photoY + photoH;
    var stripH = 96, stripY = H - stripH;
    var titleSize = portrait ? 66 : 56;
    var titleBase = photoBottom + (portrait ? 84 : 66);
    var featSize = portrait ? 32 : 30;
    var priceBigSize = portrait ? 96 : 86;
    var priceBigBase = stripY - (portrait ? 40 : 34);
    var priceSmallBase = priceBigBase - Math.round(priceBigSize * 0.78);

    // 3) 헤더 — 광고 종류 pill(오른쪽) + 매장명(왼쪽)
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = '800 30px ' + FONT_STACK;
    var pillText = kind.pill;
    var pw = Math.ceil(ctx.measureText(pillText).width) + 52;
    var ph = 58, px = W - 64 - pw, py = 40;
    fillRR(ctx, px, py, pw, ph, 29, P.pillBg);
    ctx.fillStyle = P.pillInk; ctx.textAlign = 'center';
    ctx.fillText(pillText, px + pw / 2, py + 40);
    drawFitText(ctx, form.storeName || '우리 매장', 64, headerBase, px - 64 - 28, 38, 800, 24, P.ink);

    // 4) 상품 사진 (또는 안내 플레이스홀더)
    ctx.save();
    ctx.shadowColor = form.style === 'blue' ? 'rgba(3,25,80,.35)' : form.style === 'premium' ? 'rgba(0,0,0,.55)' : 'rgba(13,45,105,.16)';
    ctx.shadowBlur = 44; ctx.shadowOffsetY = 18;
    fillRR(ctx, photoX, photoY, photoW, photoH, 36, form.style === 'premium' ? '#161C2A' : '#FFFFFF');
    ctx.restore();
    if (img) {
      drawCover(ctx, img, photoX, photoY, photoW, photoH, 36);
    } else {
      fillRR(ctx, photoX, photoY, photoW, photoH, 36, P.card);
      ctx.textAlign = 'center';
      ctx.font = '150px ' + FONT_STACK;
      ctx.fillStyle = P.ink;
      ctx.fillText(form.catEmoji || '🛍️', W / 2, photoY + photoH / 2 + 10);
      ctx.font = '700 34px ' + FONT_STACK;
      ctx.fillStyle = P.sub;
      ctx.fillText('상품 사진을 올려 주세요', W / 2, photoY + photoH / 2 + 100);
      ctx.textAlign = 'left';
    }
    strokeRR(ctx, photoX, photoY, photoW, photoH, 36, P.photoBorder, 6);

    // 5) 할인율 배지
    var reg = parseNum(form.reg), sale = parseNum(form.sale);
    var hasDiscount = reg > 0 && sale > 0 && sale < reg;
    var rate = hasDiscount ? Math.round((1 - sale / reg) * 100) : 0;
    if (hasDiscount && rate > 0) {
      var bt = rate + '% 할인';
      ctx.font = '900 40px ' + FONT_STACK;
      var bw = Math.ceil(ctx.measureText(bt).width) + 48;
      fillRR(ctx, photoX + 28, photoY + 28, bw, 72, 20, P.badgeBg);
      ctx.fillStyle = P.badgeInk; ctx.textAlign = 'center';
      ctx.fillText(bt, photoX + 28 + bw / 2, photoY + 28 + 50);
      ctx.textAlign = 'left';
    }

    // 6) 상품명 (최대 2줄, 자동 축소)
    var tl = fitLines(ctx, form.product, photoW, 2, titleSize, 38, 900);
    ctx.fillStyle = P.ink; ctx.textAlign = 'left';
    ctx.font = '900 ' + tl.size + 'px ' + FONT_STACK;
    var ty = titleBase, lh = Math.round(tl.size * 1.17);
    tl.lines.forEach(function (line) { ctx.fillText(line, photoX, ty); ty += lh; });
    var lastTitleBase = ty - lh;

    // 7) 상품 특징 (최대 2줄)
    if (form.desc) {
      var fl = fitLines(ctx, form.desc, photoW, 2, featSize, 22, 600);
      ctx.font = '600 ' + fl.size + 'px ' + FONT_STACK;
      ctx.fillStyle = P.sub;
      var fy = lastTitleBase + (portrait ? 52 : 46);
      var flh = Math.round(fl.size * 1.34);
      fl.lines.forEach(function (line) { ctx.fillText(line, photoX, fy); fy += flh; });
    }

    // 8) 가격 + 행사기간
    var priceVal = sale > 0 ? sale : (reg > 0 ? reg : 0);
    if (priceVal > 0) {
      if (hasDiscount) {
        var stText = '정상가 ' + comma(reg) + '원';
        ctx.font = '700 32px ' + FONT_STACK;
        ctx.fillStyle = P.strike;
        ctx.fillText(stText, photoX, priceSmallBase);
        var sw2 = ctx.measureText(stText).width;
        ctx.strokeStyle = P.strike; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(photoX, priceSmallBase - 11); ctx.lineTo(photoX + sw2, priceSmallBase - 11); ctx.stroke();
      }
      var bigText = comma(priceVal) + '원';
      var bSize = priceBigSize;
      ctx.font = '900 ' + bSize + 'px ' + FONT_STACK;
      while (ctx.measureText(bigText).width > photoW && bSize > 54) { bSize -= 4; ctx.font = '900 ' + bSize + 'px ' + FONT_STACK; }
      ctx.fillStyle = P.price; ctx.textAlign = 'left';
      ctx.fillText(bigText, photoX, priceBigBase);
      var bigW = ctx.measureText(bigText).width;
      if (form.period) {
        var chipMax = Math.min(460, W - 64 - photoX - bigW - 36);
        if (chipMax > 170) drawPeriodChip(ctx, form.period, W - 64, priceBigBase - Math.round(priceBigSize * 0.36), chipMax, P);
      }
    } else if (form.period) {
      drawPeriodChip(ctx, form.period, W - 64, priceBigBase - Math.round(priceBigSize * 0.2), photoW, P);
    }

    // 9) 하단 매장 정보 띠
    ctx.fillStyle = P.strip; ctx.fillRect(0, stripY, W, stripH);
    var baseY = stripY + 61;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '800 34px ' + FONT_STACK;
    var phoneText = form.phone ? ('T. ' + form.phone) : (form.storeName || '');
    ctx.fillStyle = P.ink;
    ctx.fillText(phoneText, photoX, baseY);
    var phoneW = ctx.measureText(phoneText).width;
    if (form.addr) {
      var addrMax = W - 64 - 64 - phoneW - 36;
      if (addrMax > 120) {
        ctx.font = '600 24px ' + FONT_STACK;
        ctx.fillStyle = P.sub; ctx.textAlign = 'right';
        ctx.fillText(ellipsize(ctx, form.addr, addrMax), W - 64, baseY - 2);
        ctx.textAlign = 'left';
      }
    }
    return canvas;
  }

  function readAdForm() {
    var st = curStore();
    return {
      photo: ui.adPhoto || '',
      product: $('#adProduct').value.trim(),
      reg: $('#adReg').value.trim(),
      sale: $('#adSale').value.trim(),
      period: $('#adPeriod').value.trim(),
      desc: $('#adDesc').value.trim(),
      storeName: $('#adStoreName').value.trim(),
      phone: $('#adPhone').value.trim(),
      addr: $('#adAddr').value.trim(),
      style: ui.adStyle,
      kind: ui.adKind,
      size: ui.adSize,
      catEmoji: st ? D.catByName(st.category).emoji : '🛍️'
    };
  }
  function fillAdDefaults(force) {
    var st = curStore(); if (!st) return;
    if (force || !$('#adStoreName').value) $('#adStoreName').value = st.name || '';
    if (force || !$('#adPhone').value) $('#adPhone').value = st.phone || '';
    if (force || !$('#adAddr').value) $('#adAddr').value = st.address || '';
  }
  function setAdForm(form) {
    ui.adPhoto = form.photo || null;
    $('#adProduct').value = form.product || '';
    $('#adReg').value = form.reg || '';
    $('#adSale').value = form.sale || '';
    $('#adPeriod').value = form.period || '';
    $('#adDesc').value = form.desc || '';
    $('#adStoreName').value = form.storeName || '';
    $('#adPhone').value = form.phone || '';
    $('#adAddr').value = form.addr || '';
    ui.adStyle = form.style || 'blue';
    ui.adKind = form.kind || 'product';
    ui.adSize = form.size || 'square';
    syncAdPickers();
  }
  function syncAdPickers() {
    $$('#adStyleGrid .style-btn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.adStyle); });
    $$('#adKindGrid .kind-chip').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.adKind); });
    $$('#adSizeSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.adSize); });
    var th = $('#adPhotoThumb');
    if (th) th.innerHTML = ui.adPhoto ? '<img src="' + ui.adPhoto + '" alt="상품 사진">' : '사진 없음';
    var cl = $('#adPhotoClear'); if (cl) cl.hidden = !ui.adPhoto;
  }
  function buildAdPickers() {
    var sg = $('#adStyleGrid');
    if (sg && !sg.children.length) {
      sg.innerHTML = D.AD_STYLES.map(function (s) {
        return '<button type="button" class="style-btn" data-act="pick-ad-style" data-val="' + s.id + '"><span class="style-sw ' + s.id + '"></span><span><b>' + esc(s.name) + '</b><small>' + esc(s.desc) + '</small></span></button>';
      }).join('');
    }
    var kg = $('#adKindGrid');
    if (kg && !kg.children.length) {
      kg.innerHTML = D.AD_KINDS.map(function (k) {
        return '<button type="button" class="kind-chip" data-act="pick-ad-kind" data-val="' + k.id + '">' + esc(k.name) + '</button>';
      }).join('');
    }
    syncAdPickers();
  }
  function updateQuotaHints() {
    if (!curStore()) return;
    var plan = curPlan(), u = usage();
    var ah = $('#adQuotaHint');
    if (ah) ah.textContent = '이번 달 사용 ' + u.image + '/' + plan.limits.image + '회 · ' + plan.name + ' 요금제';
    var ch = $('#cwQuotaHint');
    if (ch) ch.textContent = '이번 달 사용 ' + u.copy + '/' + plan.limits.copy + '회 · ' + plan.name + ' 요금제';
  }
  function quotaLabel(k) { return D.LIMIT_LABELS[k] || k; }
  function ensureQuota(kind) {
    var plan = curPlan(), u = usage();
    var limit = (plan.limits && plan.limits[kind]) || 0;
    if (u[kind] < limit) return true;
    var label = quotaLabel(kind);
    var title = limit === 0 ? '현재 요금제에서는 이용할 수 없어요' : '이번 달 ' + label + ' 한도를 모두 사용했어요';
    var body = limit === 0
      ? '현재 <b>' + esc(plan.name) + '</b> 요금제에서는 ' + label + '을(를) 이용할 수 없어요. 요금제를 바꾸면 바로 사용할 수 있어요.'
      : '이번 달 ' + label + ' 한도(' + limit + ')를 모두 사용했어요. 다음 달 1일에 초기화되거나, 요금제를 올리면 바로 이어서 사용할 수 있어요. <br><span class="hint">사용 ' + u[kind] + '/' + limit + '회</span>';
    openSheet({
      title: title,
      body: '<p>' + body + '</p>',
      foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">닫기</button><button type="button" class="btn btn-primary" data-act="goto-pricing">요금제 보기</button>'
    });
    return false;
  }
  function renderAdLib() {
    var lib = $('#adLib'); if (!lib) return;
    var ads = sd().ads || [];
    $('#adLibCount').textContent = ads.length + '개';
    if (!ads.length) {
      lib.innerHTML = '<div class="empty" style="grid-column:1/-1"><div class="ei">🖼️</div>아직 저장한 광고가 없어요.<br>광고를 만들고 ‘보관함 저장’을 눌러 보세요.</div>';
      return;
    }
    lib.innerHTML = ads.map(function (a) {
      var st = D.AD_STYLE_MAP[a.form.style] || D.AD_STYLES[0];
      return '<div class="lib-card"><img class="lib-img" src="' + (a.thumb || '') + '" alt="저장한 광고"><div class="lib-body"><div class="lib-name">' + esc(a.form.product || '광고') + '</div><div class="lib-meta">' + esc(st.name) + ' · ' + fmtShortDate(a.createdAt) + '</div><div class="lib-acts"><button type="button" class="btn btn-light btn-xs" data-act="ad-lib-edit" data-id="' + a.id + '">편집</button><button type="button" class="btn btn-light btn-xs" data-act="ad-lib-dl" data-id="' + a.id + '">PNG</button><button type="button" class="btn btn-ghost btn-xs" data-act="ad-lib-del" data-id="' + a.id + '">삭제</button></div></div></div>';
    }).join('');
  }
  function renderAdMaker() {
    fillAdDefaults(false);
    buildAdPickers();
    renderAdLib();
    updateQuotaHints();
    $('#adResult').hidden = !ui.adDraft;
    $('#adEditBadge').hidden = !ui.adEditingId;
  }
  async function generateAd() {
    var form = readAdForm();
    if (!form.product) { toast('상품명을 입력해 주세요.', 'err'); $('#adProduct').focus(); return; }
    if (!form.storeName) { toast('매장명을 입력해 주세요.', 'err'); $('#adStoreName').focus(); return; }
    if (!ensureQuota('image')) return;
    var btn = $('#btnAdGenerate'); btn.disabled = true;
    var u = usage();
    u.image += 1; save(); // 선차감 후 실패 시 복구
    try {
      var cv = $('#adCanvas');
      await drawAdToCanvas(cv, form);
      ui.adDraft = { id: ui.adEditingId || uid('ad'), form: form, createdAt: new Date().toISOString() };
      $('#adResult').hidden = false;
      $('#adEditBadge').hidden = !ui.adEditingId;
      var st = D.AD_STYLE_MAP[form.style] || D.AD_STYLES[0];
      var kd = D.AD_KIND_MAP[form.kind] || D.AD_KINDS[0];
      var dims = form.size === 'portrait' ? '1080×1350' : '1080×1080';
      $('#adResultMeta').textContent = st.name + ' · ' + kd.name + ' · ' + dims;
      save();
      updateQuotaHints();
      var plan = curPlan();
      toast('AI 광고 이미지를 만들었어요! (이번 달 ' + u.image + '/' + plan.limits.image + '회)', 'ok');
      $('#adResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      u.image = Math.max(0, u.image - 1); save(); updateQuotaHints(); // 실패 시 이용량 복구
      toast('광고 이미지를 만드는 중 문제가 생겼어요. 이용량을 복구했어요: ' + (e.message || e), 'err');
    } finally { btn.disabled = false; }
  }
  function makeThumbFromCanvas(srcCanvas, maxSide, q) {
    var sc = Math.min(1, maxSide / Math.max(srcCanvas.width, srcCanvas.height));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(srcCanvas.width * sc));
    c.height = Math.max(1, Math.round(srcCanvas.height * sc));
    c.getContext('2d').drawImage(srcCanvas, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q || 0.82);
  }
  function adFileName(form) {
    return '사장님AI_광고_' + safeFile(form.product) + '_' + todayStr().replace(/-/g, '') + '.png';
  }
  function saveAdToLibrary() {
    if (!ui.adDraft) { toast('먼저 광고 이미지를 생성해 주세요.', 'err'); return; }
    var cv = $('#adCanvas');
    var thumb = makeThumbFromCanvas(cv, 380, 0.82);
    var d = sd();
    var item = { id: ui.adDraft.id, form: ui.adDraft.form, thumb: thumb, createdAt: ui.adDraft.createdAt, updatedAt: new Date().toISOString() };
    var idx = -1;
    for (var i = 0; i < d.ads.length; i++) if (d.ads[i].id === item.id) { idx = i; break; }
    if (idx >= 0) { item.createdAt = d.ads[idx].createdAt; d.ads[idx] = item; }
    else { d.ads.unshift(item); if (d.ads.length > 12) d.ads.length = 12; }
    save();
    renderAdLib();
    toast(idx >= 0 ? '보관함 항목을 수정했어요.' : '보관함에 저장했어요.', 'ok');
  }
  function downloadAdFromDraft() {
    if (!ui.adDraft) { toast('먼저 광고 이미지를 생성해 주세요.', 'err'); return; }
    var cv = $('#adCanvas');
    downloadDataUrl(cv.toDataURL('image/png'), adFileName(ui.adDraft.form));
    toast('PNG 파일을 다운로드했어요.');
  }
  function fallbackShare() {
    openSheet({
      title: '공유 안내',
      body: '<p>이 브라우저는 파일 공유를 지원하지 않아요. <b>PNG로 다운로드</b>한 뒤 카카오톡·문자로 보내 주세요.</p>',
      foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">닫기</button><button type="button" class="btn btn-primary" data-act="ad-download">⬇️ PNG 다운로드</button>'
    });
  }
  function shareAd() {
    if (!ui.adDraft) { toast('먼저 광고 이미지를 생성해 주세요.', 'err'); return; }
    var cv = $('#adCanvas');
    if (navigator.share && cv.toBlob) {
      cv.toBlob(function (blob) {
        try {
          var file = new File([blob], adFileName(ui.adDraft.form), { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: '사장님 AI 광고', text: ui.adDraft.form.product }).catch(function (err) {
              if (err && err.name === 'AbortError') return;
              fallbackShare();
            });
          } else fallbackShare();
        } catch (e) { fallbackShare(); }
      }, 'image/png');
    } else fallbackShare();
  }

  // ==========================================================================
  // AI 홍보글 작성
  // ==========================================================================
  function buildCwStatic() {
    var sel = $('#cwCategory');
    if (sel && !sel.children.length) {
      sel.innerHTML = D.CATEGORIES.map(function (c) { return '<option value="' + esc(c.name) + '">' + c.emoji + ' ' + esc(c.name) + '</option>'; }).join('');
    }
    var cg = $('#cwChannels');
    if (cg) {
      cg.innerHTML = D.COPY_CHANNELS.map(function (c) {
        return '<button type="button" class="chip sm' + (ui.cwChannels.indexOf(c.id) >= 0 ? ' on' : '') + '" data-act="cw-channel" data-val="' + c.id + '">' + c.emoji + ' ' + esc(c.name) + '</button>';
      }).join('');
    }
  }
  function toggleMedicalBanner() {
    var sel = $('#cwCategory');
    var isMed = sel && sel.value === '병원·의원';
    $('#cwMedicalBanner').hidden = !isMed;
  }
  function renderCopyWriter() {
    var st = curStore(); if (!st) return;
    buildCwStatic();
    var sel = $('#cwCategory');
    if (sel && !sel.getAttribute('data-init')) {
      sel.value = st.category || D.CATEGORIES[0].name;
      sel.setAttribute('data-init', '1');
    }
    toggleMedicalBanner();
    $$('#cwChannels .chip').forEach(function (b) { b.classList.toggle('on', ui.cwChannels.indexOf(b.getAttribute('data-val')) >= 0); });
    $$('#cwLengthSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.cwLength); });
    $$('#cwStyleSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.cwStyle); });
    updateQuotaHints();
    renderCopyResult();
    renderCopyLib();
  }
  function renderCopyResult() {
    var wrapEl = $('#copyResult');
    if (!wrapEl) return;
    if (!ui.cwResult) { wrapEl.hidden = true; return; }
    wrapEl.hidden = false;
    var out = ui.cwResult.outputs || [];
    var lenName = (D.COPY_LENGTHS.filter(function (l) { return l.id === ui.cwLength; })[0] || {}).name || '';
    var styName = (D.COPY_STYLES.filter(function (s) { return s.id === ui.cwStyle; })[0] || {}).name || '';
    $('#copyResultCount').textContent = out.length + '개 채널 · ' + lenName + ' · ' + styName;
    $('#copyOut').innerHTML = out.map(function (o, i) {
      return '<div class="copy-card">' +
        '<div class="copy-card-head"><b>' + o.emoji + ' ' + esc(o.channelName) + '</b><button type="button" class="btn btn-light btn-xs" data-act="copy-card" data-i="' + i + '">📋 복사</button></div>' +
        (o.title ? '<div class="ct">' + esc(o.title) + '</div>' : '') +
        '<div class="copy-body">' + esc(o.body) + '</div>' +
        '<div class="copy-tags">' + o.keywords.slice(0, 6).map(function (k) { return '<span class="tag-pill">🔍 ' + esc(k) + '</span>'; }).join('') + o.hashtags.slice(0, 6).map(function (t) { return '<span class="tag-pill hash">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '</div>';
    }).join('');
  }
  function generateCopy() {
    var product = $('#cwProduct').value.trim();
    if (!product) { toast('상품명을 입력해 주세요.', 'err'); $('#cwProduct').focus(); return; }
    if (!ui.cwChannels.length) { toast('채널을 하나 이상 선택해 주세요.', 'err'); return; }
    if (!ensureQuota('copy')) return;
    var st = curStore();
    var ctx = {
      product: product, desc: $('#cwDesc').value.trim(), priceText: $('#cwPrice').value.trim(),
      categoryName: $('#cwCategory').value, storeName: st.name, phone: st.phone, address: st.address,
      hours: storeHoursText(st), channels: ui.cwChannels.slice(), length: ui.cwLength, style: ui.cwStyle
    };
    var u = usage();
    u.copy += 1; save(); // 선차감 후 실패 시 복구
    var res;
    try {
      res = D.generateCopy(ctx);
      if (!res || !res.outputs || !res.outputs.length) throw new Error('생성 결과가 비어 있어요.');
    } catch (e) {
      u.copy = Math.max(0, u.copy - 1); save(); updateQuotaHints(); // 실패 시 이용량 복구
      toast('홍보글 생성에 실패해 이용량을 복구했어요: ' + (e.message || e), 'err');
      return;
    }
    ui.cwResult = res;
    save();
    renderCopyResult();
    updateQuotaHints();
    var plan = curPlan();
    toast('AI 홍보글을 만들었어요! (' + res.outputs.length + '개 채널 · 이번 달 ' + u.copy + '/' + plan.limits.copy + '회)', 'ok');
    $('#copyResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function copyAllResult() {
    if (!ui.cwResult || !ui.cwResult.outputs.length) { toast('먼저 홍보글을 생성해 주세요.', 'err'); return; }
    var text = ui.cwResult.outputs.map(function (o) { return '===== ' + o.channelName + ' =====\n' + o.full; }).join('\n\n');
    copyText(text).then(function (ok) { toast(ok ? '전체 복사했어요. 붙여넣기(Ctrl+V) 하세요.' : '복사에 실패했어요. 문구를 길게 눌러 복사해 주세요.', ok ? 'ok' : 'err'); });
  }
  function saveCopyToLibrary() {
    if (!ui.cwResult || !ui.cwResult.outputs.length) { toast('먼저 홍보글을 생성해 주세요.', 'err'); return; }
    var d = sd();
    var product = $('#cwProduct').value.trim();
    ui.cwResult.outputs.forEach(function (o) {
      d.copies.unshift({ id: uid('cp'), channel: o.channel, channelName: o.channelName, emoji: o.emoji, product: product, title: o.title, text: o.full, createdAt: new Date().toISOString() });
    });
    if (d.copies.length > 30) d.copies.length = 30;
    save();
    renderCopyLib();
    toast('보관함에 ' + ui.cwResult.outputs.length + '개 홍보글을 저장했어요.', 'ok');
  }
  function renderCopyLib() {
    var box = $('#copyLib'); if (!box) return;
    var list = sd().copies || [];
    $('#copyLibCount').textContent = list.length + '개';
    if (!list.length) {
      box.innerHTML = '<div class="card empty" style="padding:20px 14px"><div class="ei">📄</div>아직 저장한 홍보글이 없어요.</div>';
      return;
    }
    box.innerHTML = list.slice(0, 12).map(function (c) {
      var prev = String(c.text || '').replace(/\n+/g, ' ').slice(0, 80);
      return '<div class="copy-card" style="padding:12px 13px">' +
        '<div class="copy-card-head"><b>' + (c.emoji || '📝') + ' ' + esc(c.channelName) + ' <span class="hint" style="font-weight:650">· ' + esc(c.product || '') + '</span></b>' +
        '<span style="display:flex;gap:5px;flex:none"><button type="button" class="btn btn-light btn-xs" data-act="lib-copy" data-id="' + c.id + '">복사</button><button type="button" class="btn btn-ghost btn-xs" data-act="lib-copy-del" data-id="' + c.id + '">삭제</button></span></div>' +
        '<div class="hint" style="font-weight:600;line-height:1.5">' + esc(prev) + (String(c.text || '').length > 80 ? '…' : '') + '</div>' +
        '</div>';
    }).join('');
  }

  // ==========================================================================
  // AI 쇼츠 (2단계 미리보기)
  // ==========================================================================
  function generateShorts() {
    var product = $('#shProduct').value.trim();
    if (!product) { toast('상품명·주제를 입력해 주세요.', 'err'); $('#shProduct').focus(); return; }
    var st = curStore();
    var board = D.buildShortsBoard({ product: product, desc: $('#shDesc').value.trim(), storeName: st ? st.name : '', phone: st ? st.phone : '', duration: Number(ui.shDur) || 30, ratio: ui.shRatio || '9:16' });
    ui.shResult = { product: product, board: board };
    var total = board.scenes.reduce(function (a, s) { return a + s.sec; }, 0);
    var html = '<div class="hint" style="margin-bottom:10px;font-weight:750">총 ' + total + '초 · ' + esc(board.ratio) + ' · ' + board.scenes.length + '장면 · <span class="badge badge-orange">미리보기</span></div>' +
      board.scenes.map(function (s, i) {
        return '<div class="sb-scene"><div class="sb-no"><b>' + (i + 1) + '</b>' + s.sec + '초</div><div class="sb-body"><div class="sbt">' + esc(s.title) + '</div><div class="sbd">' + esc(s.text) + '</div><div class="sbmeta">🎥 ' + esc(s.sub) + '</div></div></div>';
      }).join('');
    $('#shortsOut').innerHTML = html;
    $('#shortsResult').hidden = false;
    toast('스토리보드 미리보기를 만들었어요. (한도 차감 없음)');
  }
  function copyShortsScript() {
    if (!ui.shResult) { toast('먼저 스토리보드를 생성해 주세요.', 'err'); return; }
    var b = ui.shResult.board;
    var txt = '[AI 쇼츠 스토리보드] ' + ui.shResult.product + ' · ' + b.duration + '초 · ' + b.ratio + '\n\n' +
      b.scenes.map(function (s, i) { return (i + 1) + '. ' + s.title + ' (' + s.sec + '초)\n   자막: ' + s.text + '\n   화면: ' + s.sub; }).join('\n\n');
    copyText(txt).then(function (ok) { toast(ok ? '대본을 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
  }

  // ==========================================================================
  // SNS 홍보 — 투트랙(트랙 A 공식 채널 노출 · 트랙 B 내 계정 직접 연결) + 채널별 카드
  // ==========================================================================
  function snsTrack() {
    if (ui.snsTrack !== 'A' && ui.snsTrack !== 'B') {
      var saved = (sd().misc && sd().misc.snsTrack) || 'A';
      ui.snsTrack = (saved === 'B') ? 'B' : 'A';
    }
    return ui.snsTrack;
  }
  function snsOfficialReq() {
    var q = sd().snsQueue || [];
    for (var i = 0; i < q.length; i++) if (q[i].kind === 'official') return q[i];
    return null;
  }
  function renderSnsTrack() {
    var sw = $('#snsTrackSwitch'), pn = $('#snsTrackPanel');
    if (!sw || !pn) return;
    var cur = snsTrack();
    var plan = curPlan();
    var planId = (plan && plan.id) || 'free';
    var lowPlan = (planId === 'free' || planId === 'basic');
    sw.innerHTML = D.SNS_TRACKS.map(function (t) {
      var on = cur === t.id;
      return '<button type="button" class="track-tab' + (on ? ' on' : '') + '" data-act="sns-track" data-track="' + t.id + '" role="tab" aria-selected="' + on + '" id="snsTrack' + t.id + '">' +
        '<span class="tt-tag">' + esc(t.tag) + '</span>' +
        '<b class="tt-name">' + esc(t.tabName) + '</b>' +
        '<small class="tt-sub">' + esc(t.tabSub) + '</small>' +
        (t.id === 'B' && lowPlan ? '<span class="badge badge-red tt-badge">프리미엄 추천</span>' : '') +
        '</button>';
    }).join('');
    var t = D.SNS_TRACK_MAP[cur];
    var chips = t.channels.map(function (id) {
      var c = D.SNS_MAP[id]; if (!c) return '';
      return '<span class="track-ch"><span class="sns-ico sns-ico-xs" style="background:' + c.color + '">' + c.emoji + '</span>' + esc(c.short || c.name) + '</span>';
    }).join('');
    if (cur === 'A') {
      var req = snsOfficialReq();
      pn.innerHTML = '<div class="track-card">' +
        '<div class="track-head"><div><span class="track-kicker">' + esc(t.tag) + '</span><b class="track-title">' + esc(t.name) + '</b></div>' +
        '<span class="badge badge-green" style="flex:none">' + esc(t.badge) + '</span></div>' +
        '<p class="track-desc">' + esc(t.desc) + '</p>' +
        '<div class="track-chs">' + chips + '</div>' +
        '<button type="button" class="btn btn-primary btn-block" id="btnSnsOfficial" data-act="sns-official-request" style="margin-top:12px">📣 ' + esc(t.cta) + '</button>' +
        (req
          ? '<div class="track-status" id="snsOfficialStatus"><b>✅ 신청 완료</b> · ' + esc(String(req.date || '').replace('T', ' ')) + '<br><span>[운영 서버 연동 전 시뮬레이션] 실제 공식 채널 노출은 운영 서버 연동 후 자동 반영됩니다.</span></div>'
          : '<p class="hint" style="margin-top:8px">신청하면 아래 예약 대기열에 <b>공식 채널 신청</b> 상태로 기록돼요. (계정 연결 없이 무료·베이직 기본 제공)</p>') +
        '</div>';
    } else {
      pn.innerHTML = '<div class="track-card">' +
        '<div class="track-head"><div><span class="track-kicker">' + esc(t.tag) + '</span><b class="track-title">' + esc(t.name) + '</b></div>' +
        '<span class="badge ' + (lowPlan ? 'badge-red' : 'badge-orange') + '" id="snsTrackBBadge" style="flex:none">' + (lowPlan ? '프리미엄 추천' : esc(t.badge)) + '</span></div>' +
        '<p class="track-desc">' + esc(t.desc) + '</p>' +
        '<div class="track-chs">' + chips + '</div>' +
        '<div class="btn-row" style="margin-top:12px">' +
        '<button type="button" class="btn btn-primary" data-act="sns-connect">🔗 ' + esc(t.cta) + ' <span class="badge badge-ext">외부 연동</span></button>' +
        (lowPlan ? '<button type="button" class="btn btn-light" id="btnSnsGoPricing" data-act="nav" data-route="pricing">💎 프리미엄 요금제 보기</button>' : '') +
        '</div>' +
        '<p class="hint" style="margin-top:8px">' + (lowPlan
          ? '프리미엄 이상 요금제에서 본인 계정을 1회 연결(OAuth)해 직접·예약 업로드할 수 있어요.'
          : '본인 계정을 1회 연결하면 연결한 계정으로 직접·예약 업로드할 수 있어요. (계정 비밀번호는 저장하지 않아요)') +
        '</p></div>';
    }
  }
  function renderSns() {
    var box = $('#snsChannels'); if (!box) return;
    renderSnsTrack();
    box.innerHTML = D.SNS_CHANNELS.map(function (c) {
      var badge = c.api
        ? '<span class="badge badge-ext" style="flex:none">외부 연동</span>'
        : '<span class="badge badge-gray" style="flex:none">복사·다운로드</span>';
      var acts = '<button type="button" class="btn btn-light btn-sm" data-act="sns-copy" data-ch="' + c.id + '">📋 문구 복사</button>' +
        '<button type="button" class="btn btn-light btn-sm" data-act="sns-dl" data-ch="' + c.id + '">🖼️ 이미지 저장</button>';
      if (c.api) acts += '<button type="button" class="btn btn-outline btn-sm" data-act="sns-api-sched" data-ch="' + c.id + '">🕒 예약 게시 <span class="badge badge-ext">외부 연동</span></button>';
      var oneTouch = c.oneTouch
        ? '<div class="sns-onetouch-row"><button type="button" class="btn btn-primary btn-sm btn-block" data-act="sns-naver-open" data-ch="' + c.id + '">⚡ 복사 + 블로그 열기</button></div>'
        : '';
      return '<div class="sns-card" data-ch="' + c.id + '">' +
        '<div class="sns-top"><span class="sns-ico" style="background:' + c.color + '">' + c.emoji + '</span>' +
        '<div class="sns-info"><b>' + esc(c.name) + '</b><small>' + esc(c.note) + '</small></div>' + badge + '</div>' +
        '<div class="sns-acts">' + acts + '</div>' + oneTouch + '</div>';
    }).join('');
    renderSnsQueue();
  }
  function renderSnsQueue() {
    var box = $('#snsQueue'); if (!box) return;
    var q = sd().snsQueue || [];
    $('#snsQueueCount').textContent = q.length + '건';
    if (!q.length) {
      box.innerHTML = '<div class="card empty" style="padding:20px 14px"><div class="ei">🕒</div>신청·예약 대기 중인 글이 없어요.<br>공식 채널 소개를 신청하거나, 문구와 일시를 정해 [예약 등록]을 눌러 보세요.</div>';
      return;
    }
    box.innerHTML = q.map(function (s) {
      var official = (s.kind === 'official') || (s.status === '공식 채널 신청');
      var badge = official
        ? '<span class="badge badge-blue">' + esc(s.status || '공식 채널 신청') + '</span>'
        : '<span class="badge badge-ext">연동 대기</span>';
      return '<div class="copy-card' + (official ? ' sns-q-official' : '') + '" style="padding:12px 13px;margin-top:8px"><div class="copy-card-head"><b>' + (official ? '📣 ' : '🕒 ') + esc(String(s.date || '').replace('T', ' ')) + '</b><span style="display:flex;gap:5px;flex:none;align-items:center">' + badge + '<button type="button" class="btn btn-ghost btn-xs" data-act="sns-queue-del" data-id="' + s.id + '">삭제</button></span></div><div class="hint" style="font-weight:600;line-height:1.5;white-space:pre-wrap">' + esc(s.text) + '</div></div>';
    }).join('');
  }
  function snsComposeText(chId) {
    var c = D.SNS_MAP[chId] || D.SNS_CHANNELS[0];
    var st = curStore();
    var base = $('#snsText').value.trim();
    if (!base) {
      var latest = (sd().copies || [])[0];
      base = latest ? latest.text : (st.name + ' ' + (st.category || '') + ' 소식을 전해드려요. ' + (st.address || '') + ' ' + (st.phone || '') + ' ' + (st.homepage || ''));
    }
    return base + '\n\n📍 ' + st.name + (st.address ? ' · ' + st.address : '') + (st.phone ? ' · ' + st.phone : '');
  }

  // ==========================================================================
  // 홍보 문자
  // ==========================================================================
  function byteLen(s) {
    // 국내 문자 기준(EUC-KR 계열): 한글·한자 등 2바이트, 영문·숫자·기호 1바이트
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) <= 0x7F ? 1 : 2;
    return n;
  }
  function generateSms() {
    var content = $('#smsContent').value.trim();
    if (!content) { toast('전할 내용을 입력해 주세요.', 'err'); $('#smsContent').focus(); return; }
    var st = curStore();
    var head = '[광고] ';
    var tail = ' 무료수신거부 080-000-0000';
    var core = content;
    if (ui.smsStyle === 'sale') core = core + ' 지금 바로 확인하세요!';
    else if (ui.smsStyle === 'pro') core = st.name + ' 안내드립니다. ' + core;
    else core = core + ' 편하게 연락 주세요.';
    var mid = (ui.smsLen === 'lms' ? ('\n' + st.name + ' 소식\n') : (st.name + ' ')) + core + (st.phone ? ' 문의 ' + st.phone : '');
    var full = head + mid + tail;
    var maxBytes = 1900;
    var trimmed = false;
    while (byteLen(full) > maxBytes && core.length > 4) {
      core = core.slice(0, -1); trimmed = true;
      mid = (ui.smsLen === 'lms' ? ('\n' + st.name + ' 소식\n') : (st.name + ' ')) + core + (st.phone ? ' 문의 ' + st.phone : '');
      full = head + mid + tail;
    }
    var bytes = byteLen(full);
    ui.smsMsg = full;
    $('#smsPreview').textContent = full;
    var type = bytes <= 90 ? 'SMS' : 'LMS';
    var autoLms = ui.smsLen === 'sms' && bytes > 90;
    $('#smsByteInfo').textContent = bytes + '바이트 · ' + type + (autoLms ? ' (90바이트 초과 → LMS 자동 전환)' : '') + (trimmed ? ' · 자동 축약' : '');
    $('#smsMeta').innerHTML = '<span class="badge badge-blue">[광고] 표시 포함</span><span class="badge badge-green">무료 수신거부 포함</span><span class="badge badge-gray">' + type + ' ' + bytes + '바이트</span>' + (autoLms ? '<span class="badge badge-orange">90바이트 초과 → LMS 자동 전환</span>' : '') + (trimmed ? '<span class="badge badge-orange">문구 자동 축약</span>' : '');
    var consent = (sd().customers || []).filter(function (c) { return c.consent; }).length;
    $('#smsAudience').textContent = '수신동의 고객 ' + consent + '명에게 보낼 수 있어요. (실제 발송은 문자 API 연동 후)';
    $('#smsResult').hidden = false;
    toast('문자 문구를 만들었어요. [광고] 표시와 수신거부 문구가 자동으로 들어갔어요.');
  }

  // ==========================================================================
  // 할인 쿠폰
  // ==========================================================================
  function buildCouponTypes() {
    var g = $('#couponTypeGrid'); if (!g) return;
    g.innerHTML = D.COUPON_TYPES.map(function (t) {
      return '<button type="button" class="chip' + (ui.cpType === t.id ? ' on' : '') + '" data-act="pick-cp-type" data-val="' + t.id + '" style="flex-direction:column;gap:1px;min-height:64px;padding:6px 2px"><span style="font-size:18px;line-height:1.1">' + t.emoji + '</span><span style="font-size:12px;font-weight:800;letter-spacing:-.03em">' + esc(t.name) + '</span></button>';
    }).join('');
  }
  function applyCouponTypeDefaults(t) {
    var nameEl = $('#cpName'), benEl = $('#cpBenefit');
    if (nameEl) { nameEl.value = t.nameTpl; nameEl.placeholder = t.nameTpl; }
    if (benEl) { var ph = String(t.benefitPh || '').replace(/^예:\s*/, ''); benEl.value = ph; benEl.placeholder = t.benefitPh; }
    var hintEl = $('#cpCond');
    if (hintEl) hintEl.placeholder = (t.hint || '') + ' / 다른 쿠폰과 중복 사용 불가';
  }
  function genCouponCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var existing = {};
    (sd().coupons || []).forEach(function (c) { existing[c.code] = 1; });
    var code = '';
    for (var attempt = 0; attempt < 20; attempt++) {
      code = 'BA-';
      for (var i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      code += '-';
      for (var j = 0; j < 4; j++) code += chars[Math.floor(Math.random() * chars.length)];
      if (!existing[code]) break;
    }
    return code;
  }
  function couponStatus(cp) {
    var qty = Math.max(1, Number(cp.qty) || 1);
    var used = Number(cp.usedCount) || 0;
    var rem = qty - used;
    var today = todayStr();
    if (rem <= 0) return { code: 'used', label: '사용 완료', rem: 0 };
    if (cp.endDate && today > cp.endDate) return { code: 'expired', label: '기간 만료', rem: rem };
    if (cp.startDate && today < cp.startDate) return { code: 'upcoming', label: cp.startDate + '부터 사용 가능', rem: rem };
    return { code: 'active', label: '사용 가능', rem: rem };
  }
  function renderCoupons() {
    var st = curStore(); if (!st) return;
    buildCouponTypes();
    var today = todayStr();
    if (!$('#cpStart').value) $('#cpStart').value = today;
    if (!$('#cpEnd').value) $('#cpEnd').value = addDays(today, 30);
    if (!$('#cpName').value) applyCouponTypeDefaults(D.COUPON_TYPE_MAP[ui.cpType] || D.COUPON_TYPES[0]);
    $$('#couponFilterSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === (ui.cpFilter || 'all')); });
    var list = sd().coupons || [];
    var shown = list.filter(function (cp) {
      var s = couponStatus(cp);
      if (ui.cpFilter === 'active') return s.code === 'active' || s.code === 'upcoming';
      if (ui.cpFilter === 'used') return s.code === 'used';
      return true;
    });
    $('#couponCount').textContent = list.length + '개';
    var box = $('#couponList');
    if (!shown.length) {
      box.innerHTML = '<div class="card empty"><div class="ei">🎟️</div>' + (list.length ? '이 상태의 쿠폰이 없어요.' : '아직 발행한 쿠폰이 없어요.<br>위에서 쿠폰을 만들어 고객에게 나눠 보세요.') + '</div>';
      return;
    }
    box.innerHTML = shown.map(function (cp) {
      var t = D.COUPON_TYPE_MAP[cp.typeId] || D.COUPON_TYPES[0];
      var s = couponStatus(cp);
      var canUse = s.code === 'active';
      var statusBadge = s.code === 'active' ? '<span class="badge badge-green">사용 가능</span>' : s.code === 'used' ? '<span class="badge badge-red">사용 완료</span>' : s.code === 'expired' ? '<span class="badge badge-gray">기간 만료</span>' : '<span class="badge badge-orange">사용 예정</span>';
      var condParts = [];
      if (cp.minAmount) condParts.push('최소 구매 ' + won(cp.minAmount) + ' 이상');
      condParts.push('사용기간 ' + (cp.startDate || '') + ' ~ ' + (cp.endDate || ''));
      condParts.push('사용 ' + (Number(cp.usedCount) || 0) + '/' + (Number(cp.qty) || 1));
      return '<div class="coupon-card' + (s.code === 'used' ? ' used' : '') + '" data-coupon="' + esc(cp.code) + '">' +
        '<div class="coupon-top">' +
        '<div class="coupon-left">' +
        '<div class="coupon-type"><span class="badge" style="background:' + t.tint + ';color:' + t.color + '">' + t.emoji + ' ' + esc(t.name) + '</span>' + statusBadge + '</div>' +
        '<div class="coupon-name">' + esc(cp.name) + '</div>' +
        '<div class="coupon-benefit">' + esc(cp.benefit) + '</div>' +
        '<div class="coupon-cond">' + condParts.map(esc).join(' · ') + (cp.cond ? '<br>' + esc(cp.cond) : '') + '</div>' +
        '</div>' +
        '<div class="coupon-right"><canvas class="cp-qr" width="240" height="240" data-code="' + esc(cp.code) + '"></canvas><span class="coupon-code">' + esc(cp.code) + '</span></div>' +
        '</div>' +
        '<div class="coupon-foot">' +
        '<span class="cf-l">' + (s.code === 'used' ? '사용 완료 · 중복 사용 불가' : s.code === 'active' ? '남은 수량 ' + s.rem + '개' : esc(s.label)) + '</span>' +
        '<span class="cf-r">' +
        '<button type="button" class="btn btn-light btn-xs" data-act="coupon-copy" data-id="' + cp.id + '">공유 문구</button>' +
        '<button type="button" class="btn ' + (canUse ? 'btn-primary' : 'btn-outline') + ' btn-xs" data-act="coupon-use" data-id="' + cp.id + '"' + (canUse ? '' : ' disabled') + '>' + (s.code === 'used' ? '사용 완료' : '사용 처리') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-xs" data-act="coupon-del" data-id="' + cp.id + '">삭제</button>' +
        '</span></div>' +
        '</div>';
    }).join('');
    $$('#couponList canvas.cp-qr').forEach(function (cv) {
      var code = cv.getAttribute('data-code');
      try { QR.draw(cv, 'BOSS-AI-COUPON:' + code, { dark: '#0E1B33', light: '#FFFFFF' }); } catch (e) { console.error(e); }
    });
  }
  function createCoupon() {
    var name = $('#cpName').value.trim();
    var benefit = $('#cpBenefit').value.trim();
    var qty = Math.max(1, Math.min(9999, parseInt($('#cpQty').value, 10) || 1));
    var start = $('#cpStart').value || todayStr();
    var end = $('#cpEnd').value || addDays(start, 30);
    if (!name) { toast('쿠폰 이름을 입력해 주세요.', 'err'); $('#cpName').focus(); return; }
    if (!benefit) { toast('혜택 내용을 입력해 주세요.', 'err'); $('#cpBenefit').focus(); return; }
    if (end < start) { toast('사용 종료일이 시작일보다 빨라요.', 'err'); return; }
    var code = genCouponCode();
    var cp = {
      id: uid('cpn'), code: code, typeId: ui.cpType, name: name, benefit: benefit, qty: qty, usedCount: 0,
      minAmount: parseNum($('#cpMin').value), cond: $('#cpCond').value.trim(), startDate: start, endDate: end,
      createdAt: new Date().toISOString(), usedLog: []
    };
    sd().coupons.unshift(cp);
    save();
    ui.cpFilter = 'all';
    renderCoupons();
    toast('쿠폰을 발행했어요! 고유번호 ' + code, 'ok');
    var el = $('[data-coupon="' + code + '"]');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function useCoupon(id) {
    var d = sd();
    var cp = null;
    for (var i = 0; i < d.coupons.length; i++) if (d.coupons[i].id === id) cp = d.coupons[i];
    if (!cp) return;
    var qty = Math.max(1, Number(cp.qty) || 1);
    if ((Number(cp.usedCount) || 0) >= qty) {
      toast('이미 사용 완료된 쿠폰이에요. 중복 사용할 수 없습니다.', 'err');
      return;
    }
    var s = couponStatus(cp);
    if (s.code === 'expired') { toast('사용 기간이 지난 쿠폰이에요.', 'err'); return; }
    if (s.code === 'upcoming') { toast(s.label + '예요.', 'err'); return; }
    cp.usedCount = (Number(cp.usedCount) || 0) + 1;
    cp.usedLog = cp.usedLog || [];
    cp.usedLog.push(nowStr());
    save();
    renderCoupons();
    var remain = qty - cp.usedCount;
    toast(remain > 0 ? '쿠폰을 사용 처리했어요. (남은 수량 ' + remain + '개)' : '쿠폰을 사용 처리했어요. 이제 중복 사용할 수 없어요.', 'ok');
  }
  function couponShareText(cp) {
    var st = curStore();
    var t = D.COUPON_TYPE_MAP[cp.typeId] || D.COUPON_TYPES[0];
    return '🎟️ [' + st.name + '] ' + cp.name + '\n' +
      '혜택: ' + cp.benefit + '\n' +
      '쿠폰번호: ' + cp.code + '\n' +
      (cp.minAmount ? '최소 구매금액: ' + won(cp.minAmount) + ' 이상\n' : '') +
      '사용기간: ' + (cp.startDate || '') + ' ~ ' + (cp.endDate || '') + '\n' +
      (cp.cond ? '조건: ' + cp.cond + '\n' : '') +
      '※ 매장에서 쿠폰번호 또는 QR을 보여 주세요. (' + t.name + ' 쿠폰 · 사용 ' + (Number(cp.usedCount) || 0) + '/' + (Number(cp.qty) || 1) + ')';
  }

  // ==========================================================================
  // 앱 설치 QR · QR 스캔 (손님용 설치 QR 포스터 + 쿠폰/링크 QR 확인)
  // ==========================================================================
  var MOA_CONSUMER_URL = 'https://chanho0223-cmyk.github.io/wooridongne-moa/consumer/';
  function qrCfg() {
    var d = sd();
    if (!d.misc.qr || typeof d.misc.qr !== 'object') d.misc.qr = { target: 'moa', customUrl: '', msg: '' };
    var q = d.misc.qr;
    if (q.target !== 'boss' && q.target !== 'moa' && q.target !== 'custom') q.target = 'moa';
    if (typeof q.customUrl !== 'string') q.customUrl = '';
    if (typeof q.msg !== 'string') q.msg = '';
    return q;
  }
  function defaultQrMsg(st) { return (st && st.name ? st.name : '매장') + ' 고객님, QR 찍고 우리동네 모아 설치하세요!'; }
  function qrMsgText() { var st = curStore() || {}; return String(qrCfg().msg || '').trim() || defaultQrMsg(st); }
  function qrInstallUrl() {
    var st = curStore() || {};
    var cfg = qrCfg();
    if (cfg.target === 'custom') {
      var u = String(cfg.customUrl || '').trim();
      return /^https?:\/\/\S+$/i.test(u) ? u : '';
    }
    if (cfg.target === 'moa') return MOA_CONSUMER_URL + '?store=' + encodeURIComponent(st.name || '');
    return D.APP.siteUrl + '?ref=' + encodeURIComponent(st.id || '');
  }
  function makeQrCanvas(url, size) {
    var c = document.createElement('canvas'); c.width = size; c.height = size;
    try { QR.draw(c, url, { quiet: 4, dark: '#0E1B33', light: '#FFFFFF' }); } catch (e) { console.error(e); }
    return c;
  }
  function drawStoreQrPoster() {
    var cv = $('#sqrPoster'); if (!cv) return;
    var st = curStore(); if (!st) return;
    var W = 1080, H = 1440, ctx = cv.getContext('2d');
    var url = qrInstallUrl(), msg = qrMsgText(), storeName = st.name || '우리 매장';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    // 배경 + 브랜드 적색 테두리
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    strokeRR(ctx, 26, 26, W - 52, H - 52, 60, '#E51D36', 24);
    // 상단 브랜드
    var tg = qrCfg().target;
    var topLabel = tg === 'moa' ? '우리동네 모아 · 매장 앱 설치 QR' : tg === 'boss' ? '사장님 AI · 매장 앱 설치 QR' : '매장 앱 설치 QR';
    ctx.fillStyle = '#E51D36'; ctx.font = '900 40px ' + FONT_STACK;
    var topSize = 40; ctx.font = '900 ' + topSize + 'px ' + FONT_STACK;
    while (ctx.measureText(topLabel).width > W - 160 && topSize > 26) { topSize -= 2; ctx.font = '900 ' + topSize + 'px ' + FONT_STACK; }
    ctx.fillText(topLabel, W / 2, 118);
    // 매장명 크게
    var nameFit = fitLines(ctx, storeName, W - 200, 2, 96, 52, '900');
    ctx.fillStyle = '#1E293B';
    var ny = 180 + nameFit.size;
    nameFit.lines.forEach(function (ln) {
      ctx.font = '900 ' + nameFit.size + 'px ' + FONT_STACK;
      ctx.fillText(ln, W / 2, ny);
      ny += Math.round(nameFit.size * 1.06);
    });
    // 안내 문구
    var msgFit = fitLines(ctx, msg, W - 220, 2, 42, 28, '700');
    ctx.fillStyle = '#334155';
    var my = ny + 22 + msgFit.size * 0.7;
    msgFit.lines.forEach(function (ln) {
      ctx.font = '700 ' + msgFit.size + 'px ' + FONT_STACK;
      ctx.fillText(ln, W / 2, my);
      my += Math.round(msgFit.size * 1.3);
    });
    // QR 박스
    var boxS = 640, boxX = (W - boxS) / 2, boxY = Math.min(556, Math.max(440, Math.round(my + 14)));
    fillRR(ctx, boxX, boxY, boxS, boxS, 48, '#FFFFFF');
    strokeRR(ctx, boxX, boxY, boxS, boxS, 48, '#E51D36', 12);
    if (url) {
      var qs = 572;
      ctx.drawImage(makeQrCanvas(url, qs), boxX + (boxS - qs) / 2, boxY + (boxS - qs) / 2);
    } else {
      ctx.fillStyle = '#64748B'; ctx.font = '700 36px ' + FONT_STACK;
      ctx.fillText('설치 주소를 입력해 주세요', W / 2, boxY + boxS / 2);
    }
    // 하단 안내 + URL
    ctx.fillStyle = '#1E293B'; ctx.font = '900 42px ' + FONT_STACK;
    ctx.fillText('카메라로 QR을 찍어 주세요', W / 2, boxY + boxS + 66);
    if (url) {
      var uFit = fitLines(ctx, url, W - 160, 2, 27, 19, '700');
      ctx.fillStyle = '#64748B';
      var uy = boxY + boxS + 112;
      uFit.lines.forEach(function (ln) {
        ctx.font = '700 ' + uFit.size + 'px ' + FONT_STACK;
        ctx.fillText(ln, W / 2, uy);
        uy += Math.round(uFit.size * 1.3);
      });
    }
  }
  function refreshQrPreview() {
    var st = curStore(); if (!st) return;
    var cfg = qrCfg();
    var sel = $('#sqrTarget'); if (sel) sel.value = cfg.target;
    var wrap = $('#sqrCustomWrap'); if (wrap) wrap.hidden = cfg.target !== 'custom';
    var cu = $('#sqrCustomUrl'); if (cu && document.activeElement !== cu) cu.value = cfg.customUrl || '';
    var msgEl = $('#sqrMsg');
    if (msgEl) { msgEl.placeholder = defaultQrMsg(st); if (document.activeElement !== msgEl) msgEl.value = cfg.msg || ''; }
    var url = qrInstallUrl();
    var urlEl = $('#sqrUrl'); if (urlEl) urlEl.value = url || '';
    var hint = $('#sqrUrlHint');
    if (hint) {
      hint.hidden = !!url;
      hint.textContent = cfg.target === 'custom' ? 'https:// 로 시작하는 주소를 입력해 주세요. (예: 구글 플레이·앱스토어 링크)' : '';
    }
    var dl = $('#btnSqrPoster'); if (dl) dl.disabled = !url;
    drawStoreQrPoster();
  }
  function findCouponByCode(code) {
    var want = String(code || '').trim().toUpperCase().replace(/^BOSS-AI-COUPON:/, '');
    var list = sd().coupons || [];
    for (var i = 0; i < list.length; i++) if (String(list[i].code || '').toUpperCase() === want) return list[i];
    return null;
  }
  function qrScanSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.BarcodeDetector);
  }
  function qrScanHint(msg) { var el = $('#sqrScanHint'); if (el) el.textContent = msg; }
  function stopQrScan() {
    ui.sqrScanning = false;
    if (ui.sqrTimer) { clearTimeout(ui.sqrTimer); ui.sqrTimer = null; }
    if (ui.sqrStream) { try { ui.sqrStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} ui.sqrStream = null; }
    var v = $('#sqrVideo'); if (v) { try { v.pause(); } catch (e) {} try { v.srcObject = null; } catch (e) {} }
    var wrap = $('#sqrCamWrap'); if (wrap) wrap.hidden = true;
    var b1 = $('#btnSqrScan'), b2 = $('#btnSqrScanStop');
    if (b1) b1.hidden = false;
    if (b2) b2.hidden = true;
  }
  function qrScanFallback(msg) {
    stopQrScan();
    qrScanHint(msg || '이 브라우저에서는 실시간 카메라 QR 인식이 지원되지 않아요. 아래 [QR 사진 파일로 확인] 또는 쿠폰 번호 직접 입력을 이용해 주세요.');
  }
  async function startQrScan() {
    if (ui.sqrScanning) return;
    if (!qrScanSupported()) {
      qrScanFallback();
      toast('카메라 QR 스캔 미지원 — 사진 파일 또는 쿠폰 번호로 확인해 주세요.', 'err');
      return;
    }
    try {
      var formats = ['qr_code'];
      try { var sf = await window.BarcodeDetector.getSupportedFormats(); if (sf && sf.length) formats = sf; } catch (e) {}
      if (formats.indexOf('qr_code') < 0) {
        qrScanFallback('이 브라우저는 QR 코드 인식을 지원하지 않아요. 아래 [QR 사진 파일로 확인] 또는 쿠폰 번호 직접 입력을 이용해 주세요.');
        return;
      }
      var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      ui.sqrStream = stream; ui.sqrScanning = true;
      var video = $('#sqrVideo');
      video.srcObject = stream;
      try { await video.play(); } catch (e) {}
      $('#sqrCamWrap').hidden = false;
      $('#btnSqrScan').hidden = true;
      $('#btnSqrScanStop').hidden = false;
      qrScanHint('카메라를 쿠폰 QR에 맞춰 주세요…');
      var detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      var tick = async function () {
        if (!ui.sqrScanning) return;
        try {
          var codes = await detector.detect(video);
          if (codes && codes.length && codes[0].rawValue) {
            var val = codes[0].rawValue;
            stopQrScan();
            qrScanHint('QR을 읽었어요.');
            handleQrValue(val);
            return;
          }
        } catch (e) {}
        if (ui.sqrScanning) ui.sqrTimer = setTimeout(tick, 300);
      };
      tick();
    } catch (err) {
      var nm = (err && err.name) || '';
      if (nm === 'NotAllowedError' || nm === 'SecurityError') qrScanFallback('카메라 권한이 거부됐어요. 브라우저 설정에서 카메라를 허용하거나, 아래 [QR 사진 파일로 확인] / 쿠폰 번호 직접 입력을 이용해 주세요.');
      else if (nm === 'NotFoundError' || nm === 'OverconstrainedError') qrScanFallback('사용할 수 있는 카메라를 찾지 못했어요. 아래 [QR 사진 파일로 확인] 또는 쿠폰 번호 직접 입력을 이용해 주세요.');
      else qrScanFallback('카메라를 열지 못했어요. 아래 [QR 사진 파일로 확인] 또는 쿠폰 번호 직접 입력을 이용해 주세요.');
    }
  }
  async function handleQrPhoto(file) {
    if (!file) return;
    if (!window.BarcodeDetector) {
      qrScanHint('이 브라우저에서는 사진 속 QR 자동 인식이 지원되지 않아요. 아래 쿠폰 번호 직접 입력을 이용해 주세요.');
      toast('사진 속 QR 인식 미지원 — 쿠폰 번호를 직접 입력해 주세요.', 'err');
      return;
    }
    try {
      var bmp = await createImageBitmap(file);
      var detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      var codes = await detector.detect(bmp);
      if (codes && codes.length && codes[0].rawValue) {
        qrScanHint('사진에서 QR을 읽었어요.');
        handleQrValue(codes[0].rawValue);
        toast('QR 사진에서 값을 읽었어요.', 'ok');
      } else {
        qrScanHint('사진에서 QR을 찾지 못했어요. QR이 크게 보이도록 다시 찍거나 쿠폰 번호를 직접 입력해 주세요.');
        toast('사진에서 QR을 찾지 못했어요.', 'err');
      }
    } catch (e) {
      qrScanHint('사진을 읽지 못했어요. 다른 사진으로 다시 시도하거나 쿠폰 번호를 직접 입력해 주세요.');
    }
  }
  function handleQrValue(raw) {
    var val = String(raw == null ? '' : raw).trim();
    if (!val) { toast('QR 값이 비어 있어요.', 'err'); return; }
    var m = /^BOSS-AI-COUPON:\s*(.+)$/i.exec(val);
    if (m) {
      var code = m[1].trim().toUpperCase();
      ui.sqrScan = { type: 'coupon', code: code, raw: val };
      renderQrResult();
      var cp = findCouponByCode(code);
      toast(cp ? '쿠폰을 찾았어요: ' + cp.name : '이 매장에 등록된 쿠폰이 아니에요: ' + code, cp ? 'ok' : 'err');
      var box = $('#sqrResult');
      if (box && box.scrollIntoView) setTimeout(function () { try { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }, 80);
      return;
    }
    if (/^https?:\/\/\S+$/i.test(val)) {
      ui.sqrScan = { type: 'link', url: val, raw: val };
      renderQrResult();
      toast('링크 QR이에요. 안전한 주소인지 확인 후 열어 주세요.', 'ok');
      return;
    }
    ui.sqrScan = { type: 'text', raw: val };
    renderQrResult();
    toast('사장님 AI 쿠폰 QR이 아닌 것 같아요.', 'err');
  }
  function renderQrResult() {
    var box = $('#sqrResult'); if (!box) return;
    var sc = ui.sqrScan;
    if (!sc) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    if (sc.type === 'coupon') {
      var cp = findCouponByCode(sc.code);
      if (!cp) {
        box.innerHTML = '<div class="qr-res-card"><div class="qr-res-head"><b>🎟️ 쿠폰 확인</b><span class="badge badge-red">쿠폰 없음</span></div>' +
          '<div class="qr-res-name">이 매장에 등록된 쿠폰이 아니에요</div>' +
          '<div class="qr-res-code">' + esc(sc.code) + '</div>' +
          '<p class="hint" style="margin-top:8px">다른 매장 쿠폰이거나 이미 삭제된 쿠폰이에요. 쿠폰 번호를 다시 확인해 주세요.</p></div>';
        return;
      }
      var t = D.COUPON_TYPE_MAP[cp.typeId] || D.COUPON_TYPES[0];
      var s = couponStatus(cp);
      var canUse = s.code === 'active';
      var badge = s.code === 'active' ? '<span class="badge badge-green">사용 가능</span>' : s.code === 'used' ? '<span class="badge badge-red">사용 완료</span>' : s.code === 'expired' ? '<span class="badge badge-gray">기간 만료</span>' : '<span class="badge badge-orange">사용 예정</span>';
      var condParts = [];
      if (cp.minAmount) condParts.push('최소 구매 ' + won(cp.minAmount) + ' 이상');
      condParts.push('사용기간 ' + (cp.startDate || '') + ' ~ ' + (cp.endDate || ''));
      condParts.push('사용 ' + (Number(cp.usedCount) || 0) + '/' + (Number(cp.qty) || 1));
      box.innerHTML = '<div class="qr-res-card" data-qr-coupon="' + esc(cp.code) + '">' +
        '<div class="qr-res-head"><b>🎟️ ' + t.emoji + ' ' + esc(t.name) + ' 쿠폰</b>' + badge + '</div>' +
        '<div class="qr-res-name">' + esc(cp.name) + '</div>' +
        '<div class="qr-res-benefit">' + esc(cp.benefit) + '</div>' +
        '<div class="qr-res-meta">' + condParts.map(esc).join(' · ') + (cp.cond ? '<br>' + esc(cp.cond) : '') + '</div>' +
        '<div class="qr-res-code">' + esc(cp.code) + '</div>' +
        '<div class="qr-res-acts"><button type="button" class="btn ' + (canUse ? 'btn-primary' : 'btn-outline') + ' btn-block" id="btnSqrCouponUse" data-act="sqr-coupon-use" data-id="' + cp.id + '"' + (canUse ? '' : ' disabled') + '>' + (canUse ? '✅ 쿠폰 사용 처리 (중복 방지)' : s.code === 'used' ? '사용 완료 · 중복 사용 불가' : esc(s.label)) + '</button></div>' +
        (canUse ? '<p class="hint" style="margin-top:7px;text-align:center">누르면 이 쿠폰을 사용 처리하고 남은 수량을 1 줄여요.</p>' : '') +
        '</div>';
      return;
    }
    if (sc.type === 'link') {
      var host = '';
      try { host = new URL(sc.url).hostname; } catch (e) { host = ''; }
      box.innerHTML = '<div class="qr-res-card"><div class="qr-res-head"><b>🔗 링크 QR</b><span class="badge badge-ext">외부 링크</span></div>' +
        '<div class="qr-link-domain">' + esc(host || '링크') + '</div>' +
        '<div class="copy-body">' + esc(sc.url) + '</div>' +
        '<div class="notice notice-orange" style="margin-top:10px"><span class="ni">⚠️</span><div>외부 링크예요. <b>신뢰할 수 있는 주소인지 확인한 뒤</b> 열어 주세요. 이 앱에서 자동으로 열지 않습니다.</div></div>' +
        '<div class="btn-row" style="margin-top:10px"><button type="button" class="btn btn-outline" data-act="sqr-link-copy">📋 복사</button><button type="button" class="btn btn-primary" data-act="sqr-link-open">🔗 열기</button></div></div>';
      return;
    }
    box.innerHTML = '<div class="qr-res-card"><div class="qr-res-head"><b>🔍 QR 값</b><span class="badge badge-gray">쿠폰·링크 아님</span></div>' +
      '<div class="copy-body">' + esc(sc.raw) + '</div>' +
      '<p class="hint" style="margin-top:8px">사장님 AI 쿠폰 QR(<b>BOSS-AI-COUPON:</b>) 또는 http(s) 링크가 아니에요.</p>' +
      '<div class="btn-row" style="margin-top:10px"><button type="button" class="btn btn-outline" data-act="sqr-raw-copy">📋 복사</button></div></div>';
  }
  function renderStoreQr() {
    var st = curStore(); if (!st) return;
    refreshQrPreview();
    qrScanHint(qrScanSupported()
      ? '카메라로 쿠폰 QR을 스캔해 바로 사용 처리할 수 있어요. 카메라가 없으면 오른쪽 [QR 사진 파일로 확인] 또는 쿠폰 번호 직접 입력을 이용하세요.'
      : '이 기기·브라우저에서는 실시간 카메라 QR 인식이 지원되지 않아요. 아래 [QR 사진 파일로 확인] 또는 쿠폰 번호 직접 입력을 이용해 주세요.');
    renderQrResult();
    if (ui.sqrFocus) {
      var target = ui.sqrFocus === 'scan' ? '#sqrScanCard' : '#sqrInstallCard';
      ui.sqrFocus = null;
      setTimeout(function () { var el = $(target); if (el && el.scrollIntoView) try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 120);
    }
  }

  // ==========================================================================
  // 단골고객 관리
  // ==========================================================================
  function revisitTargets() {
    var today = todayStr();
    return (sd().customers || []).filter(function (c) {
      if (c.grade === 'risk') return true;
      if (c.lastVisit && daysBetween(c.lastVisit, today) >= 21) return true;
      return false;
    }).sort(function (a, b) {
      var da = a.lastVisit ? daysBetween(a.lastVisit, today) : 999;
      var db = b.lastVisit ? daysBetween(b.lastVisit, today) : 999;
      return db - da;
    });
  }
  function renderCustomers() {
    var d = sd(); var list = d.customers || [];
    var today = todayStr();
    var loyalN = list.filter(function (c) { return c.grade === 'loyal' || c.grade === 'vip'; }).length;
    var consentN = list.filter(function (c) { return c.consent; }).length;
    $('#custStats').innerHTML =
      '<div class="sales-kpi"><div class="kv">' + list.length + '</div><div class="kl">전체 고객</div></div>' +
      '<div class="sales-kpi"><div class="kv">' + loyalN + '</div><div class="kl">단골·VIP</div></div>' +
      '<div class="sales-kpi"><div class="kv">' + consentN + '</div><div class="kl">수신 동의</div></div>';

    var targets = revisitTargets();
    var st = curStore();
    if (!targets.length) {
      $('#custRevisit').innerHTML = '<div class="card empty" style="padding:18px 14px"><div class="ei">🔁</div>지금은 재방문 안내가 필요한 고객이 없어요.<br>고객을 추가하고 최근 방문일을 기록하면 3주 이상 안 오신 분을 알려드려요.</div>';
    } else {
      $('#custRevisit').innerHTML = targets.slice(0, 3).map(function (c) {
        var days = c.lastVisit ? daysBetween(c.lastVisit, today) : null;
        var msg = D.revisitSuggestion(c, st.name);
        var g = D.GRADE_MAP[c.grade] || D.GRADE_MAP.regular;
        return '<div class="copy-card" style="padding:12px 13px;margin-bottom:8px">' +
          '<div class="copy-card-head"><b>' + esc(c.name) + ' <span class="badge" style="background:' + g.tint + ';color:' + g.color + '">' + g.name + '</span> <span class="hint" style="font-weight:650">' + (days != null ? days + '일 미방문' : '방문 기록 없음') + '</span></b>' +
          '<button type="button" class="btn btn-light btn-xs" data-act="revisit-copy" data-id="' + c.id + '">📋 문구 복사</button></div>' +
          '<div class="hint" style="font-weight:600;line-height:1.55;color:var(--ink2)">' + esc(msg) + '</div></div>';
      }).join('');
    }

    var box = $('#custList');
    if (!list.length) {
      box.innerHTML = '<div class="card empty"><div class="ei">👥</div>아직 등록한 고객이 없어요.<br>[＋ 고객 추가]로 단골 고객을 기록해 보세요.</div>';
      return;
    }
    box.innerHTML = list.map(function (c) {
      var g = D.GRADE_MAP[c.grade] || D.GRADE_MAP.regular;
      var days = c.lastVisit ? daysBetween(c.lastVisit, today) : null;
      return '<div class="cust-card">' +
        '<div class="cust-av" style="background:' + g.tint + ';color:' + g.color + '">' + esc((c.name || '고').slice(0, 1)) + '</div>' +
        '<div class="cust-main">' +
        '<div class="cust-name">' + esc(c.name) + ' <span class="badge" style="background:' + g.tint + ';color:' + g.color + '">' + g.name + '</span> <button type="button" class="badge ' + (c.consent ? 'badge-green' : 'badge-gray') + '" data-act="cust-consent" data-id="' + c.id + '" style="border:0;cursor:pointer">' + (c.consent ? '수신동의 ✓' : '수신거부') + '</button></div>' +
        '<div class="cust-phone">' + (c.phone ? esc(c.phone) : '연락처 없음') + (days != null ? ' · 최근 방문 ' + (days === 0 ? '오늘' : days + '일 전') : '') + '</div>' +
        (c.memo ? '<div class="cust-memo">' + esc(c.memo) + '</div>' : '') +
        '</div>' +
        '<div class="cust-acts"><button type="button" class="btn btn-light btn-xs" data-act="cust-edit-open" data-id="' + c.id + '">수정</button><button type="button" class="btn btn-ghost btn-xs" data-act="cust-del" data-id="' + c.id + '">삭제</button></div>' +
        '</div>';
    }).join('');
  }
  function openCustomerSheet(id) {
    var d = sd();
    var c = null;
    if (id) { for (var i = 0; i < d.customers.length; i++) if (d.customers[i].id === id) c = d.customers[i]; }
    ui.custEditId = c ? c.id : null;
    var grades = D.CUSTOMER_GRADES.map(function (g) { return '<option value="' + g.id + '"' + ((c ? c.grade : 'new') === g.id ? ' selected' : '') + '>' + g.name + '</option>'; }).join('');
    openSheet({
      title: c ? '고객 수정' : '고객 추가',
      body: '<div class="field"><label for="cfName">고객 이름 <span class="req">*</span></label><input class="input" id="cfName" value="' + esc(c ? c.name : '') + '" placeholder="예: 홍길동"></div>' +
        '<div class="field"><label for="cfPhone">휴대폰 번호 <span class="opt">선택</span></label><input class="input" id="cfPhone" type="tel" value="' + esc(c ? c.phone || '' : '') + '" placeholder="010-0000-0000"></div>' +
        '<div class="row-2"><div class="field"><label for="cfGrade">고객 등급</label><select class="select" id="cfGrade">' + grades + '</select></div>' +
        '<div class="field"><label for="cfLast">최근 방문일</label><input class="input" id="cfLast" type="date" value="' + esc(c ? c.lastVisit || '' : todayStr()) + '"></div></div>' +
        '<div class="field" style="margin-top:14px"><label for="cfMemo">메모 <span class="opt">선택</span></label><input class="input" id="cfMemo" value="' + esc(c ? c.memo || '' : '') + '" placeholder="예: 매운 것 못 드심, 주말 오전 방문"></div>' +
        '<label class="check-row"><input type="checkbox" id="cfConsent"' + (c ? (c.consent ? ' checked' : '') : ' checked') + '><span class="check-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></span><span class="check-txt">문자·혜택 안내 <b>수신 동의</b> (광고성 정보 수신 동의)</span></label>',
      foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">취소</button><button type="button" class="btn btn-primary" data-act="cust-save">' + (c ? '수정 저장' : '고객 추가') + '</button>'
    });
  }
  function saveCustomer() {
    var name = $('#cfName') ? $('#cfName').value.trim() : '';
    if (!name) { toast('고객 이름을 입력해 주세요.', 'err'); if ($('#cfName')) $('#cfName').focus(); return; }
    var d = sd();
    var payload = {
      name: name, phone: fmtPhone($('#cfPhone').value), grade: $('#cfGrade').value, lastVisit: $('#cfLast').value,
      memo: $('#cfMemo').value.trim(), consent: $('#cfConsent').checked
    };
    if (ui.custEditId) {
      for (var i = 0; i < d.customers.length; i++) if (d.customers[i].id === ui.custEditId) Object.assign(d.customers[i], payload);
      toast('고객 정보를 수정했어요.', 'ok');
    } else {
      d.customers.unshift(Object.assign({ id: uid('cu'), createdAt: new Date().toISOString() }, payload));
      toast('고객을 추가했어요.', 'ok');
    }
    ui.custEditId = null;
    save();
    closeSheet();
    renderCustomers();
  }

  // ==========================================================================
  // 매장 관리
  // ==========================================================================
  function buildSmCategory() {
    var sel = $('#smCategory');
    if (!sel) return;
    if (!sel.children.length) sel.innerHTML = D.CATEGORIES.map(function (c) { return '<option value="' + esc(c.name) + '">' + c.emoji + ' ' + esc(c.name) + '</option>'; }).join('');
  }
  function renderStoreManage() {
    var st = curStore(); if (!st) return;
    buildSmCategory();
    $('#smName').value = st.name || '';
    $('#smOwner').value = st.ownerName || '';
    $('#smBizNo').value = fmtBizNo(st.bizNo || '');
    $('#smPhone').value = st.phone || '';
    $('#smAddress').value = st.address || '';
    $('#smCategory').value = st.category || D.CATEGORIES[D.CATEGORIES.length - 1].name;
    $('#smHomepage').value = st.homepage || '';
    var h = st.hours || {};
    $('#smOpen').value = h.open || '09:00';
    $('#smClose').value = h.close || '18:00';
    $('#smBreak').value = h.breakText || '';
    $('#smHoliday').value = h.holiday || '';
    ui.smBizType = st.bizType || 'individual';
    $$('#smBizTypeRow .chip').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.smBizType); });
    ui.smPhoto = st.photo || null;
    renderSmPhoto();
    renderProdList();
  }
  function renderSmPhoto() {
    var th = $('#smPhotoThumb'); if (!th) return;
    th.innerHTML = ui.smPhoto ? '<img src="' + ui.smPhoto + '" alt="매장 대표 사진">' : '사진 없음';
  }
  function renderProdList() {
    var st = curStore(); if (!st) return;
    var list = st.products || [];
    $('#prodCount').textContent = list.length + '개';
    var box = $('#prodList');
    if (!list.length) { box.innerHTML = '<div class="hint" style="padding:6px 0 4px">아직 등록한 상품이 없어요. 아래에서 상품을 추가해 보세요.</div>'; return; }
    box.innerHTML = list.map(function (p) {
      return '<div class="sale-row"><span class="sm"><b>' + esc(p.name) + '</b>' + (p.desc ? ' <span class="hint">· ' + esc(p.desc) + '</span>' : '') + '</span><span class="sa">' + (p.price ? won(p.price) : '') + '</span><button type="button" class="btn btn-ghost btn-xs" data-act="prod-del" data-id="' + p.id + '">삭제</button></div>';
    }).join('');
  }
  function saveStoreBasic() {
    var st = curStore(); if (!st) return;
    var name = $('#smName').value.trim(), owner = $('#smOwner').value.trim(), addr = $('#smAddress').value.trim(), phone = $('#smPhone').value.trim();
    if (!name) { toast('상호명을 입력해 주세요.', 'err'); return; }
    if (!owner) { toast('대표자명을 입력해 주세요.', 'err'); return; }
    if (!addr) { toast('매장 주소를 입력해 주세요.', 'err'); return; }
    if (!phone) { toast('전화번호를 입력해 주세요.', 'err'); return; }
    st.name = name; st.ownerName = owner; st.address = addr; st.phone = phone;
    st.bizNo = fmtBizNo($('#smBizNo').value); st.bizType = ui.smBizType;
    st.category = $('#smCategory').value; st.homepage = $('#smHomepage').value.trim();
    st.photo = ui.smPhoto || null;
    st.hours = { open: $('#smOpen').value, close: $('#smClose').value, breakText: $('#smBreak').value.trim(), holiday: $('#smHoliday').value.trim() };
    save();
    toast('매장 정보를 저장했어요.', 'ok');
  }
  function addProduct() {
    var st = curStore(); if (!st) return;
    var name = $('#prodName').value.trim();
    if (!name) { toast('상품명을 입력해 주세요.', 'err'); $('#prodName').focus(); return; }
    st.products = st.products || [];
    st.products.push({ id: uid('pr'), name: name, price: parseNum($('#prodPrice').value), desc: $('#prodDesc').value.trim() });
    save();
    $('#prodName').value = ''; $('#prodPrice').value = ''; $('#prodDesc').value = '';
    renderProdList();
    toast('상품을 추가했어요.', 'ok');
  }

  // ==========================================================================
  // 예약 관리
  // ==========================================================================
  function resEnabled() { var st = curStore(); return !!(st && st.reservation && st.reservation.enabled); }
  function renderReservations() {
    var st = curStore(); if (!st || !st.reservation) return;
    var on = !!st.reservation.enabled;
    var sw = $('#resSwitch');
    sw.classList.toggle('on', on);
    $('#resSwitchState').textContent = on ? '켜짐 · 예약을 받고 있어요' : '꺼짐 · 예약 접수를 받지 않아요';
    $('#resFormWrap').hidden = !on && false ? true : !on;
    if (!$('#resDate').value) $('#resDate').value = todayStr();
    if (!ui.calMonth) ui.calMonth = monthKey();
    if (!ui.calSelDate) ui.calSelDate = todayStr();
    var dowBox = $('#calDow');
    if (dowBox && !dowBox.children.length) {
      dowBox.innerHTML = ['일', '월', '화', '수', '목', '금', '토'].map(function (d, i) { return '<div class="cal-dow' + (i === 0 ? ' sun' : '') + '">' + d + '</div>'; }).join('');
    }
    renderCalendar();
    renderResList();
  }
  function renderCalendar() {
    var mk = ui.calMonth || monthKey();
    var y = Number(mk.slice(0, 4)), m = Number(mk.slice(5, 7));
    $('#calTitle').textContent = y + '년 ' + m + '월';
    var first = new Date(y, m - 1, 1).getDay();
    var days = new Date(y, m, 0).getDate();
    var res = sd().reservations || [];
    var countBy = {};
    res.forEach(function (r) { if (r.status !== 'rejected' && r.date) countBy[r.date] = (countBy[r.date] || 0) + 1; });
    var cells = '';
    for (var i = 0; i < first; i++) cells += '<div class="cal-cell blank"></div>';
    var today = todayStr();
    for (var d = 1; d <= days; d++) {
      var ds = y + '-' + pad2(m) + '-' + pad2(d);
      var c = countBy[ds] || 0;
      cells += '<button type="button" class="cal-cell' + (c ? ' has' : '') + (ds === ui.calSelDate ? ' sel' : '') + (ds === today ? ' today' : '') + '" data-act="cal-day" data-date="' + ds + '"><span>' + d + '</span>' + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }
    $('#calGrid').innerHTML = cells;
  }
  function renderResList() {
    var sel = ui.calSelDate || todayStr();
    var list = (sd().reservations || []).filter(function (r) { return r.date === sel; }).sort(function (a, b) { return String(a.time || '').localeCompare(String(b.time || '')); });
    $('#resListHead').innerHTML = esc(fmtDateKR(sel)) + ' <span class="badge badge-blue">' + list.length + '건</span>';
    if (!list.length) {
      $('#resList').innerHTML = '<div class="card empty"><div class="ei">📅</div>이 날짜에는 예약이 없어요.</div>';
      return;
    }
    var stMap = { pending: ['접수 대기', 'badge-orange'], approved: ['승인', 'badge-green'], rejected: ['거절', 'badge-red'] };
    $('#resList').innerHTML = list.map(function (r) {
      var stt = stMap[r.status] || stMap.pending;
      var acts = '';
      if (r.status === 'pending') acts = '<div class="res-acts"><button type="button" class="btn btn-primary btn-sm" data-act="res-approve" data-id="' + r.id + '">✓ 승인</button><button type="button" class="btn btn-danger btn-sm" data-act="res-reject" data-id="' + r.id + '">✕ 거절</button></div>';
      else if (r.status === 'approved') acts = '<div class="res-acts"><button type="button" class="btn btn-danger btn-sm" data-act="res-reject" data-id="' + r.id + '">예약 취소</button></div>';
      else acts = '<div class="res-acts"><button type="button" class="btn btn-ghost btn-sm" data-act="res-del" data-id="' + r.id + '">기록 삭제</button></div>';
      return '<div class="res-card"><div class="res-top"><span class="res-time">' + esc(r.time || '') + '</span><span class="res-name">' + esc(r.name) + '</span><span class="badge ' + stt[1] + '">' + stt[0] + '</span></div>' +
        '<div class="res-meta">' + (r.phone ? '📞 ' + esc(r.phone) + ' · ' : '') + (r.memo ? esc(r.memo) : '메모 없음') + '</div>' + acts + '</div>';
    }).join('');
  }

  // ==========================================================================
  // 매출 분석
  // ==========================================================================
  function salesOfMonth(mk) { return (sd().sales || []).filter(function (s) { return String(s.date || '').slice(0, 7) === mk; }); }
  function sumSales(arr) { return arr.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0); }
  function prevMonthKey(mk) {
    var y = Number(mk.slice(0, 4)), m = Number(mk.slice(5, 7)) - 1;
    if (m < 1) { m = 12; y -= 1; }
    return y + '-' + pad2(m);
  }
  function renderSales() {
    if (!$('#saleDate').value) $('#saleDate').value = todayStr();
    $$('#salesTabSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-val') === ui.salesTab); });
    var sales = sd().sales || [];
    var mk = monthKey(), pmk = prevMonthKey(mk);
    var curList = salesOfMonth(mk), prevList = salesOfMonth(pmk);
    var curTotal = sumSales(curList), prevTotal = sumSales(prevList);
    var growth = prevTotal > 0 ? ((curTotal - prevTotal) / prevTotal * 100) : null;
    // 최고 요일 (최근 30일)
    var dowSum = [0, 0, 0, 0, 0, 0, 0], dowName = ['일', '월', '화', '수', '목', '금', '토'];
    var today = todayStr(), from30 = addDays(today, -29);
    sales.forEach(function (s) {
      var ds = String(s.date || '').slice(0, 10);
      if (ds >= from30 && ds <= today) {
        var p = ds.split('-').map(Number);
        if (p.length === 3) dowSum[new Date(p[0], p[1] - 1, p[2]).getDay()] += Number(s.amount) || 0;
      }
    });
    var bestDowIdx = -1, bestDowAmt = 0;
    for (var i = 0; i < 7; i++) if (dowSum[i] > bestDowAmt) { bestDowAmt = dowSum[i]; bestDowIdx = i; }
    var growthTxt = growth == null ? '—' : ((growth >= 0 ? '+' : '') + growth.toFixed(1) + '%');
    $('#salesStats').innerHTML =
      '<div class="sales-kpi"><div class="kv">' + won(curTotal) + '</div><div class="kl">이번 달 매출</div><div class="kd" style="color:var(--muted)">기록 ' + curList.length + '건</div></div>' +
      '<div class="sales-kpi"><div class="kv ' + (growth == null ? '' : (growth >= 0 ? 'up' : 'down')) + '">' + growthTxt + '</div><div class="kl">전월 대비</div><div class="kd" style="color:var(--muted)">' + (prevTotal > 0 ? '전월 ' + won(prevTotal) : '전월 기록 없음') + '</div></div>' +
      '<div class="sales-kpi"><div class="kv">' + (bestDowIdx >= 0 ? dowName[bestDowIdx] + '요일' : '—') + '</div><div class="kl">최근 30일 최고 요일</div><div class="kd" style="color:var(--muted)">' + (bestDowAmt > 0 ? won(bestDowAmt) : '데이터 없음') + '</div></div>';

    // 차트
    var cols = [], now = new Date();
    if (ui.salesTab === 'monthly') {
      for (var j = 5; j >= 0; j--) {
        var dm = new Date(now.getFullYear(), now.getMonth() - j, 1);
        var k = dm.getFullYear() + '-' + pad2(dm.getMonth() + 1);
        cols.push({ label: (dm.getMonth() + 1) + '월', val: sumSales(salesOfMonth(k)) });
      }
    } else {
      for (var j2 = 6; j2 >= 0; j2--) {
        var dd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - j2);
        var ds = todayStr(dd);
        var sum = sales.filter(function (s) { return s.date === ds; }).reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
        cols.push({ label: (dd.getMonth() + 1) + '/' + dd.getDate(), val: sum });
      }
    }
    var maxVal = Math.max.apply(null, cols.map(function (c) { return c.val; }).concat([1]));
    $('#salesChart').innerHTML = cols.map(function (c) {
      var hpx = c.val > 0 ? Math.max(8, Math.round(c.val / maxVal * 112)) : 4;
      var hi = c.val === maxVal && c.val > 0;
      var vtxt = c.val > 0 ? (c.val >= 100000 ? Math.round(c.val / 10000) + '만' : comma(c.val)) : '';
      return '<div class="chart-col' + (hi ? ' hi' : '') + '"><div class="cv">' + vtxt + '</div><div class="cb" style="height:' + hpx + 'px"></div><div class="cl">' + esc(c.label) + '</div></div>';
    }).join('');

    // AI 제안
    var tips = [];
    if (!sales.length) {
      tips.push('매출을 입력하면 AI가 최근 추이를 보고 제안을 드려요.');
      tips.push('하루 영업이 끝나면 매출 1번만 기록해도 충분해요.');
      tips.push('이번 주 목표 매출을 정해 두면 변화를 더 쉽게 볼 수 있어요.');
    } else {
      if (growth != null) tips.push('이번 달 매출은 전월 대비 ' + (growth >= 0 ? '+' : '') + growth.toFixed(1) + '% ' + (growth >= 0 ? '늘었어요.' : '줄었어요.') + (growth < 0 ? ' 한산한 시간대 쿠폰으로 방문을 늘려 보세요.' : ' 이 흐름을 이어 가세요!'));
      else tips.push('전월 기록이 없어 증감률을 계산할 수 없어요. 지난달 매출도 입력해 보세요.');
      if (bestDowIdx >= 0 && bestDowAmt > 0) tips.push('최근 30일 동안 ' + dowName[bestDowIdx] + '요일 매출이 가장 높았어요. ' + dowName[bestDowIdx] + '요일 전날 재방문 쿠폰·문자로 손님을 불러 모아 보세요.');
      if (curList.length > 0 && curList.length < 7) tips.push('이번 달 기록이 ' + curList.length + '건뿐이에요. 매일 기록하면 요일별·주별 패턴이 더 정확히 보여요.');
      if (curTotal > 0) tips.push('이번 달 매출의 10%를 다음 달 홍보(쿠폰·문자) 예산으로 정해 보세요.');
    }
    $('#salesAiTip').innerHTML = '<ul class="policy-list">' + tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';

    // 최근 기록
    var sorted = sales.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || String(b.id).localeCompare(String(a.id)); });
    $('#salesRecCount').textContent = sales.length + '건';
    if (!sorted.length) {
      $('#salesList').innerHTML = '<div class="empty" style="padding:18px 6px"><div class="ei">💾</div>아직 입력한 매출이 없어요.</div>';
    } else {
      $('#salesList').innerHTML = sorted.slice(0, 12).map(function (s) {
        return '<div class="sale-row"><span class="sd">' + esc(String(s.date || '').slice(5).replace('-', '/')) + '</span><span class="sm">' + esc(s.memo || '매출') + '</span><span class="sa">' + won(s.amount) + '</span><button type="button" class="btn btn-ghost btn-xs" data-act="sale-del" data-id="' + s.id + '">삭제</button></div>';
      }).join('');
    }
  }
  function addSale() {
    var date = $('#saleDate').value, amount = parseNum($('#saleAmount').value);
    if (!date) { toast('날짜를 선택해 주세요.', 'err'); return; }
    if (!(amount > 0)) { toast('매출 금액을 입력해 주세요.', 'err'); $('#saleAmount').focus(); return; }
    sd().sales.unshift({ id: uid('sl'), date: date, amount: amount, memo: $('#saleMemo').value.trim(), createdAt: new Date().toISOString() });
    save();
    $('#saleAmount').value = ''; $('#saleMemo').value = '';
    renderSales();
    toast('매출을 저장했어요.', 'ok');
  }

  // ==========================================================================
  // 우리동네 홍보
  // ==========================================================================
  function renderLocalPromo() {
    var st = curStore(); if (!st) return;
    var d = sd();
    var checks = [
      ['매장 기본정보 (상호·주소·전화·업종)', !!(st.name && st.address && st.phone && st.category)],
      ['매장 대표 사진 등록', !!st.photo],
      ['쿠폰 1개 이상 발행', (d.coupons || []).length > 0],
      ['광고 이미지 또는 홍보글 1개 이상 저장', (d.ads || []).length > 0 || (d.copies || []).length > 0]
    ];
    $('#localChecklist').innerHTML = checks.map(function (c) {
      return '<div class="sale-row" style="border-top:1px solid #EEF3FA"><span class="sm">' + (c[1] ? '✅' : '⬜') + ' ' + esc(c[0]) + '</span><span class="badge ' + (c[1] ? 'badge-green' : 'badge-gray') + '">' + (c[1] ? '완료' : '준비 필요') + '</span></div>';
    }).join('');
    var req = d.misc.localRequested;
    $('#localReqBtn').disabled = !!req;
    $('#localReqBtn').textContent = req ? '🔔 연동 알림 신청 완료' : '🔔 연동 알림 받기';
    $('#localStatus').textContent = req ? (req + ' 신청 완료 — 공식 API 오픈 시 안내드릴게요.') : '';
  }

  // ==========================================================================
  // AI 상담
  // ==========================================================================
  function renderConsult() {
    var box = $('#consultPresets');
    if (box && !box.children.length) {
      box.innerHTML = D.CONSULT_PRESETS.map(function (p, i) { return '<button type="button" class="chip sm" data-act="consult-preset" data-i="' + i + '">' + esc(p.q) + '</button>'; }).join('');
    }
    renderConsultLog();
  }
  function renderConsultLog() {
    var box = $('#consultLog'); if (!box) return;
    if (!ui.consultLog.length) {
      box.innerHTML = '<div class="hint">궁금한 점을 선택하거나 직접 입력해 보세요. 계산기와 함께 참고용 답변을 드려요.</div>';
      return;
    }
    box.innerHTML = ui.consultLog.map(function (e) {
      return '<div class="qa-bubble" style="background:#EAF2FF;border-color:#CFE3FF;border-radius:16px 16px 5px 16px;margin-bottom:6px"><b>Q.</b> ' + esc(e.q) + '</div><div class="qa-bubble">' + esc(e.a) + '</div>';
    }).join('');
  }
  function runCalc() {
    var cost = parseNum($('#calcCost').value), price = parseNum($('#calcPrice').value), fixed = parseNum($('#calcFixed').value);
    if (!(price > 0)) { toast('판매가를 입력해 주세요.', 'err'); $('#calcPrice').focus(); return; }
    var margin = price - cost;
    var rate = margin / price * 100;
    var bepQty = margin > 0 && fixed > 0 ? Math.ceil(fixed / margin) : null;
    var bepSales = bepQty != null ? bepQty * price : null;
    var note;
    if (margin <= 0) note = '⚠️ 판매가가 원가보다 낮거나 같아요. 팔수록 손해이니 가격이나 원가를 다시 확인해 보세요.';
    else if (bepQty != null) note = '월 ' + comma(bepQty) + '개 이상 팔면 고정비를 회수해요. 그 이상은 이익이에요.';
    else note = '단위 마진이 ' + won(margin) + '이에요. 월 고정비를 넣으면 손익분기점을 계산해 드려요.';
    $('#calcResult').innerHTML = '<div class="calc-res"><div class="calc-grid">' +
      '<div class="calc-item"><div class="cl">단위 마진</div><div class="cv">' + won(margin) + '</div></div>' +
      '<div class="calc-item"><div class="cl">마진율</div><div class="cv">' + rate.toFixed(1) + '<small>%</small></div></div>' +
      '<div class="calc-item"><div class="cl">손익분기점 판매량</div><div class="cv">' + (bepQty != null ? comma(bepQty) + '<small>개</small>' : '—') + '</div></div>' +
      '<div class="calc-item"><div class="cl">손익분기점 매출</div><div class="cv">' + (bepSales != null ? won(bepSales) : '—') + '</div></div>' +
      '</div><p class="hint" style="margin-top:9px;font-weight:700;color:var(--ink2)">' + note + '</p><p class="hint" style="margin-top:4px">※ 참고용 계산이며 세금·수수료·변동비에 따라 달라질 수 있어요.</p></div>';
  }
  function askConsult(q) {
    q = String(q || '').trim();
    if (!q) { toast('질문을 입력해 주세요.', 'err'); return; }
    var best = null, bestScore = 0;
    D.CONSULT_PRESETS.forEach(function (p) {
      var words = p.q.replace(/[?？.,]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
      var score = 0;
      words.forEach(function (w) { if (q.indexOf(w) >= 0) score += w.length; });
      // 키워드 보너스
      if (q.indexOf('가격') >= 0 && p.q.indexOf('가격') >= 0) score += 3;
      if ((q.indexOf('수수료') >= 0 || q.indexOf('배달') >= 0) && p.q.indexOf('배달') >= 0) score += 3;
      if (q.indexOf('쿠폰') >= 0 && p.q.indexOf('쿠폰') >= 0) score += 3;
      if ((q.indexOf('단골') >= 0 || q.indexOf('재방문') >= 0) && p.q.indexOf('단골') >= 0) score += 3;
      if (q.indexOf('홍보') >= 0 && p.q.indexOf('홍보') >= 0) score += 3;
      if ((q.indexOf('원가') >= 0 || q.indexOf('마진') >= 0) && p.q.indexOf('원가') >= 0) score += 3;
      if (score > bestScore) { bestScore = score; best = p; }
    });
    var answer;
    if (best && bestScore >= 2) answer = best.a;
    else answer = '질문하신 “' + q + '”에 대해 매장 상황마다 답이 달라요. 아래 순서로 확인해 보세요.\n\n1) 숫자로 확인: 위 원가·손익분기점 계산기에 원가·판매가·월 고정비를 넣어 보세요.\n2) 손님 늘리기: 단골고객 관리에서 재방문 대상에게 짧은 안부 문자와 재방문 쿠폰을 보내 보세요.\n3) 알리기: AI 광고 이미지와 AI 홍보글로 이번 주 대표 상품을 알려 보세요.\n4) 기록하기: 매출 분석에 매출을 꾸준히 기록하면 AI가 추이를 보고 제안해 드려요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.';
    ui.consultLog.unshift({ q: q, a: answer });
    if (ui.consultLog.length > 5) ui.consultLog.length = 5;
    $('#consultInput').value = '';
    renderConsultLog();
  }

  // ==========================================================================
  // 요금제·결제
  // ==========================================================================
  function usageRowsHtml(plan, u) {
    var keys = [['copy', '홍보글'], ['image', '광고 이미지'], ['shorts', '쇼츠'], ['sms', '문자']];
    return '<div class="usage-bars">' + keys.map(function (k) {
      var key = k[0], used = u[key] || 0, limit = (plan.limits && plan.limits[key]) || 0;
      var unit = D.LIMIT_UNITS[key] || '';
      var pct = limit > 0 ? Math.min(100, Math.round(used / limit * 100)) : (used > 0 ? 100 : 0);
      var cls = pct >= 100 ? 'full' : (pct >= 80 ? 'warn' : '');
      var right = limit > 0 ? (used + ' / ' + limit + unit) : (used + ' / 이용 불가');
      return '<div class="usage-row"><div class="ur-top"><b>' + D.LIMIT_LABELS[key] + '</b><span>' + right + '</span></div><div class="bar"><i class="' + cls + '" style="width:' + pct + '%"></i></div></div>';
    }).join('') + '</div>';
  }
  function renderPricing() {
    var st = curStore(); if (!st) return;
    var plan = curPlan(), u = usage();
    var over = [];
    ['copy', 'image', 'shorts', 'sms'].forEach(function (k) {
      var limit = (plan.limits && plan.limits[k]) || 0;
      if (limit === 0) over.push(D.LIMIT_LABELS[k] + ' 미제공');
      else if ((u[k] || 0) >= limit) over.push(D.LIMIT_LABELS[k] + ' 한도 도달');
    });
    $('#pricingUsage').innerHTML =
      '<div class="status-head"><h2>이번 달 사용 현황</h2><span class="badge badge-blue">' + esc(plan.name) + ' 요금제 · ' + monthKey().replace('-', '.') + '</span></div>' +
      usageRowsHtml(plan, u) +
      (over.length ? '<div class="notice notice-orange" style="margin-top:11px"><span class="ni">⚠️</span><div>' + over.map(esc).join(' · ') + ' — 요금제를 올리거나 다음 달 1일에 다시 이용해 주세요.</div></div>' : '');

    $('#pricingPlans').innerHTML = state.plans.map(function (p) {
      var isCur = p.id === plan.id;
      var isUp = p.price > plan.price;
      var isReco = p.recommended === true || (p.id === 'premium' && p.recommended !== false);
      var priceTxt = p.price === 0 ? '0원' : won(p.price);
      return '<div class="plan-card' + (isCur ? ' current' : '') + (isReco ? ' reco' : '') + '">' +
        '<div class="plan-head"><div><div class="plan-name">' + esc(p.name) + (isReco ? ' <span class="badge badge-red">추천</span>' : '') + (isCur ? ' <span class="badge badge-blue">현재 이용 중</span>' : '') + '</div><div class="plan-tag">' + esc(p.tag || '') + '</div></div>' +
        '<div class="plan-price"><b>' + priceTxt + '</b>' + (p.price > 0 ? ' <span>/ 월</span>' : '') + '</div></div>' +
        '<div class="plan-limits">' +
        '<div class="plan-limit"><span>AI 홍보글</span><b>' + (p.limits.copy > 0 ? '월 ' + p.limits.copy + '회' : '—') + '</b></div>' +
        '<div class="plan-limit"><span>AI 광고 이미지</span><b>' + (p.limits.image > 0 ? '월 ' + p.limits.image + '회' : '—') + '</b></div>' +
        '<div class="plan-limit"><span>AI 쇼츠</span><b>' + (p.limits.shorts > 0 ? '월 ' + p.limits.shorts + '편' : '—') + '</b></div>' +
        '<div class="plan-limit"><span>홍보 문자</span><b>' + (p.limits.sms > 0 ? '월 ' + p.limits.sms + '건' : '—') + '</b></div>' +
        '</div>' +
        '<button type="button" class="btn ' + (isCur ? 'btn-outline' : (isUp ? 'btn-primary' : 'btn-light')) + ' btn-block plan-btn" data-act="plan-select" data-id="' + p.id + '"' + (isCur ? ' disabled' : '') + '>' + (isCur ? '현재 이용 중' : (isUp ? '이 요금제로 변경' : p.price === 0 ? '무료 요금제로 변경' : '이 요금제로 변경')) + '</button>' +
        '</div>';
    }).join('');
  }
  function selectPlan(id) {
    var p = planById(id);
    var cur = curPlan();
    if (p.id === cur.id) return;
    confirmSheet({
      title: '‘' + p.name + '’ 요금제로 변경할까요?',
      body: '월 요금: ' + won(p.price) + (p.price > 0 ? ' / 월' : '') + '\n월 한도: 홍보글 ' + p.limits.copy + '회 · 광고 이미지 ' + p.limits.image + '회 · 쇼츠 ' + p.limits.shorts + '편 · 문자 ' + p.limits.sms + '건\n\n결제 시뮬레이션입니다. 실제 결제(PG)는 연동 전이라 요금이 청구되지 않으며, 요금제와 월 한도가 바로 바뀝니다.',
      okText: '변경하기'
    }).then(function (ok) {
      if (!ok) return;
      var d = sd();
      d.planId = p.id;
      d.planSince = todayStr();
      if (p.price > 0) {
        var st = curStore();
        state.payments.push({ id: uid('pay'), storeId: st.id, storeName: st.name, planId: p.id, planName: p.name, amount: p.price, date: new Date().toISOString(), sim: true });
      }
      save();
      renderPricing();
      toast(p.name + ' 요금제로 변경했어요. (결제 시뮬레이션 · 월 한도 갱신)', 'ok');
    });
  }

  // ==========================================================================
  // 설정
  // ==========================================================================
  function renderSettings() {
    var u = curUser(), st = curStore();
    if (!st || !u) return;
    var plan = curPlan();
    $('#settingsProfile').innerHTML =
      '<div class="profile-card"><div class="profile-av">' + esc((u.name || '사').slice(-1)) + '</div>' +
      '<div class="profile-info"><b>' + esc(u.name || '사장님') + '</b><span>' + esc(u.phone || '') + ' · ' + esc(st.name) + ' (' + esc(st.category) + ')</span></div>' +
      '<button type="button" class="btn btn-glass btn-sm" data-act="profile">정보</button></div>';
    var stores = userStores(u.id);
    $('#settingsStores').innerHTML = stores.map(function (s) {
      var p = planById(sd(s.id).planId);
      return '<button type="button" class="set-row" data-act="store-switch" data-id="' + s.id + '"><span class="si" style="background:' + (D.catByName(s.category).tint) + '">' + D.catByName(s.category).emoji + '</span><span class="st">' + esc(s.name) + (s.id === st.id ? ' <span class="badge badge-blue">현재</span>' : '') + '<small>' + esc(s.category) + ' · ' + esc(p.name) + ' 요금제</small></span><span class="chev">›</span></button>';
    }).join('') +
      '<button type="button" class="set-row" data-act="store-add"><span class="si" style="background:#EAF1FF">＋</span><span class="st">새 매장 추가</span><span class="chev">›</span></button>';
    $('#setPlanLine').textContent = plan.name + ' 요금제 · 월 ' + won(plan.price);
    var unread = state.notices.filter(function (n) { return !n.read; }).length;
    $('#setNoticeLine').textContent = unread ? '읽지 않은 공지 ' + unread + '건' : '새 소식 확인';
  }
  function doLogout() {
    state.currentUserId = null; state.currentStoreId = null;
    ui.blockedShown = false;
    save();
    go('auth');
    toast('로그아웃했어요.');
  }
  function doWithdraw() {
    confirmSheet({
      title: '회원탈퇴',
      body: '계정과 이 계정의 매장·고객·쿠폰·보관함 데이터가 이 기기에서 모두 삭제됩니다. 정말 탈퇴하시겠어요?',
      okText: '탈퇴하기', danger: true
    }).then(function (ok) {
      if (!ok) return;
      var u = curUser(); if (!u) return;
      var myStoreIds = userStores(u.id).map(function (s) { return s.id; });
      state.stores = state.stores.filter(function (s) { return s.ownerId !== u.id; });
      myStoreIds.forEach(function (id) { delete state.storeData[id]; });
      state.payments = state.payments.filter(function (p) { return myStoreIds.indexOf(p.storeId) < 0; });
      state.users = state.users.filter(function (x) { return x.id !== u.id; });
      state.currentUserId = null; state.currentStoreId = null;
      save();
      go('auth');
      toast('회원탈퇴가 완료되었어요.');
    });
  }

  // ==========================================================================
  // 시트 콘텐츠들
  // ==========================================================================
  function openNoticesSheet() {
    var items = state.notices.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var body = items.length
      ? '<div>' + items.map(function (n) {
          return '<div class="notice-item' + (n.read ? '' : ' unread') + '"><div class="nt">' + esc(n.title) + '</div><div class="nd">' + esc(n.date || '') + '</div><div class="nb">' + esc(n.body || '') + '</div></div>';
        }).join('') + '</div>'
      : '<div class="empty"><div class="ei">📢</div>등록된 공지사항이 없어요.</div>';
    openSheet({ title: '공지사항 · 알림', body: body, foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>' });
    var changed = false;
    state.notices.forEach(function (n) { if (!n.read) { n.read = true; changed = true; } });
    if (changed) { save(); if (currentRoute === 'home') renderTopbar('home'); }
  }
  var TERMS_HTML = '<div class="terms-body">' +
    '<p class="hint">※ 아래 내용은 1단계 체험판용 초안이며 정식 오픈 전 법무 검토로 확정됩니다.</p>' +
    '<h4>제1조 (목적)</h4><p>본 약관은 주식회사 오리온웍스가 제공하는 사장님 AI(BOSS AI) 서비스의 이용 조건과 절차를 정합니다.</p>' +
    '<h4>제2조 (서비스 내용)</h4><p>AI 광고 이미지·홍보글 제작, 할인 쿠폰 발행, 단골고객·예약·매출 관리, AI 상담 등 소상공인 홍보·고객관리 기능을 제공합니다.</p>' +
    '<h4>제3조 (이용 요금)</h4><p>무료·베이직·프리미엄·비즈니스 요금제를 제공하며, 월 한도와 요금은 앱의 요금제 화면에 표시됩니다. 유료 결제는 결제 대행사(PG) 연동 후 적용됩니다.</p>' +
    '<h4>제4조 (회원의 의무)</h4><p>회원은 광고성 정보 전송 시 [광고] 표시와 수신거부 안내 등 관련 법규를 준수해야 하며, 의료·식품·금융 등 업종별 광고 규정을 지켜야 합니다.</p>' +
    '<h4>제5조 (서비스의 변경·중단)</h4><p>회사는 서비스 개선을 위해 기능을 변경할 수 있으며, 외부 연동이 필요한 기능은 연동 시점에 맞춰 제공됩니다.</p>' +
    '<h4>제6조 (책임의 한계)</h4><p>AI가 생성한 문구·이미지·상담 내용은 참고용이며, 매출·수익을 보장하지 않습니다. 회원은 게시 전 내용을 확인할 책임이 있습니다.</p>' +
    '<h4>제7조 (해지·환불)</h4><p>유료 요금제는 다음 결제일 전 해지가 가능하며, 환불은 결제일로부터 7일 이내 미사용분에 대해 처리합니다.</p>' +
    '</div>';
  var PRIVACY_HTML = '<div class="terms-body">' +
    '<p class="hint">※ 아래 내용은 1단계 체험판용 초안이며 정식 오픈 전 법무 검토로 확정됩니다.</p>' +
    '<h4>1. 수집하는 정보</h4><p>휴대폰 번호, 대표자명, 상호명, 사업자등록번호, 매장 주소·전화번호, 업종, 매장 사진, 홈페이지·SNS 주소, 고객 관리 정보(이름·연락처·방문 기록·메모·수신 동의).</p>' +
    '<h4>2. 수집 목적</h4><p>회원 식별, 매장별 홍보 콘텐츠 제작, 단골고객 관리, 매출 통계, 고객 문의 응대.</p>' +
    '<h4>3. 보관 및 보호</h4><p>현재 1단계 체험판에서 입력한 정보는 회원의 기기 브라우저(localStorage)에만 저장되며 외부 서버로 전송되지 않습니다. 정식 서비스에서는 암호화된 서버(Supabase 등)에 매장별로 분리 보관합니다.</p>' +
    '<h4>4. 제3자 제공</h4><p>법령에 따르거나 회원이 동의한 경우를 제외하고 개인정보를 제3자에게 제공하지 않습니다.</p>' +
    '<h4>5. 이용자의 권리</h4><p>회원은 언제든지 자신의 정보를 조회·수정하거나 회원탈퇴로 삭제할 수 있습니다.</p>' +
    '<h4>6. 광고성 정보 수신</h4><p>고객에게 광고성 문자를 보내려면 별도의 수신 동의를 받아야 하며, 모든 문자에 [광고] 표시와 무료 수신거부 안내가 자동으로 포함됩니다.</p>' +
    '</div>';
  function openTermsSheet() { openSheet({ title: '이용약관 (초안)', body: TERMS_HTML, foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>' }); }
  function openPrivacySheet() { openSheet({ title: '개인정보처리방침 (초안)', body: PRIVACY_HTML, foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>' }); }
  function openProfileSheet() {
    var u = curUser(), st = curStore(); if (!u) return;
    var plan = curPlan();
    openSheet({
      title: '회원정보',
      body: '<div class="set-list" style="box-shadow:none">' +
        '<div class="set-row" style="min-height:48px"><span class="st">이름<small>' + esc(u.name || '-') + '</small></span></div>' +
        '<div class="set-row" style="min-height:48px"><span class="st">휴대폰<small>' + esc(u.phone || '-') + '</small></span></div>' +
        '<div class="set-row" style="min-height:48px"><span class="st">매장<small>' + esc(st ? st.name + ' · ' + st.category : '-') + '</small></span></div>' +
        '<div class="set-row" style="min-height:48px"><span class="st">요금제<small>' + esc(plan.name) + ' · 월 ' + won(plan.price) + '</small></span></div>' +
        '<div class="set-row" style="min-height:48px"><span class="st">가입일<small>' + esc(String(u.createdAt || '').slice(0, 10)) + '</small></span></div>' +
        '</div><p class="hint" style="margin-top:10px">입력한 정보는 이 기기 브라우저에만 저장됩니다.</p>',
      foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">닫기</button><button type="button" class="btn btn-primary" data-act="goto-settings">설정으로 이동</button>'
    });
  }
  function openInstallSheet() {
    openSheet({
      title: '앱 홈 화면에 추가 (PWA)',
      body: '<p>사장님 AI는 <b>앱처럼 홈 화면에 추가</b>해서 전체 화면으로 사용할 수 있어요.</p>' +
        '<div class="notice notice-blue" style="margin-top:10px"><span class="ni">🤖</span><div><b>안드로이드 크롬</b> — 오른쪽 위 <b>⋮</b> 메뉴 → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b></div></div>' +
        '<div class="notice notice-blue" style="margin-top:8px"><span class="ni">🍎</span><div><b>아이폰 사파리</b> — 아래 <b>공유</b> 버튼 → <b>홈 화면에 추가</b></div></div>' +
        '<p class="hint" style="margin-top:10px">현재 주소: ' + esc(location.href.split('#')[0]) + '</p>',
      foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>'
    });
  }
  function openSupportSheet() {
    openSheet({
      title: '고객센터 · 문의',
      body: '<p><b>사장님 AI 고객센터</b></p><p>운영: 주식회사 오리온웍스 (ORION WORKS)<br>문의: chanho0223@gmail.com</p>' +
        '<div class="set-list" style="box-shadow:none;margin-top:10px">' +
        '<button type="button" class="set-row" data-act="open-notices"><span class="si" style="background:#FFF1E7">📢</span><span class="st">공지사항<small>서비스 소식과 업데이트</small></span><span class="chev">›</span></button>' +
        '<button type="button" class="set-row" data-act="install-help"><span class="si" style="background:#E7F7F0">📲</span><span class="st">앱 홈 화면에 추가<small>PWA 설치 안내</small></span><span class="chev">›</span></button>' +
        '<button type="button" class="set-row" data-act="open-terms"><span class="si" style="background:#F1F5F9">📄</span><span class="st">이용약관</span><span class="chev">›</span></button>' +
        '<button type="button" class="set-row" data-act="open-privacy"><span class="si" style="background:#F1F5F9">🔒</span><span class="st">개인정보처리방침</span><span class="chev">›</span></button>' +
        '</div>' +
        '<div class="notice notice-gray" style="margin-top:10px"><span class="ni">ℹ️</span><div>정식 서비스(PG 결제·문자 발송·소셜 로그인·우리동네 모아 연동)는 외부 API 연동 후 오픈됩니다.</div></div>',
      foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>'
    });
  }
  function openSocialSheet(p) {
    openSheet({
      title: p + ' 로그인 · 외부 연동 필요',
      body: '<p>정식 서비스에서는 <b>' + esc(p) + ' 계정</b>으로 간편하게 로그인할 수 있어요.</p><p>지금은 외부 연동 전이라 <b>원클릭 체험 계정</b>(오리온 분식)으로 바로 둘러볼 수 있습니다. 체험 계정은 이 기기에만 저장돼요.</p>',
      foot: '<button type="button" class="btn btn-outline" data-act="close-sheet">닫기</button><button type="button" class="btn btn-primary" data-act="quick-demo">원클릭 체험 시작</button>'
    });
  }

  // ==========================================================================
  // 액션 맵
  // ==========================================================================
  var ACTIONS = {
    'nav': function (t) { var r = t.getAttribute('data-route'); if (r === 'store') { ui.storeAddMode = false; } closeSheet(); go(r); },
    'back': function () { var p = PARENT[currentRoute]; go(p || 'home'); },
    'close-sheet': function () { closeSheet(); },
    'confirm-yes': function () { var r = confirmResolver; confirmResolver = null; closeSheet(); if (r) r(true); },
    'confirm-no': function () { var r = confirmResolver; confirmResolver = null; closeSheet(); if (r) r(false); },
    'profile': openProfileSheet,
    'open-notices': openNoticesSheet,
    'open-terms': openTermsSheet,
    'open-privacy': openPrivacySheet,
    'install-help': openInstallSheet,
    'goto-settings': function () { closeSheet(); go('settings'); },
    'goto-pricing': function () { closeSheet(); go('pricing'); },

    // 인증
    'auth-tab': function (t) { ui.authTab = t.getAttribute('data-tab'); renderAuth(); },
    'send-code': function () {
      var d = digits($('#authPhone').value);
      if (d.length < 10 || d.slice(0, 2) !== '01') { toast('휴대폰 번호를 정확히 입력해 주세요.', 'err'); $('#authPhone').focus(); return; }
      ui.codeSent = true;
      $('#codeHint').hidden = false;
      toast('테스트 인증번호 123456을 입력해 주세요.');
      $('#authCode').focus();
    },
    'do-auth': doAuth,
    'social': function (t) { openSocialSheet(t.getAttribute('data-p')); },
    'quick-demo': function () { closeSheet(); createDemoAccount(); go('home'); toast('체험 계정으로 시작했어요!', 'ok'); },

    // 매장 등록
    'store-fill-sample': fillStoreSample,
    'pick-cat': function (t) { ui.stCat = t.getAttribute('data-val'); renderStoreScreen(); },
    'pick-biztype': function (t) { ui.stBizType = t.getAttribute('data-val'); $$('#bizTypeRow .chip').forEach(function (b) { b.classList.toggle('on', b === t); }); },
    'store-photo': function () { $('#stPhotoInput').click(); },
    'store-photo-clear': function () { ui.stPhoto = null; $('#stPhotoInput').value = ''; renderStoreScreen(); },
    'store-back': function () { ui.storeAddMode = false; go('settings'); },
    'hero-copy': function () { var st = curStore(); if (st) { $('#cwProduct').value = D.catByName(st.category).sample; } go('copy-writer'); },
    'hero-ad': function () { var st = curStore(); if (st) { $('#adProduct').value = D.catByName(st.category).sample; } go('ad-maker'); },

    // 세그먼트 / 칩
    'seg-pick': function (t) {
      var group = t.getAttribute('data-group'), val = t.getAttribute('data-val');
      ui[group] = val;
      var seg = t.closest('.seg');
      if (seg) $$('button', seg).forEach(function (b) { b.classList.toggle('on', b === t); });
      if (group === 'cpFilter') renderCoupons();
      if (group === 'salesTab') renderSales();
    },

    // 광고 만들기
    'pick-ad-style': function (t) { ui.adStyle = t.getAttribute('data-val'); syncAdPickers(); },
    'pick-ad-kind': function (t) { ui.adKind = t.getAttribute('data-val'); syncAdPickers(); },
    'ad-photo': function () { $('#adPhotoInput').click(); },
    'ad-sample-photo': function () { ui.adPhoto = 'assets/sample-product.jpg'; syncAdPickers(); toast('예시 상품 사진을 넣었어요.'); },
    'ad-photo-clear': function () { ui.adPhoto = null; $('#adPhotoInput').value = ''; syncAdPickers(); },
    'ad-generate': generateAd,
    'ad-save': saveAdToLibrary,
    'ad-download': downloadAdFromDraft,
    'ad-share': shareAd,
    'ad-edit': function () { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(function () { $('#adProduct').focus(); }, 250); toast('입력값을 고친 뒤 다시 [AI 광고 이미지 생성]을 눌러 주세요.'); },
    'ad-lib-edit': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), item = null;
      for (var i = 0; i < d.ads.length; i++) if (d.ads[i].id === id) item = d.ads[i];
      if (!item) return;
      setAdForm(item.form);
      ui.adEditingId = item.id;
      $('#adEditBadge').hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast('보관함 항목을 불러왔어요. 내용을 고치고 다시 생성해 주세요.');
    },
    'ad-lib-dl': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), item = null;
      for (var i = 0; i < d.ads.length; i++) if (d.ads[i].id === id) item = d.ads[i];
      if (!item) return;
      var cv = document.createElement('canvas');
      drawAdToCanvas(cv, item.form).then(function () {
        downloadDataUrl(cv.toDataURL('image/png'), adFileName(item.form));
        toast('PNG 파일을 다운로드했어요.');
      }).catch(function (e) { toast('광고 이미지를 만들지 못했어요: ' + e.message, 'err'); });
    },
    'ad-lib-del': function (t) {
      var id = t.getAttribute('data-id');
      confirmSheet({ title: '보관함에서 삭제할까요?', body: '삭제한 광고는 되돌릴 수 없어요.', okText: '삭제', danger: true }).then(function (ok) {
        if (!ok) return;
        var d = sd();
        d.ads = d.ads.filter(function (a) { return a.id !== id; });
        if (ui.adEditingId === id) { ui.adEditingId = null; $('#adEditBadge').hidden = true; }
        save(); renderAdLib(); toast('삭제했어요.');
      });
    },

    // 홍보글
    'cw-channel': function (t) {
      var v = t.getAttribute('data-val'), i = ui.cwChannels.indexOf(v);
      if (i >= 0) ui.cwChannels.splice(i, 1); else ui.cwChannels.push(v);
      t.classList.toggle('on', ui.cwChannels.indexOf(v) >= 0);
    },
    'cw-generate': generateCopy,
    'cw-copy-all': copyAllResult,
    'cw-save': saveCopyToLibrary,
    'copy-card': function (t) {
      if (!ui.cwResult) return;
      var o = ui.cwResult.outputs[Number(t.getAttribute('data-i'))];
      if (!o) return;
      copyText(o.full).then(function (ok) { toast(ok ? o.channelName + ' 문구를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'lib-copy': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), c = null;
      for (var i = 0; i < d.copies.length; i++) if (d.copies[i].id === id) c = d.copies[i];
      if (!c) return;
      copyText(c.text).then(function (ok) { toast(ok ? '복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'lib-copy-del': function (t) {
      var id = t.getAttribute('data-id'), d = sd();
      d.copies = d.copies.filter(function (c) { return c.id !== id; });
      save(); renderCopyLib(); toast('삭제했어요.');
    },

    // 쇼츠
    'sh-generate': generateShorts,
    'sh-copy': copyShortsScript,

    // SNS
    'sns-track': function (t) {
      var v = t.getAttribute('data-track') === 'B' ? 'B' : 'A';
      ui.snsTrack = v;
      sd().misc.snsTrack = v;
      save(); renderSnsTrack();
    },
    'sns-official-request': function () {
      var st = curStore(); if (!st) return;
      var d = sd();
      var txt = '[사장님 AI 공식 채널] ' + st.name + ' 매장 소개 신청\n· 노출 채널: 공식 유튜브 · 인스타그램 · 틱톡 · 구글 블로그\n· 매장: ' + st.name + (st.address ? ' / ' + st.address : '') + (st.phone ? ' / ' + st.phone : '');
      var req = snsOfficialReq();
      if (req) {
        req.text = txt; req.date = nowStr(); req.status = '공식 채널 신청'; req.kind = 'official'; req.createdAt = new Date().toISOString();
      } else {
        d.snsQueue.unshift({ id: uid('sq'), kind: 'official', status: '공식 채널 신청', text: txt, date: nowStr(), createdAt: new Date().toISOString() });
        if (d.snsQueue.length > 20) d.snsQueue.length = 20;
      }
      save(); renderSns();
      toast('공식 채널 소개를 신청했어요. [운영 서버 연동 전 시뮬레이션]', 'ok');
    },
    'sns-connect': function () {
      var t = D.SNS_TRACK_MAP.B;
      var rows = t.channels.map(function (id) {
        var c = D.SNS_MAP[id]; if (!c) return '';
        return '<div style="display:flex;align-items:flex-start;gap:8px;padding:7px 0;border-top:1px dashed var(--line)"><span class="sns-ico sns-ico-xs" style="background:' + c.color + ';flex:none">' + c.emoji + '</span><span style="flex:1;min-width:0"><b style="font-size:13.5px">' + esc(c.name) + '</b><br><span class="hint">' + esc(c.note) + '</span></span></div>';
      }).join('');
      openSheet({
        title: '내 계정 1회 연결 · 외부 연동 필요',
        body: '<p><b>프리미엄 이상 권장</b> — 본인 계정을 OAuth로 1회 연결하면 연결한 계정으로 직접·예약 업로드해요.</p><div style="margin:10px 0">' + rows + '</div><p class="hint">계정 비밀번호는 저장하지 않으며, 플랫폼 로그인 화면에서 권한만 승인받습니다. 지금은 <b>[외부 연동 필요]</b> 단계예요.</p>',
        foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>'
      });
    },
    'sns-naver-open': function (t) {
      var ch = t.getAttribute('data-ch') || 'blog';
      var text = snsComposeText(ch);
      copyText(text).then(function (ok) {
        var w = null;
        try { w = window.open('https://blog.naver.com/', '_blank'); if (w) { try { w.opener = null; } catch (e) {} } } catch (e) { w = null; }
        if (ok) toast(w ? '홍보글을 복사했어요! 새 탭의 네이버 블로그 글쓰기에 붙여넣고 발행하세요.' : '홍보글을 복사했어요. 새 탭이 차단되면 blog.naver.com 을 열어 붙여넣어 주세요.', 'ok');
        else toast('복사에 실패했어요. [문구 복사] 버튼을 눌러 주세요.', 'err');
      });
    },
    'sns-from-copy': function () {
      var latest = (sd().copies || [])[0];
      if (ui.cwResult && ui.cwResult.outputs[0]) { $('#snsText').value = ui.cwResult.outputs[0].full; toast('방금 만든 홍보글을 불러왔어요.'); return; }
      if (!latest) { toast('먼저 AI 홍보글을 만들거나 보관함에 저장해 주세요.', 'err'); return; }
      $('#snsText').value = latest.text; toast('보관함의 최신 홍보글을 불러왔어요.');
    },
    'sns-copy': function (t) {
      var ch = t.getAttribute('data-ch');
      copyText(snsComposeText(ch)).then(function (ok) { toast(ok ? D.SNS_MAP[ch].name + ' 문구를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'sns-dl': function (t) {
      var st = curStore();
      var d = sd();
      var form = ui.adDraft ? ui.adDraft.form : (d.ads[0] ? d.ads[0].form : null);
      if (!form) { toast('먼저 AI 광고 이미지를 만들거나 보관함에 저장해 주세요.', 'err'); return; }
      var cv = document.createElement('canvas');
      drawAdToCanvas(cv, form).then(function () {
        downloadDataUrl(cv.toDataURL('image/png'), adFileName(form));
        toast(D.SNS_MAP[t.getAttribute('data-ch')].name + '용 이미지를 저장했어요.');
      }).catch(function () { toast('이미지를 만들지 못했어요.', 'err'); });
    },
    'sns-api-sched': function (t) {
      var c = D.SNS_MAP[t.getAttribute('data-ch')];
      openSheet({ title: c.name + ' 예약 게시 · 외부 연동 필요', body: '<p><b>' + esc(c.name) + '</b> 예약 게시는 플랫폼 API 연동 후 자동으로 전송됩니다. (' + esc(c.note) + ')</p><p>지금은 문구 복사·이미지 저장·예약 대기열 등록까지 사용할 수 있어요.</p>', foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>' });
    },
    'sns-schedule': function () {
      var text = $('#snsText').value.trim(), date = $('#snsDate').value;
      if (!text) { toast('올릴 내용을 입력해 주세요.', 'err'); $('#snsText').focus(); return; }
      if (!date) { toast('예약 일시를 선택해 주세요.', 'err'); $('#snsDate').focus(); return; }
      sd().snsQueue.unshift({ id: uid('sq'), text: text, date: date, createdAt: new Date().toISOString() });
      if (sd().snsQueue.length > 20) sd().snsQueue.length = 20;
      save(); renderSnsQueue();
      toast('예약 대기열에 저장했어요. (외부 연동 후 자동 전송)', 'ok');
    },
    'sns-queue-del': function (t) {
      var id = t.getAttribute('data-id'), d = sd();
      d.snsQueue = d.snsQueue.filter(function (s) { return s.id !== id; });
      save(); renderSnsQueue(); toast('삭제했어요.');
    },

    // 앱 설치 QR · 스캔
    'qr-open': function (t) { ui.sqrFocus = t.getAttribute('data-focus') || ''; go('store-qr'); },
    'sqr-copy-url': function () {
      var url = qrInstallUrl();
      if (!url) { toast('먼저 설치 주소를 입력해 주세요.', 'err'); var el = $('#sqrCustomUrl'); if (el) el.focus(); return; }
      copyText(url).then(function (ok) { toast(ok ? '설치 주소를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'sqr-share-url': function () {
      var url = qrInstallUrl();
      if (!url) { toast('먼저 설치 주소를 입력해 주세요.', 'err'); return; }
      var st = curStore() || {};
      var text = qrMsgText();
      if (navigator.share) {
        navigator.share({ title: (st.name || '사장님 AI') + ' 앱 설치', text: text, url: url }).catch(function () {});
      } else {
        copyText(text + '\n' + url).then(function (ok) { toast(ok ? '공유 문구와 설치 주소를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
      }
    },
    'sqr-download': function () {
      var cv = $('#sqrPoster'); var st = curStore(); if (!cv || !st) return;
      if (!qrInstallUrl()) { toast('먼저 설치 주소를 입력해 주세요.', 'err'); return; }
      drawStoreQrPoster();
      try { downloadDataUrl(cv.toDataURL('image/png'), '앱설치QR_' + safeFile(st.name) + '.png'); toast('인쇄용 QR 포스터 PNG를 저장했어요.', 'ok'); }
      catch (e) { toast('포스터를 저장하지 못했어요.', 'err'); }
    },
    'sqr-scan-start': function () { startQrScan(); },
    'sqr-scan-stop': function () { stopQrScan(); qrScanHint('스캔을 멈췄어요. 다시 스캔하거나 [QR 사진 파일로 확인] / 쿠폰 번호 직접 입력을 이용하세요.'); },
    'sqr-photo': function () { var el = $('#sqrPhotoInput'); if (el) { el.value = ''; el.click(); } },
    'sqr-manual': function () {
      var el = $('#sqrManual'); var val = el ? el.value.trim() : '';
      if (!val) { toast('쿠폰 번호를 입력해 주세요.', 'err'); if (el) el.focus(); return; }
      var v = val;
      if (!/^BOSS-AI-COUPON:/i.test(v) && !/^https?:\/\//i.test(v) && /^BA-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(v)) v = 'BOSS-AI-COUPON:' + v.toUpperCase();
      if (el) el.value = '';
      handleQrValue(v);
    },
    'sqr-coupon-use': function (t) {
      useCoupon(t.getAttribute('data-id'));
      renderQrResult();
    },
    'sqr-link-open': function () {
      var sc = ui.sqrScan;
      if (!sc || sc.type !== 'link') return;
      var w = null;
      try { w = window.open(sc.url, '_blank'); if (w) { try { w.opener = null; } catch (e) {} } } catch (e) { w = null; }
      toast(w ? '새 탭에서 열었어요. 안전한 주소인지 확인하세요.' : '새 탭이 차단됐어요. [복사]를 눌러 브라우저 주소창에 붙여넣어 주세요.', w ? 'ok' : 'err');
    },
    'sqr-link-copy': function () {
      var sc = ui.sqrScan; if (!sc || sc.type !== 'link') return;
      copyText(sc.url).then(function (ok) { toast(ok ? '링크를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'sqr-raw-copy': function () {
      var sc = ui.sqrScan; if (!sc) return;
      copyText(sc.raw || '').then(function (ok) { toast(ok ? 'QR 값을 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },

    // 문자
    'sms-generate': generateSms,
    'sms-copy': function () {
      if (!ui.smsMsg) { toast('먼저 문자 문구를 만들어 주세요.', 'err'); return; }
      copyText(ui.smsMsg).then(function (ok) { toast(ok ? '문자 문구를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'sms-send': function () {
      var consent = (sd().customers || []).filter(function (c) { return c.consent; }).length;
      openSheet({ title: '실제 문자 발송 · 외부 연동 필요', body: '<p>실제 문자 발송은 문자 발송 대행사 API(알리고·솔라피 등) 연동 후 사용할 수 있어요.</p><p>지금은 문구 준비·복사까지 가능합니다.<br>발송 예정 인원: <b>수신동의 고객 ' + consent + '명</b></p>', foot: '<button type="button" class="btn btn-primary" data-act="close-sheet">확인</button>' });
    },

    // 쿠폰
    'pick-cp-type': function (t) {
      ui.cpType = t.getAttribute('data-val');
      buildCouponTypes();
      applyCouponTypeDefaults(D.COUPON_TYPE_MAP[ui.cpType] || D.COUPON_TYPES[0]);
    },
    'coupon-create': createCoupon,
    'coupon-use': function (t) { useCoupon(t.getAttribute('data-id')); },
    'coupon-copy': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), cp = null;
      for (var i = 0; i < d.coupons.length; i++) if (d.coupons[i].id === id) cp = d.coupons[i];
      if (!cp) return;
      copyText(couponShareText(cp)).then(function (ok) { toast(ok ? '고객 공유용 문구를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'coupon-del': function (t) {
      var id = t.getAttribute('data-id');
      confirmSheet({ title: '쿠폰을 삭제할까요?', body: '삭제한 쿠폰은 고객이 더 이상 사용할 수 없어요.', okText: '삭제', danger: true }).then(function (ok) {
        if (!ok) return;
        var d = sd(); d.coupons = d.coupons.filter(function (c) { return c.id !== id; });
        save(); renderCoupons(); toast('삭제했어요.');
      });
    },

    // 고객
    'cust-add-open': function () { openCustomerSheet(null); },
    'cust-edit-open': function (t) { openCustomerSheet(t.getAttribute('data-id')); },
    'cust-save': saveCustomer,
    'cust-del': function (t) {
      var id = t.getAttribute('data-id');
      confirmSheet({ title: '고객을 삭제할까요?', body: '고객 정보와 메모가 삭제됩니다.', okText: '삭제', danger: true }).then(function (ok) {
        if (!ok) return;
        var d = sd(); d.customers = d.customers.filter(function (c) { return c.id !== id; });
        save(); renderCustomers(); toast('삭제했어요.');
      });
    },
    'cust-consent': function (t) {
      var id = t.getAttribute('data-id'), d = sd();
      for (var i = 0; i < d.customers.length; i++) if (d.customers[i].id === id) d.customers[i].consent = !d.customers[i].consent;
      save(); renderCustomers();
    },
    'revisit-copy': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), c = null;
      for (var i = 0; i < d.customers.length; i++) if (d.customers[i].id === id) c = d.customers[i];
      if (!c) return;
      var msg = D.revisitSuggestion(c, curStore().name);
      copyText(msg).then(function (ok) { toast(ok ? c.name + '님께 보낼 재방문 문구를 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },

    // 매장 관리
    'pick-sm-biztype': function (t) { ui.smBizType = t.getAttribute('data-val'); $$('#smBizTypeRow .chip').forEach(function (b) { b.classList.toggle('on', b === t); }); },
    'sm-photo': function () { $('#smPhotoInput').click(); },
    'sm-photo-clear': function () { ui.smPhoto = null; $('#smPhotoInput').value = ''; renderSmPhoto(); },
    'prod-add': addProduct,
    'prod-del': function (t) {
      var id = t.getAttribute('data-id'), st = curStore(); if (!st) return;
      st.products = (st.products || []).filter(function (p) { return p.id !== id; });
      save(); renderProdList(); toast('상품을 삭제했어요.');
    },

    // 예약
    'res-toggle': function () {
      var st = curStore(); if (!st) return;
      st.reservation = st.reservation || { enabled: false };
      st.reservation.enabled = !st.reservation.enabled;
      save(); renderReservations();
      toast(st.reservation.enabled ? '예약 받기를 켰어요.' : '예약 받기를 껐어요.', 'ok');
    },
    'res-add': function () {
      var st = curStore(); if (!st) return;
      if (!resEnabled()) { toast('먼저 예약 받기를 켜 주세요.', 'err'); return; }
      var name = $('#resName').value.trim(), date = $('#resDate').value, time = $('#resTime').value;
      if (!name) { toast('고객명을 입력해 주세요.', 'err'); $('#resName').focus(); return; }
      if (!date) { toast('예약 날짜를 선택해 주세요.', 'err'); $('#resDate').focus(); return; }
      if (!time) { toast('예약 시간을 선택해 주세요.', 'err'); $('#resTime').focus(); return; }
      sd().reservations.push({ id: uid('rs'), name: name, phone: fmtPhone($('#resPhone').value), date: date, time: time, memo: $('#resMemo').value.trim(), status: 'pending', createdAt: new Date().toISOString() });
      save();
      ui.calSelDate = date; ui.calMonth = date.slice(0, 7);
      $('#resName').value = ''; $('#resPhone').value = ''; $('#resMemo').value = '';
      renderReservations();
      toast('예약을 접수했어요. 승인 또는 거절을 눌러 주세요.', 'ok');
    },
    'res-approve': function (t) { setResStatus(t.getAttribute('data-id'), 'approved', '예약을 승인했어요.'); },
    'res-reject': function (t) { setResStatus(t.getAttribute('data-id'), 'rejected', '예약을 거절 처리했어요.'); },
    'res-del': function (t) {
      var id = t.getAttribute('data-id'), d = sd();
      d.reservations = d.reservations.filter(function (r) { return r.id !== id; });
      save(); renderReservations(); toast('기록을 삭제했어요.');
    },
    'cal-prev': function () { shiftCal(-1); },
    'cal-next': function () { shiftCal(1); },
    'cal-day': function (t) { ui.calSelDate = t.getAttribute('data-date'); renderCalendar(); renderResList(); },

    // 매출
    'sale-add': addSale,
    'sale-del': function (t) {
      var id = t.getAttribute('data-id'), d = sd();
      d.sales = d.sales.filter(function (s) { return s.id !== id; });
      save(); renderSales(); toast('매출 기록을 삭제했어요.');
    },

    // 우리동네
    'local-request': function () {
      sd().misc.localRequested = nowStr();
      save(); renderLocalPromo();
      toast('연동 알림 신청을 저장했어요.', 'ok');
    },

    // AI 상담
    'calc-run': runCalc,
    'consult-preset': function (t) {
      var p = D.CONSULT_PRESETS[Number(t.getAttribute('data-i'))];
      if (!p) return;
      $('#consultInput').value = p.q;
      askConsult(p.q);
    },
    'consult-ask': function () { askConsult($('#consultInput').value); },

    // 요금제
    'plan-select': function (t) { selectPlan(t.getAttribute('data-id')); },

    // 설정
    'logout': function () {
      confirmSheet({ title: '로그아웃할까요?', body: '언제든지 같은 번호로 다시 로그인할 수 있어요.', okText: '로그아웃' }).then(function (ok) { if (ok) doLogout(); });
    },
    'logout-now': function () { closeSheet(); doLogout(); },
    'withdraw': doWithdraw,
    'store-add': function () {
      ui.storeAddMode = true; ui.stPhoto = null; ui.stCat = null; ui.stBizType = 'individual';
      $('#stPhotoInput').value = '';
      ['stBizNo', 'stName', 'stAddress', 'stPhone', 'stHomepage'].forEach(function (id) { if ($('#' + id)) $('#' + id).value = ''; });
      var u = curUser();
      $('#stOwner').value = u && u.name ? u.name : '';
      $('#stAgree1').checked = false; $('#stAgree2').checked = false;
      go('store');
    },
    'store-switch': function (t) {
      var id = t.getAttribute('data-id');
      if (!state.stores.some(function (s) { return s.id === id; })) return;
      state.currentStoreId = id; save();
      go('home');
      var st = curStore();
      toast((st ? st.name : '') + ' 매장으로 전환했어요.', 'ok');
    },

    // PC 사이드바 · 전체메뉴 · 최근 제작물 · 고객지원
    'side-nav': function (t) { closeSheet(); go(t.getAttribute('data-route')); },
    'hero-banner-go': function () { go('ad-maker'); },
    'recent-open': function (t) { openRecentDetail(t.getAttribute('data-type'), t.getAttribute('data-id')); },
    'recent-all': openRecentAll,
    'recent-edit-ad': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), item = null;
      closeSheet();
      for (var i = 0; i < d.ads.length; i++) if (d.ads[i].id === id) item = d.ads[i];
      if (!item) return;
      setAdForm(item.form);
      ui.adEditingId = item.id;
      go('ad-maker');
      toast('보관함 항목을 불러왔어요. 내용을 고치고 다시 생성해 주세요.');
    },
    'recent-copy-text': function (t) {
      var id = t.getAttribute('data-id'), d = sd(), c = null;
      for (var i = 0; i < d.copies.length; i++) if (d.copies[i].id === id) c = d.copies[i];
      if (!c) return;
      copyText(c.text).then(function (ok) { toast(ok ? '홍보글을 복사했어요.' : '복사에 실패했어요.', ok ? 'ok' : 'err'); });
    },
    'open-support': openSupportSheet,

    // 5단계 회원가입
    'su-prev': signupPrev,
    'su-next': signupNext,
    'su-send-code': function () {
      captureSignupStep();
      var d = digits(ui.su.phone);
      if (d.length < 10 || d.slice(0, 2) !== '01') { toast('휴대폰 번호를 정확히 입력해 주세요.', 'err'); return; }
      ui.su.codeSent = true; renderSignup();
      toast('테스트 인증번호 123456을 입력해 주세요.');
    },
    'su-biztype': function (t) { captureSignupStep(); ui.su.bizType = t.getAttribute('data-val'); renderSignup(); },
    'su-sample': function () {
      captureSignupStep();
      var s = ui.su;
      s.bizNo = '123-45-67890';
      s.storeName = s.storeName || '오리온 분식';
      s.ownerName = s.ownerName || s.name || '김찬호';
      s.address = s.address || '경기 안산시 단원구 중앙대로 123';
      s.storePhone = s.storePhone || '031-123-4567';
      s.catId = s.catId || 'food';
      renderSignup();
      toast('예시 값을 채웠어요. 필요하면 고쳐서 진행하세요.');
    },
    'su-cat': function (t) { captureSignupStep(); ui.su.catId = t.getAttribute('data-val'); renderSignup(); },
    'su-photo': function () { var el = $('#suPhotoInput'); if (el) el.click(); },
    'su-photo-clear': function () { captureSignupStep(); ui.su.photo = null; renderSignup(); },
    'su-finish': finishSignup
  };
  function setResStatus(id, status, msg) {
    var d = sd();
    for (var i = 0; i < d.reservations.length; i++) if (d.reservations[i].id === id) d.reservations[i].status = status;
    save(); renderReservations(); toast(msg, 'ok');
  }
  function shiftCal(delta) {
    var mk = ui.calMonth || monthKey();
    var y = Number(mk.slice(0, 4)), m = Number(mk.slice(5, 7)) + delta;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    ui.calMonth = y + '-' + pad2(m);
    renderCalendar();
  }

  // 화면별 렌더러 등록
  SCREEN_RENDER.auth = renderAuth;
  SCREEN_RENDER.signup = renderSignup;
  SCREEN_RENDER.store = renderStoreScreen;
  SCREEN_RENDER.home = renderHome;
  SCREEN_RENDER.menu = renderMenu;
  SCREEN_RENDER.create = renderCreate;
  SCREEN_RENDER['ad-maker'] = renderAdMaker;
  SCREEN_RENDER['copy-writer'] = renderCopyWriter;
  SCREEN_RENDER.shorts = function () { var st = curStore(); if (st && !$('#shProduct').value) { $('#shProduct').placeholder = '예: ' + D.catByName(st.category).sample; } };
  SCREEN_RENDER.sns = renderSns;
  SCREEN_RENDER.sms = function () { var st = curStore(); if (st && !$('#smsContent').value) $('#smsContent').placeholder = '예: 이번 주말까지 ' + D.catByName(st.category).sample + ' 할인!'; };
  SCREEN_RENDER.coupons = renderCoupons;
  SCREEN_RENDER.customers = renderCustomers;
  SCREEN_RENDER['store-manage'] = renderStoreManage;
  SCREEN_RENDER['store-qr'] = renderStoreQr;
  SCREEN_RENDER.reservations = renderReservations;
  SCREEN_RENDER.sales = renderSales;
  SCREEN_RENDER['local-promo'] = renderLocalPromo;
  SCREEN_RENDER['ai-consult'] = renderConsult;
  SCREEN_RENDER.pricing = renderPricing;
  SCREEN_RENDER.settings = renderSettings;

  // ==========================================================================
  // 전역 이벤트
  // ==========================================================================
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (ACTIONS[act]) {
      try { ACTIONS[act](t, e); } catch (err) { console.error(err); }
    }
  });
  document.addEventListener('input', function (e) {
    var id = e.target && e.target.id;
    if (!id) return;
    if (id === 'authPhone' || id === 'resPhone' || id === 'suPhone') e.target.value = fmtPhone(e.target.value);
    if (id === 'stBizNo' || id === 'smBizNo' || id === 'suBizNo') e.target.value = fmtBizNo(e.target.value);
    if (id === 'sqrMsg') { qrCfg().msg = e.target.value; refreshQrPreview(); }
    if (id === 'sqrCustomUrl') { qrCfg().customUrl = e.target.value; refreshQrPreview(); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target; if (!el || !el.id) return;
    if (el.id === 'stPhotoInput') {
      var f = el.files && el.files[0]; if (!f) return;
      compressImageFile(f, 720, 0.82).then(function (du) { ui.stPhoto = du; renderStoreScreen(); toast('사진을 압축해 저장할 준비를 했어요.'); })
        .catch(function (err) { toast(err.message || '사진을 불러올 수 없어요.', 'err'); });
    } else if (el.id === 'adPhotoInput') {
      var f2 = el.files && el.files[0]; if (!f2) return;
      compressImageFile(f2, 960, 0.85).then(function (du) { ui.adPhoto = du; syncAdPickers(); toast('상품 사진을 준비했어요.'); })
        .catch(function (err) { toast(err.message || '사진을 불러올 수 없어요.', 'err'); });
    } else if (el.id === 'smPhotoInput') {
      var f3 = el.files && el.files[0]; if (!f3) return;
      compressImageFile(f3, 720, 0.82).then(function (du) { ui.smPhoto = du; renderSmPhoto(); toast('사진을 압축해 저장할 준비를 했어요.'); })
        .catch(function (err) { toast(err.message || '사진을 불러올 수 없어요.', 'err'); });
    } else if (el.id === 'cwCategory') {
      toggleMedicalBanner();
    } else if (el.id === 'sqrTarget') {
      qrCfg().target = el.value;
      save(); refreshQrPreview();
    } else if (el.id === 'sqrMsg' || el.id === 'sqrCustomUrl') {
      save(); refreshQrPreview();
    } else if (el.id === 'sqrPhotoInput') {
      var fq = el.files && el.files[0];
      if (fq) handleQrPhoto(fq);
      el.value = '';
    } else if (el.id === 'suPhotoInput') {
      var f4 = el.files && el.files[0]; if (!f4) return;
      captureSignupStep();
      compressImageFile(f4, 720, 0.82).then(function (du) { ui.su.photo = du; renderSignup(); toast('사진을 압축해 저장할 준비를 했어요.'); })
        .catch(function (err) { toast(err.message || '사진을 불러올 수 없어요.', 'err'); });
    } else if (el.id === 'suAll') {
      var sv = el.checked; ui.su.agree1 = sv; ui.su.agree2 = sv;
      var a1 = $('#suAgree1'), a2 = $('#suAgree2');
      if (a1) a1.checked = sv;
      if (a2) a2.checked = sv;
    } else if (el.id === 'suAgree1' || el.id === 'suAgree2') {
      ui.su.agree1 = !!($('#suAgree1') && $('#suAgree1').checked);
      ui.su.agree2 = !!($('#suAgree2') && $('#suAgree2').checked);
      var allEl = $('#suAll'); if (allEl) allEl.checked = !!(ui.su.agree1 && ui.su.agree2);
    } else if (el.id === 'adProduct' || el.id === 'adReg' || el.id === 'adSale' || el.id === 'adPeriod' || el.id === 'adDesc') {
      /* noop */
    }
  });
  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'storeForm') { e.preventDefault(); submitStoreForm(); }
    else if (e.target && e.target.id === 'smForm') { e.preventDefault(); saveStoreBasic(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('#overlay').classList.contains('show')) closeSheet();
  });
  (function () {
    var ov = $('#overlay');
    if (ov) ov.addEventListener('mousedown', function (e) { if (e.target === ov) closeSheet(); });
  })();

  // 다른 탭(관리자 페이지 등)에서 localStorage 변경 시 반영
  window.addEventListener('storage', function (e) {
    if (e.key !== LS_KEY) return;
    state = loadState();
    if (['pricing', 'home', 'settings', 'create'].indexOf(currentRoute) >= 0) {
      renderRoute();
    }
  });

  // ==========================================================================
  // 초기화
  // ==========================================================================
  function init() {
    state = loadState();
    initSplash();
    if (!location.hash) {
      var r0 = resolveRoute();
      try { history.replaceState(null, '', '#' + r0); } catch (e) {}
    }
    renderRoute();
    window.BOSS_AI = { go: go, getState: function () { return state; }, renderRoute: renderRoute };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();

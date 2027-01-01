/* ==========================================================================
   사장님 AI (BOSS AI) — 공용 데이터 & 문구 생성 엔진
   · 업종 20 · 요금제 4 · 광고 스타일/종류 · 홍보글 채널 12 · 쿠폰 10 · 고객등급 5 · SNS 8
   · 외부 서버 없이 브라우저에서 동작하는 내장 문구 엔진(템플릿 기반)
   ========================================================================== */
(function (global) {
  'use strict';

  var APP = {
    name: '사장님 AI',
    en: 'BOSS AI',
    slogan: '홍보는 AI에게, 사장님은 매출에 집중하세요!',
    company: '주식회사 오리온웍스',
    version: '1.0.0',
    siteUrl: 'https://chanho0223-cmyk.github.io/boss-ai/'
  };

  // ---------- 업종 20 (설계서 6번) ----------
  var CATEGORIES = [
    { id: 'food', name: '식당·맛집', emoji: '🍚', tint: '#FFF1E6', color: '#C2500F',
      tips: ['점심 특선 메뉴를 오늘의 사진과 함께 올려 보세요. 오늘만 쓰는 할인 쿠폰을 함께 내면 재방문이 늘어요.',
             '대표 메뉴 하나를 골라 “오늘의 한 접시” 광고를 만들어 보세요. 가격과 재료를 정확하게 적는 게 포인트예요.'],
      sample: '오늘의 점심 특선', key: '점심' },
    { id: 'cafe', name: '카페·디저트', emoji: '☕', tint: '#F4EFE6', color: '#7A5A3A',
      tips: ['신메뉴 음료와 디저트를 세트로 묶어 “세트 할인” 광고를 만들어 보세요.',
             '오후 2~4시 한산한 시간대에만 쓰는 시간대 쿠폰을 발행해 보세요.'],
      sample: '시즌 신메뉴 아메리카노', key: '카페' },
    { id: 'mart', name: '마트·슈퍼', emoji: '🛒', tint: '#EAF7EE', color: '#1B7A45',
      tips: ['이번 주 특가 상품 3가지를 골라 전단지형 광고로 정리해 보세요.',
             '단골 고객에게만 알려 주는 “오늘의 특가” 문자 문구를 만들어 보세요.'],
      sample: '이번 주 특가 상품', key: '마트' },
    { id: 'meat', name: '정육점', emoji: '🥩', tint: '#FDECEC', color: '#B3261E',
      tips: ['오늘 들어온 부위와 원산지를 정확히 적은 광고를 만들어 보세요. 신선함이 가장 큰 무기예요.',
             '명절·주말을 앞두고 예약 구매 쿠폰을 발행해 보세요.'],
      sample: '오늘 들어온 국내산 등심', key: '정육' },
    { id: 'seafood', name: '수산물·농산물', emoji: '🐟', tint: '#E6F4FA', color: '#0B6E99',
      tips: ['제철 상품의 산지와 수확·입고 시기를 강조하면 신뢰가 올라가요.',
             '“오늘 들어온 제철 상품” 광고 이미지를 만들어 보세요.'],
      sample: '오늘 들어온 제철 수산물', key: '제철' },
    { id: 'banchan', name: '반찬·식품', emoji: '🥗', tint: '#F0F7E6', color: '#4E7A1A',
      tips: ['오늘 만든 반찬을 “집밥 한 상” 사진과 함께 소개해 보세요.',
             '첫 주문 고객에게 주는 웰컴 쿠폰을 발행해 보세요.'],
      sample: '오늘 만든 집반찬 세트', key: '반찬' },
    { id: 'delivery', name: '배달·포장', emoji: '🛵', tint: '#FFF3DF', color: '#B8610B',
      tips: ['배달 앱 수수료를 줄이는 자체 주문 전화와 포장 할인을 홍보해 보세요.',
             '점심 시간대 “빠른 포장” 문구를 만들어 SNS에 올려 보세요.'],
      sample: '포장 주문 특가', key: '포장' },
    { id: 'beauty', name: '미용실·뷰티', emoji: '💇', tint: '#FDECF4', color: '#B23A72',
      tips: ['시술 전후 사진과 예약 전화를 함께 올리는 홍보글이 효과적이에요.',
             '첫 방문 고객 전용 쿠폰과 재방문 쿠폰을 나눠 발행해 보세요.'],
      sample: '시술 예약 이벤트', key: '미용실' },
    { id: 'hospital', name: '병원·의원', emoji: '🏥', tint: '#EAF4FF', color: '#1659B8',
      tips: ['진료 시간·휴진 안내·예방접종 일정처럼 꼭 필요한 정보를 정확하게 안내하세요. 의료광고 법규에 주의하세요.',
             '비급여·검진 안내는 가격과 항목을 정확히 적어 안내해 보세요.'],
      sample: '진료 시간 및 예방접종 안내', key: '진료' },
    { id: 'edu', name: '학원·교육', emoji: '📚', tint: '#EEF0FF', color: '#3F3EB8',
      tips: ['신학기·방학 특강 모집 일정과 정원을 명확히 안내해 보세요.',
             '학부모가 궁금해하는 시간표와 수강료를 정리한 홍보글을 만들어 보세요.'],
      sample: '신학기 특강 모집', key: '학원' },
    { id: 'fashion', name: '의류·잡화', emoji: '👗', tint: '#FDEEF6', color: '#A3357F',
      tips: ['신상품 입고 소식과 착용 사진을 함께 올려 보세요.',
             '시즌 오프·신상 입고 쿠폰을 발행해 보세요.'],
      sample: '신상품 입고', key: '신상품' },
    { id: 'auto', name: '자동차·정비', emoji: '🚗', tint: '#EDF2F8', color: '#274B7A',
      tips: ['정비 전후 사진과 무료 점검 이벤트를 홍보해 보세요.',
             '간단한 소모품 교체 가격을 투명하게 안내해 보세요.'],
      sample: '무료 점검 이벤트', key: '정비' },
    { id: 'estate', name: '부동산', emoji: '🏠', tint: '#EAF6F2', color: '#116B58',
      tips: ['최근 매물의 위치·면적·가격을 정확히 정리한 홍보글을 만들어 보세요.',
             '지역 키워드 중심 홍보글로 검색 노출을 노려 보세요.'],
      sample: '추천 매물 안내', key: '매물' },
    { id: 'stay', name: '숙박·여행', emoji: '🏨', tint: '#E9F3FB', color: '#14629C',
      tips: ['주말 빈 객실과 조식·주차 정보를 강조한 객실 특가를 올려 보세요.',
             '비수기 평일 할인 쿠폰을 발행해 보세요.'],
      sample: '주말 객실 특가', key: '객실' },
    { id: 'clean', name: '청소·생활서비스', emoji: '🧹', tint: '#E7F7F7', color: '#0C7878',
      tips: ['작업 전후 사진과 요금 기준을 투명하게 안내해 보세요.',
             '첫 이용 고객 후기 이벤트를 쿠폰과 함께 올려 보세요.'],
      sample: '입주 청소 이벤트', key: '청소' },
    { id: 'interior', name: '인테리어·설비', emoji: '🔧', tint: '#F1F0FF', color: '#4C43A8',
      tips: ['시공 사례 사진과 상담 가능 시간을 함께 홍보해 보세요.',
             '무료 견적 상담 쿠폰을 발행해 보세요.'],
      sample: '무료 견적 상담', key: '견적' },
    { id: 'sports', name: '스포츠·레저', emoji: '⚽', tint: '#EAF7EC', color: '#1A7A42',
      tips: ['주말 이용권·체험 프로그램 일정을 안내해 보세요.',
             '평일 이용 할인 쿠폰으로 한산한 시간대를 채워 보세요.'],
      sample: '주말 체험 이용권', key: '이용권' },
    { id: 'online', name: '온라인 쇼핑몰', emoji: '🛍️', tint: '#FFF0E8', color: '#BE4B12',
      tips: ['대표 상품의 배송·환불 안내와 상세 사진을 정리해 올려 보세요.',
             '인스타그램·블로그용 홍보글을 채널별로 나눠 만들어 보세요.'],
      sample: '이번 주 인기 상품', key: '인기상품' },
    { id: 'manufacture', name: '제조·도소매', emoji: '🏭', tint: '#EEF2F8', color: '#33506E',
      tips: ['납품 가능 수량과 거래 조건을 간단히 정리한 제품 소개를 만들어 보세요.',
             '새 거래처를 위한 회사 소개 홍보글을 만들어 보세요.'],
      sample: '주요 제품 소개', key: '납품' },
    { id: 'etc', name: '기타 업종', emoji: '✨', tint: '#F0F2FB', color: '#4A5BB8',
      tips: ['이번 주 대표 상품 하나를 골라 사진과 함께 짧게 소개해 보세요.',
             '단골 고객에게 보낼 감사 문구를 만들어 보세요.'],
      sample: '이번 주 대표 상품', key: '대표상품' }
  ];
  var CATEGORY_MAP = {};
  CATEGORIES.forEach(function (c) { CATEGORY_MAP[c.id] = c; });
  function catByName(name) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].name === name) return CATEGORIES[i];
    return CATEGORIES[CATEGORIES.length - 1];
  }

  // ---------- 요금제 4 (설계서 20~23번) ----------
  function defaultPlans() {
    return [
      { id: 'free', name: '무료', price: 0, tag: '가볍게 체험해 보세요', limits: { copy: 5, image: 3, shorts: 0, sms: 0 }, accent: '#64748B' },
      { id: 'basic', name: '베이직', price: 9900, tag: '매장 홍보를 본격적으로', limits: { copy: 30, image: 15, shorts: 2, sms: 50 }, accent: '#E51D36' },
      { id: 'premium', name: '프리미엄', price: 29900, tag: '가장 많이 선택하는 요금제', limits: { copy: 100, image: 60, shorts: 10, sms: 300 }, accent: '#C8102E', recommended: true },
      { id: 'business', name: '비즈니스', price: 49900, tag: '매출이 커진 매장·다점포', limits: { copy: 300, image: 200, shorts: 40, sms: 1000 }, accent: '#0D9488' }
    ];
  }
  var LIMIT_LABELS = { copy: 'AI 홍보글', image: 'AI 광고 이미지', shorts: 'AI 쇼츠', sms: '홍보 문자' };
  var LIMIT_UNITS = { copy: '회', image: '회', shorts: '편', sms: '건' };

  // ---------- 광고 이미지 스타일 4 · 종류 9 ----------
  var AD_STYLES = [
    { id: 'blue', name: '밝은 블루 특가', desc: '시원한 블루 · 눈에 띄는 특가' },
    { id: 'clean', name: '깔끔 화이트', desc: '흰 바탕 · 신뢰감 있는 정리' },
    { id: 'premium', name: '프리미엄 블랙', desc: '블랙+골드 · 고급스러운 매장' },
    { id: 'warm', name: '따뜻한 감성', desc: '크림 톤 · 정겨운 동네 가게' }
  ];
  var AD_STYLE_MAP = {};
  AD_STYLES.forEach(function (s) { AD_STYLE_MAP[s.id] = s; });

  var AD_KINDS = [
    { id: 'product', name: '상품 홍보', pill: '상품 홍보' },
    { id: 'sale', name: '할인 행사', pill: '할인 행사' },
    { id: 'new', name: '신상품', pill: 'NEW 신상품' },
    { id: 'open', name: '오픈', pill: 'OPEN 오픈 기념' },
    { id: 'group', name: '공동구매', pill: '공동구매' },
    { id: 'holiday', name: '명절', pill: '명절 특선' },
    { id: 'menu', name: '메뉴판', pill: '메뉴판' },
    { id: 'flyer', name: '전단지', pill: '전단지' },
    { id: 'banner', name: '배너', pill: '배너' }
  ];
  var AD_KIND_MAP = {};
  AD_KINDS.forEach(function (k) { AD_KIND_MAP[k.id] = k; });

  // ---------- 홍보글 채널 12 ----------
  var COPY_CHANNELS = [
    { id: 'blog', name: '네이버 블로그', emoji: '📝', hint: '제목 + 본문 + 키워드' },
    { id: 'cafe', name: '네이버 카페', emoji: '💬', hint: '동네 카페 소식글' },
    { id: 'insta', name: '인스타그램', emoji: '📷', hint: '짧은 문구 + 해시태그' },
    { id: 'facebook', name: '페이스북', emoji: '👍', hint: '정보 + 문의 안내' },
    { id: 'kakao', name: '카카오톡', emoji: '💛', hint: '채널·단체방 공지' },
    { id: 'sms', name: '문자', emoji: '✉️', hint: '광고 표시 + 수신거부 포함' },
    { id: 'youtube', name: '유튜브', emoji: '▶️', hint: '영상 제목 + 설명란' },
    { id: 'tiktok', name: '틱톡', emoji: '🎵', hint: '3초 훅 + 자막 + 해시태그' },
    { id: 'shop', name: '쇼핑몰', emoji: '🛒', hint: '상품 상세 상단 문구' },
    { id: 'store', name: '매장소개', emoji: '🏪', hint: '매장 기본 소개글' },
    { id: 'keyword', name: '키워드', emoji: '🔍', hint: '검색 노출 키워드' },
    { id: 'hashtag', name: '해시태그', emoji: '#️⃣', hint: '해시태그 모음' }
  ];
  var COPY_CHANNEL_MAP = {};
  COPY_CHANNELS.forEach(function (c) { COPY_CHANNEL_MAP[c.id] = c; });

  var COPY_LENGTHS = [
    { id: 'short', name: '짧게' },
    { id: 'normal', name: '보통' },
    { id: 'long', name: '자세하게' }
  ];
  var COPY_STYLES = [
    { id: 'friendly', name: '친근한' },
    { id: 'pro', name: '전문적' },
    { id: 'luxury', name: '고급' },
    { id: 'sale', name: '할인행사' }
  ];

  // ---------- 쿠폰 10종 ----------
  var COUPON_TYPES = [
    { id: 'amount', name: '정액 할인', emoji: '💵', tint: '#EAF1FF', color: '#0B4FD1', hint: '예: 3,000원 할인', nameTpl: '3,000원 할인 쿠폰', benefitPh: '예: 3,000원 할인' },
    { id: 'percent', name: '정률 할인', emoji: '％', tint: '#E7F7F0', color: '#0E8A5F', hint: '예: 10% 할인', nameTpl: '10% 할인 쿠폰', benefitPh: '예: 10% 할인 (최대 5,000원)' },
    { id: 'first', name: '첫 방문', emoji: '👋', tint: '#FFF1E5', color: '#C2500F', hint: '첫 방문 고객 환영', nameTpl: '첫 방문 웰컴 쿠폰', benefitPh: '예: 첫 방문 2,000원 할인' },
    { id: 'revisit', name: '재방문', emoji: '🔄', tint: '#EEF0FF', color: '#4C43A8', hint: '다시 오시면 혜택', nameTpl: '재방문 감사 쿠폰', benefitPh: '예: 재방문 시 음료 1잔 무료' },
    { id: 'birthday', name: '생일', emoji: '🎂', tint: '#FDECF3', color: '#B23A72', hint: '생일 축하 쿠폰', nameTpl: '생일 축하 쿠폰', benefitPh: '예: 생일 달 5,000원 할인' },
    { id: 'free', name: '무료 증정', emoji: '🎁', tint: '#E9F3FB', color: '#14629C', hint: '서비스·사은품 증정', nameTpl: '무료 증정 쿠폰', benefitPh: '예: 아메리카노 1잔 무료' },
    { id: 'group', name: '공동구매', emoji: '🤝', tint: '#E7F7F7', color: '#0C7878', hint: '함께 사면 더 싸게', nameTpl: '공동구매 특가 쿠폰', benefitPh: '예: 3개 이상 구매 시 15% 할인' },
    { id: 'time', name: '시간대별', emoji: '⏰', tint: '#FFF3DF', color: '#B8610B', hint: '한산한 시간대 할인', nameTpl: '시간대 할인 쿠폰', benefitPh: '예: 오후 2~4시 20% 할인' },
    { id: 'firstcome', name: '선착순', emoji: '🏃', tint: '#FDECEC', color: '#B3261E', hint: '먼저 오신 N명', nameTpl: '선착순 특가 쿠폰', benefitPh: '예: 선착순 30명 5,000원 할인' },
    { id: 'loyal', name: '단골 전용', emoji: '💙', tint: '#EAF2FF', color: '#1D63C9', hint: '단골 고객 전용', nameTpl: '단골 고객 전용 쿠폰', benefitPh: '예: 단골 고객 10% 할인' }
  ];
  var COUPON_TYPE_MAP = {};
  COUPON_TYPES.forEach(function (c) { COUPON_TYPE_MAP[c.id] = c; });

  // ---------- 고객 등급 5 ----------
  var CUSTOMER_GRADES = [
    { id: 'new', name: '신규', tint: '#EAF1FF', color: '#0B4FD1' },
    { id: 'regular', name: '일반', tint: '#EEF2F8', color: '#4B5D7E' },
    { id: 'loyal', name: '단골', tint: '#E7F7F0', color: '#0E8A5F' },
    { id: 'vip', name: 'VIP', tint: '#FBF2DF', color: '#A5771A' },
    { id: 'risk', name: '이탈위험', tint: '#FDECEC', color: '#C03434' }
  ];
  var GRADE_MAP = {};
  CUSTOMER_GRADES.forEach(function (g) { GRADE_MAP[g.id] = g; });

  // ---------- SNS 채널 8 (투트랙: 공식 대표 채널 + 내 계정 직접 연결) ----------
  // api:true → 플랫폼 공식 API 연동 시 자동·예약 게시 가능 (트랙 B · 내 계정 직접 연결)
  // official:true → 트랙 A(`사장님 AI` 공식 대표 채널) 자동 노출 대상
  // oneTouch:true → 공식 글쓰기 API가 종료된 채널 — 원터치 복사 + 앱(블로그) 열기
  var SNS_CHANNELS = [
    { id: 'gblog', name: '구글 블로그 (Blogger)', short: '구글 블로그', emoji: '📘', color: '#4285F4', api: true, official: true, note: '공식 API 연동 시 자동 발행 · 구글/네이버 웹사이트 검색 등록 가능' },
    { id: 'blog', name: '네이버 블로그', short: '네이버 블로그', emoji: '📝', color: '#03C75A', api: false, official: false, oneTouch: true, note: '공식 자동 발행 API 종료 — 원터치 복사 + 블로그 열기' },
    { id: 'youtube', name: '유튜브 쇼츠', short: '유튜브', emoji: '▶️', color: '#E52D27', api: true, official: true, note: 'YouTube Data API 연동 시 쇼츠 예약 업로드 가능' },
    { id: 'insta', name: '인스타그램 릴스', short: '인스타그램', emoji: '📷', color: '#D62976', api: true, official: true, note: '비즈니스 계정 Graph API 연동 시 예약 게시 가능' },
    { id: 'tiktok', name: '틱톡', short: '틱톡', emoji: '🎵', color: '#111827', api: true, official: true, note: 'Content Posting API 심사·연동 시 예약 게시 가능' },
    { id: 'facebook', name: '페이스북 페이지', short: '페이스북 페이지', emoji: '👍', color: '#1877F2', api: true, official: false, note: '페이지 Graph API 연동 시 예약 게시 가능' },
    { id: 'cafe', name: '네이버 카페', short: '네이버 카페', emoji: '💬', color: '#00A65A', api: true, official: false, note: '네이버 개발자 앱 심사·연동 시 예약 게시 가능' },
    { id: 'kakao', name: '카카오톡 채널', short: '카카오톡 채널', emoji: '💛', color: '#E6A800', api: true, official: false, note: '카카오 채널 API 연동 시 예약 발송 가능' }
  ];
  var SNS_MAP = {};
  SNS_CHANNELS.forEach(function (s) { SNS_MAP[s.id] = s; });

  // ---------- SNS 투트랙 (2027-01-01 사용자 확정 — "두가지 같이") ----------
  var SNS_TRACKS = [
    {
      id: 'A', tag: '트랙 A', tabName: '공식 채널 노출', tabSub: '무료·베이직 기본 제공',
      name: '‘사장님 AI’ 공식 채널 노출', badge: '무료·베이직 기본 제공',
      desc: '계정 연결 없이도 우리동네 공식 유튜브·인스타·틱톡·구글 블로그에 매장 소개를 신청할 수 있어요.',
      channels: ['youtube', 'insta', 'tiktok', 'gblog'], cta: '공식 채널 소개 신청'
    },
    {
      id: 'B', tag: '트랙 B', tabName: '내 계정 직접 연결', tabSub: '프리미엄 이상 권장',
      name: '내 계정 직접 연결', badge: '프리미엄 이상 권장',
      desc: '본인 유튜브·인스타·틱톡·페이스북 페이지·네이버 카페 계정을 1회 연결해 직접·예약 업로드해요.',
      channels: ['youtube', 'insta', 'tiktok', 'facebook', 'cafe'], cta: '내 계정 연결하기'
    }
  ];
  var SNS_TRACK_MAP = {};
  SNS_TRACKS.forEach(function (t) { SNS_TRACK_MAP[t.id] = t; });

  // ---------- AI 상담 프리셋 ----------
  var CONSULT_PRESETS = [
    { q: '가격을 올려도 될까요?', a: '가격 인상은 “원가·수수료·내 시간”을 모두 넣고 계산한 뒤 결정하세요.\n\n1) 위 계산기에 단위 원가와 월 고정비를 넣어 손익분기점을 확인하세요.\n2) 한 번에 크게 올리기보다 대표 메뉴 1~2개만 먼저 조정하고 2~4주 반응을 보세요.\n3) 가격을 올릴 때는 재료·양·서비스의 이유를 함께 안내하면 고객이 납득합니다.\n4) 단골에게는 인상 전 가격으로 쓸 수 있는 쿠폰을 미리 안내하는 방법도 있어요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.' },
    { q: '배달 수수료가 부담돼요', a: '배달 매출은 “메뉴 가격”과 “수수료·포장비”를 함께 봐야 남는 게 보여요.\n\n• 배달 전용 가격(수수료 반영)을 따로 정해 보세요.\n• 포장·전화 주문 할인 쿠폰으로 직접 주문 비중을 조금씩 늘려 보세요.\n• 배달 메뉴는 조리·포장이 간단한 품목 위주로 구성하면 원가가 낮아집니다.\n• 월말에 배달 매출에서 수수료·광고비를 뺀 실제 이익을 꼭 확인하세요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.' },
    { q: '쿠폰은 얼마나 자주 내야 하나요?', a: '쿠폰은 자주 뿌리기보다 “목적”을 정하고 쓰는 게 좋아요.\n\n• 첫 방문 고객: 웰컴 쿠폰 1회\n• 재방문 고객: 2~4주 간격으로 재방문 쿠폰\n• 한산한 시간대: 시간대별 쿠폰\n• 단골 고객: 생일·기념일 쿠폰\n\n할인율이 너무 크면 남는 게 없으니, 쿠폰 사용 후 마진을 꼭 계산해 보세요. 쿠폰은 ‘할인 쿠폰’ 메뉴에서 바로 발행하고 사용 처리까지 할 수 있어요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.' },
    { q: '단골 고객을 늘리려면?', a: '단골은 “기억 + 다시 올 이유”에서 생겨요.\n\n1) 고객 이름·방문 기록·메모를 ‘단골고객 관리’에 남겨 보세요.\n2) 2~3주 이상 안 오신 고객에게 짧은 안부 문자와 재방문 쿠폰을 보내 보세요.\n3) 새 메뉴·행사 소식은 쿠폰·문자·SNS로 꾸준히 알려 주세요.\n4) 영수증·포장지에 QR 쿠폰을 넣어 재방문 동선을 만들어 보세요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.' },
    { q: '요즘 홍보는 뭘 해야 하나요?', a: '우리 동네 가게는 “사진 + 위치 + 혜택” 세 가지가 가장 중요해요.\n\n• AI 광고 만들기로 오늘의 상품 사진을 고화질 광고 이미지로 만들어 보세요.\n• AI 홍보글 작성으로 블로그·인스타·문자 문구를 채널별로 만들어 보세요.\n• 쿠폰으로 혜택을 만들고, 매장·문자·SNS에 같은 내용을 반복해서 보여 주세요.\n• 일주일에 2~3번, 같은 시간대에 꾸준히 올리는 게 효과적이에요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.' },
    { q: '원가와 마진은 어떻게 봐야 하나요?', a: '마진 = 판매가 − 원가(재료·포장·수수료 포함)예요.\n\n• 단위 원가에 재료비뿐 아니라 포장비·결제 수수료도 넣으세요.\n• 마진율 = 마진 ÷ 판매가 × 100(%)\n• 손익분기점 판매량 = 월 고정비 ÷ 단위 마진\n• 목표 이익이 있다면 (월 고정비 + 목표 이익) ÷ 단위 마진이 필요한 판매량이에요.\n\n위 계산기에 숫자를 넣으면 바로 계산해 드려요.\n\n※ 참고용 정보이며 매출·수익을 보장하지 않습니다.' }
  ];

  // ---------- 유틸 ----------
  function regionOf(address) {
    var parts = String(address || '').trim().split(/\s+/).filter(Boolean);
    var skip = ['경기도', '경기', '서울특별시', '서울', '인천광역시', '인천', '부산광역시', '부산', '대구광역시', '대구', '광주광역시', '광주', '대전광역시', '대전', '울산광역시', '울산', '세종특별자치시', '세종', '강원도', '강원특별자치도', '충청북도', '충청남도', '전라북도', '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도', '제주도'];
    for (var i = 0; i < parts.length; i++) {
      if (skip.indexOf(parts[i]) >= 0) continue;
      var p = parts[i].replace(/(특별시|광역시|시|군|구)$/, '');
      if (p.length >= 1) return p;
    }
    return parts[0] || '우리동네';
  }

  function cleanTag(s) { return '#' + String(s || '').replace(/[#\s·,./\\()\[\]{}'"!?~@:%^&*+=<>|]/g, ''); }

  // ==========================================================================
  // 홍보글 생성 엔진
  // ==========================================================================
  function buildHashtags(c) {
    var list = [
      c.storeName, c.product, c.region + c.catShort, c.region + c.catShort + '추천', c.catShort + '추천',
      c.product + '추천', c.product + '후기', c.product + '이벤트', c.storeName + '이벤트', c.region + '가게',
      c.catShort + '신상', c.product + '할인', c.region + '핫플', c.storeName + '후기', c.product + '정보',
      c.region + c.catShort + '맛집', c.catShort + ' 잘하는곳', c.product + '소식'
    ];
    if (c.style === 'sale') list.unshift(c.product + ' 할인', c.storeName + ' 특가');
    var out = [], seen = {};
    for (var i = 0; i < list.length; i++) {
      var t = cleanTag(list[i]);
      if (t.length < 3 || seen[t]) continue;
      seen[t] = true; out.push(t);
    }
    var n = c.length === 'short' ? 8 : c.length === 'long' ? 16 : 12;
    return out.slice(0, n);
  }

  function buildKeywords(c) {
    var list = [
      c.region + ' ' + c.catShort, c.region + ' ' + c.product, c.product + ' 추천',
      c.catShort + ' ' + c.product, c.region + ' ' + c.catShort + ' 추천', c.storeName,
      c.product + ' 가격', c.region + ' ' + c.product + ' 후기', c.product + ' 이벤트',
      c.catShort + ' 잘하는 곳', c.region + ' ' + c.product + ' 예약', c.product + ' 영업시간'
    ];
    var out = [], seen = {};
    for (var i = 0; i < list.length; i++) {
      var t = String(list[i]).replace(/\s+/g, ' ').trim();
      if (t.length < 2 || seen[t]) continue;
      seen[t] = true; out.push(t);
    }
    var n = c.length === 'short' ? 5 : c.length === 'long' ? 11 : 8;
    return out.slice(0, n);
  }

  function styleBits(c) {
    // c: ctx (has medical flag)
    var friendly = {
      hook: c.product + ', 정성껏 준비했어요!',
      intro: '안녕하세요, ' + c.storeName + ' 사장입니다! 😊\n' + c.product + ' 소식을 가장 먼저 전해드릴게요.',
      desc: c.desc || '사장님이 직접 정성껏 준비한 ' + c.product + '이에요. 한 번 드셔 보시면 이유를 아실 거예요.',
      cta: '궁금하신 점은 편하게 전화 주세요. 매장에서 반갑게 맞이하겠습니다!',
      close: '오늘도 좋은 하루 보내세요!'
    };
    var pro = {
      hook: c.product + ' 안내',
      intro: '안녕하세요. ' + c.storeName + '입니다.\n' + c.product + ' 이용 안내를 드립니다.',
      desc: c.desc || c.storeName + '에서 ' + c.product + '을(를) 정성껏 준비했습니다. 품질과 위생을 최우선으로 관리하고 있습니다.',
      cta: '문의 사항은 아래 연락처로 연락 주시면 자세히 안내해 드리겠습니다.',
      close: '감사합니다.'
    };
    var luxury = {
      hook: c.product + ' — 특별한 순간을 위해',
      intro: c.storeName + '이(가) 준비한 ' + c.product + '.\n작은 디테일까지 세심하게 담았습니다.',
      desc: c.desc || '좋은 재료와 정성만으로 완성한 ' + c.product + '. 특별한 날, 소중한 분과 함께해 보세요.',
      cta: '예약 및 문의는 전화로 편하게 연락 주세요.',
      close: '정성을 다해 모시겠습니다.'
    };
    var sale = {
      hook: c.product + ' 놓치면 아쉬운 혜택!',
      intro: '지금 ' + c.storeName + '에서 ' + c.product + ' 특별 혜택이 진행 중입니다! 🔥',
      desc: c.desc || '이번 행사 기간에만 만나볼 수 있는 ' + c.product + ' 혜택이에요.',
      cta: '기간 한정 혜택이니 서둘러 방문해 주세요! 전화 문의도 환영합니다.',
      close: '많은 관심 부탁드립니다!'
    };
    var bits = { friendly: friendly, pro: pro, luxury: luxury, sale: sale }[c.style] || friendly;
    if (c.medical) {
      // 의료광고: 과장·보장 표현을 쓰지 않는다
      bits = {
        hook: c.product + ' 안내',
        intro: c.storeName + '입니다.\n' + c.product + ' 일정을 안내해 드립니다.',
        desc: c.desc || c.storeName + '에서 ' + c.product + ' 관련 안내를 드립니다. 자세한 내용은 내원 전 전화로 확인해 주세요.',
        cta: '진료 내용과 일정은 내원 시 의료진의 안내를 받으시기 바랍니다.',
        close: '감사합니다.'
      };
    }
    return bits;
  }

  function detailBullets(c) {
    var arr = [];
    if (c.desc) {
      var parts = String(c.desc).split(/[\n,，/·]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      parts.slice(0, 4).forEach(function (p) { arr.push(p); });
    }
    if (c.priceText) arr.push('가격·혜택: ' + c.priceText);
    arr.push('위치: ' + (c.address || '매장 위치는 전화로 문의'));
    if (c.hours) arr.push('영업시간: ' + c.hours);
    if (c.phone) arr.push('문의: ' + c.phone);
    return arr;
  }

  function infoBlock(c) {
    var lines = [];
    lines.push('📍 매장: ' + c.storeName + (c.region ? ' (' + c.region + ')' : ''));
    if (c.address) lines.push('🏠 주소: ' + c.address);
    if (c.phone) lines.push('📞 전화: ' + c.phone);
    if (c.hours) lines.push('⏰ 영업시간: ' + c.hours);
    if (c.priceText) lines.push('💰 가격·혜택: ' + c.priceText);
    return lines.join('\n');
  }

  function generateCopy(ctx) {
    var c = Object.assign({}, ctx);
    var cat = catByName(c.categoryName);
    c.catShort = (c.categoryName || cat.name).split('·')[0];
    c.region = regionOf(c.address);
    c.medical = (c.categoryName === '병원·의원') || cat.id === 'hospital';
    c.length = c.length || 'normal';
    c.style = c.style || 'friendly';
    c.channels = (c.channels && c.channels.length) ? c.channels : ['blog'];
    var bits = styleBits(c);
    var kws = buildKeywords(c);
    var tags = buildHashtags(c);
    var b = detailBullets(c);
    var out = [];

    c.channels.forEach(function (chId) {
      var ch = COPY_CHANNEL_MAP[chId];
      if (!ch) return;
      var title = '', body = '';
      var tagLine = tags.join(' ');
      var kwLine = kws.join(', ');
      var isLong = c.length === 'long', isShort = c.length === 'short';
      var medNote = c.medical ? '\n\n※ 진료 효과와 회복 정도는 사람마다 다를 수 있으며, 정확한 내용은 내원 시 확인해 주세요.' : '';

      if (chId === 'blog') {
        title = '[' + c.region + '] ' + bits.hook;
        var p1 = bits.intro + '\n\n' + bits.desc;
        var p2 = isShort ? '' : '\n\n✔ ' + b.slice(0, isLong ? 6 : 4).join('\n✔ ');
        var p3 = isShort ? '\n\n' + infoBlock(c).split('\n').slice(0, 3).join('\n') : '\n\n' + infoBlock(c);
        var p4 = (isLong ? '\n\n[자주 묻는 질문]\nQ. 예약·주문은 어떻게 하나요?\nA. ' + (c.phone ? c.phone + '로 전화 주시면 친절하게 안내해 드립니다.' : '매장으로 전화 주시면 안내해 드립니다.') + '\nQ. 주차·이용은 어떻게 되나요?\nA. 방문 전 전화로 편하게 문의해 주세요.' : '');
        var p5 = '\n\n' + bits.cta + (c.medical ? '' : '\n' + bits.close);
        var p6 = '\n\n🔍 검색 키워드: ' + kwLine + '\n' + tagLine + medNote;
        body = p1 + p2 + p3 + p4 + p5 + p6;
      } else if (chId === 'cafe') {
        title = '[' + c.region + ' ' + c.catShort + '] ' + c.storeName + ' ' + c.product + ' 소식이에요';
        body = bits.intro + '\n\n' + bits.desc + '\n' + (isShort ? '' : '\n' + b.slice(0, isLong ? 5 : 4).map(function (x) { return '· ' + x; }).join('\n') + '\n') + '\n' + infoBlock(c) + '\n\n' + bits.cta + '\n' + (isLong ? '\n' + tagLine : '') + medNote;
      } else if (chId === 'insta') {
        title = '';
        var lines = [bits.hook, '', c.product + ' ' + (c.desc ? '— ' + String(c.desc).split(/[\n,，/·]+/)[0].trim() : '')];
        if (!isShort) lines.push('', '✅ ' + b.slice(0, isLong ? 5 : 3).join('\n✅ '));
        lines.push('', '📍 ' + c.storeName + (c.address ? ' · ' + c.address : ''), c.phone ? '📞 ' + c.phone : null, c.priceText ? '💰 ' + c.priceText : null, '');
        lines.push(isShort ? tags.slice(0, 10).join(' ') : tagLine + (isLong ? '\n' + kwLine : ''));
        if (c.medical) lines.push('', '※ 진료 효과는 개인에 따라 다를 수 있습니다.');
        body = lines.filter(function (x) { return x !== null; }).join('\n').replace(/\n{3,}/g, '\n\n');
      } else if (chId === 'facebook') {
        title = '';
        body = bits.intro + '\n\n' + bits.desc + (isShort ? '' : '\n\n✅ ' + b.slice(0, isLong ? 5 : 3).join('\n✅ ')) + '\n\n' + infoBlock(c) + '\n\n' + bits.cta + '\n' + tagLine + medNote;
      } else if (chId === 'kakao') {
        title = '';
        body = '[' + c.storeName + '] ' + bits.hook + '\n\n' + bits.desc + '\n' + (c.priceText ? '💰 ' + c.priceText + '\n' : '') + (isLong ? '\n' + infoBlock(c) + '\n' : '') + '\n문의·예약: ' + (c.phone || c.storeName) + medNote;
      } else if (chId === 'sms') {
        title = '';
        var smsDesc = (c.desc ? String(c.desc).replace(/\s+/g, ' ').trim() : c.product + ' 소식') + ' ' + (c.priceText ? c.priceText + ' ' : '') + '문의 ' + (c.phone || '');
        body = '[광고] ' + c.storeName + ' ' + c.product + ' ' + smsDesc + ' 무료수신거부 080-000-0000';
        if (isLong) body += '\n\n[광고] ' + bits.intro.replace(/\n/g, ' ') + ' ' + infoBlock(c).replace(/\n/g, ' / ') + ' 무료수신거부 080-000-0000';
      } else if (chId === 'youtube') {
        title = c.product + ' — ' + c.storeName + ' | ' + c.region + ' ' + c.catShort;
        body = '[영상 제목]\n' + title + '\n\n[설명란]\n' + bits.intro + '\n\n' + bits.desc + '\n\n' + infoBlock(c) + '\n\n' + bits.cta + '\n\n[태그]\n' + kws.concat(tags.map(function (t) { return t.slice(1); })).join(', ') + medNote;
      } else if (chId === 'tiktok') {
        title = '';
        body = '[0~3초 훅]\n' + bits.hook + '\n\n[영상 자막]\n· ' + b.slice(0, isLong ? 4 : 3).join('\n· ') + '\n\n[캡션]\n' + c.product + ' ' + (c.desc ? String(c.desc).split(/[\n,，/·]+/)[0].trim() : '') + ' 📍' + c.storeName + ' ' + (c.phone || '') + '\n' + tags.slice(0, isLong ? 14 : 10).join(' ') + medNote;
      } else if (chId === 'shop') {
        title = c.product;
        body = '한 줄 요약: ' + bits.hook + '\n\n' + bits.desc + '\n\nPOINT\n1. ' + (b[0] || c.storeName + '에서 정성껏 준비했습니다.') + '\n2. ' + (b[1] || '믿고 찾아 주시는 ' + c.storeName) + '\n3. ' + (c.priceText ? c.priceText : '문의 주시면 자세히 안내해 드립니다.') + '\n\n' + infoBlock(c) + '\n\n' + bits.cta + medNote;
      } else if (chId === 'store') {
        title = c.storeName + ' — ' + c.region + ' ' + c.catShort;
        body = bits.intro + '\n\n' + bits.desc + '\n\n' + infoBlock(c) + (isShort ? '' : '\n\n' + b.map(function (x) { return '· ' + x; }).join('\n')) + '\n\n' + bits.cta + medNote;
      } else if (chId === 'keyword') {
        title = '검색 노출 키워드';
        var lines2 = kws.map(function (k, i) { return (i + 1) + '. ' + k; });
        if (isLong) lines2.push('', '[키워드 조합 팁]', '지역 + 업종 + 상품 조합으로 제목을 만들면 검색에 잘 걸려요.', '예: "' + c.region + ' ' + c.catShort + ' ' + c.product + '"');
        body = lines2.join('\n');
      } else if (chId === 'hashtag') {
        title = '해시태그 모음';
        var half = Math.ceil(tags.length / 2);
        body = '[핵심]\n' + tags.slice(0, half).join(' ') + '\n\n[지역·상품]\n' + tags.slice(half).join(' ') + (isLong ? '\n\n[키워드]\n' + kwLine : '');
      }

      var full;
      if (chId === 'blog' || chId === 'cafe' || chId === 'youtube' || chId === 'shop' || chId === 'store') {
        full = (title ? (chId === 'blog' || chId === 'cafe' ? title + '\n\n' : '') : '') + body;
      } else if (chId === 'insta' || chId === 'facebook' || chId === 'kakao' || chId === 'sms' || chId === 'tiktok') {
        full = (title ? title + '\n' + body : body);
      } else {
        full = title + '\n\n' + body;
      }
      out.push({
        channel: chId, channelName: ch.name, emoji: ch.emoji,
        title: title, body: body, full: full.trim(),
        keywords: kws.slice(), hashtags: tags.slice(), medical: !!c.medical
      });
    });
    return { outputs: out, keywords: kws, hashtags: tags, medical: !!c.medical };
  }

  // ---------- 쇼츠 스토리보드(2단계 미리보기) ----------
  function buildShortsBoard(c) {
    var dur = c.duration || 30;
    var scenes;
    if (dur <= 15) {
      scenes = [
        { sec: 3, title: '오프닝 훅', text: c.product + ', 잠깐만 보세요!', sub: '큰 글씨 자막 + 매장 입구 또는 대표 상품 클로즈업' },
        { sec: 5, title: '상품 소개', text: c.desc || c.storeName + '의 대표 ' + c.product, sub: '상품 사진 천천히 줌인' },
        { sec: 4, title: '혜택 강조', text: c.priceText || '오늘 방문 혜택 확인하기', sub: '가격·혜택 자막 크게' },
        { sec: 3, title: '마무리 CTA', text: c.storeName + ' · ' + (c.phone || '매장에서 만나요!'), sub: '매장 로고 + 전화번호 + 지도 위치' }
      ];
    } else if (dur <= 30) {
      scenes = [
        { sec: 3, title: '오프닝 훅', text: c.product + ', 아직 안 드셔 보셨나요?', sub: '대표 상품 클로즈업 + 매장 간판' },
        { sec: 5, title: '매장 소개', text: c.storeName + ' — ' + c.region + ' ' + c.catShort, sub: '매장 내부·사장님 인사 장면' },
        { sec: 8, title: '상품 소개', text: c.desc || '정성껏 준비한 ' + c.product, sub: '만드는 과정 + 완성 컷' },
        { sec: 7, title: '혜택·가격', text: c.priceText || '방문 혜택을 확인해 보세요', sub: '가격 자막 + 쿠폰 화면' },
        { sec: 4, title: '마무리 CTA', text: '지금 ' + c.storeName + '에서 만나요! ' + (c.phone || ''), sub: '위치 지도 + 전화번호 + 팔로우 유도' },
        { sec: 3, title: '엔딩', text: '팔로우하면 새 소식 먼저 받아요', sub: '로고 + 채널 아이디' }
      ];
    } else {
      scenes = [
        { sec: 5, title: '오프닝 훅', text: c.product + ', 이건 꼭 보셔야 해요!', sub: '강렬한 첫 컷 + 자막' },
        { sec: 8, title: '매장·사장님 소개', text: c.storeName + '는 ' + c.region + '에서 ' + c.catShort + '을(를) 합니다', sub: '사장님 인사 + 매장 풍경' },
        { sec: 12, title: '재료·과정', text: c.desc || '좋은 재료로 정성껏 준비합니다', sub: '재료 손질·조리 과정 3~4컷' },
        { sec: 10, title: '완성 상품', text: c.product + ' 완성!', sub: '완성 컷 + 클로즈업 + ASMR 사운드' },
        { sec: 10, title: '혜택·가격 안내', text: c.priceText || '방문 전 전화로 혜택을 확인하세요', sub: '가격·기간 자막' },
        { sec: 8, title: '고객 반응·후기', text: '먹어 본 고객들의 한마디', sub: '짧은 인터뷰 또는 자막 후기' },
        { sec: 5, title: '마무리 CTA', text: c.storeName + ' · ' + (c.phone || '') + ' 에서 만나요', sub: '지도 + 전화번호 + 저장 유도' },
        { sec: 2, title: '엔딩', text: '저장·팔로우 부탁드려요!', sub: '로고' }
      ];
    }
    return { duration: dur, ratio: c.ratio || '9:16', scenes: scenes };
  }

  // ---------- 재방문 AI 추천 문구 ----------
  function revisitSuggestion(cust, storeName) {
    var grade = GRADE_MAP[cust.grade] || GRADE_MAP.regular;
    var name = cust.name || '고객님';
    if (cust.grade === 'vip') return name + '님, 늘 찾아 주셔서 감사합니다! 이번 주 방문 시 특별한 혜택을 준비해 뒀어요. ' + storeName + '에서 뵙겠습니다.';
    if (cust.grade === 'risk') return name + '님, 잘 지내셨나요? 그동안 못 뵈어서 안부 여쭙니다. 다시 방문해 주시면 감사한 마음으로 작은 혜택을 드릴게요.';
    if (cust.grade === 'loyal') return name + '님, 다시 뵙고 싶어요! 이번 주 편한 시간에 들러 주시면 반갑게 맞이하겠습니다.';
    if (cust.grade === 'new') return name + '님, 첫 방문 감사했습니다! 다음 방문에 쓸 수 있는 웰컴 쿠폰을 준비해 뒀어요.';
    return name + '님, ' + storeName + '에 새 소식이 준비됐어요. 편한 시간에 들러 주세요!';
  }

  global.BOSS_DATA = {
    APP: APP,
    CATEGORIES: CATEGORIES, CATEGORY_MAP: CATEGORY_MAP, catByName: catByName,
    defaultPlans: defaultPlans, LIMIT_LABELS: LIMIT_LABELS, LIMIT_UNITS: LIMIT_UNITS,
    AD_STYLES: AD_STYLES, AD_STYLE_MAP: AD_STYLE_MAP, AD_KINDS: AD_KINDS, AD_KIND_MAP: AD_KIND_MAP,
    COPY_CHANNELS: COPY_CHANNELS, COPY_CHANNEL_MAP: COPY_CHANNEL_MAP,
    COPY_LENGTHS: COPY_LENGTHS, COPY_STYLES: COPY_STYLES,
    COUPON_TYPES: COUPON_TYPES, COUPON_TYPE_MAP: COUPON_TYPE_MAP,
    CUSTOMER_GRADES: CUSTOMER_GRADES, GRADE_MAP: GRADE_MAP,
    SNS_CHANNELS: SNS_CHANNELS, SNS_MAP: SNS_MAP, SNS_TRACKS: SNS_TRACKS, SNS_TRACK_MAP: SNS_TRACK_MAP,
    CONSULT_PRESETS: CONSULT_PRESETS,
    regionOf: regionOf,
    generateCopy: generateCopy,
    buildShortsBoard: buildShortsBoard,
    revisitSuggestion: revisitSuggestion
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.BOSS_DATA;
})(typeof window !== 'undefined' ? window : this);

# -*- coding: utf-8 -*-
"""사장님 AI (BOSS AI) 1단계 MVP — 로컬 종합 검증 (Playwright)
실행: LD_LIBRARY_PATH=/workspace/.libs/root/lib/x86_64-linux-gnu:/workspace/.libs/root/usr/lib/x86_64-linux-gnu \
      python3 work/boss-ai/_verify/verify_boss_ai.py
"""
import asyncio, base64, functools, http.server, io, json, os, socketserver, sys, threading, time
from playwright.async_api import async_playwright
from PIL import Image

ROOT = '/workspace/work/boss-ai'
BROWSER_DIR = '/workspace/browser'
OUT_JSON = '/workspace/work/boss-ai/_verify/verify_result.json'
PORT = 8131
BASE = 'http://127.0.0.1:%d' % PORT
ANDROID_UA = ('Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) '
              'AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 '
              'Mobile Safari/537.36')

os.makedirs(BROWSER_DIR, exist_ok=True)
RESULTS = []


def check(tag, name, ok, detail=''):
    RESULTS.append({'tag': tag, 'name': name, 'pass': bool(ok), 'detail': str(detail)[:1200]})
    print(('PASS ' if ok else 'FAIL ') + '[' + tag + '] ' + name + ((' — ' + str(detail)[:300]) if detail != '' else ''))


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.ThreadingTCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()


def hook(pg, errs):
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))


async def shot(pg, name, full=False):
    path = os.path.join(BROWSER_DIR, name)
    await pg.screenshot(path=path, full_page=full)
    return path


async def wait_splash(pg, ms=2600):
    await pg.wait_for_timeout(ms)


HORIZ_JS = r"""() => {
  const de = document.documentElement, b = document.body;
  const els = Array.from(document.querySelectorAll('.screen.active *')).filter(e => {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.position !== 'fixed' && cs.visibility !== 'hidden';
  });
  let maxRight = 0, worst = '';
  for (const e of els) { const r = e.getBoundingClientRect(); if (r.right > maxRight) { maxRight = r.right; worst = (e.tagName + '.' + (e.className || '')).slice(0, 60); } }
  return { scrollW: de.scrollWidth, clientW: de.clientWidth, innerW: innerWidth, bodyScrollW: b.scrollWidth, maxRight: Math.round(maxRight), worst, overflow: Math.max(de.scrollWidth, b.scrollWidth) - innerWidth };
}"""


def decode_qr_from_dataurl(dataurl):
    import cv2, numpy as np
    raw = base64.b64decode(dataurl.split(',')[1])
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    det = cv2.QRCodeDetector()
    data, pts, _ = det.detectAndDecode(img)
    return data


# ==========================================================================
# A) 390×844 모바일 — 회원가입 5단계 → 홈 9개 영역 → 광고/홍보글/쿠폰/요금제/외부연동
# ==========================================================================
async def run_mobile(b):
    T = 'A 390모바일'
    ctx = await b.new_context(
        viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
        is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'])
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)

    # ---- 1) 스플래시 ----
    await pg.goto(BASE + '/', wait_until='domcontentloaded')
    await pg.wait_for_timeout(650)
    sp = await pg.evaluate("""() => {
      const s = document.getElementById('splash'); const cs = getComputedStyle(s); const img = s.querySelector('.splash-logo');
      return { display: cs.display, opacity: cs.opacity, hidden: s.classList.contains('hide'), title: s.querySelector('.splash-title').textContent.trim(),
        slogan: s.querySelector('.splash-slogan').textContent.trim(), foot: s.querySelector('.splash-foot').textContent.replace(/\\s+/g,' ').trim(),
        imgOk: img.complete && img.naturalWidth > 0, imgSrc: img.getAttribute('src'), bg: cs.backgroundColor };
    }""")
    await shot(pg, 'boss_ai_splash.png')
    check(T, '스플래시 표시(약 2초)', sp['display'] == 'flex' and not sp['hidden'] and float(sp['opacity']) > 0.5, sp)
    check(T, '스플래시 로고 공식 아이콘 로드', sp['imgOk'] and 'icon-512.png' in sp['imgSrc'], sp)
    check(T, '스플래시 문구 정확', sp['title'].replace(' ', '') == '사장님AI' and sp['slogan'] == '홍보는 AI에게, 사장님은 매출에 집중하세요!', sp)
    check(T, '스플래시 하단 주식회사 오리온웍스 / ORION WORKS', '주식회사 오리온웍스' in sp['foot'] and 'ORION WORKS' in sp['foot'], sp['foot'])

    await pg.wait_for_timeout(2200)
    st = await pg.evaluate("""() => ({ splashDisplay: getComputedStyle(document.getElementById('splash')).display, hash: location.hash,
      active: (document.querySelector('.screen.active') || {}).id })""")
    check(T, '약 2초 뒤 스플래시 사라지고 #auth 자동 이동', st['splashDisplay'] == 'none' and st['hash'] == '#auth' and st['active'] == 'screen-auth', st)

    # ---- 2) 5단계 회원가입 ----
    await pg.click('#authTabs [data-tab="signup"]')
    txt = await pg.evaluate("document.getElementById('btnAuthGo').textContent")
    check(T, '간편가입 탭 → 회원가입 시작 버튼', '회원가입' in txt, txt)
    await pg.click('#btnAuthGo')
    await pg.wait_for_timeout(200)
    s1 = await pg.evaluate("({ hash: location.hash, step: document.getElementById('suStepNo').textContent, title: (document.querySelector('.su-title')||{}).textContent })")
    check(T, '회원가입 1단계(회원 기본정보) 진입', s1['hash'] == '#signup' and s1['step'].strip() == '1 / 5' and '회원 기본정보' in (s1['title'] or ''), s1)
    await pg.fill('#suName', '김찬호')
    await pg.fill('#suPhone', '01012345678')
    await pg.click('[data-act="su-send-code"]')
    await pg.wait_for_timeout(150)
    hint_visible = await pg.evaluate("!document.querySelector('#suBody .code-hint').hidden")
    check(T, '테스트 인증번호 발급 안내 표시', hint_visible)
    await pg.fill('#suCode', '123456')
    await pg.click('[data-act="su-next"]')
    await pg.wait_for_timeout(150)
    s2 = await pg.evaluate("document.getElementById('suStepNo').textContent")
    check(T, '회원가입 2단계(사업자 정보) 이동', s2.strip() == '2 / 5', s2)
    await pg.click('[data-act="su-sample"]')
    await pg.wait_for_timeout(120)
    await pg.click('[data-act="su-biztype"][data-val="corporate"]')
    await pg.wait_for_timeout(120)
    await pg.click('[data-act="su-biztype"][data-val="individual"]')
    await pg.wait_for_timeout(120)
    s2v = await pg.evaluate("({ bizNo: document.getElementById('suBizNo').value, store: document.getElementById('suStoreName').value, owner: document.getElementById('suOwnerName').value })")
    check(T, '사업자 예시 값 채우기', s2v['bizNo'] == '123-45-67890' and s2v['store'] == '오리온 분식', s2v)
    await pg.click('[data-act="su-next"]')
    await pg.wait_for_timeout(150)
    s3 = await pg.evaluate("({ step: document.getElementById('suStepNo').textContent, addr: (document.getElementById('suAddress')||{}).value, phone: (document.getElementById('suStorePhone')||{}).value, catOn: document.querySelectorAll('.chip.cat.on').length })")
    check(T, '회원가입 3단계(매장 정보) 이동 + 예시 값 유지', s3['step'].strip() == '3 / 5' and s3['addr'] and s3['catOn'] == 1, s3)
    await pg.set_input_files('#suPhotoInput', os.path.join(ROOT, 'assets', 'sample-product.jpg'))
    await pg.wait_for_timeout(600)
    photo_ok = await pg.evaluate("(document.querySelector('#suPhotoThumb img')||{}).naturalWidth > 0")
    check(T, '매장 대표 사진 Canvas 압축 저장', photo_ok)
    await pg.click('[data-act="su-next"]')
    await pg.wait_for_timeout(150)
    s4 = await pg.evaluate("document.getElementById('suStepNo').textContent")
    check(T, '회원가입 4단계(약관 동의) 이동', s4.strip() == '4 / 5', s4)
    await pg.click('label.check-row:has-text("전체 동의")')
    await pg.wait_for_timeout(100)
    agree = await pg.evaluate("({a1: document.getElementById('suAgree1').checked, a2: document.getElementById('suAgree2').checked})")
    check(T, '전체 동의 체크 → 필수 약관 2개 동의', agree['a1'] and agree['a2'], agree)
    await pg.click('[data-act="su-next"]')
    await pg.wait_for_timeout(150)
    s5 = await pg.evaluate("({ step: document.getElementById('suStepNo').textContent, btn: (document.querySelector('[data-act=\"su-finish\"]')||{}).textContent, sum: (document.querySelector('.su-summary')||{}).textContent })")
    check(T, '회원가입 5단계(가입 완료) — 무료회원으로 시작하기', s5['step'].strip() == '5 / 5' and '무료회원으로 시작하기' in (s5['btn'] or '') and '무료회원' in (s5['sum'] or ''), s5)
    await pg.click('[data-act="su-finish"]')
    await pg.wait_for_timeout(400)

    # ---- 홈 9개 영역 ----
    home = await pg.evaluate("""() => {
      const q = s => document.querySelector(s); const qa = s => Array.from(document.querySelectorAll(s));
      const txt = s => (q(s) ? q(s).textContent.replace(/\\s+/g, ' ').trim() : '');
      const cols = el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length;
      const order = qa('#screen-home .home-col-left > *').map(e => e.id || e.className);
      return { hash: location.hash, active: (q('.screen.active')||{}).id,
        header: txt('#topbar'), headerImg: (q('#topbar .brand-logo img')||q('#topbar img')||{}).naturalWidth || 0,
        welcome: txt('#homeWelcome'), banner: txt('#homeBanner'),
        ai: qa('#menuGridAi .menu-btn').map(b => b.textContent.replace(/\\s+/g,' ').trim()), aiCols: cols(q('#menuGridAi')),
        ops: qa('#menuGridOps .menu-btn').map(b => b.textContent.replace(/\\s+/g,' ').trim()), opsCols: cols(q('#menuGridOps')),
        today: qa('#homeToday .today-item').map(b => b.textContent.replace(/\\s+/g,' ').trim()),
        recent: txt('#homeRecent'), notices: qa('#homeNotices .notice-mini').length,
        nav: qa('#bottomNav .nav-item').map(b => b.textContent.replace(/\\s+/g,' ').trim()),
        navOn: (q('#bottomNav .nav-item.on')||{}).textContent.replace(/\\s+/g,' ').trim(),
        navColor: getComputedStyle(q('#bottomNav .nav-item.on')).color,
        navH: Math.min.apply(null, qa('#bottomNav .nav-item').map(b => b.getBoundingClientRect().height)),
        order,
        store: (q('.brand-store')||{}).textContent
      };
    }""")
    expected_ai = ['광고만들기', '홍보글작성', '쇼츠제작', 'SNS홍보', '홍보문자', '할인쿠폰']
    expected_ops = ['단골관리', '매장관리', '예약관리', '매출분석', '동네홍보', 'AI상담']
    check(T, '매장 등록 완료 → #home 진입', home['hash'] == '#home' and home['active'] == 'screen-home', home['hash'])
    check(T, '헤더: 공식 아이콘 + 사장님 AI + 매장명 + 알림/프로필', home['headerImg'] > 0 and '사장님 AI' in home['header'] and '오리온 분식' in home['header'] and await pg.locator('#topbar [data-act="open-notices"]').count() == 1 and await pg.locator('#topbar [data-act="profile"]').count() == 1, home['header'])
    check(T, '2) 회원 환영·이용 상태: 인사·매장명·등급·남은 이용량·요금제 버튼', ('사장님, 안녕하세요!' in home['welcome'] and '오리온 분식' in home['welcome'] and '무료회원' in home['welcome'] and '남은 AI 이용량' in home['welcome'] and '요금제 확인' in home['welcome']), home['welcome'][:200])
    check(T, '3) 메인 홍보 배너 문구·버튼', ('사진 한 장으로 시작하는' in home['banner'] and 'AI 매장 홍보' in home['banner'] and '광고부터 홍보글까지 간편하게!' in home['banner'] and 'AI 홍보물 만들기' in home['banner']), home['banner'])
    norm_ai = [x.replace(' ', '') for x in home['ai']]
    norm_ops = [x.replace(' ', '') for x in home['ops']]
    check(T, '4) AI 홍보센터 3열×2행 6메뉴', home['aiCols'] == 3 and len(home['ai']) == 6 and all(e in '|'.join(norm_ai) for e in expected_ai), {'cols': home['aiCols'], 'items': norm_ai})
    check(T, '5) 매장 운영센터 3열×2행 6메뉴', home['opsCols'] == 3 and len(home['ops']) == 6 and all(e in '|'.join(norm_ops) for e in expected_ops), {'cols': home['opsCols'], 'items': norm_ops})
    today_join = ' | '.join(home['today'])
    check(T, '6) 오늘의 매장 현황 4항목 — 실제 데이터 없으면 0/데이터 없음', len(home['today']) == 4 and '오늘 매출' in today_join and '데이터 없음' in today_join and '신규 고객' in today_join and '오늘 예약' in today_join and '쿠폰 사용 현황' in today_join, home['today'])
    check(T, '7) 최근 제작물(빈 상태) + 전체보기 버튼', '아직 제작물이 없어요' in home['recent'] and await pg.locator('[data-act="recent-all"]').count() == 1, home['recent'][:80])
    check(T, '8) 공지사항 표시', home['notices'] >= 2, home['notices'])
    check(T, '9) 하단 5탭: 홈·AI 제작·고객관리·매출·전체메뉴 (선택 탭 적색)', home['nav'] == ['홈', 'AI 제작', '고객관리', '매출', '전체메뉴'] and home['navOn'] == '홈' and home['navColor'] in ('rgb(229, 29, 54)') and home['navH'] >= 44, {'nav': home['nav'], 'color': home['navColor'], 'h': home['navH']})
    order_ok = home['order'] == ['homeWelcome', 'homeBanner', 'section-title', 'menuGridAi', 'section-title', 'menuGridOps', 'section-title', 'homeToday', 'section-title', 'homeRecent', 'section-title', 'homeNotices']
    check(T, '홈 9개 영역 순서(2→8) 유지', order_ok, home['order'])

    hz = await pg.evaluate(HORIZ_JS)
    check(T, '홈 390px 가로 넘침 0px', hz['overflow'] <= 1 and hz['maxRight'] <= 390 + 1, hz)

    # 홈 스크린샷: 메뉴 영역 뷰포트(3열 12메뉴 + 하단 5탭)
    await pg.wait_for_timeout(2900)
    await pg.evaluate("document.getElementById('menuGridAi').scrollIntoView({block:'start'}); window.scrollBy(0,-70);")
    await pg.wait_for_timeout(350)
    await shot(pg, 'boss_ai_home.png')
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.wait_for_timeout(200)
    await shot(pg, 'boss_ai_home_top.png')

    # ---- AI 광고 만들기 ----
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.click('#menuGridAi [data-route="ad-maker"]')
    await pg.wait_for_timeout(300)
    check(T, '홈 메뉴 → #ad-maker 이동 + 안내 칩', await pg.evaluate("location.hash") == '#ad-maker' and '내장 고화질 합성 엔진' in await pg.evaluate("document.querySelector('#screen-ad-maker .info-chip').textContent"), '')
    defaults = await pg.evaluate("({store: document.getElementById('adStoreName').value, phone: document.getElementById('adPhone').value, addr: document.getElementById('adAddr').value})")
    check(T, '광고 입력란에 매장 정보 자동 채움', defaults['store'] == '오리온 분식' and defaults['phone'] == '031-123-4567' and '안산' in defaults['addr'], defaults)
    styles = await pg.locator('#adStyleGrid .style-btn').count()
    kinds = await pg.locator('#adKindGrid .kind-chip').count()
    check(T, '광고 스타일 4종 · 종류 9종', styles == 4 and kinds == 9, {'styles': styles, 'kinds': kinds})
    await pg.fill('#adProduct', '국내산 등심 돈까스')
    await pg.fill('#adReg', '13000')
    await pg.fill('#adSale', '9900')
    await pg.fill('#adPeriod', '1월 31일까지')
    await pg.fill('#adDesc', '매일 아침 손질한 국내산 등심, 바삭한 수제 빵가루, 수제 소스 제공')
    await pg.set_input_files('#adPhotoInput', os.path.join(ROOT, 'assets', 'sample-product.jpg'))
    await pg.wait_for_timeout(700)
    photo_ready = await pg.evaluate("(document.querySelector('#adPhotoThumb img')||{}).naturalWidth > 0")
    check(T, '상품 사진 업로드 → Canvas 리사이즈', photo_ready)
    await pg.click('#btnAdGenerate')
    await pg.wait_for_selector('#adResult:not([hidden])', timeout=8000)
    await pg.wait_for_timeout(500)
    ad = await pg.evaluate("""() => {
      const cv = document.getElementById('adCanvas'); const ctx = cv.getContext('2d');
      const d = ctx.getImageData(0,0,cv.width,cv.height).data; let min=255,max=0,sum=0,n=0;
      for (let i=0;i<d.length;i+=4*997){ const v=(d[i]+d[i+1]+d[i+2])/3; if(v<min)min=v; if(v>max)max=v; sum+=v; n++; }
      return { w: cv.width, h: cv.height, min: Math.round(min), max: Math.round(max), mean: Math.round(sum/n), data: cv.toDataURL('image/png'),
        meta: document.getElementById('adResultMeta').textContent, hint: document.getElementById('adQuotaHint').textContent };
    }""")
    raw = base64.b64decode(ad['data'].split(',')[1])
    with open(os.path.join(BROWSER_DIR, 'boss_ai_ad_output.png'), 'wb') as f:
        f.write(raw)
    im = Image.open(io.BytesIO(raw))
    check(T, 'AI 광고 이미지 Canvas PNG 실제 생성 (1080×1080, 비어있지 않음)', ad['w'] == 1080 and ad['h'] == 1080 and im.size == (1080, 1080) and ad['max'] - ad['min'] > 80 and len(raw) > 30000, {'size': im.size, 'bytes': len(raw), 'minmax': (ad['min'], ad['max']), 'mean': ad['mean']})
    check(T, '월 한도 차감 (광고 이미지 1/3)', '1/3' in ad['hint'], ad['hint'])
    st_usage = await pg.evaluate("JSON.parse(localStorage.getItem('boss_ai_v1'))")
    sd0 = st_usage['storeData'][st_usage['currentStoreId']]
    mk = time.strftime('%Y-%m')
    check(T, 'localStorage 사용량 image=1 기록', sd0['usage'].get(mk, {}).get('image') == 1, sd0['usage'].get(mk))
    await pg.click('[data-act="ad-save"]')
    await pg.wait_for_timeout(250)
    lib = await pg.evaluate("({ count: document.querySelectorAll('#adLib .lib-card').length, txt: document.getElementById('adLibCount').textContent, img: (document.querySelector('#adLib .lib-img')||{}).naturalWidth || 0 })")
    check(T, '보관함 저장 (썸네일 포함)', lib['count'] == 1 and lib['img'] > 0, lib)
    await pg.wait_for_timeout(2900)
    await pg.evaluate("document.getElementById('adResult').scrollIntoView({block:'start'}); window.scrollBy(0,-70);")
    await pg.wait_for_timeout(300)
    await shot(pg, 'boss_ai_ad_maker.png')
    # PNG 다운로드
    try:
        async with pg.expect_download(timeout=8000) as dl_info:
            await pg.click('[data-act="ad-download"]')
        dl = await dl_info.value
        fn = dl.suggested_filename
        p = await dl.path()
        size = os.path.getsize(p) if p else 0
        check(T, 'PNG 다운로드 실제 파일 생성', fn.endswith('.png') and size > 30000, {'file': fn, 'bytes': size})
    except Exception as e:
        check(T, 'PNG 다운로드 실제 파일 생성', False, str(e)[:200])

    # 한도 소진 → 초과 안내(막힘) 테스트: 무료 한도 3회까지 2번 더 생성
    for i in range(2):
        await pg.click('#btnAdGenerate')
        await pg.wait_for_timeout(1400)
    st2 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s['storeData'][s['currentStoreId']]['usage']; })()")
    check(T, '광고 이미지 한도 3/3 사용 후 상태', st2.get(mk, {}).get('image') == 3, st2.get(mk))
    await pg.click('#btnAdGenerate')
    await pg.wait_for_timeout(350)
    qsheet = await pg.evaluate("({ show: document.getElementById('overlay').classList.contains('show'), title: document.getElementById('sheetTitle').textContent, body: document.getElementById('sheetBody').textContent })")
    check(T, '한도 초과 시 생성 차단 + 요금제 안내 시트', qsheet['show'] and '한도를 모두 사용했어요' in qsheet['title'] and '요금제' in qsheet['body'], qsheet['title'])
    st3 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s['storeData'][s['currentStoreId']]['usage']; })()")
    check(T, '한도 초과 시 사용량 증가 없음 (3 유지)', st3.get(mk, {}).get('image') == 3, st3.get(mk))
    await pg.click('#sheetFoot [data-act="close-sheet"]')
    await pg.wait_for_timeout(250)

    # ---- AI 홍보글 작성 ----
    await pg.click('#bottomNav [data-route="create"]')
    await pg.wait_for_timeout(250)
    check(T, '하단 AI 제작 탭 → #create 허브', await pg.evaluate("location.hash") == '#create' and await pg.locator('#screen-create .hub-card').count() == 6, '')
    await pg.click('#screen-create [data-route="copy-writer"]')
    await pg.wait_for_timeout(300)
    ch_count = await pg.locator('#cwChannels .chip').count()
    check(T, '홍보글 채널 12종 · 길이 3 · 스타일 4', ch_count == 12 and await pg.locator('#cwLengthSeg button').count() == 3 and await pg.locator('#cwStyleSeg button').count() == 4, ch_count)
    await pg.fill('#cwProduct', '국내산 등심 돈까스')
    await pg.fill('#cwDesc', '매일 아침 손질한 국내산 등심, 바삭한 수제 빵가루, 수제 소스 제공')
    await pg.fill('#cwPrice', '9,900원 (1월 31일까지)')
    await pg.click('#cwChannels [data-val="insta"]')
    await pg.click('#cwChannels [data-val="sms"]')
    await pg.wait_for_timeout(100)
    await pg.click('#btnCwGenerate')
    await pg.wait_for_selector('#copyResult:not([hidden])', timeout=6000)
    await pg.wait_for_timeout(300)
    cw = await pg.evaluate("""() => ({
      cards: Array.from(document.querySelectorAll('#copyOut .copy-card')).map(c => c.querySelector('.copy-card-head b').textContent.trim()),
      text: Array.from(document.querySelectorAll('#copyOut .copy-body')).map(c => c.textContent),
      count: document.getElementById('copyResultCount').textContent,
      hint: document.getElementById('cwQuotaHint').textContent,
      hasCopyAll: !!document.querySelector('[data-act="cw-copy-all"]')
    })""")
    alltxt = '\n'.join(cw['text'])
    check(T, 'AI 홍보글 3개 채널(블로그·인스타·문자) 생성', len(cw['cards']) == 3 and any('블로그' in c for c in cw['cards']) and any('인스타' in c for c in cw['cards']) and any('문자' in c for c in cw['cards']), cw['cards'])
    check(T, '생성 문구에 상품명·가게명·키워드·해시태그 포함', '국내산 등심 돈까스' in alltxt and '오리온 분식' in alltxt and '#' in alltxt and '031-123-4567' in alltxt, alltxt[:120])
    check(T, '문자 채널에 [광고] 표시·수신거부 포함', '[광고]' in '\n'.join([t for c, t in zip(cw['cards'], cw['text']) if '문자' in c]) and '무료수신거부' in alltxt, '')
    check(T, '홍보글 한도 차감 (1/5)', '1/5' in cw['hint'], cw['hint'])
    await pg.click('[data-act="cw-copy-all"]')
    await pg.wait_for_timeout(400)
    toast_txt = await pg.evaluate("document.getElementById('toast').textContent")
    clip = ''
    try:
        clip = await pg.evaluate("navigator.clipboard.readText()")
    except Exception as e:
        clip = 'ERR:' + str(e)[:80]
    check(T, '전체 복사 버튼 → 클립보드 + 토스트', ('전체 복사' in toast_txt) and ('===== 네이버 블로그 =====' in clip) and ('===== 인스타그램 =====' in clip) and ('===== 문자 =====' in clip), {'toast': toast_txt, 'clipHead': clip[:120]})
    await pg.wait_for_timeout(2900)
    await pg.evaluate("document.getElementById('copyResult').scrollIntoView({block:'start'}); window.scrollBy(0,-70);")
    await pg.wait_for_timeout(300)
    await shot(pg, 'boss_ai_copy_writer.png')
    await pg.click('[data-act="cw-save"]')
    await pg.wait_for_timeout(250)
    libcp = await pg.evaluate("({ n: document.querySelectorAll('#copyLib .copy-card').length, t: document.getElementById('copyLibCount').textContent })")
    check(T, '홍보글 보관함 저장', libcp['n'] == 3, libcp)
    # 의료광고 배너
    await pg.select_option('#cwCategory', '병원·의원')
    await pg.wait_for_timeout(150)
    med = await pg.evaluate("({ vis: !document.getElementById('cwMedicalBanner').hidden, txt: document.getElementById('cwMedicalBanner').textContent.replace(/\\s+/g,' ') })")
    check(T, '병원·의원 선택 시 의료광고 법규 주의 배너', med['vis'] and '의료광고 법규' in med['txt'], med['txt'][:80])
    await pg.select_option('#cwCategory', '식당·맛집')
    # 생성 실패 시 이용량 복구 테스트
    await pg.evaluate("""() => { window.__origGen = BOSS_DATA.generateCopy; BOSS_DATA.generateCopy = function(){ throw new Error('테스트 실패'); }; }""")
    await pg.click('#btnCwGenerate')
    await pg.wait_for_timeout(300)
    rec = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const u = s['storeData'][s['currentStoreId']]['usage']; const k = Object.keys(u)[0]; return { copy: u[k].copy, toast: document.getElementById('toast').textContent, hint: document.getElementById('cwQuotaHint').textContent }; })()")
    check(T, '생성 실패 시 차감 이용량 복구 + 안내', rec['copy'] == 1 and '복구' in rec['toast'], rec)
    await pg.evaluate("() => { BOSS_DATA.generateCopy = window.__origGen; }")

    # ---- 할인 쿠폰 ----
    await pg.goto(BASE + '/#coupons', wait_until='load')
    await pg.wait_for_timeout(2600)
    cp_types = await pg.locator('#couponTypeGrid .chip').count()
    check(T, '쿠폰 10종 선택 UI', cp_types == 10, cp_types)
    await pg.fill('#cpName', '3,000원 할인 쿠폰')
    await pg.fill('#cpBenefit', '3,000원 할인 (1인 1매)')
    await pg.fill('#cpQty', '1')
    await pg.fill('#cpMin', '10000')
    await pg.click('#btnCouponCreate')
    await pg.wait_for_timeout(500)
    cp = await pg.evaluate("""() => {
      const card = document.querySelector('#couponList .coupon-card');
      const cv = card ? card.querySelector('canvas.cp-qr') : null;
      return { n: document.querySelectorAll('#couponList .coupon-card').length, code: card ? card.querySelector('.coupon-code').textContent : '',
        name: card ? card.querySelector('.coupon-name').textContent : '', benefit: card ? card.querySelector('.coupon-benefit').textContent : '',
        qr: cv ? cv.toDataURL('image/png') : '', qrW: cv ? cv.width : 0,
        useDisabled: card ? card.querySelector('[data-act="coupon-use"]').disabled : null,
        foot: card ? card.querySelector('.cf-l').textContent : '', count: document.getElementById('couponCount').textContent };
    }""")
    qr_data = ''
    try:
        qr_data = decode_qr_from_dataurl(cp['qr'])
    except Exception as e:
        qr_data = 'ERR ' + str(e)[:100]
    check(T, '쿠폰 발행: 고유번호 + 3,000원 할인 카드', cp['n'] == 1 and cp['code'].startswith('BA-') and len(cp['code']) == 12 and cp['benefit'].startswith('3,000원 할인'), cp)
    check(T, '쿠폰 QR 실제 디코드 가능 (스캔 내용 일치)', qr_data == 'BOSS-AI-COUPON:' + cp['code'], {'decoded': qr_data, 'code': cp['code']})
    await pg.wait_for_timeout(2900)
    await pg.evaluate("document.querySelector('#couponList .coupon-card').scrollIntoView({block:'center'})")
    await pg.wait_for_timeout(300)
    await shot(pg, 'boss_ai_coupon.png')
    await pg.click('#couponList [data-act="coupon-use"]')
    await pg.wait_for_timeout(300)
    after = await pg.evaluate("""() => { const card = document.querySelector('#couponList .coupon-card'); return { used: card.classList.contains('used'), disabled: card.querySelector('[data-act="coupon-use"]').disabled, btn: card.querySelector('[data-act="coupon-use"]').textContent, foot: card.querySelector('.cf-l').textContent, badge: card.querySelector('.coupon-type').textContent }; }""")
    check(T, '쿠폰 사용 처리 → 사용 완료·버튼 비활성(중복 차단)', after['used'] and after['disabled'] and '사용 완료' in after['btn'] and '중복 사용 불가' in after['foot'], after)
    # 강제 재클릭 시도 → 상태 변화 없음
    await pg.evaluate("document.querySelector('#couponList [data-act=\"coupon-use\"]').click()")
    await pg.wait_for_timeout(200)
    used_cnt = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s['storeData'][s['currentStoreId']]; return sd['coupons'][0].usedCount; })()")
    check(T, '중복 사용 차단 — usedCount 1 유지', used_cnt == 1, used_cnt)

    # ---- 요금제·결제 ----
    await pg.goto(BASE + '/#pricing', wait_until='load')
    await pg.wait_for_timeout(2600)
    pr = await pg.evaluate("""() => ({
      cards: Array.from(document.querySelectorAll('#pricingPlans .plan-card')).map(c => c.textContent.replace(/\\s+/g,' ').trim()),
      current: (document.querySelector('#pricingPlans .plan-card.current .plan-name')||{}).textContent.replace(/\\s+/g,' ').trim(),
      usage: document.getElementById('pricingUsage').textContent.replace(/\\s+/g,' ').trim(),
      reco: Array.from(document.querySelectorAll('#pricingPlans .plan-card')).filter(c => c.querySelector('.badge-red') && c.querySelector('.badge-red').textContent.includes('추천')).map(c => (c.querySelector('.plan-name')||{}).textContent.replace(/\\s+/g,' ').trim()),
      unlimited: document.body.textContent.includes('무제한')
    })""")
    prices_ok = all(any(t in c for c in pr['cards']) for t in ['0원', '9,900원', '29,900원', '49,900원']) and len(pr['cards']) == 4
    check(T, '요금제 4종 가격 표시 (0/9,900/29,900/49,900원)', prices_ok, [c[:34] for c in pr['cards']])
    check(T, '프리미엄(29,900원) 추천 배지 · 무제한 표현 없음', any('프리미엄' in r for r in pr['reco']) and not pr['unlimited'], pr['reco'])
    check(T, '이번 달 사용 현황·한도 게이지 (광고 이미지 3/3, 홍보글 1/5)', '광고 이미지' in pr['usage'] and '3 / 3' in pr['usage'] and '1 / 5' in pr['usage'] and '한도 도달' in pr['usage'], pr['usage'][:200])
    check(T, '결제 시뮬레이션 안내 문구', '결제 시뮬레이션' in await pg.evaluate("document.querySelector('#screen-pricing .notice-blue').textContent"), '')
    await shot(pg, 'boss_ai_pricing.png')
    # 프리미엄으로 변경
    await pg.click('#pricingPlans [data-act="plan-select"][data-id="premium"]')
    await pg.wait_for_timeout(300)
    modal = await pg.evaluate("({ show: document.getElementById('overlay').classList.contains('show'), title: document.getElementById('sheetTitle').textContent })")
    check(T, '요금제 변경 확인 시트(시뮬레이션 안내)', modal['show'] and '프리미엄' in modal['title'], modal)
    await pg.click('#sheetFoot [data-act="confirm-yes"]')
    await pg.wait_for_timeout(400)
    after_plan = await pg.evaluate("""() => ({ current: (document.querySelector('#pricingPlans .plan-card.current .plan-name')||{}).textContent.replace(/\\s+/g,' ').trim(),
      usage: document.getElementById('pricingUsage').textContent.replace(/\\s+/g,' ').trim(),
      hint: document.getElementById('adQuotaHint').textContent,
      state: (() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s['storeData'][s['currentStoreId']].planId; })() })""")
    check(T, '요금제 변경 → 프리미엄 적용·한도 갱신 (광고 3/60, 홍보글 1/100)', '프리미엄' in after_plan['current'] and after_plan['state'] == 'premium' and '3 / 60' in after_plan['usage'] and '1 / 100' in after_plan['usage'], after_plan['usage'][:160])

    # ---- 외부 연동 표시 확인 (쇼츠·SNS·문자·우리동네) ----
    await pg.goto(BASE + '/#shorts', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.fill('#shProduct', '국내산 등심 돈까스')
    await pg.click('#btnShGenerate')
    await pg.wait_for_timeout(400)
    sh = await pg.evaluate("({ vis: !document.getElementById('shortsResult').hidden, scenes: document.querySelectorAll('#shortsOut .sb-scene').length, txt: document.getElementById('screen-shorts').textContent.replace(/\\s+/g,' ') })")
    check(T, 'AI 쇼츠(2단계) 스토리보드 미리보기 + 외부 연동 표시', sh['vis'] and sh['scenes'] >= 4 and '2단계' in sh['txt'] and '외부 연동 필요' in sh['txt'], {'scenes': sh['scenes']})
    await pg.goto(BASE + '/#sns', wait_until='load')
    await pg.wait_for_timeout(2600)
    sns = await pg.evaluate("({ cards: document.querySelectorAll('#snsChannels .sns-card').length, txt: document.getElementById('snsChannels').textContent.replace(/\\s+/g,' '), ext: document.querySelectorAll('#snsChannels .badge-ext').length, tabs: Array.from(document.querySelectorAll('#snsTrackSwitch .track-tab')).map(function(b){return b.textContent.replace(/\\s+/g,' ').trim();}), gblog: !!document.querySelector('#snsChannels [data-ch=\"gblog\"]'), naverOne: !!document.querySelector('#snsChannels [data-act=\"sns-naver-open\"]'), panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ') })")
    check(T, 'SNS 홍보 8채널 + 투트랙(트랙 A/B) + 구글 블로그·네이버 원터치 + 예약 게시 [외부 연동] 표시', sns['cards'] == 8 and '외부 연동' in sns['txt'] and '복사·다운로드' in sns['txt'] and len(sns['tabs']) == 2 and sns['gblog'] and sns['naverOne'] and '공식 채널 소개 신청' in sns['panel'], {'cards': sns['cards'], 'ext': sns['ext'], 'tabs': sns['tabs']})
    await pg.goto(BASE + '/#sms', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.fill('#smsContent', '이번 주말까지 국내산 등심 돈까스 9,900원 특가!')
    await pg.click('#btnSmsGenerate')
    await pg.wait_for_timeout(300)
    sms = await pg.evaluate("({ vis: !document.getElementById('smsResult').hidden, text: document.getElementById('smsPreview').textContent, meta: document.getElementById('smsMeta').textContent.replace(/\\s+/g,' ') })")
    check(T, '홍보 문자: AI 문구 + [광고] 표시·수신거부 자동 삽입', sms['vis'] and sms['text'].startswith('[광고]') and '무료수신거부' in sms['text'] and '9,900원' in sms['text'] and '국내산 등심 돈까스' in sms['text'] and 'LMS' in sms['meta'], {'text': sms['text'][:160], 'meta': sms['meta']})
    await pg.click('[data-act="sms-send"]')
    await pg.wait_for_timeout(300)
    smssheet = await pg.evaluate("document.getElementById('sheetTitle').textContent")
    check(T, '문자 실제 발송 [외부 연동 필요] 안내', '외부 연동' in smssheet, smssheet)
    await pg.click('#sheetFoot [data-act="close-sheet"]')
    await pg.goto(BASE + '/#local-promo', wait_until='load')
    await pg.wait_for_timeout(2600)
    loc = await pg.evaluate("document.getElementById('screen-local-promo').textContent.replace(/\\s+/g,' ')")
    check(T, '우리동네 홍보 허브 + [공식 API 연동 예정] 표시', '우리동네 모아' in loc and '공식 API 연동 예정' in loc, '')

    # ---- 기타 실동작 간단 점검 (고객·예약·매출·상담·전체메뉴) ----
    await pg.goto(BASE + '/#customers', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.click('[data-act="cust-add-open"]')
    await pg.wait_for_timeout(250)
    await pg.fill('#cfName', '홍길동')
    await pg.fill('#cfPhone', '01055556666')
    await pg.select_option('#cfGrade', 'vip')
    await pg.fill('#cfMemo', '매운 것 못 드심')
    await pg.click('#sheetFoot [data-act="cust-save"]')
    await pg.wait_for_timeout(350)
    cust = await pg.evaluate("({ n: document.querySelectorAll('#custList .cust-card').length, txt: document.getElementById('custList').textContent.replace(/\\s+/g,' ') })")
    check(T, '단골고객 추가(등급·메모·수신동의)', cust['n'] == 1 and '홍길동' in cust['txt'] and 'VIP' in cust['txt'] and '수신동의' in cust['txt'], '')

    await pg.goto(BASE + '/#reservations', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.click('#resSwitch')
    await pg.wait_for_timeout(200)
    await pg.fill('#resName', '김손님')
    await pg.fill('#resTime', '14:30')
    await pg.click('[data-act="res-add"]')
    await pg.wait_for_timeout(350)
    res = await pg.evaluate("document.querySelectorAll('#resList .res-card').length")
    await pg.click('#resList [data-act="res-approve"]')
    await pg.wait_for_timeout(300)
    res2 = await pg.evaluate("document.getElementById('resList').textContent.replace(/\\s+/g,' ')")
    check(T, '예약 관리: ON/OFF + 접수 → 승인', res == 1 and '승인' in res2 and '김손님' in res2, res2[:100])

    await pg.goto(BASE + '/#sales', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.fill('#saleAmount', '480000')
    await pg.fill('#saleMemo', '주말 점심 특수')
    await pg.click('[data-act="sale-add"]')
    await pg.wait_for_timeout(350)
    sales = await pg.evaluate("({ kpi: document.getElementById('salesStats').textContent.replace(/\\s+/g,' '), chart: document.querySelectorAll('#salesChart .chart-col').length, tip: document.getElementById('salesAiTip').textContent.replace(/\\s+/g,' ').trim().length, list: document.getElementById('salesList').textContent })")
    check(T, '매출 분석: 입력 → 막대 차트 + AI 제안', '이번 달 매출' in sales['kpi'] and '480,000원' in sales['kpi'] and sales['chart'] == 7 and sales['tip'] > 10 and '480,000원' in sales['list'], sales['kpi'][:120])

    await pg.goto(BASE + '/#ai-consult', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.fill('#calcCost', '4500')
    await pg.fill('#calcPrice', '9900')
    await pg.fill('#calcFixed', '3200000')
    await pg.click('[data-act="calc-run"]')
    await pg.wait_for_timeout(200)
    await pg.click('#consultPresets [data-i="0"]')
    await pg.wait_for_timeout(200)
    cons = await pg.evaluate("({ calc: document.getElementById('calcResult').textContent.replace(/\\s+/g,' '), log: document.getElementById('consultLog').textContent.replace(/\\s+/g,' '), screen: document.getElementById('screen-ai-consult').textContent.replace(/\\s+/g,' ') })")
    check(T, 'AI 상담: 손익분기점 계산 + Q&A + 매출 보장 금지 명시', '5,400원' in cons['calc'] and '54.5' in cons['calc'] and '593' in cons['calc'] and '보장하지 않습니다' in cons['screen'] and 'Q.' in cons['log'], cons['calc'][:120])

    await pg.goto(BASE + '/#menu', wait_until='load')
    await pg.wait_for_timeout(2600)
    menu = await pg.evaluate("({ hash: location.hash, groups: document.querySelectorAll('#screen-menu .menu-group').length, txt: document.getElementById('screen-menu').textContent.replace(/\\s+/g,' '), navOn: (document.querySelector('#bottomNav .nav-item.on')||{}).textContent.replace(/\\s+/g,' ').trim() })")
    check(T, '전체메뉴 화면: AI 홍보센터/매장 운영센터/회원 및 결제/고객지원/설정 그룹', menu['hash'] == '#menu' and menu['groups'] == 2 and all(t in menu['txt'] for t in ['회원 및 결제', '고객지원', '설정', 'AI 홍보센터', '매장 운영센터']) and menu['navOn'] == '전체메뉴', menu['navOn'])
    await shot(pg, 'boss_ai_menu.png')

    # ---- 새로고침 후 유지 + 홈 오늘 현황 반영 확인 ----
    await pg.goto(BASE + '/#home', wait_until='load')
    await pg.wait_for_timeout(2600)
    persist = await pg.evaluate("""() => ({ hash: location.hash, plan: document.querySelector('#homeWelcome').textContent.replace(/\\s+/g,' '),
      today: document.getElementById('homeToday').textContent.replace(/\\s+/g,' '), recent: document.querySelectorAll('#homeRecent .recent-item').length,
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, store: localStorage.getItem('boss_ai_v1') ? JSON.parse(localStorage.getItem('boss_ai_v1')).stores.length : 0 })""")
    check(T, '새로고침 후 로그인·매장·요금제·데이터 유지', persist['hash'] == '#home' and '프리미엄회원' in persist['plan'] and persist['store'] == 1, persist['plan'][:80])
    check(T, '홈 오늘의 현황: 실제 데이터 반영 (매출 480,000원·쿠폰 1건 사용·신규고객 1명)', '480,000원' in persist['today'] and '1건 사용' in persist['today'] and '1명' in persist['today'], persist['today'][:180])
    check(T, '홈 최근 제작물 최대 3개 표시', 1 <= persist['recent'] <= 3, persist['recent'])
    await shot(pg, 'boss_ai_home_after.png')

    check(T, '모바일 390 전체 콘솔 에러 0', len(errs) == 0, errs[:6])
    await ctx.close()


# ==========================================================================
# B) 980×2120 Android 인앱 WebView
# ==========================================================================
async def run_webview(b):
    T = 'B 980 WebView'
    ctx = await b.new_context(viewport={'width': 980, 'height': 2120}, screen={'width': 390, 'height': 844},
                              is_mobile=False, has_touch=True, device_scale_factor=1, user_agent=ANDROID_UA)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await pg.goto(BASE + '/', wait_until='load')
    await pg.wait_for_timeout(2600)
    # 원클릭 체험(소셜 로그인 → 체험)으로 홈까지
    await pg.click('[data-act="social"][data-p="카카오"]')
    await pg.wait_for_timeout(300)
    await pg.click('[data-act="quick-demo"]')
    await pg.wait_for_timeout(600)
    await pg.wait_for_timeout(2900)
    m = await pg.evaluate(r"""() => {
      const de = document.documentElement, cs = getComputedStyle(de);
      const app = document.querySelector('.app-shell').getBoundingClientRect();
      const body = document.body.getBoundingClientRect();
      const root = document.querySelector('.screen.active');
      let maxRight = 0;
      (root ? root.querySelectorAll('*') : []).forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && r.right > maxRight) maxRight = r.right; });
      const pts = [80, 700, 1500, 2050].map(y => { const el = document.elementFromPoint(innerWidth - 4, y); return el ? !!(el.closest && el.closest('.app-shell')) : false; });
      const nav = document.getElementById('bottomNav').getBoundingClientRect();
      return { cls: de.className, zoom: parseFloat(cs.zoom) || 1, iw: innerWidth, ih: innerHeight,
        wmz: de.style.getPropertyValue('--moa-wm-z'), wmw: de.style.getPropertyValue('--moa-wm-w'), wmh: de.style.getPropertyValue('--moa-wm-h'),
        appRight: Math.round(app.right), appW: Math.round(app.width), bodyW: Math.round(body.width),
        maxRight: Math.round(maxRight), rightGap: Math.round(innerWidth - Math.max(maxRight, app.right)),
        navRight: Math.round(nav.right), navW: Math.round(nav.width), navBottom: Math.round(nav.bottom),
        scrollW: de.scrollWidth, clientW: de.clientWidth, bodyScrollW: document.body.scrollWidth,
        pts, hash: location.hash, active: (root || {}).id,
        sideNavDisplay: getComputedStyle(document.getElementById('sideNav')).display,
        menuCols: getComputedStyle(document.getElementById('menuGridAi')).gridTemplateColumns.split(' ').filter(Boolean).length
      };
    }""")
    check(T, 'moa-wide-mobile 활성 · zoom 적용', ('moa-wide-mobile' in m['cls']) and 2.3 < m['zoom'] < 2.7 and m['wmz'] != '', m)
    check(T, '980px 화면을 꽉 채움 — 오른쪽 흰 여백 0px', m['rightGap'] <= 2 and abs(m['appRight'] - 980) <= 2 and all(m['pts']) and abs(m['navRight'] - 980) <= 3, {'rightGap': m['rightGap'], 'appRight': m['appRight'], 'navRight': m['navRight'], 'pts': m['pts']})
    check(T, 'WebView 가로 넘침 없음 · 모바일 레이아웃 유지(사이드바 숨김, 메뉴 3열)', m['scrollW'] <= m['clientW'] + 2 and m['sideNavDisplay'] == 'none' and m['menuCols'] == 3, {'scrollW': m['scrollW'], 'clientW': m['clientW'], 'side': m['sideNavDisplay'], 'cols': m['menuCols']})
    check(T, 'WebView 체험 계정 홈 진입', m['hash'] == '#home' and m['active'] == 'screen-home', {'hash': m['hash'], 'active': m['active']})
    await shot(pg, 'boss_ai_webview980.png')
    check(T, 'WebView 콘솔 에러 0', len(errs) == 0, errs[:5])
    await ctx.close()


# ==========================================================================
# C) 1280×800 PC — 앱 3단 레이아웃 + 관리자(/admin/)
# ==========================================================================
async def run_pc(b):
    T = 'C 1280 PC'
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, screen={'width': 1280, 'height': 800}, accept_downloads=True)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)

    # 앱: 원클릭 체험으로 홈 진입
    await pg.goto(BASE + '/', wait_until='load')
    await pg.wait_for_timeout(2600)
    await pg.click('[data-act="social"][data-p="카카오"]')
    await pg.wait_for_timeout(250)
    await pg.click('[data-act="quick-demo"]')
    await pg.wait_for_timeout(700)
    await pg.wait_for_timeout(2900)
    pc = await pg.evaluate(r"""() => {
      const de = document.documentElement;
      const side = document.getElementById('sideNav');
      const sideItems = Array.from(side.querySelectorAll('.sn-item')).map(b => b.textContent.replace(/\s+/g,' ').trim());
      const sideRect = side.getBoundingClientRect();
      const left = document.querySelector('.home-col-left').getBoundingClientRect();
      const aside = document.querySelector('.home-aside').getBoundingClientRect();
      const asideCards = Array.from(document.querySelectorAll('.home-aside .aside-card')).map(e => e.querySelector('h3').textContent.replace(/\s+/g,' ').trim());
      const nav = document.getElementById('bottomNav');
      return { cls: de.className, sideDisplay: getComputedStyle(side).display, sideW: Math.round(sideRect.width), sideRight: Math.round(sideRect.right),
        sideItems, asideDisplay: getComputedStyle(document.querySelector('.home-aside')).display,
        left: {x: Math.round(left.x), w: Math.round(left.width)}, aside: {x: Math.round(aside.x), w: Math.round(aside.width), right: Math.round(aside.right)},
        asideCards, navDisplay: getComputedStyle(nav).display,
        overflow: Math.max(de.scrollWidth, document.body.scrollWidth) - innerWidth, hash: location.hash,
        topbarH: Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
        welcome: document.getElementById('homeWelcome').textContent.replace(/\s+/g,' ').slice(0,120)
      };
    }""")
    need_side = ['홈', 'AI 홍보센터', '고객관리', '매장관리', '예약관리', '매출관리', '결제관리', '고객지원', '설정']
    check(T, 'PC(1280) desktop-layout · 왼쪽 고정 사이드바 표시', 'desktop-layout' in pc['cls'] and pc['sideDisplay'] == 'flex' and 200 <= pc['sideW'] <= 260 and pc['sideRight'] <= 260, {'w': pc['sideW'], 'right': pc['sideRight']})
    check(T, '사이드바 메뉴 구성(홈·AI 홍보센터·고객관리·매장관리·예약관리·매출관리·결제관리·고객지원·설정)', all(any(n in i for i in pc['sideItems']) for n in need_side), pc['sideItems'])
    check(T, 'PC 3단 배치: 본문 + 오른쪽 보조 영역(AI 추천 홍보·이용량·오늘 일정)', pc['asideDisplay'] == 'flex' and pc['left']['x'] >= pc['sideRight'] - 2 and pc['aside']['x'] >= pc['left']['x'] + pc['left']['w'] and len(pc['asideCards']) == 3 and 'AI 추천 홍보' in pc['asideCards'][0] and '이용량' in pc['asideCards'][1] and '오늘 일정' in pc['asideCards'][2], {'left': pc['left'], 'aside': pc['aside'], 'cards': pc['asideCards']})
    check(T, 'PC 하단탭 숨김 · 가로 넘침 0px · 홈 진입', pc['navDisplay'] == 'none' and pc['overflow'] <= 1 and pc['hash'] == '#home', {'overflow': pc['overflow']})
    await shot(pg, 'boss_ai_pc_home.png')

    # 관리자 페이지
    await pg.goto(BASE + '/admin/', wait_until='load')
    await pg.wait_for_timeout(800)
    ad = await pg.evaluate(r"""() => {
      const q = s => document.querySelector(s); const txt = s => (q(s)?q(s).textContent.replace(/\s+/g,' ').trim():'');
      const seeded = JSON.parse(localStorage.getItem('boss_ai_v1')).admin.seeded;
      return { hash: location.hash, sampleBar: txt('#sampleBar'), kpis: Array.from(document.querySelectorAll('#dashKpis .ad-kpi')).map(e => e.textContent.replace(/\s+/g,' ').trim()),
        costs: Array.from(document.querySelectorAll('#dashCosts .ad-kpi')).map(e => e.textContent.replace(/\s+/g,' ').trim()),
        chartCols: document.querySelectorAll('#dashRevChart .col').length, chartBars: document.querySelectorAll('#dashRevChart .cb').length,
        planDist: document.querySelectorAll('#dashPlanDist .hbar').length, catDist: document.querySelectorAll('#dashCatDist .hbar').length, regDist: document.querySelectorAll('#dashRegionDist .hbar').length,
        seeded, recentRows: document.querySelectorAll('#dashRecentPay tbody tr').length,
        overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
        sidebar: document.getElementById('sideNav') ? getComputedStyle(document.getElementById('sideNav')).display : 'none'
      };
    }""")
    check(T, '관리자 첫 접속 시 샘플 시드 1회 생성 + 상단 샘플 안내 띠', ad['seeded'] is True and '샘플 데이터' in ad['sampleBar'], ad['sampleBar'][:80])
    kpi_txt = ' | '.join(ad['kpis'])
    need_k = ['전체 가입자', '이번 달 신규', '무료 회원', '유료 회원', '유료 전환율', '오늘 결제금액', '이번 달 결제금액', '올해 결제금액']
    check(T, '대시보드 지표 카드 8종 + 실제 수치', len(ad['kpis']) == 8 and all(k in kpi_txt for k in need_k) and '명' in kpi_txt, [k[:26] for k in ad['kpis']])
    cost_txt = ' | '.join(ad['costs'])
    check(T, '비용·예상 영업이익 카드(AI·문자·서버비)', len(ad['costs']) == 5 and all(k in cost_txt for k in ['AI 비용', '문자 비용', '서버비', '예상 영업이익', '이번 달 매출']), [c[:26] for c in ad['costs']])
    check(T, '막대 그래프(월별 12개월) + 업종별·지역별·요금제별 분포', ad['chartCols'] == 12 and ad['chartBars'] == 12 and ad['planDist'] == 4 and ad['catDist'] >= 3 and ad['regDist'] >= 3 and ad['recentRows'] >= 1, {'cols': ad['chartCols'], 'plan': ad['planDist'], 'cat': ad['catDist'], 'reg': ad['regDist']})
    check(T, '관리자 1280 가로 넘침 0px', ad['overflow'] <= 1, ad['overflow'])
    await shot(pg, 'boss_ai_admin.png')
    await shot(pg, 'boss_ai_admin_full.png', full=True)

    # 회원 관리: 검색/요금제 변경/이용 제한
    await pg.click('.ad-tab[data-tab="members"]')
    await pg.wait_for_timeout(300)
    mem0 = await pg.evaluate("({ rows: document.querySelectorAll('#memTable tbody tr').length, count: document.getElementById('membersCount').textContent })")
    check(T, '회원 관리 목록(68 샘플+실제) 표시', mem0['rows'] >= 69 and '실제' in mem0['count'], mem0)
    await pg.fill('#memSearch', '오리온 분식')
    await pg.wait_for_timeout(250)
    mem1 = await pg.evaluate("({ rows: document.querySelectorAll('#memTable tbody tr').length, txt: document.querySelector('#memTable tbody').textContent.replace(/\\s+/g,' ') })")
    check(T, '회원 검색 동작', 1 <= mem1['rows'] <= 3 and '오리온 분식' in mem1['txt'], {'rows': mem1['rows']})
    await pg.fill('#memSearch', '')
    await pg.wait_for_timeout(200)
    # 첫 샘플 회원(무료) 요금제를 베이직으로 변경
    await pg.evaluate("""() => { const sel = document.querySelector('#memTable select[data-act="mem-plan"]'); sel.value = 'basic'; sel.dispatchEvent(new Event('change', { bubbles: true })); }""")
    await pg.wait_for_timeout(350)
    mem2 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const m = s.admin.seed.members.find(x => x.planId === 'basic'); return { hasBasic: !!m, toast: document.getElementById('adToast').textContent }; })()")
    check(T, '회원 요금제 변경 (무료→베이직) 저장·반영', mem2['hasBasic'] and '변경' in mem2['toast'], mem2['toast'])
    # 이용 제한 토글
    await pg.evaluate("document.querySelector('#memTable [data-act=\"mem-restrict\"]').click()")
    await pg.wait_for_timeout(300)
    mem3 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s.admin.seed.members.filter(m => m.restricted).length; })()")
    check(T, '회원 이용 제한 토글', mem3 >= 1, mem3)

    # 요금제 수정 → 본 앱 실시간 반영
    await pg.click('.ad-tab[data-tab="plans"]')
    await pg.wait_for_timeout(300)
    await pg.evaluate("""() => {
      const card = document.querySelector('.ad-plan[data-plan="basic"]');
      card.querySelector('[data-plan-field="price"]').value = '12000';
      card.querySelector('[data-plan-field="copy"]').value = '35';
      card.querySelector('[data-plan-field="image"]').value = '18';
      document.querySelector('[data-act="plans-save"]').click();
    }""")
    await pg.wait_for_timeout(350)
    pl = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const p = s.plans.find(x => x.id === 'basic'); return { price: p.price, copy: p.limits.copy, image: p.limits.image, toast: document.getElementById('adToast').textContent }; })()")
    check(T, '요금제 가격·한도 수정 저장 (베이직 12,000원/35회/18회)', pl['price'] == 12000 and pl['copy'] == 35 and pl['image'] == 18, pl)

    # 공지사항 등록
    await pg.click('.ad-tab[data-tab="notices"]')
    await pg.wait_for_timeout(250)
    await pg.fill('#ntTitle', '테스트 공지: 설 연휴 운영 안내')
    await pg.fill('#ntBody', '설 연휴 기간에도 사장님 AI는 정상 운영됩니다.')
    await pg.click('[data-act="notice-save"]')
    await pg.wait_for_timeout(350)
    nt = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return { n: s.notices.length, title: s.notices[0].title, list: document.getElementById('noticeList').textContent.includes('설 연휴 운영 안내') }; })()")
    check(T, '공지사항 작성·등록', nt['title'] == '테스트 공지: 설 연휴 운영 안내' and nt['list'], nt)

    # 원가·단가 수정
    await pg.click('.ad-tab[data-tab="costs"]')
    await pg.wait_for_timeout(250)
    await pg.fill('#costSms', '20')
    await pg.click('[data-act="costs-save"]')
    await pg.wait_for_timeout(300)
    cs = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return { sms: s.admin.settings.smsCost, calc: document.getElementById('costCalc').textContent.replace(/\\s+/g,' ').slice(0,160) }; })()")
    check(T, 'AI API·문자 단가 수정 저장 + 원가 재계산', cs['sms'] == 20 and '홍보 문자' in cs['calc'], cs['sms'])

    # CSV 다운로드 4종
    await pg.click('.ad-tab[data-tab="export"]')
    await pg.wait_for_timeout(250)
    csv_results = {}
    for act in ['csv-members', 'csv-payments', 'csv-report', 'csv-costs']:
        try:
            async with pg.expect_download(timeout=8000) as dl_info:
                await pg.click('[data-act="%s"]' % act)
            d = await dl_info.value
            p = await d.path()
            content = open(p, 'rb').read() if p else b''
            text = content.decode('utf-8-sig', errors='replace')
            csv_results[act] = {'file': d.suggested_filename, 'bytes': len(content), 'bom': content[:3] == b'\xef\xbb\xbf', 'head': text.split('\r\n')[0], 'rows': len([x for x in text.split('\r\n') if x.strip()]) - 1}
        except Exception as e:
            csv_results[act] = {'error': str(e)[:150]}
    ok_csv = all(('error' not in csv_results[a]) and csv_results[a]['bom'] and csv_results[a]['file'].endswith('.csv') and csv_results[a]['rows'] >= 1 and csv_results[a]['bytes'] > 40 for a in csv_results)
    check(T, 'CSV 4종 실제 파일 다운로드 (회원·결제·월별·원가, UTF-8 BOM)', ok_csv, csv_results)

    # 본 앱 요금제 화면에 수정 내용 실시간 반영 확인
    await pg.goto(BASE + '/#pricing', wait_until='load')
    await pg.wait_for_timeout(2600)
    ref = await pg.evaluate("({ txt: document.getElementById('pricingPlans').textContent.replace(/\\s+/g,' '), notice: document.getElementById('screen-pricing').textContent.includes('테스트 공지') })")
    check(T, '관리자 요금제 수정 → 본 앱 #pricing에 반영 (베이직 12,000원·홍보글 35회)', '12,000원' in ref['txt'] and '월 35회' in ref['txt'] and '월 18회' in ref['txt'], ref['txt'][:220])
    await pg.goto(BASE + '/#home', wait_until='load')
    await pg.wait_for_timeout(2600)
    hn = await pg.evaluate("document.getElementById('homeNotices').textContent")
    check(T, '관리자 공지 등록 → 본 앱 홈 공지사항에 반영', '설 연휴 운영 안내' in hn, hn[:100])

    check(T, 'PC 콘솔 에러 0', len(errs) == 0, errs[:6])
    await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        try:
            await run_mobile(b)
            await run_webview(b)
            await run_pc(b)
        finally:
            await b.close()
    passed = sum(1 for r in RESULTS if r['pass'])
    total = len(RESULTS)
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump({'passed': passed, 'total': total, 'results': RESULTS}, f, ensure_ascii=False, indent=1)
    print('\n==== SUMMARY: %d / %d passed ====' % (passed, total))
    fails = [r for r in RESULTS if not r['pass']]
    for r in fails:
        print('FAIL [' + r['tag'] + '] ' + r['name'] + ' — ' + str(r['detail'])[:500])
    sys.exit(0 if not fails else 1)


asyncio.run(main())

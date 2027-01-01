# -*- coding: utf-8 -*-
"""사장님 AI — 앱 설치 QR · QR 스캔(#store-qr) 로컬 검증 (Playwright)
- 진입: 전체메뉴 · 매장 관리 · #coupons 상단 QR 스캔 버튼
- ① 손님용 앱 설치 QR(실제 스캔 가능 — OpenCV로 포스터 QR 디코드 일치) · 포스터 PNG 1080×1440 다운로드 · 주소 복사/공유
- ② QR 스캔: 카메라 미지원/권한 거부 안내 · 사진 파일(BarcodeDetector 스텁) · 쿠폰 번호 직접 입력 → 쿠폰 조회·사용 처리(중복 방지) · 링크 QR 미리보기/열기/복사
- 390×844 + 980×2120 Android 인앱 WebView
실행: LD_LIBRARY_PATH=/workspace/.libs/root/lib/x86_64-linux-gnu:/workspace/.libs/root/usr/lib/x86_64-linux-gnu \
      python3 work/boss-ai/_verify/verify_store_qr.py
"""
import asyncio, base64, functools, http.server, io, json, os, socketserver, sys, threading
import urllib.parse
from playwright.async_api import async_playwright
from PIL import Image

ROOT = '/workspace/work/boss-ai'
BROWSER_DIR = '/workspace/browser'
OUT_JSON = '/workspace/work/boss-ai/_verify/verify_store_qr_result.json'
PORT = 8136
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


OPEN_STUB = """
window.__opened = [];
window.open = function (u, t, f) { window.__opened.push({ u: u, t: t, f: f || null }); return { opener: null }; };
"""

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


def decode_qr_png(png_bytes):
    import cv2, numpy as np
    img = cv2.imdecode(np.frombuffer(png_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    data, pts, _ = cv2.QRCodeDetector().detectAndDecode(img)
    return data


def decode_poster(data_url):
    raw = base64.b64decode(data_url.split(',')[1])
    return decode_qr_png(raw)


async def login_demo(pg, wait_after=900):
    await pg.goto(BASE + '/', wait_until='domcontentloaded')
    await pg.wait_for_timeout(2600)
    await pg.click('[data-act="social"][data-p="카카오"]')
    await pg.wait_for_timeout(300)
    await pg.click('[data-act="quick-demo"]')
    await pg.wait_for_timeout(wait_after)


async def poster_shot(pg):
    return await pg.evaluate("document.getElementById('sqrPoster').toDataURL('image/png')")


async def run_390(b):
    T = 'QR 390'
    ctx = await b.new_context(
        viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
        is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True)
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_demo(pg)

    # ---- 진입 경로 3곳 ----
    await pg.click('#bottomNav [data-route="menu"]')
    await pg.wait_for_timeout(500)
    menu_btn = await pg.locator('#screen-menu [data-route="store-qr"]').count()
    menu_txt = await pg.evaluate("(document.querySelector('#screen-menu [data-route=\"store-qr\"]')||{}).textContent || ''")
    await pg.click('#screen-menu [data-route="store-qr"]')
    await pg.wait_for_timeout(600)
    entry1 = await pg.evaluate("({ hash: location.hash, active: (document.querySelector('.screen.active')||{}).id, title: (document.querySelector('#topbar .subbar-title')||{}).textContent || '', ready: !!document.getElementById('sqrPoster') })")
    check(T, '전체메뉴 → 앱 설치 QR 버튼 → #store-qr 진입', menu_btn == 1 and '앱 설치 QR' in menu_txt and entry1['hash'] == '#store-qr' and entry1['active'] == 'screen-store-qr' and entry1['title'] == '앱 설치 QR · 스캔' and entry1['ready'], {'menu': menu_txt.strip(), 'entry': entry1})
    # 매장 관리 경유
    await pg.evaluate("window.BOSS_AI.go('store-manage')")
    await pg.wait_for_timeout(400)
    sm_btn = await pg.locator('#screen-store-manage [data-act="qr-open"]').count()
    await pg.click('#screen-store-manage [data-act="qr-open"]')
    await pg.wait_for_timeout(600)
    entry2 = await pg.evaluate("location.hash")
    check(T, '매장 관리 화면 → 앱 설치 QR · 스캔 열기 버튼 → #store-qr', sm_btn == 1 and entry2 == '#store-qr', entry2)
    # 쿠폰 상단 QR 스캔 버튼
    await pg.evaluate("window.BOSS_AI.go('coupons')")
    await pg.wait_for_timeout(400)
    cp_btn = await pg.evaluate("(document.querySelector('#screen-coupons [data-act=\"qr-open\"][data-focus=\"scan\"]')||{}).textContent || ''")
    await pg.click('#screen-coupons [data-act="qr-open"][data-focus="scan"]')
    await pg.wait_for_timeout(700)
    entry3 = await pg.evaluate("({ hash: location.hash, active: (document.querySelector('.screen.active')||{}).id })")
    check(T, '#coupons 상단 [QR 스캔] 버튼 → #store-qr 진입', 'QR 스캔' in cp_btn and entry3['hash'] == '#store-qr' and entry3['active'] == 'screen-store-qr', entry3)

    # ---- ① 설치 QR 생성 (기본: 사장님 AI 주소) ----
    st0 = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const st = s.stores.find(x => x.id === s.currentStoreId);
      return { id: st.id, name: st.name, target: document.getElementById('sqrTarget').value, url: document.getElementById('sqrUrl').value, msgPh: document.getElementById('sqrMsg').placeholder,
        posterW: document.getElementById('sqrPoster').width, posterH: document.getElementById('sqrPoster').height, dlDisabled: document.getElementById('btnSqrPoster').disabled }; }""")
    exp_boss = 'https://chanho0223-cmyk.github.io/boss-ai/?ref=' + st0['id']
    exp_moa = 'https://chanho0223-cmyk.github.io/wooridongne-moa/consumer/?store=' + urllib.parse.quote(st0['name'], safe='')
    opts = await pg.evaluate("Array.from(document.querySelectorAll('#sqrTarget option')).map(o => ({ v: o.value, t: o.textContent.trim() }))")
    check(T, '1번 기본 대상 = 우리동네 모아 손님 앱 설치 주소 (?store={storeName}) · 옵션 순서(모아 → 사장님 AI → 직접 URL)', st0['target'] == 'moa' and st0['url'] == exp_moa and [o['v'] for o in opts] == ['moa', 'boss', 'custom'] and '우리동네 모아' in opts[0]['t'] and '기본' in opts[0]['t'], {'st': st0, 'opts': opts})
    check(T, '기본 안내 문구: "{매장명} 고객님, QR 찍고 우리동네 모아 설치하세요!"', st0['msgPh'] == st0['name'] + ' 고객님, QR 찍고 우리동네 모아 설치하세요!' and st0['posterW'] == 1080 and st0['posterH'] == 1440 and not st0['dlDisabled'], st0['msgPh'])
    dec_moa = decode_poster(await poster_shot(pg))
    check(T, '인쇄용 포스터 Canvas QR 실제 디코드 = 우리동네 모아 손님 앱 설치 주소(기본)', dec_moa == exp_moa, {'decoded': dec_moa, 'expect': exp_moa})
    # 주소 복사
    await pg.click('[data-act="sqr-copy-url"]')
    await pg.wait_for_timeout(300)
    clip = await pg.evaluate("navigator.clipboard.readText()")
    toast = await pg.evaluate("document.getElementById('toast').textContent")
    check(T, '설치 주소 복사 버튼 → 클립보드에 설치 주소', clip.strip() == exp_moa and '복사' in toast, clip)

    # ---- 2번 대상: 사장님 AI 주소 ----
    await pg.select_option('#sqrTarget', 'boss')
    await pg.wait_for_timeout(400)
    boss_url = await pg.evaluate("document.getElementById('sqrUrl').value")
    dec_boss = decode_poster(await poster_shot(pg))
    check(T, '2번 대상 선택: 사장님 AI 앱 주소 → 포스터 QR 디코드 일치', boss_url == exp_boss and dec_boss == exp_boss, {'url': boss_url, 'decoded': dec_boss})

    # ---- 직접 URL 입력 ----
    await pg.select_option('#sqrTarget', 'custom')
    await pg.wait_for_timeout(350)
    c0 = await pg.evaluate("({ wrap: !document.getElementById('sqrCustomWrap').hidden, url: document.getElementById('sqrUrl').value, hint: !document.getElementById('sqrUrlHint').hidden, hintTxt: document.getElementById('sqrUrlHint').textContent, dl: document.getElementById('btnSqrPoster').disabled })")
    check(T, '직접 URL: 입력칸 표시 · 빈 값이면 주소 비움·다운로드 비활성·안내', c0['wrap'] and c0['url'] == '' and c0['hint'] and 'https://' in c0['hintTxt'] and c0['dl'], c0)
    custom_url = 'https://play.google.com/store/apps/details?id=com.orion.bossai'
    await pg.fill('#sqrCustomUrl', custom_url)
    await pg.wait_for_timeout(300)
    c1 = await pg.evaluate("({ url: document.getElementById('sqrUrl').value, hint: document.getElementById('sqrUrlHint').hidden, dl: document.getElementById('btnSqrPoster').disabled })")
    dec_custom = decode_poster(await poster_shot(pg))
    check(T, '직접 URL 입력 → 주소 반영·다운로드 활성·포스터 QR 디코드 일치', c1['url'] == custom_url and c1['hint'] and not c1['dl'] and dec_custom == custom_url, {'dec': dec_custom, 'c1': c1})
    # 안내 문구 변경 → 포스터 다시 그려짐 + 저장
    before = await poster_shot(pg)
    await pg.fill('#sqrMsg', '앱 설치하고 3,000원 쿠폰 받아 가세요!')
    await pg.press('#sqrMsg', 'Tab')
    await pg.wait_for_timeout(350)
    after = await poster_shot(pg)
    saved_msg = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s.storeData[s.currentStoreId].misc.qr; })()")
    check(T, '안내 문구 변경 → 포스터 즉시 반영 + localStorage 저장', before != after and saved_msg.get('msg') == '앱 설치하고 3,000원 쿠폰 받아 가세요!' and saved_msg.get('target') == 'custom' and saved_msg.get('customUrl') == custom_url, saved_msg)
    # 포스터 PNG 다운로드
    dl_info = {}
    ok_dl = False
    try:
        async with pg.expect_download(timeout=10000) as dl:
            await pg.click('#btnSqrPoster')
        d = await dl.value
        path = await d.path()
        raw = open(path, 'rb').read() if path else b''
        img = Image.open(io.BytesIO(raw))
        dec_file = decode_qr_png(raw)
        dl_info = {'file': d.suggested_filename, 'bytes': len(raw), 'size': img.size, 'decoded': dec_file}
        ok_dl = d.suggested_filename.endswith('.png') and '앱설치QR' in d.suggested_filename and img.size == (1080, 1440) and len(raw) > 20000 and dec_file == custom_url
    except Exception as e:
        dl_info = {'error': str(e)[:200]}
    check(T, '인쇄용 포스터 PNG 다운로드(1080×1440 · 파일 속 QR 디코드 일치)', ok_dl, dl_info)
    # 기본 대상으로 복귀
    await pg.select_option('#sqrTarget', 'moa')
    await pg.wait_for_timeout(350)
    dec_back = decode_poster(await poster_shot(pg))
    check(T, '대상 되돌림(우리동네 모아 기본) → 포스터 QR 원복', dec_back == exp_moa, dec_back)
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_store_qr_local_top.png'))

    # ---- ② QR 스캔: 카메라 미지원/권한 안내 ----
    hint0 = await pg.evaluate("document.getElementById('sqrScanHint').textContent")
    check(T, '스캔 안내 문구 표시(카메라 · 사진 파일 · 쿠폰 번호 직접 입력)', ('사진' in hint0 and '직접 입력' in hint0), hint0)
    await pg.click('#btnSqrScan')
    await pg.wait_for_timeout(700)
    hint1 = await pg.evaluate("({ txt: document.getElementById('sqrScanHint').textContent, scanningBtnHidden: document.getElementById('btnSqrScan').hidden, camHidden: document.getElementById('sqrCamWrap').hidden })")
    check(T, '카메라 실패 시 카메라 화면 숨김 · 스캔 버튼 복귀 · 친절한 폴백 안내(사진·직접 입력)', hint1['camHidden'] is True and hint1['scanningBtnHidden'] is False and ('사진' in hint1['txt'] and '직접 입력' in hint1['txt']), hint1)

    # ---- 쿠폰 발행 후 직접 입력으로 스캔 ----
    await pg.evaluate("window.BOSS_AI.go('coupons')")
    await pg.wait_for_timeout(400)
    await pg.fill('#cpName', 'QR 테스트 3,000원 할인')
    await pg.fill('#cpBenefit', '3,000원 할인')
    await pg.fill('#cpQty', '2')
    await pg.click('#btnCouponCreate')
    await pg.wait_for_timeout(500)
    cpn = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; const c = sd.coupons[0]; return { code: c.code, id: c.id, name: c.name, qty: c.qty, used: c.usedCount }; })()")
    await pg.evaluate("window.BOSS_AI.go('store-qr')")
    await pg.wait_for_timeout(500)
    # 직접 입력 (접두사 없는 쿠폰번호)
    await pg.fill('#sqrManual', cpn['code'])
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(500)
    r1 = await pg.evaluate("""() => { const box = document.getElementById('sqrResult'); return { hidden: box.hidden, txt: box.textContent.replace(/\\s+/g,' ').trim(),
      btn: (document.getElementById('btnSqrCouponUse')||{}).textContent || '', btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null, toast: document.getElementById('toast').textContent }; }""")
    check(T, '쿠폰 번호 직접 입력 → 쿠폰 조회(사용 가능) + [사용 처리] 버튼', (not r1['hidden']) and 'QR 테스트 3,000원 할인' in r1['txt'] and '사용 가능' in r1['txt'] and '사용 0/2' in r1['txt'] and '사용 처리' in r1['btn'] and r1['btnDisabled'] is False, r1['txt'][:160])
    await pg.click('#btnSqrCouponUse')
    await pg.wait_for_timeout(500)
    r2 = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; const c = sd.coupons[0];
      return { used: c.usedCount, txt: document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim(), btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null, toast: document.getElementById('toast').textContent }; }""")
    check(T, 'QR 스캔 결과에서 [사용 처리] → usedCount 1 증가 · 사용 1/2 반영', r2['used'] == 1 and '사용 1/2' in r2['txt'] and r2['btnDisabled'] is False and '사용 처리' in r2['toast'], {'used': r2['used'], 'toast': r2['toast']})
    # 같은 쿠폰 다시 스캔 → 남은 1개 사용 → 완료
    await pg.fill('#sqrManual', 'BOSS-AI-COUPON:' + cpn['code'])
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(450)
    await pg.click('#btnSqrCouponUse')
    await pg.wait_for_timeout(500)
    r3 = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; const c = sd.coupons[0];
      return { used: c.usedCount, txt: document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim(), btn: (document.getElementById('btnSqrCouponUse')||{}).textContent || '', btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null }; }""")
    check(T, 'BOSS-AI-COUPON: 접두사 스캔 → 2/2 사용 완료 · 버튼 비활성(중복 방지)', r3['used'] == 2 and '사용 완료' in r3['txt'] and r3['btnDisabled'] is True and ('중복' in r3['btn'] or '사용 완료' in r3['btn']), {'used': r3['used'], 'btn': r3['btn']})
    # 또 스캔 → 중복 사용 불가 유지
    await pg.fill('#sqrManual', cpn['code'])
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(450)
    r4 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; return { used: sd.coupons[0].usedCount, btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null }; })()")
    check(T, '사용 완료 쿠폰 재스캔 → usedCount 2 유지 · 버튼 비활성(중복 차단)', r4['used'] == 2 and r4['btnDisabled'] is True, r4)
    # 없는 쿠폰
    await pg.fill('#sqrManual', 'BA-ZZZZ-9999')
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(450)
    r5 = await pg.evaluate("document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim()")
    check(T, '등록되지 않은 쿠폰 번호 → [쿠폰 없음] 안내', '쿠폰 없음' in r5 and 'BA-ZZZZ-9999' in r5 and '등록된 쿠폰이 아니에요' in r5, r5[:120])

    # ---- 링크 QR ----
    link = 'https://example.com/promo?from=qr'
    await pg.fill('#sqrManual', link)
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(450)
    r6 = await pg.evaluate("""() => { const t = document.getElementById('sqrResult'); return { txt: t.textContent.replace(/\\s+/g,' ').trim(), domain: (t.querySelector('.qr-link-domain')||{}).textContent || '', open: !!t.querySelector('[data-act="sqr-link-open"]'), copy: !!t.querySelector('[data-act="sqr-link-copy"]'), openedBefore: window.__opened.length }; }""")
    check(T, 'http(s) 링크 QR → 안전 미리보기(도메인·전체 URL·주의) + 열기/복사 버튼', r6['domain'] == 'example.com' and link in r6['txt'] and '신뢰할 수 있는 주소인지 확인' in r6['txt'] and r6['open'] and r6['copy'], r6['txt'][:140])
    await pg.click('[data-act="sqr-link-copy"]')
    await pg.wait_for_timeout(300)
    clip2 = await pg.evaluate("navigator.clipboard.readText()")
    check(T, '링크 QR [복사] → 클립보드에 URL', clip2.strip() == link, clip2)
    await pg.click('[data-act="sqr-link-open"]')
    await pg.wait_for_timeout(350)
    op = await pg.evaluate("window.__opened[window.__opened.length - 1] || null")
    check(T, '링크 QR [열기] → 새 탭으로 URL 열기', op is not None and op.get('u') == link and op.get('t') == '_blank', op)
    # 알 수 없는 텍스트 QR
    await pg.fill('#sqrManual', 'hello-not-a-coupon')
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(400)
    r7 = await pg.evaluate("document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim()")
    check(T, '쿠폰·링크가 아닌 QR 값 → 값 표시 + 안내', 'hello-not-a-coupon' in r7 and '쿠폰·링크 아님' in r7, r7[:120])

    hz = await pg.evaluate(HORIZ_JS)
    check(T, '390px #store-qr 가로 넘침 0px · 콘솔 에러 0', hz['overflow'] <= 1 and hz['maxRight'] <= 391 and len(errs) == 0, {'hz': hz, 'errs': errs[:4]})
    await ctx.close()


async def run_390_photo_stub(b):
    """BarcodeDetector 스텁: 사진 파일 폴백(인식 성공) + 카메라 권한 거부 안내"""
    T = 'QR 390 스텁'
    stub = """
    window.__fakeQr = null;
    window.BarcodeDetector = class {
      static getSupportedFormats() { return Promise.resolve(['qr_code']); }
      constructor(o) {}
      detect(src) { return Promise.resolve(window.__fakeQr ? [{ rawValue: window.__fakeQr }] : []); }
    };
    try {
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
        getUserMedia: function () { var e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e); }
      } });
    } catch (e) {}
    """
    ctx = await b.new_context(
        viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
        is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'])
    await ctx.add_init_script(OPEN_STUB)
    await ctx.add_init_script(stub)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_demo(pg)
    # 쿠폰 하나 발행
    await pg.evaluate("window.BOSS_AI.go('coupons')")
    await pg.wait_for_timeout(400)
    await pg.fill('#cpName', '사진 스캔 쿠폰')
    await pg.fill('#cpBenefit', '아메리카노 1잔 무료')
    await pg.click('#btnCouponCreate')
    await pg.wait_for_timeout(450)
    code = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s.storeData[s.currentStoreId].coupons[0].code; })()")
    await pg.evaluate("window.BOSS_AI.go('store-qr')")
    await pg.wait_for_timeout(500)
    # 카메라 권한 거부 → 안내
    await pg.click('#btnSqrScan')
    await pg.wait_for_timeout(600)
    h = await pg.evaluate("({ txt: document.getElementById('sqrScanHint').textContent, btnHidden: document.getElementById('btnSqrScan').hidden, camHidden: document.getElementById('sqrCamWrap').hidden })")
    check(T, '카메라 권한 거부(NotAllowedError) → 권한 안내 + 사진/직접 입력 폴백', '권한' in h['txt'] and '사진' in h['txt'] and '직접 입력' in h['txt'] and h['camHidden'] is True and h['btnHidden'] is False, h)
    # 사진 파일 폴백 → BarcodeDetector 스텁이 쿠폰 QR 반환
    await pg.evaluate("(c) => { window.__fakeQr = 'BOSS-AI-COUPON:' + c; }", code)
    await pg.set_input_files('#sqrPhotoInput', os.path.join(ROOT, 'assets', 'sample-product.jpg'))
    await pg.wait_for_timeout(800)
    p1 = await pg.evaluate("({ txt: document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim(), hidden: document.getElementById('sqrResult').hidden, hint: document.getElementById('sqrScanHint').textContent, toast: document.getElementById('toast').textContent })")
    check(T, 'QR 사진 파일 선택 → 사진 속 QR 인식 → 쿠폰 조회 카드 표시', (not p1['hidden']) and '사진 스캔 쿠폰' in p1['txt'] and '아메리카노 1잔 무료' in p1['txt'] and '사용 가능' in p1['txt'] and '사진에서 QR을 읽었어요' in p1['hint'], p1['txt'][:140])
    await pg.click('#btnSqrCouponUse')
    await pg.wait_for_timeout(450)
    used = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s.storeData[s.currentStoreId].coupons[0].usedCount; })()")
    check(T, '사진 스캔 쿠폰 → [사용 처리] 로 usedCount 1', used == 1, used)
    # QR이 없는 사진 → 못 찾음 안내
    await pg.evaluate("window.__fakeQr = null;")
    await pg.set_input_files('#sqrPhotoInput', os.path.join(ROOT, 'assets', 'sample-product.jpg'))
    await pg.wait_for_timeout(700)
    p2 = await pg.evaluate("document.getElementById('sqrScanHint').textContent")
    check(T, 'QR 없는 사진 → 찾지 못함 안내 + 직접 입력 유도', '찾지 못했어요' in p2, p2)
    check(T, '스텁 콘솔 에러 0', len(errs) == 0, errs[:4])
    await ctx.close()


async def run_980(b):
    T = 'QR 980 WebView'
    ctx = await b.new_context(
        viewport={'width': 980, 'height': 2120}, screen={'width': 390, 'height': 844},
        is_mobile=False, has_touch=True, device_scale_factor=1, user_agent=ANDROID_UA)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_demo(pg, wait_after=3200)
    await pg.evaluate("window.BOSS_AI.go('store-qr')")
    await pg.wait_for_timeout(800)
    wv = await pg.evaluate("""() => { const de = document.documentElement; const app = document.querySelector('.app-shell').getBoundingClientRect();
      return { cls: de.className, zoom: parseFloat(getComputedStyle(de).zoom) || 1, appRight: Math.round(app.right), rightGap: Math.round(innerWidth - Math.max(app.right, 0)), overflow: de.scrollWidth - de.clientWidth,
        hash: location.hash, poster: !!document.getElementById('sqrPoster'), url: document.getElementById('sqrUrl').value, scanCard: !!document.getElementById('sqrScanCard'), installCard: !!document.getElementById('sqrInstallCard') }; }""")
    check(T, '980 WebView: moa-wide-mobile · zoom 2.3~2.7 · 오른쪽 여백 0px · #store-qr 카드 표시', 'moa-wide-mobile' in wv['cls'] and 2.3 < wv['zoom'] < 2.7 and abs(wv['appRight'] - 980) <= 2 and wv['hash'] == '#store-qr' and wv['poster'] and wv['scanCard'] and wv['installCard'] and '/consumer/?store=' in wv['url'] and wv['overflow'] <= 1, wv)
    dec = decode_poster(await poster_shot(pg))
    check(T, '980 WebView: 포스터 QR 디코드 일치 · 콘솔 에러 0', dec == wv['url'] and len(errs) == 0, {'dec': dec, 'url': wv['url'], 'errs': errs[:4]})
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_store_qr_local_980.png'))
    await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await run_390(b)
        await run_390_photo_stub(b)
        await run_980(b)
        await b.close()
    passed = sum(1 for r in RESULTS if r['pass'])
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump({'passed': passed, 'total': len(RESULTS), 'results': RESULTS}, f, ensure_ascii=False, indent=1)
    print('\n==== STORE QR SUMMARY: %d / %d passed ====' % (passed, len(RESULTS)))
    sys.exit(0 if passed == len(RESULTS) else 1)


asyncio.run(main())

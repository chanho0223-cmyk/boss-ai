# -*- coding: utf-8 -*-
"""사장님 AI — 앱 설치 QR · QR 스캔(#store-qr) 라이브 검증 (https://chanho0223-cmyk.github.io/boss-ai/#store-qr)
- 390×844 모바일 + 980×2120 Android 인앱 WebView
- 스크린샷: /workspace/browser/boss_ai_store_qr.png (390px 라이브, 인쇄용 설치 QR 화면)
"""
import asyncio, base64, json, os, sys, urllib.parse
from playwright.async_api import async_playwright

LIVE = 'https://chanho0223-cmyk.github.io/boss-ai/'
BROWSER_DIR = '/workspace/browser'
OUT_JSON = '/workspace/work/boss-ai/_verify/verify_store_qr_live_result.json'
ANDROID_UA = ('Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) '
              'AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 '
              'Mobile Safari/537.36')
RESULTS = []


def check(tag, name, ok, detail=''):
    RESULTS.append({'tag': tag, 'name': name, 'pass': bool(ok), 'detail': str(detail)[:1200]})
    print(('PASS ' if ok else 'FAIL ') + '[' + tag + '] ' + name + ((' — ' + str(detail)[:300]) if detail != '' else ''))


def hook(pg, errs):
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))


OPEN_STUB = """
window.__opened = [];
window.open = function (u, t, f) { window.__opened.push({ u: u, t: t, f: f || null }); return { opener: null }; };
"""


def decode_qr_png(png_bytes):
    import cv2, numpy as np
    img = cv2.imdecode(np.frombuffer(png_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    data, pts, _ = cv2.QRCodeDetector().detectAndDecode(img)
    return data


async def poster_decode(pg):
    du = await pg.evaluate("document.getElementById('sqrPoster').toDataURL('image/png')")
    return decode_qr_png(base64.b64decode(du.split(',')[1]))


async def login_live(pg, after=900):
    await pg.goto(LIVE, wait_until='domcontentloaded')
    await pg.wait_for_timeout(2600)
    await pg.click('[data-act="social"][data-p="카카오"]')
    await pg.wait_for_timeout(300)
    await pg.click('[data-act="quick-demo"]')
    await pg.wait_for_timeout(after)


async def run_live_390(b):
    T = 'LIVE QR 390'
    ctx = await b.new_context(
        viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
        is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True)
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_live(pg)
    # 전체메뉴 → 앱 설치 QR
    await pg.click('#bottomNav [data-route="menu"]')
    await pg.wait_for_timeout(500)
    await pg.click('#screen-menu [data-route="store-qr"]')
    await pg.wait_for_timeout(700)
    st = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const st = s.stores.find(x => x.id === s.currentStoreId);
      return { id: st.id, name: st.name, hash: location.hash, active: (document.querySelector('.screen.active')||{}).id, title: (document.querySelector('#topbar .subbar-title')||{}).textContent || '',
        target: document.getElementById('sqrTarget').value, opts: Array.from(document.querySelectorAll('#sqrTarget option')).map(o => o.value),
        url: document.getElementById('sqrUrl').value, msgPh: document.getElementById('sqrMsg').placeholder }; }""")
    exp_moa = 'https://chanho0223-cmyk.github.io/wooridongne-moa/consumer/?store=' + urllib.parse.quote(st['name'], safe='')
    exp_boss = 'https://chanho0223-cmyk.github.io/boss-ai/?ref=' + st['id']
    check(T, '라이브: 전체메뉴 → #store-qr 진입 · 기본 대상 = 우리동네 모아 손님 앱 주소 · 옵션 순서(모아→사장님 AI→직접 URL)', st['hash'] == '#store-qr' and st['active'] == 'screen-store-qr' and st['title'] == '앱 설치 QR · 스캔' and st['target'] == 'moa' and st['opts'] == ['moa', 'boss', 'custom'] and st['url'] == exp_moa, {'url': st['url'], 'opts': st['opts']})
    check(T, '라이브: 기본 안내 문구 "{매장명} 고객님, QR 찍고 우리동네 모아 설치하세요!"', st['msgPh'] == st['name'] + ' 고객님, QR 찍고 우리동네 모아 설치하세요!', st['msgPh'])
    dec = await poster_decode(pg)
    check(T, '라이브: 인쇄용 포스터 QR 실제 디코드 = 우리동네 모아 설치 주소', dec == exp_moa, {'decoder': dec, 'expect': exp_moa})
    await pg.click('[data-act="sqr-copy-url"]')
    await pg.wait_for_timeout(300)
    clip = await pg.evaluate("navigator.clipboard.readText()")
    check(T, '라이브: 설치 주소 복사 → 클립보드 일치', clip.strip() == exp_moa, clip)
    # 2번 대상: 사장님 AI
    await pg.select_option('#sqrTarget', 'boss')
    await pg.wait_for_timeout(400)
    dec2 = await poster_decode(pg)
    url2 = await pg.evaluate("document.getElementById('sqrUrl').value")
    check(T, '라이브: 사장님 AI 대상 선택 → 주소·QR 디코드 일치', url2 == exp_boss and dec2 == exp_boss, {'url2': url2, 'dec': dec2})
    # 3번: 직접 URL
    await pg.select_option('#sqrTarget', 'custom')
    await pg.wait_for_timeout(350)
    c0 = await pg.evaluate("({ url: document.getElementById('sqrUrl').value, dl: document.getElementById('btnSqrPoster').disabled, wrap: !document.getElementById('sqrCustomWrap').hidden })")
    custom_url = 'https://play.google.com/store/apps/details?id=com.orion.bossai'
    await pg.fill('#sqrCustomUrl', custom_url)
    await pg.wait_for_timeout(350)
    dec3 = await poster_decode(pg)
    check(T, '라이브: 직접 URL 입력 → 주소 반영·포스터 QR 디코드 일치 (빈 값은 다운로드 비활성)', c0['url'] == '' and c0['dl'] is True and c0['wrap'] and dec3 == custom_url, {'dec': dec3})
    # PNG 다운로드
    dl_info = {}
    ok_dl = False
    try:
        async with pg.expect_download(timeout=15000) as dl:
            await pg.click('#btnSqrPoster')
        d = await dl.value
        path = await d.path()
        raw = open(path, 'rb').read() if path else b''
        decf = decode_qr_png(raw)
        dl_info = {'file': d.suggested_filename, 'bytes': len(raw), 'decoded': decf}
        ok_dl = d.suggested_filename.endswith('.png') and decf == custom_url and len(raw) > 20000
    except Exception as e:
        dl_info = {'error': str(e)[:200]}
    check(T, '라이브: 인쇄용 포스터 PNG 다운로드(파일 속 QR 디코드 일치)', ok_dl, dl_info)
    # 기본값(우리동네 모아)로 되돌림
    await pg.select_option('#sqrTarget', 'moa')
    await pg.wait_for_timeout(400)

    # ---- QR 스캔: 카메라 미지원 안내 · 쿠폰 직접 입력 → 사용 처리 · 링크 QR ----
    await pg.click('#btnSqrScan')
    await pg.wait_for_timeout(700)
    h = await pg.evaluate("({ txt: document.getElementById('sqrScanHint').textContent, camHidden: document.getElementById('sqrCamWrap').hidden })")
    check(T, '라이브: 카메라 미지원/권한 거부 시 폴백 안내(사진·직접 입력) + 카메라 화면 숨김', h['camHidden'] is True and '사진' in h['txt'] and '직접 입력' in h['txt'], h['txt'])
    await pg.evaluate("window.BOSS_AI.go('coupons')")
    await pg.wait_for_timeout(500)
    await pg.fill('#cpName', '라이브 QR 테스트 쿠폰')
    await pg.fill('#cpBenefit', '2,000원 할인')
    await pg.click('#btnCouponCreate')
    await pg.wait_for_timeout(500)
    code = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s.storeData[s.currentStoreId].coupons[0].code; })()")
    await pg.evaluate("window.BOSS_AI.go('store-qr')")
    await pg.wait_for_timeout(500)
    await pg.fill('#sqrManual', code)
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(500)
    r1 = await pg.evaluate("({ txt: document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim(), hidden: document.getElementById('sqrResult').hidden, btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null })")
    check(T, '라이브: 쿠폰 번호 직접 입력 → 쿠폰 조회(사용 가능) + 사용 처리 버튼', (not r1['hidden']) and '라이브 QR 테스트 쿠폰' in r1['txt'] and '사용 가능' in r1['txt'] and r1['btnDisabled'] is False, r1['txt'][:120])
    await pg.click('#btnSqrCouponUse')
    await pg.wait_for_timeout(500)
    r2 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const c = s.storeData[s.currentStoreId].coupons[0]; return { used: c.usedCount, txt: document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim(), btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null }; })()")
    check(T, '라이브: [사용 처리] → usedCount 1 · 1/1 사용 완료 · 버튼 비활성(중복 방지)', r2['used'] == 1 and '사용 완료' in r2['txt'] and r2['btnDisabled'] is True, {'used': r2['used'], 'txt': r2['txt'][:100]})
    await pg.fill('#sqrManual', 'BOSS-AI-COUPON:' + code)
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(450)
    r3 = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return { used: s.storeData[s.currentStoreId].coupons[0].usedCount, btnDisabled: document.getElementById('btnSqrCouponUse') ? document.getElementById('btnSqrCouponUse').disabled : null }; })()")
    check(T, '라이브: 사용 완료 쿠폰 재스캔 → usedCount 1 유지(중복 차단)', r3['used'] == 1 and r3['btnDisabled'] is True, r3)
    link = 'https://example.com/promo?from=qr'
    await pg.fill('#sqrManual', link)
    await pg.click('[data-act="sqr-manual"]')
    await pg.wait_for_timeout(450)
    lk = await pg.evaluate("({ domain: (document.querySelector('#sqrResult .qr-link-domain')||{}).textContent || '', txt: document.getElementById('sqrResult').textContent.replace(/\\s+/g,' ').trim() })")
    await pg.click('[data-act="sqr-link-open"]')
    await pg.wait_for_timeout(350)
    op = await pg.evaluate("window.__opened[window.__opened.length - 1] || null")
    check(T, '라이브: http(s) 링크 QR → 안전 미리보기(example.com) + [열기] 새 탭', lk['domain'] == 'example.com' and '신뢰할 수 있는 주소인지 확인' in lk['txt'] and op is not None and op.get('u') == link, {'domain': lk['domain'], 'op': op})
    hz = await pg.evaluate("({ overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, sw: document.documentElement.scrollWidth, iw: innerWidth })")
    check(T, '라이브 390: 가로 넘침 0px · 콘솔 에러 0', hz['overflow'] <= 1 and len(errs) == 0, {'hz': hz, 'errs': errs[:4]})

    # ---- 스크린샷: 390px 라이브 인쇄용 설치 QR 화면 ----
    await pg.evaluate("window.BOSS_AI.go('store-qr')")
    await pg.wait_for_timeout(400)
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.wait_for_timeout(3000)  # 토스트 사라짐 대기
    await pg.set_viewport_size({'width': 390, 'height': 1420})
    await pg.wait_for_timeout(600)
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_store_qr.png'))
    shot = await pg.evaluate("({ w: innerWidth, h: innerHeight, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, target: document.getElementById('sqrTarget').value, poster: !!document.getElementById('sqrPoster'), url: document.getElementById('sqrUrl').value })")
    check(T, '스크린샷 browser/boss_ai_store_qr.png 저장(390px 라이브 인쇄용 설치 QR)', os.path.exists(os.path.join(BROWSER_DIR, 'boss_ai_store_qr.png')) and shot['overflow'] <= 1 and shot['target'] == 'moa' and shot['poster'], shot)
    await ctx.close()


async def run_live_980(b):
    T = 'LIVE QR 980'
    ctx = await b.new_context(
        viewport={'width': 980, 'height': 2120}, screen={'width': 390, 'height': 844},
        is_mobile=False, has_touch=True, device_scale_factor=1, user_agent=ANDROID_UA)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_live(pg, after=3200)
    await pg.evaluate("window.BOSS_AI.go('store-qr')")
    await pg.wait_for_timeout(800)
    wv = await pg.evaluate("""() => { const de = document.documentElement; const app = document.querySelector('.app-shell').getBoundingClientRect();
      return { cls: de.className, zoom: parseFloat(getComputedStyle(de).zoom) || 1, appRight: Math.round(app.right), hash: location.hash, overflow: de.scrollWidth - de.clientWidth,
        target: document.getElementById('sqrTarget').value, url: document.getElementById('sqrUrl').value, poster: !!document.getElementById('sqrPoster'), scanCard: !!document.getElementById('sqrScanCard') }; }""")
    dec = await poster_decode(pg)
    check(T, '라이브 980 WebView: moa-wide-mobile · zoom 2.3~2.7 · 여백 0px · 기본 우리동네 모아 QR 디코드 일치 · 넘침 0 · 콘솔 에러 0', 'moa-wide-mobile' in wv['cls'] and 2.3 < wv['zoom'] < 2.7 and abs(wv['appRight'] - 980) <= 2 and wv['hash'] == '#store-qr' and wv['target'] == 'moa' and '/consumer/?store=' in wv['url'] and dec == wv['url'] and wv['overflow'] <= 1 and len(errs) == 0, {'wv': wv, 'dec': dec, 'errs': errs[:4]})
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_store_qr_live_980.png'))
    await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await run_live_390(b)
        await run_live_980(b)
        await b.close()
    passed = sum(1 for r in RESULTS if r['pass'])
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump({'passed': passed, 'total': len(RESULTS), 'results': RESULTS}, f, ensure_ascii=False, indent=1)
    print('\n==== LIVE STORE QR SUMMARY: %d / %d passed ====' % (passed, len(RESULTS)))
    sys.exit(0 if passed == len(RESULTS) else 1)


asyncio.run(main())

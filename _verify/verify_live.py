# -*- coding: utf-8 -*-
"""사장님 AI — 배포 라이브 스모크 검증 (https://chanho0223-cmyk.github.io/boss-ai/)"""
import asyncio, base64, io, json, os, sys
from playwright.async_api import async_playwright
from PIL import Image

LIVE = 'https://chanho0223-cmyk.github.io/boss-ai/'
ADMIN = LIVE + 'admin/'
ANDROID_UA = ('Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) '
              'AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 '
              'Mobile Safari/537.36')
RESULTS = []


def check(tag, name, ok, detail=''):
    RESULTS.append({'tag': tag, 'name': name, 'pass': bool(ok), 'detail': str(detail)[:900]})
    print(('PASS ' if ok else 'FAIL ') + '[' + tag + '] ' + name + ((' — ' + str(detail)[:240]) if detail != '' else ''))


def hook(pg, errs):
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))


def decode_qr(dataurl):
    import cv2, numpy as np
    raw = base64.b64decode(dataurl.split(',')[1])
    img = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    data, _, _ = cv2.QRCodeDetector().detectAndDecode(img)
    return data


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---- 모바일 라이브 ----
        T = 'LIVE 390'
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
                                  is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA)
        pg = await ctx.new_page()
        errs = []
        hook(pg, errs)
        await pg.goto(LIVE, wait_until='domcontentloaded')
        await pg.wait_for_timeout(700)
        sp = await pg.evaluate("({ display: getComputedStyle(document.getElementById('splash')).display, img: (document.querySelector('.splash-logo')||{}).naturalWidth || 0, title: document.querySelector('.splash-title').textContent.trim(), foot: document.querySelector('.splash-foot').textContent.replace(/\\s+/g,' ').trim() })")
        check(T, '라이브 스플래시(공식 아이콘 로드)', sp['display'] == 'flex' and sp['img'] > 0 and '사장님' in sp['title'] and 'ORION WORKS' in sp['foot'], sp)
        await pg.wait_for_timeout(2300)
        await pg.click('[data-act="social"][data-p="카카오"]')
        await pg.wait_for_timeout(300)
        await pg.click('[data-act="quick-demo"]')
        await pg.wait_for_timeout(800)
        hm = await pg.evaluate("""() => { const q=s=>document.querySelector(s); const cols=e=>getComputedStyle(e).gridTemplateColumns.split(' ').filter(Boolean).length;
          return { hash: location.hash, nav: Array.from(document.querySelectorAll('#bottomNav .nav-item')).map(b=>b.textContent.replace(/\\s+/g,' ').trim()),
            aiCols: cols(q('#menuGridAi')), opsCols: cols(q('#menuGridOps')), banner: q('#homeBanner').textContent.replace(/\\s+/g,' ').trim(),
            welcome: q('#homeWelcome').textContent.replace(/\\s+/g,' ').slice(0,80), overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
            icon: (q('#topbar .brand-logo')||{}).naturalWidth || 0 }; }""")
        check(T, '라이브 홈 9개 영역·3열 메뉴·하단 5탭·넘침 0', hm['hash'] == '#home' and hm['aiCols'] == 3 and hm['opsCols'] == 3 and hm['nav'] == ['홈', 'AI 제작', '고객관리', '매출', '전체메뉴'] and hm['overflow'] <= 1 and '사진 한 장으로 시작하는' in hm['banner'] and hm['icon'] > 0, hm)
        # 광고 이미지 생성 (예시 사진: 라이브 자산 로드)
        await pg.click('#menuGridAi [data-route="ad-maker"]')
        await pg.wait_for_timeout(400)
        await pg.click('[data-act="ad-sample-photo"]')
        await pg.wait_for_timeout(700)
        await pg.fill('#adProduct', '국내산 등심 돈까스')
        await pg.fill('#adReg', '13000')
        await pg.fill('#adSale', '9900')
        await pg.fill('#adDesc', '매일 아침 손질한 국내산 등심')
        await pg.click('#btnAdGenerate')
        await pg.wait_for_selector('#adResult:not([hidden])', timeout=10000)
        await pg.wait_for_timeout(500)
        ad = await pg.evaluate("""() => { const cv = document.getElementById('adCanvas'); const d = cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data; let min=255,max=0; for (let i=0;i<d.length;i+=4*1013) { const v=(d[i]+d[i+1]+d[i+2])/3; if(v<min)min=v; if(v>max)max=v; } return { w: cv.width, h: cv.height, min: Math.round(min), max: Math.round(max), hint: document.getElementById('adQuotaHint').textContent }; }""")
        check(T, '라이브 광고 이미지 Canvas 생성(1080×1080) + 한도 1/3', ad['w'] == 1080 and ad['h'] == 1080 and ad['max'] - ad['min'] > 80 and '1/3' in ad['hint'], ad)
        # 홍보글
        await pg.goto(LIVE + '#copy-writer', wait_until='domcontentloaded')
        await pg.wait_for_timeout(2600)
        await pg.fill('#cwProduct', '국내산 등심 돈까스')
        await pg.click('#cwChannels [data-val="insta"]')
        await pg.click('#btnCwGenerate')
        await pg.wait_for_selector('#copyResult:not([hidden])', timeout=6000)
        await pg.wait_for_timeout(300)
        cw = await pg.evaluate("({ n: document.querySelectorAll('#copyOut .copy-card').length, hint: document.getElementById('cwQuotaHint').textContent })")
        check(T, '라이브 홍보글 생성(2채널) + 한도 1/5', cw['n'] == 2 and '1/5' in cw['hint'], cw)
        # 쿠폰 + QR
        await pg.goto(LIVE + '#coupons', wait_until='domcontentloaded')
        await pg.wait_for_timeout(2600)
        await pg.fill('#cpName', '3,000원 할인 쿠폰')
        await pg.fill('#cpBenefit', '3,000원 할인')
        await pg.click('#btnCouponCreate')
        await pg.wait_for_timeout(500)
        cp = await pg.evaluate("(() => { const c = document.querySelector('#couponList .coupon-card'); return { code: c.querySelector('.coupon-code').textContent, qr: c.querySelector('canvas.cp-qr').toDataURL('image/png') }; })()")
        decoded = ''
        try:
            decoded = decode_qr(cp['qr'])
        except Exception as e:
            decoded = 'ERR ' + str(e)[:80]
        check(T, '라이브 쿠폰 발행 + QR 디코드 일치', decoded == 'BOSS-AI-COUPON:' + cp['code'], {'decoded': decoded, 'code': cp['code']})
        await pg.goto(LIVE + '#pricing', wait_until='domcontentloaded')
        await pg.wait_for_timeout(2600)
        pr = await pg.evaluate("({ cards: document.querySelectorAll('#pricingPlans .plan-card').length, reco: (document.querySelector('#pricingPlans .plan-card.reco .plan-name')||{}).textContent.replace(/\\s+/g,' ').trim() })")
        check(T, '라이브 요금제 4종 · 프리미엄 추천', pr['cards'] == 4 and '프리미엄' in pr['reco'] and '추천' in pr['reco'], pr)
        check(T, '라이브 모바일 콘솔 에러 0', len(errs) == 0, errs[:5])
        await ctx.close()

        # ---- 관리자 + PC 앱 라이브 ----
        T = 'LIVE 1280'
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, screen={'width': 1280, 'height': 800}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []
        hook(pg, errs)
        # 앱 먼저(체험 계정) → 관리자 → 요금제 수정 → 앱 반영
        await pg.goto(LIVE, wait_until='domcontentloaded')
        await pg.wait_for_timeout(2600)
        await pg.click('[data-act="social"][data-p="카카오"]')
        await pg.wait_for_timeout(250)
        await pg.click('[data-act="quick-demo"]')
        await pg.wait_for_timeout(900)
        pc = await pg.evaluate("({ side: getComputedStyle(document.getElementById('sideNav')).display, aside: getComputedStyle(document.querySelector('.home-aside')).display, cls: document.documentElement.className, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth })")
        check(T, '라이브 PC 3단 레이아웃(사이드바+보조영역)', 'desktop-layout' in pc['cls'] and pc['side'] == 'flex' and pc['aside'] == 'flex' and pc['overflow'] <= 1, pc)
        await pg.goto(ADMIN, wait_until='domcontentloaded')
        await pg.wait_for_timeout(900)
        ad = await pg.evaluate("({ kpis: document.querySelectorAll('#dashKpis .ad-kpi').length, costs: document.querySelectorAll('#dashCosts .ad-kpi').length, chart: document.querySelectorAll('#dashRevChart .cb').length, bar: document.getElementById('sampleBar').textContent.includes('샘플 데이터') })")
        check(T, '라이브 관리자 대시보드(지표 8·비용 5·그래프 12·샘플 띠)', ad['kpis'] == 8 and ad['costs'] == 5 and ad['chart'] == 12 and ad['bar'], ad)
        await pg.click('.ad-tab[data-tab="plans"]')
        await pg.wait_for_timeout(300)
        await pg.evaluate("""() => { const card = document.querySelector('.ad-plan[data-plan="basic"]'); card.querySelector('[data-plan-field="price"]').value = '10900'; card.querySelector('[data-plan-field="image"]').value = '17'; document.querySelector('[data-act="plans-save"]').click(); }""")
        await pg.wait_for_timeout(400)
        # CSV 다운로드
        await pg.click('.ad-tab[data-tab="export"]')
        await pg.wait_for_timeout(250)
        ok_csv = True
        info = {}
        try:
            async with pg.expect_download(timeout=10000) as dl:
                await pg.click('[data-act="csv-members"]')
            d = await dl.value
            path = await d.path()
            raw = open(path, 'rb').read() if path else b''
            info = {'file': d.suggested_filename, 'bytes': len(raw), 'bom': raw[:3] == b'\xef\xbb\xbf', 'rows': len([l for l in raw.decode('utf-8-sig').split('\r\n') if l.strip()]) - 1}
            ok_csv = info['bom'] and info['file'].endswith('.csv') and info['rows'] >= 2
        except Exception as e:
            ok_csv = False
            info = {'error': str(e)[:150]}
        check(T, '라이브 관리자 CSV 다운로드', ok_csv, info)
        await pg.goto(LIVE + '#pricing', wait_until='domcontentloaded')
        await pg.wait_for_timeout(2600)
        ref = await pg.evaluate("document.getElementById('pricingPlans').textContent.replace(/\\s+/g,' ')")
        check(T, '라이브: 관리자 요금제 수정 → 앱 #pricing 반영(10,900원·월 17회)', '10,900원' in ref and '월 17회' in ref, ref[:160])
        check(T, '라이브 PC 콘솔 에러 0', len(errs) == 0, errs[:5])
        await ctx.close()

        # ---- 980 WebView 라이브 ----
        T = 'LIVE 980'
        ctx = await b.new_context(viewport={'width': 980, 'height': 2120}, screen={'width': 390, 'height': 844}, is_mobile=False, has_touch=True, device_scale_factor=1, user_agent=ANDROID_UA)
        pg = await ctx.new_page()
        errs = []
        hook(pg, errs)
        await pg.goto(LIVE, wait_until='domcontentloaded')
        await pg.wait_for_timeout(2600)
        await pg.click('[data-act="social"][data-p="카카오"]')
        await pg.wait_for_timeout(250)
        await pg.click('[data-act="quick-demo"]')
        await pg.wait_for_timeout(3200)
        wv = await pg.evaluate("""() => { const de = document.documentElement; const app = document.querySelector('.app-shell').getBoundingClientRect(); const nav = document.getElementById('bottomNav').getBoundingClientRect();
          const pts = [80, 700, 1500, 2050].map(y => { const el = document.elementFromPoint(innerWidth - 4, y); return !!(el && el.closest && el.closest('.app-shell')); });
          return { cls: de.className, zoom: parseFloat(getComputedStyle(de).zoom) || 1, appRight: Math.round(app.right), navRight: Math.round(nav.right), rightGap: Math.round(innerWidth - Math.max(app.right, 0)), pts, overflow: de.scrollWidth - de.clientWidth, side: getComputedStyle(document.getElementById('sideNav')).display }; }""")
        check(T, '라이브 980 WebView 꽉 찬 화면(여백 0·zoom 2.5·사이드바 숨김)', 'moa-wide-mobile' in wv['cls'] and 2.3 < wv['zoom'] < 2.7 and abs(wv['appRight'] - 980) <= 2 and abs(wv['navRight'] - 980) <= 3 and all(wv['pts']) and wv['side'] == 'none', wv)
        await pg.screenshot(path='/workspace/browser/boss_ai_webview980_live.png')
        check(T, '라이브 WebView 콘솔 에러 0', len(errs) == 0, errs[:5])
        await ctx.close()

        await b.close()

    passed = sum(1 for r in RESULTS if r['pass'])
    with open('/workspace/work/boss-ai/_verify/verify_live_result.json', 'w', encoding='utf-8') as f:
        json.dump({'passed': passed, 'total': len(RESULTS), 'results': RESULTS}, f, ensure_ascii=False, indent=1)
    print('\n==== LIVE SUMMARY: %d / %d passed ====' % (passed, len(RESULTS)))
    sys.exit(0 if passed == len(RESULTS) else 1)


asyncio.run(main())

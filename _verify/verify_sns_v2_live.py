# -*- coding: utf-8 -*-
"""사장님 AI — SNS 홍보 투트랙(v2) 라이브 검증 (https://chanho0223-cmyk.github.io/boss-ai/#sns)
- 390×844 모바일: 트랙 A/B 전환 · 공식 채널 소개 신청 기록 · 구글 블로그(Blogger) 카드 · 네이버 블로그 원터치 '복사 + 블로그 열기'
- 980×2120 Android 인앱 WebView
- 스크린샷: /workspace/browser/boss_ai_sns_v2.png (390px 라이브)
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

LIVE = 'https://chanho0223-cmyk.github.io/boss-ai/'
BROWSER_DIR = '/workspace/browser'
OUT_JSON = '/workspace/work/boss-ai/_verify/verify_sns_v2_live_result.json'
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


async def login_live(pg, after=900):
    await pg.goto(LIVE, wait_until='domcontentloaded')
    await pg.wait_for_timeout(2600)
    await pg.click('[data-act="social"][data-p="카카오"]')
    await pg.wait_for_timeout(300)
    await pg.click('[data-act="quick-demo"]')
    await pg.wait_for_timeout(after)


async def run_live_390(b):
    T = 'LIVE SNS 390'
    ctx = await b.new_context(
        viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
        is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'])
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_live(pg)
    await pg.click('#menuGridAi [data-route="sns"]')
    await pg.wait_for_timeout(600)
    a = await pg.evaluate("""() => ({ hash: location.hash, active: (document.querySelector('.screen.active')||{}).id,
      tabs: Array.from(document.querySelectorAll('#snsTrackSwitch .track-tab')).map(b => ({ id: b.id, txt: b.textContent.replace(/\\s+/g,' ').trim(), on: b.classList.contains('on'), sel: b.getAttribute('aria-selected'), h: Math.round(b.getBoundingClientRect().height) })),
      panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(),
      chips: Array.from(document.querySelectorAll('#snsTrackPanel .track-ch')).map(c => c.textContent.replace(/^[^가-힣A-Za-z]+/, '').trim()),
      btn: (document.querySelector('#btnSnsOfficial')||{}).textContent.replace(/\\s+/g,' ').trim() || '',
      cards: Array.from(document.querySelectorAll('#snsChannels .sns-card')).map(c => ({ ch: c.getAttribute('data-ch'), txt: c.textContent.replace(/\\s+/g,' ').trim(), acts: Array.from(c.querySelectorAll('[data-act]')).map(x => x.getAttribute('data-act') + ':' + x.textContent.replace(/\\s+/g,' ').trim()) })),
      apiSched: document.querySelectorAll('#snsChannels [data-act="sns-api-sched"]').length })""")
    check(T, '라이브 #sns: 투트랙 스위처 2탭(트랙 A 기본) + 트랙 A 설명·공식 채널 4종·공식 채널 소개 신청 버튼', a['hash'] == '#sns' and a['active'] == 'screen-sns' and len(a['tabs']) == 2 and a['tabs'][0]['on'] and '트랙 A' in a['tabs'][0]['txt'] and '공식 채널 노출' in a['tabs'][0]['txt'] and '계정 연결 없이도 우리동네 공식 유튜브·인스타·틱톡·구글 블로그에 매장 소개를 신청할 수 있어요.' in a['panel'] and a['chips'] == ['유튜브', '인스타그램', '틱톡', '구글 블로그'] and '공식 채널 소개 신청' in a['btn'] and min(t['h'] for t in a['tabs']) >= 44, {'tabs': a['tabs'], 'chips': a['chips']})
    check(T, '라이브: 무료 요금제 트랙 B 탭에 프리미엄 추천 배지', '트랙 B' in a['tabs'][1]['txt'] and '프리미엄 추천' in a['tabs'][1]['txt'], a['tabs'][1]['txt'])
    # 트랙 B 전환 → #pricing → 복귀
    await pg.click('#snsTrackB'); await pg.wait_for_timeout(350)
    bp = await pg.evaluate("""() => ({ panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(),
      badge: (document.querySelector('#snsTrackBBadge')||{}).textContent.trim() || '', pricing: (document.querySelector('#btnSnsGoPricing')||{}).textContent.replace(/\\s+/g,' ').trim() || '', route: (document.querySelector('#btnSnsGoPricing')||{getAttribute:()=>''}).getAttribute('data-route') || '' })""")
    check(T, '라이브: 트랙 B 전환(설명·프리미엄 추천·#pricing 버튼)', '본인 유튜브·인스타·틱톡·페이스북 페이지·네이버 카페 계정을 1회 연결해 직접·예약 업로드해요.' in bp['panel'] and bp['badge'] == '프리미엄 추천' and '프리미엄' in bp['pricing'] and bp['route'] == 'pricing', bp['badge'])
    await pg.click('#btnSnsGoPricing'); await pg.wait_for_timeout(500)
    check(T, '라이브: 트랙 B 프리미엄 요금제 버튼 → #pricing 이동', await pg.evaluate("location.hash") == '#pricing', await pg.evaluate("location.hash"))
    await pg.go_back(); await pg.wait_for_timeout(600)
    await pg.click('#snsTrackA'); await pg.wait_for_timeout(350)
    # 공식 채널 소개 신청
    await pg.click('#btnSnsOfficial'); await pg.wait_for_timeout(500)
    req = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; const q = sd.snsQueue[0] || {};
      return { n: sd.snsQueue.length, status: q.status, kind: q.kind, text: q.text || '', statusBox: (document.getElementById('snsOfficialStatus')||{}).textContent.replace(/\\s+/g,' ').trim() || '', queueDom: document.getElementById('snsQueue').textContent.replace(/\\s+/g,' ').trim(), toast: document.getElementById('toast').textContent }; }""")
    check(T, '라이브: 공식 채널 소개 신청 → snsQueue 기록(status 공식 채널 신청) + [운영 서버 연동 전 시뮬레이션]', req['n'] == 1 and req['status'] == '공식 채널 신청' and req['kind'] == 'official' and '사장님 AI 공식 채널' in req['text'] and '[운영 서버 연동 전 시뮬레이션]' in req['statusBox'] and '공식 채널 신청' in req['queueDom'], req['text'][:120])
    # 채널 카드
    cards = {c['ch']: c for c in a['cards']}
    gb = cards.get('gblog', {}); nb = cards.get('blog', {})
    check(T, '라이브: 구글 블로그(Blogger) 카드 + 예약 게시 [외부 연동]', len(a['cards']) == 8 and '구글 블로그 (Blogger)' in gb.get('txt', '') and '공식 API 연동 시 자동 발행' in gb.get('txt', '') and any(x.startswith('sns-api-sched') for x in gb.get('acts', [])), [c['ch'] for c in a['cards']])
    check(T, '라이브: 네이버 블로그 원터치 [복사 + 블로그 열기] 버튼(예약 게시 없음) + 자동 가능 7채널 예약 게시', '복사 + 블로그 열기' in ' | '.join(nb.get('acts', [])) and not any(x.startswith('sns-api-sched') for x in nb.get('acts', [])) and a['apiSched'] == 7, nb.get('acts'))
    # 원터치 동작
    probe = '국내산 등심 돈까스 9,900원 특가! (라이브 원터치 검증)'
    await pg.fill('#snsText', probe)
    await pg.click('[data-act="sns-naver-open"]'); await pg.wait_for_timeout(700)
    ot = await pg.evaluate("""async () => { let c=''; try { c = await navigator.clipboard.readText(); } catch(e) { c = 'ERR ' + e.message; } return { clip: c, opened: window.__opened, toast: document.getElementById('toast').textContent, show: document.getElementById('toast').classList.contains('show') }; }""")
    check(T, '라이브: 원터치 → 클립보드 자동 복사 + https://blog.naver.com/ 새 탭 + 안내 토스트', ot['clip'].startswith(probe) and '📍' in ot['clip'] and len(ot['opened']) == 1 and ot['opened'][0]['u'] == 'https://blog.naver.com/' and '복사했어요' in ot['toast'] and '네이버 블로그' in ot['toast'] and ot['show'], {'clip': ot['clip'][:80], 'opened': ot['opened'], 'toast': ot['toast']})
    hz = await pg.evaluate("({ overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, sw: document.documentElement.scrollWidth, iw: innerWidth })")
    check(T, '라이브 390: 가로 넘침 0px · 콘솔 에러 0', hz['overflow'] <= 1 and len(errs) == 0, {'hz': hz, 'errs': errs[:4]})

    # ---- 스크린샷: 390px 라이브 전체(스위처 A/B + 공식 채널 신청 완료 + 구글 블로그 + 네이버 원터치) ----
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.wait_for_timeout(3000)  # 토스트 사라짐 대기
    await pg.set_viewport_size({'width': 390, 'height': 1500})
    await pg.wait_for_timeout(500)
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_sns_v2.png'))
    shot_info = await pg.evaluate("({ w: innerWidth, h: innerHeight, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, hasGblog: !!document.querySelector('#snsChannels [data-ch=\"gblog\"]'), hasNaver: !!document.querySelector('#snsChannels [data-act=\"sns-naver-open\"]'), navBottom: Math.round(document.getElementById('bottomNav').getBoundingClientRect().top), docH: document.documentElement.scrollHeight })")
    check(T, '스크린샷 browser/boss_ai_sns_v2.png 저장(390px 라이브)', os.path.exists(os.path.join(BROWSER_DIR, 'boss_ai_sns_v2.png')) and shot_info['overflow'] <= 1, shot_info)
    # 트랙 B 화면도 참고 캡처
    await pg.click('#snsTrackB'); await pg.wait_for_timeout(800)
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_sns_v2_trackb.png'))
    await ctx.close()


async def run_live_980(b):
    T = 'LIVE SNS 980'
    ctx = await b.new_context(
        viewport={'width': 980, 'height': 2120}, screen={'width': 390, 'height': 844},
        is_mobile=False, has_touch=True, device_scale_factor=1, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'])
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_live(pg, after=3200)
    await pg.evaluate("window.BOSS_AI.go('sns')")
    await pg.wait_for_timeout(800)
    wv = await pg.evaluate("""() => { const de = document.documentElement; const app = document.querySelector('.app-shell').getBoundingClientRect();
      return { cls: de.className, zoom: parseFloat(getComputedStyle(de).zoom) || 1, appRight: Math.round(app.right), rightGap: Math.round(innerWidth - Math.max(app.right, 0)),
        tabs: document.querySelectorAll('#snsTrackSwitch .track-tab').length, cards: Array.from(document.querySelectorAll('#snsChannels .sns-card')).map(c => c.getAttribute('data-ch')),
        naverBtn: (document.querySelector('#snsChannels [data-ch="blog"] [data-act="sns-naver-open"]')||{}).textContent.replace(/\\s+/g,' ').trim() || '', hash: location.hash, overflow: de.scrollWidth - de.clientWidth }; }""")
    check(T, '라이브 980 WebView: moa-wide-mobile · zoom 2.3~2.7 · 오른쪽 여백 0px · 스위처 2탭 · 구글 블로그·네이버 원터치', 'moa-wide-mobile' in wv['cls'] and 2.3 < wv['zoom'] < 2.7 and abs(wv['appRight'] - 980) <= 2 and wv['tabs'] == 2 and 'gblog' in wv['cards'] and 'blog' in wv['cards'] and '복사 + 블로그 열기' in wv['naverBtn'] and wv['hash'] == '#sns', wv)
    await pg.click('#snsTrackB'); await pg.wait_for_timeout(400)
    tb = await pg.evaluate("document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim()")
    await pg.click('#snsTrackA'); await pg.wait_for_timeout(400)
    await pg.click('#btnSnsOfficial'); await pg.wait_for_timeout(500)
    q = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; const first = sd.snsQueue[0] || {};
      return { n: sd.snsQueue.length, status: first.status, kind: first.kind, panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }""")
    check(T, '라이브 980 WebView: 트랙 B 전환 + 공식 채널 신청 기록 + 시뮬레이션 안내 · 넘침 0 · 콘솔 에러 0', '1회 연결해 직접·예약 업로드' in tb and q['n'] == 1 and q['status'] == '공식 채널 신청' and '[운영 서버 연동 전 시뮬레이션]' in q['panel'] and q['overflow'] <= 1 and len(errs) == 0, {'status': q['status'], 'overflow': q['overflow'], 'errs': errs[:4]})
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_sns_v2_live_980.png'))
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
    print('\n==== LIVE SNS v2 SUMMARY: %d / %d passed ====' % (passed, len(RESULTS)))
    sys.exit(0 if passed == len(RESULTS) else 1)


asyncio.run(main())

# -*- coding: utf-8 -*-
"""사장님 AI — SNS 홍보 투트랙(v2) 검증 (Playwright, 로컬)
- 트랙 A/B 스위처 전환 · 공식 채널 소개 신청 기록 · 구글 블로그(Blogger) 카드 · 네이버 블로그 원터치 '복사 + 블로그 열기'
- 390×844 모바일 + 980×2120 Android 인앱 WebView
실행: LD_LIBRARY_PATH=/workspace/.libs/root/lib/x86_64-linux-gnu:/workspace/.libs/root/usr/lib/x86_64-linux-gnu \
      python3 work/boss-ai/_verify/verify_sns_v2.py
"""
import asyncio, functools, http.server, json, os, socketserver, sys, threading
from playwright.async_api import async_playwright

ROOT = '/workspace/work/boss-ai'
BROWSER_DIR = '/workspace/browser'
OUT_JSON = '/workspace/work/boss-ai/_verify/verify_sns_v2_result.json'
PORT = 8132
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


async def login_demo(pg, wait_after=900):
    await pg.goto(BASE + '/', wait_until='domcontentloaded')
    await pg.wait_for_timeout(2600)
    await pg.click('[data-act="social"][data-p="카카오"]')
    await pg.wait_for_timeout(300)
    await pg.click('[data-act="quick-demo"]')
    await pg.wait_for_timeout(wait_after)


async def run_390(b):
    T = 'SNS 390'
    ctx = await b.new_context(
        viewport={'width': 390, 'height': 844}, screen={'width': 390, 'height': 844},
        is_mobile=True, has_touch=True, device_scale_factor=2, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'])
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_demo(pg)
    # 홈 → SNS 홍보 메뉴 클릭
    await pg.click('#menuGridAi [data-route="sns"]')
    await pg.wait_for_timeout(500)
    base = await pg.evaluate("""() => ({
      hash: location.hash, active: (document.querySelector('.screen.active')||{}).id,
      tabs: Array.from(document.querySelectorAll('#snsTrackSwitch .track-tab')).map(b => ({ id: b.id, txt: b.textContent.replace(/\\s+/g,' ').trim(), sel: b.getAttribute('aria-selected'), on: b.classList.contains('on'), h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width) })),
      panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(),
      panelHtml: document.getElementById('snsTrackPanel').innerHTML,
      officialBtn: (document.querySelector('#btnSnsOfficial')||{}).textContent.replace(/\\s+/g,' ').trim() || '',
      officialBtnH: document.querySelector('#btnSnsOfficial') ? Math.round(document.querySelector('#btnSnsOfficial').getBoundingClientRect().height) : 0,
      chips: Array.from(document.querySelectorAll('#snsTrackPanel .track-ch')).map(c => c.textContent.trim()),
      cards: Array.from(document.querySelectorAll('#snsChannels .sns-card')).map(c => ({ ch: c.getAttribute('data-ch'), txt: c.textContent.replace(/\\s+/g,' ').trim(), acts: Array.from(c.querySelectorAll('[data-act]')).map(x => x.getAttribute('data-act') + ':' + x.textContent.replace(/\\s+/g,' ').trim()) })),
      apiSchedCount: document.querySelectorAll('#snsChannels [data-act="sns-api-sched"]').length,
      queueCount: document.getElementById('snsQueueCount').textContent,
    })""")
    check(T, '#sns 진입 + 투트랙 스위처 2개 탭(트랙 A 기본 선택)', base['hash'] == '#sns' and base['active'] == 'screen-sns' and len(base['tabs']) == 2 and base['tabs'][0]['on'] and base['tabs'][0]['sel'] == 'true', base['tabs'])
    ta, tb = base['tabs'][0]['txt'], base['tabs'][1]['txt']
    check(T, '트랙 A 탭: 트랙 A · 공식 채널 노출 · 무료·베이직 기본 제공', '트랙 A' in ta and '공식 채널 노출' in ta and '무료·베이직 기본 제공' in ta, ta)
    check(T, '트랙 B 탭: 트랙 B · 내 계정 직접 연결 · (무료 요금제) 프리미엄 추천 배지', '트랙 B' in tb and '내 계정 직접 연결' in tb and '프리미엄 추천' in tb, tb)
    check(T, '스위처 탭 터치 영역 44px 이상(높이 92·폭 160+)', min(t['h'] for t in base['tabs']) >= 44 and min(t['w'] for t in base['tabs']) >= 150, [(t['h'], t['w']) for t in base['tabs']])
    desc_a = '계정 연결 없이도 우리동네 공식 유튜브·인스타·틱톡·구글 블로그에 매장 소개를 신청할 수 있어요.'
    check(T, '트랙 A 패널: 설명 문구 정확 + 무료·베이직 기본 제공', desc_a in base['panel'] and '무료·베이직 기본 제공' in base['panel'], base['panel'][:200])
    import re
    norm_chips = lambda arr: [re.sub(r'^[^가-힣A-Za-z0-9]+', '', x).strip() for x in arr]
    check(T, '트랙 A 공식 채널 칩 4종(유튜브·인스타그램·틱톡·구글 블로그)', norm_chips(base['chips']) == ['유튜브', '인스타그램', '틱톡', '구글 블로그'], base['chips'])
    check(T, '트랙 A 버튼: 공식 채널 소개 신청 (48px+)', '공식 채널 소개 신청' in base['officialBtn'] and base['officialBtnH'] >= 44, {'txt': base['officialBtn'], 'h': base['officialBtnH']})

    # ---- 트랙 B 전환 ----
    await pg.click('#snsTrackB')
    await pg.wait_for_timeout(300)
    bpanel = await pg.evaluate("""() => ({
      selB: document.getElementById('snsTrackB').getAttribute('aria-selected'), onB: document.getElementById('snsTrackB').classList.contains('on'),
      panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(),
      chips: Array.from(document.querySelectorAll('#snsTrackPanel .track-ch')).map(c => c.textContent.trim()),
      pricingBtn: (document.querySelector('#btnSnsGoPricing')||{}).textContent.replace(/\\s+/g,' ').trim() || '',
      pricingRoute: document.querySelector('#btnSnsGoPricing') ? document.querySelector('#btnSnsGoPricing').getAttribute('data-route') : '',
      badge: (document.querySelector('#snsTrackBBadge')||{}).textContent.replace(/\\s+/g,' ').trim() || '',
      connectBtn: (document.querySelector('[data-act="sns-connect"]')||{}).textContent.replace(/\\s+/g,' ').trim() || '',
    })""")
    desc_b = '본인 유튜브·인스타·틱톡·페이스북 페이지·네이버 카페 계정을 1회 연결해 직접·예약 업로드해요.'
    check(T, '트랙 B 전환: 탭 선택 + 설명 문구 정확 + 계정 5종 칩', bpanel['selB'] == 'true' and bpanel['onB'] and desc_b in bpanel['panel'] and norm_chips(bpanel['chips']) == ['유튜브', '인스타그램', '틱톡', '페이스북 페이지', '네이버 카페'], bpanel['chips'])
    check(T, '트랙 B(무료 요금제): 프리미엄 추천 배지 + #pricing 바로가기 버튼', bpanel['badge'] == '프리미엄 추천' and '프리미엄' in bpanel['pricingBtn'] and bpanel['pricingRoute'] == 'pricing' and '내 계정 연결하기' in bpanel['connectBtn'], bpanel)
    await pg.click('#snsTrackPanel [data-act="sns-connect"]')
    await pg.wait_for_timeout(250)
    sheet = await pg.evaluate("({ show: document.getElementById('overlay').classList.contains('show'), title: document.getElementById('sheetTitle').textContent, body: document.getElementById('sheetBody').textContent.replace(/\\s+/g,' ').trim() })")
    check(T, '트랙 B [내 계정 연결하기] → 1회 연결(OAuth) 외부 연동 안내 시트', sheet['show'] and '외부 연동' in sheet['title'] and 'OAuth' in sheet['body'], sheet['title'])
    await pg.click('#sheetFoot [data-act="close-sheet"]')
    await pg.wait_for_timeout(200)
    # #pricing 바로가기
    await pg.click('#btnSnsGoPricing')
    await pg.wait_for_timeout(400)
    ph = await pg.evaluate("({ hash: location.hash, active: (document.querySelector('.screen.active')||{}).id })")
    check(T, '#pricing 바로가기 버튼 → 요금제 화면 이동', ph['hash'] == '#pricing' and ph['active'] == 'screen-pricing', ph)
    await pg.go_back()
    await pg.wait_for_timeout(500)
    back = await pg.evaluate("({ hash: location.hash, onB: document.getElementById('snsTrackB') ? document.getElementById('snsTrackB').classList.contains('on') : false })")
    check(T, '뒤로 돌아와도 트랙 B 선택 유지(localStorage 저장)', back['hash'] == '#sns' and back['onB'], back)

    # ---- 트랙 A로 복귀 후 공식 채널 소개 신청 ----
    await pg.click('#snsTrackA')
    await pg.wait_for_timeout(300)
    await pg.click('#btnSnsOfficial')
    await pg.wait_for_timeout(400)
    req = await pg.evaluate("""() => {
      const s = JSON.parse(localStorage.getItem('boss_ai_v1'));
      const sd = s.storeData[s.currentStoreId];
      return { q: sd.snsQueue, misc: sd.misc, status: (document.getElementById('snsOfficialStatus')||{}).textContent.replace(/\\s+/g,' ').trim() || '',
        panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(),
        queueDom: document.getElementById('snsQueue').textContent.replace(/\\s+/g,' ').trim(), queueCount: document.getElementById('snsQueueCount').textContent,
        toast: document.getElementById('toast').textContent, toastShow: document.getElementById('toast').classList.contains('show') };
    }""")
    q0 = req['q'][0] if req['q'] else {}
    check(T, '공식 채널 소개 신청 → snsQueue에 kind:official · status "공식 채널 신청" 기록', len(req['q']) == 1 and q0.get('status') == '공식 채널 신청' and q0.get('kind') == 'official' and '사장님 AI 공식 채널' in q0.get('text', '') and '오리온 분식' in q0.get('text', '') and '구글 블로그' in q0.get('text', ''), q0)
    check(T, '신청 후 [운영 서버 연동 전 시뮬레이션] 1줄 안내 + 신청 완료 표시', '[운영 서버 연동 전 시뮬레이션]' in req['status'] and '신청 완료' in req['status'] and '시뮬레이션' in req['toast'] and req['toastShow'], {'status': req['status'][:120], 'toast': req['toast']})
    check(T, '예약·신청 대기열에 공식 채널 신청 카드 표시(1건)', req['queueCount'] == '1건' and '공식 채널 신청' in req['queueDom'] and '사장님 AI 공식 채널' in req['queueDom'], req['queueDom'][:160])
    # 두 번째 신청은 중복 생성하지 않고 갱신
    await pg.click('#btnSnsOfficial')
    await pg.wait_for_timeout(300)
    q_again = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); return s.storeData[s.currentStoreId].snsQueue.length; })()")
    check(T, '공식 채널 소개 다시 신청해도 대기열 중복 없이 1건 유지', q_again == 1, q_again)

    # ---- 채널 목록 개편 ----
    cards = {c['ch']: c for c in base['cards']}
    order = [c['ch'] for c in base['cards']]
    check(T, '채널 카드 8개(구글 블로그 신규 포함)', len(base['cards']) == 8 and 'gblog' in cards and 'blog' in cards, order)
    gb = cards.get('gblog', {})
    check(T, '구글 블로그 (Blogger) 카드: 공식 API 자동 발행·검색 등록 안내 + 예약 게시 버튼', '구글 블로그 (Blogger)' in gb.get('txt', '') and '공식 API 연동 시 자동 발행' in gb.get('txt', '') and '구글/네이버 웹사이트 검색 등록 가능' in gb.get('txt', '') and any(a.startswith('sns-api-sched') for a in gb.get('acts', [])), gb.get('txt', '')[:200])
    nb = cards.get('blog', {})
    nb_acts = ' | '.join(nb.get('acts', []))
    check(T, '네이버 블로그: 자동 API 종료 안내 + 원터치 [복사 + 블로그 열기] 버튼(예약 게시 없음)', '공식 자동 발행 API 종료' in nb.get('txt', '') and '복사 + 블로그 열기' in nb_acts and 'sns-naver-open' in nb_acts and not any(a.startswith('sns-api-sched') for a in nb.get('acts', [])), nb.get('acts'))
    check(T, '모든 채널 카드에 문구 복사·이미지 저장 버튼', all(any(a.startswith('sns-copy') for a in c['acts']) and any(a.startswith('sns-dl') for a in c['acts']) for c in base['cards']), '')
    check(T, '자동 가능 채널 7개(구글 블로그·유튜브 쇼츠·인스타 릴스·틱톡·페북 페이지·네이버 카페·카카오 채널)에 예약 게시 [외부 연동]', base['apiSchedCount'] == 7 and all(
        any(a.startswith('sns-api-sched') for a in cards[k]['acts']) for k in ['gblog', 'youtube', 'insta', 'tiktok', 'facebook', 'cafe', 'kakao']) and all(
        any(kw in cards[k]['txt'] for kw in [n]) for k, n in [('youtube', '유튜브 쇼츠'), ('insta', '인스타그램 릴스'), ('tiktok', '틱톡'), ('facebook', '페이스북 페이지'), ('cafe', '네이버 카페'), ('kakao', '카카오톡 채널')]), base['apiSchedCount'])
    check(T, '네이버 카페·카카오톡 채널 현실 안내(앱 심사·채널 API)', '네이버 개발자 앱 심사' in cards.get('cafe', {}).get('txt', '') and '카카오 채널 API' in cards.get('kakao', {}).get('txt', ''), '')

    # ---- 네이버 블로그 원터치: 복사 + 블로그 열기 ----
    probe = '국내산 등심 돈까스 9,900원 특가! (SNS v2 원터치 검증)'
    await pg.fill('#snsText', probe)
    await pg.click('[data-act="sns-naver-open"]')
    await pg.wait_for_timeout(600)
    ot = await pg.evaluate("""async () => {
      let clip = ''; try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'ERR ' + e.message; }
      return { clip: clip, opened: window.__opened, toast: document.getElementById('toast').textContent, toastShow: document.getElementById('toast').classList.contains('show') };
    }""")
    exp_clip = probe + '\n\n📍 오리온 분식'
    check(T, '원터치 [복사 + 블로그 열기]: 현재 문구 클립보드 자동 복사', ot['clip'].startswith(exp_clip) and '오리온 분식' in ot['clip'], ot['clip'][:120])
    check(T, '원터치: https://blog.naver.com/ 새 탭 열기 + 안내 토스트', len(ot['opened']) == 1 and ot['opened'][0]['u'] == 'https://blog.naver.com/' and ot['opened'][0]['t'] == '_blank' and '복사했어요' in ot['toast'] and '네이버 블로그' in ot['toast'] and ot['toastShow'], {'opened': ot['opened'], 'toast': ot['toast']})
    # 문구가 비어 있으면 최근 홍보글/매장 기본 문구로 복사
    await pg.fill('#snsText', '')
    await pg.click('[data-act="sns-naver-open"]')
    await pg.wait_for_timeout(500)
    ot2 = await pg.evaluate("async () => { let c=''; try { c = await navigator.clipboard.readText(); } catch(e){ c='ERR'; } return { clip: c, opened: window.__opened.length }; }")
    check(T, '원터치: 입력이 비어 있으면 최근/기본 홍보글로 자동 복사', '오리온 분식' in ot2['clip'] and '📍' in ot2['clip'] and ot2['opened'] == 2, ot2['clip'][:120])

    # 구글 블로그 예약 게시 안내 시트
    await pg.click('#snsChannels [data-ch="gblog"] [data-act="sns-api-sched"]')
    await pg.wait_for_timeout(250)
    gsheet = await pg.evaluate("({ title: document.getElementById('sheetTitle').textContent, body: document.getElementById('sheetBody').textContent.replace(/\\s+/g,' ').trim() })")
    check(T, '구글 블로그 예약 게시 → Blogger API 외부 연동 안내 시트', '구글 블로그' in gsheet['title'] and '외부 연동' in gsheet['title'] and '공식 API 연동 시 자동 발행' in gsheet['body'], gsheet['title'])
    await pg.click('#sheetFoot [data-act="close-sheet"]')
    await pg.wait_for_timeout(150)

    hz = await pg.evaluate(HORIZ_JS)
    check(T, '390px #sns 가로 넘침 0px', hz['overflow'] <= 1 and hz['maxRight'] <= 391, hz)
    check(T, '390px 콘솔 에러 0', len(errs) == 0, errs[:5])
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_sns_v2_local_390.png'), full_page=True)
    await ctx.close()


async def run_980(b):
    T = 'SNS 980 WebView'
    ctx = await b.new_context(
        viewport={'width': 980, 'height': 2120}, screen={'width': 390, 'height': 844},
        is_mobile=False, has_touch=True, device_scale_factor=1, user_agent=ANDROID_UA,
        permissions=['clipboard-read', 'clipboard-write'])
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_demo(pg, wait_after=3200)
    await pg.evaluate("window.BOSS_AI.go('sns')")
    await pg.wait_for_timeout(700)
    wv = await pg.evaluate("""() => { const de = document.documentElement; const app = document.querySelector('.app-shell').getBoundingClientRect();
      const tabs = Array.from(document.querySelectorAll('#snsTrackSwitch .track-tab')).map(b => ({ txt: b.textContent.replace(/\\s+/g,' ').trim(), h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width) }));
      const cards = Array.from(document.querySelectorAll('#snsChannels .sns-card')).map(c => c.getAttribute('data-ch'));
      const naverBtn = document.querySelector('#snsChannels [data-ch="blog"] [data-act="sns-naver-open"]');
      return { cls: de.className, zoom: parseFloat(getComputedStyle(de).zoom) || 1, appRight: Math.round(app.right), rightGap: Math.round(innerWidth - Math.max(app.right, 0)), overflow: de.scrollWidth - de.clientWidth, tabs: tabs, cards: cards,
        panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(), naverBtn: naverBtn ? naverBtn.textContent.replace(/\\s+/g,' ').trim() : '', naverBtnH: naverBtn ? Math.round(naverBtn.getBoundingClientRect().height) : 0, hash: location.hash }; }""")
    check(T, '980 WebView: moa-wide-mobile · zoom 2.3~2.7 · 오른쪽 여백 0px · #sns 표시', 'moa-wide-mobile' in wv['cls'] and 2.3 < wv['zoom'] < 2.7 and abs(wv['appRight'] - 980) <= 2 and wv['hash'] == '#sns', {'cls': wv['cls'], 'zoom': wv['zoom'], 'appRight': wv['appRight']})
    check(T, '980 WebView: 스위처 2탭 · 채널 카드 8개(구글 블로그 포함) · 네이버 원터치 버튼', len(wv['tabs']) == 2 and len(wv['cards']) == 8 and 'gblog' in wv['cards'] and 'blog' in wv['cards'] and '복사 + 블로그 열기' in wv['naverBtn'] and wv['naverBtnH'] >= 44, {'tabs': wv['tabs'], 'cards': wv['cards'], 'naverBtnH': wv['naverBtnH']})
    # 트랙 B 전환 → 패널 변경 → A 복귀
    await pg.click('#snsTrackB')
    await pg.wait_for_timeout(400)
    tb = await pg.evaluate("({ panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(), badge: (document.querySelector('#snsTrackBBadge')||{}).textContent.trim() || '' })")
    check(T, '980 WebView: 트랙 B 전환(내 계정 직접 연결·프리미엄 추천)', '내 계정 직접 연결' in tb['panel'] and '1회 연결해 직접·예약 업로드' in tb['panel'] and tb['badge'] == '프리미엄 추천', tb['badge'])
    await pg.click('#snsTrackA')
    await pg.wait_for_timeout(400)
    await pg.click('#btnSnsOfficial')
    await pg.wait_for_timeout(500)
    q = await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('boss_ai_v1')); const sd = s.storeData[s.currentStoreId]; const first = sd.snsQueue[0] || {};
      return { n: sd.snsQueue.length, status: first.status, kind: first.kind, panel: document.getElementById('snsTrackPanel').textContent.replace(/\\s+/g,' ').trim(), queueDom: document.getElementById('snsQueue').textContent.replace(/\\s+/g,' ').trim(), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }""")
    check(T, '980 WebView: 공식 채널 신청 기록(status 공식 채널 신청) + 시뮬레이션 안내', q['n'] == 1 and q['status'] == '공식 채널 신청' and q['kind'] == 'official' and '[운영 서버 연동 전 시뮬레이션]' in q['panel'] and '공식 채널 신청' in q['queueDom'], q['queueDom'][:120])
    check(T, '980 WebView: 가로 넘침 0px · 콘솔 에러 0', q['overflow'] <= 1 and len(errs) == 0, {'overflow': q['overflow'], 'errs': errs[:4]})
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_sns_v2_local_980.png'))
    await ctx.close()


async def run_1280(b):
    T = 'SNS 1280 PC'
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, screen={'width': 1280, 'height': 800}, has_touch=False)
    await ctx.add_init_script(OPEN_STUB)
    pg = await ctx.new_page()
    errs = []
    hook(pg, errs)
    await login_demo(pg)
    await pg.evaluate("window.BOSS_AI.go('sns')")
    await pg.wait_for_timeout(500)
    pc = await pg.evaluate("""() => { const de = document.documentElement;
      const tabs = Array.from(document.querySelectorAll('#snsTrackSwitch .track-tab'));
      return { cls: de.className, tabs: tabs.length, tabW: Math.round(tabs[0].getBoundingClientRect().width), side: getComputedStyle(document.getElementById('sideNav')).display,
        cards: document.querySelectorAll('#snsChannels .sns-card').length, gblog: !!document.querySelector('#snsChannels [data-ch=\"gblog\"]'),
        overflow: Math.max(de.scrollWidth, document.body.scrollWidth) - innerWidth, hash: location.hash }; }""")
    check(T, '1280 PC: 데스크톱 레이아웃 · 스위처 2탭(넓은 카드) · 채널 카드 8개 · 가로 넘침 0px', 'desktop-layout' in pc['cls'] and pc['side'] == 'flex' and pc['tabs'] == 2 and pc['tabW'] >= 200 and pc['cards'] == 8 and pc['gblog'] and pc['overflow'] <= 1 and pc['hash'] == '#sns', pc)
    check(T, '1280 PC: 콘솔 에러 0', len(errs) == 0, errs[:4])
    await pg.screenshot(path=os.path.join(BROWSER_DIR, 'boss_ai_sns_v2_local_1280.png'))
    await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await run_390(b)
        await run_980(b)
        await run_1280(b)
        await b.close()
    passed = sum(1 for r in RESULTS if r['pass'])
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump({'passed': passed, 'total': len(RESULTS), 'results': RESULTS}, f, ensure_ascii=False, indent=1)
    print('\n==== SNS v2 SUMMARY: %d / %d passed ====' % (passed, len(RESULTS)))
    sys.exit(0 if passed == len(RESULTS) else 1)


asyncio.run(main())

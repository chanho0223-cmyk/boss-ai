/* ==========================================================================
   BOSS AI QR — 순수 JS QR 코드 생성기 (외부 라이브러리 없음)
   · Byte 모드 · 오류정정 레벨 M · 버전 1~10 (최대 213바이트)
   · canvas 에 바로 그리거나 매트릭스(boolean[][])를 돌려줍니다.
   ========================================================================== */
(function (global) {
  'use strict';

  // 버전 1~10 · ECC 레벨 M 테이블
  var ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var NUM_BLOCKS    = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  var TOTAL_CW      = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
  }

  function rsDivisor(degree) {
    var result = new Array(degree);
    for (var i = 0; i < degree; i++) result[i] = 0;
    result[degree - 1] = 1;
    var root = 1;
    for (var i2 = 0; i2 < degree; i2++) {
      for (var j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 2);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = new Array(divisor.length);
    for (var i = 0; i < divisor.length; i++) result[i] = 0;
    for (var k = 0; k < data.length; k++) {
      var factor = data[k] ^ result[0];
      for (var s = 0; s < result.length - 1; s++) result[s] = result[s + 1];
      result[result.length - 1] = 0;
      for (var j = 0; j < divisor.length; j++) result[j] ^= gfMul(divisor[j], factor);
    }
    return result;
  }

  function rawDataModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function chooseVersion(byteLen) {
    for (var v = 1; v <= 10; v++) {
      var dataCw = TOTAL_CW[v] - NUM_BLOCKS[v] * ECC_PER_BLOCK[v];
      var countBits = v <= 9 ? 8 : 16;
      if (4 + countBits + byteLen * 8 <= dataCw * 8) return v;
    }
    return 0;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') {
      var enc = new TextEncoder().encode(text);
      var out = [];
      for (var i = 0; i < enc.length; i++) out.push(enc[i]);
      return out;
    }
    var s = unescape(encodeURIComponent(text));
    var arr = [];
    for (var j = 0; j < s.length; j++) arr.push(s.charCodeAt(j));
    return arr;
  }

  function encodeData(bytes, ver) {
    var dataCw = TOTAL_CW[ver] - NUM_BLOCKS[ver] * ECC_PER_BLOCK[ver];
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4); // byte mode
    push(bytes.length, ver <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var cap = dataCw * 8;
    var term = Math.min(4, cap - bits.length);
    for (var i2 = 0; i2 < term; i2++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var cw = [];
    for (var i3 = 0; i3 < bits.length; i3 += 8) {
      var b = 0;
      for (var k = 0; k < 8; k++) b = (b << 1) | bits[i3 + k];
      cw.push(b);
    }
    var pads = [0xEC, 0x11], pi = 0;
    while (cw.length < dataCw) { cw.push(pads[pi]); pi ^= 1; }
    return cw;
  }

  function addEccAndInterleave(data, ver) {
    var numBlocks = NUM_BLOCKS[ver], blockEccLen = ECC_PER_BLOCK[ver];
    var rawCodewords = Math.floor(rawDataModules(ver) / 8);
    var numShortBlocks = numBlocks - rawCodewords % numBlocks;
    var shortBlockLen = Math.floor(rawCodewords / numBlocks);
    var rsDiv = rsDivisor(blockEccLen);
    var blocks = [];
    for (var i = 0, k = 0; i < numBlocks; i++) {
      var dataLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      var dat = data.slice(k, k + dataLen);
      k += dat.length;
      var ecc = rsRemainder(dat, rsDiv);
      if (i < numShortBlocks) dat.push(0); // 자리 맞춤용(인터리브 시 건너뜀)
      blocks.push(dat.concat(ecc));
    }
    var result = [];
    for (var i2 = 0; i2 < blocks[0].length; i2++) {
      for (var j = 0; j < blocks.length; j++) {
        if (i2 !== shortBlockLen - blockEccLen || j >= numShortBlocks) {
          result.push(blocks[j][i2]);
        }
      }
    }
    return result;
  }

  function alignPositions(ver) {
    if (ver === 1) return [];
    var numAlign = Math.floor(ver / 7) + 2;
    var step = Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    var result = [6];
    for (var pos = ver * 4 + 10; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  function maskBit(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
  }

  function buildMatrix(ver, codewords) {
    var size = ver * 4 + 17;
    var modules = [], isFunc = [];
    for (var y = 0; y < size; y++) {
      modules.push(new Array(size).fill(false));
      isFunc.push(new Array(size).fill(false));
    }
    function getBit(x, i) { return ((x >>> i) & 1) !== 0; }
    function setFunc(x, y, dark) {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = !!dark;
      isFunc[y][x] = true;
    }

    // 타이밍 패턴
    for (var i = 0; i < size; i++) {
      if (!isFunc[6][i]) setFunc(i, 6, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(6, i, i % 2 === 0);
    }
    // 파인더 패턴 + 분리 여백
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var d = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, d !== 2 && d !== 4);
        }
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);

    // 정렬 패턴
    var pos = alignPositions(ver);
    for (var ai = 0; ai < pos.length; ai++) {
      for (var aj = 0; aj < pos.length; aj++) {
        if ((ai === 0 && aj === 0) || (ai === 0 && aj === pos.length - 1) || (ai === pos.length - 1 && aj === 0)) continue;
        var px = pos[aj], py = pos[ai];
        for (var dy2 = -2; dy2 <= 2; dy2++) {
          for (var dx2 = -2; dx2 <= 2; dx2++) {
            setFunc(px + dx2, py + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
          }
        }
      }
    }

    function drawFormatBits(mask) {
      var data = mask; // ECC M = 00 → 상위 2비트 0
      var rem = data;
      for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((data << 10) | rem) ^ 0x5412;
      for (var a = 0; a <= 5; a++) setFunc(8, a, getBit(bits, a));
      setFunc(8, 7, getBit(bits, 6));
      setFunc(8, 8, getBit(bits, 7));
      setFunc(7, 8, getBit(bits, 8));
      for (var b = 9; b < 15; b++) setFunc(14 - b, 8, getBit(bits, b));
      for (var c = 0; c < 8; c++) setFunc(size - 1 - c, 8, getBit(bits, c));
      for (var d = 8; d < 15; d++) setFunc(8, size - 15 + d, getBit(bits, d));
      setFunc(8, size - 8, true); // dark module
    }

    function drawVersion() {
      if (ver < 7) return;
      var rem = ver;
      for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var bits = (ver << 12) | rem;
      for (var i2 = 0; i2 < 18; i2++) {
        var bit = getBit(bits, i2);
        var a = size - 11 + (i2 % 3);
        var b = Math.floor(i2 / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    drawFormatBits(0);
    drawVersion();

    // 데이터 배치 (지그재그)
    var dataBits = [];
    for (var cw = 0; cw < codewords.length; cw++) {
      for (var b = 7; b >= 0; b--) dataBits.push((codewords[cw] >>> b) & 1);
    }
    var bitIdx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var yy = upward ? size - 1 - vert : vert;
          if (!isFunc[yy][x]) {
            var dark = false;
            if (bitIdx < dataBits.length) { dark = dataBits[bitIdx] === 1; bitIdx++; }
            modules[yy][x] = dark;
          }
        }
      }
    }

    function applyMask(mask) {
      for (var yy2 = 0; yy2 < size; yy2++) {
        for (var xx = 0; xx < size; xx++) {
          if (!isFunc[yy2][xx] && maskBit(mask, xx, yy2)) modules[yy2][xx] = !modules[yy2][xx];
        }
      }
    }

    function penalty() {
      var score = 0;
      // 규칙 1 — 같은 색 5개 이상 연속
      for (var r = 0; r < size; r++) {
        var col = modules[r][0], run = 1;
        for (var c2 = 1; c2 < size; c2++) {
          if (modules[r][c2] === col) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
          else { col = modules[r][c2]; run = 1; }
        }
      }
      for (var c3 = 0; c3 < size; c3++) {
        var col2 = modules[0][c3], run2 = 1;
        for (var r2 = 1; r2 < size; r2++) {
          if (modules[r2][c3] === col2) { run2++; if (run2 === 5) score += 3; else if (run2 > 5) score += 1; }
          else { col2 = modules[r2][c3]; run2 = 1; }
        }
      }
      // 규칙 2 — 2×2 같은 색 블록
      for (var r3 = 0; r3 < size - 1; r3++) {
        for (var c4 = 0; c4 < size - 1; c4++) {
          var v = modules[r3][c4];
          if (modules[r3][c4 + 1] === v && modules[r3 + 1][c4] === v && modules[r3 + 1][c4 + 1] === v) score += 3;
        }
      }
      // 규칙 3 — 파인더 유사 패턴
      function pat(arr) {
        var s = '';
        for (var k = 0; k < arr.length; k++) s += arr[k] ? '1' : '0';
        s = '0000' + s + '0000';
        var cnt = 0;
        for (var t = 0; t <= s.length - 11; t++) {
          var sub = s.substr(t, 11);
          if (sub === '00001011101' || sub === '10111010000') cnt++;
        }
        return cnt * 40;
      }
      for (var r4 = 0; r4 < size; r4++) score += pat(modules[r4]);
      for (var c5 = 0; c5 < size; c5++) {
        var colArr = [];
        for (var r5 = 0; r5 < size; r5++) colArr.push(modules[r5][c5]);
        score += pat(colArr);
      }
      // 규칙 4 — 어두운 비율
      var darkCount = 0;
      for (var r6 = 0; r6 < size; r6++) for (var c6 = 0; c6 < size; c6++) if (modules[r6][c6]) darkCount++;
      var total = size * size;
      var k2 = Math.floor(Math.abs(darkCount * 100 / total - 50) / 5);
      score += k2 * 10;
      return score;
    }

    var bestMask = 0, minPenalty = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m);
      drawFormatBits(m);
      var p = penalty();
      if (p < minPenalty) { minPenalty = p; bestMask = m; }
      applyMask(m); // 되돌리기
    }
    applyMask(bestMask);
    drawFormatBits(bestMask);
    return modules;
  }

  function encode(text) {
    var bytes = utf8Bytes(String(text == null ? '' : text));
    if (bytes.length > 213) bytes = bytes.slice(0, 213);
    var ver = chooseVersion(bytes.length);
    if (!ver) { ver = 10; bytes = bytes.slice(0, 213); }
    var data = encodeData(bytes, ver);
    var cw = addEccAndInterleave(data, ver);
    var modules = buildMatrix(ver, cw);
    return { size: modules.length, modules: modules, version: ver };
  }

  function draw(canvas, text, opts) {
    opts = opts || {};
    var qr = encode(text);
    var n = qr.size;
    var quiet = opts.quiet == null ? 4 : opts.quiet;
    var px = canvas.width || 360;
    var total = n + quiet * 2;
    var scale = Math.max(1, Math.floor(px / total));
    var used = scale * total;
    var off = Math.floor((px - used) / 2);
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.light || '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = opts.dark || '#0E1B33';
    var start = off + quiet * scale;
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (qr.modules[y][x]) ctx.fillRect(start + x * scale, start + y * scale, scale, scale);
      }
    }
    return qr;
  }

  var QR = { encode: encode, draw: draw, _internal: { gfMul: gfMul, rsDivisor: rsDivisor, chooseVersion: chooseVersion } };
  if (typeof module !== 'undefined' && module.exports) module.exports = QR;
  global.BOSS_QR = QR;
})(typeof window !== 'undefined' ? window : this);

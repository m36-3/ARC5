/* =============================================================
   privacy.js — حماية بيانات المستخدمين على الجهاز
   - تجزئة كلمات المرور (SHA-256 مع «ملح» خاص بكل حساب): لا تُخزَّن كلمة المرور نصاً.
   - المعرّف العام pid: بديل مشتق من البريد لا يكشفه؛ يُستعمل في المجتمع بدل البريد/رقم الحساب.
   ملاحظة صريحة: التجزئة في المتصفح تمنع التخزين النصي فقط، ولا تغني عن
   مصادقة الخادم (Supabase Auth) عند الربط؛ انظر database/README-DATABASE.md.
   ============================================================= */
(function (g) {
  'use strict';
  function sha256Fallback(str) {
    var bytes = unescape(encodeURIComponent(str)), l = bytes.length, w = [], i, j;
    var K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var p = 2, c = 0; while (c < 64) { var pr = true; for (j = 2; j * j <= p; j++) if (p % j === 0) { pr = false; break; } if (pr) { K[c++] = (Math.pow(p, 1 / 3) * 4294967296) | 0; } p++; }
    for (i = 0; i < l; i++) w[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[(((l + 8) >> 6) << 4) + 15] = l * 8;
    for (var o = 0; o < w.length; o += 16) {
      var a = H.slice(), x = [];
      for (i = 0; i < 64; i++) {
        if (i < 16) x[i] = w[o + i] | 0; else {
          var g0 = x[i - 15], g1 = x[i - 2];
          x[i] = (x[i - 16] + (((g0 >>> 7) | (g0 << 25)) ^ ((g0 >>> 18) | (g0 << 14)) ^ (g0 >>> 3)) + x[i - 7] + (((g1 >>> 17) | (g1 << 15)) ^ ((g1 >>> 19) | (g1 << 13)) ^ (g1 >>> 10))) | 0;
        }
        var e = a[4], t1 = (a[7] + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & a[5]) ^ (~e & a[6])) + K[i] + x[i]) | 0;
        var q = a[0], t2 = ((((q >>> 2) | (q << 30)) ^ ((q >>> 13) | (q << 19)) ^ ((q >>> 22) | (q << 10))) + ((q & a[1]) ^ (q & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  }
  async function sha256Hex(str) {
    try {
      if (g.crypto && g.crypto.subtle) {
        var buf = await g.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      }
    } catch (e) { /* يعود إلى النسخة البرمجية */ }
    return sha256Fallback(str);
  }
  function newSalt() {
    var a = new Uint8Array(8);
    if (g.crypto && g.crypto.getRandomValues) g.crypto.getRandomValues(a); else for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  g.RPPrivacy = {
    sha256Hex: sha256Hex,
    newSalt: newSalt,
    hashPassword: function (salt, pw) { return sha256Hex(salt + '|' + pw); },
    /* المعرّف العام: 12 خانة مشتقة من البريد؛ لا يظهر البريد ولا رقم الحساب */
    pid: async function (email) { return (await sha256Hex('rp-pid-v1|' + String(email || '').toLowerCase().trim())).slice(0, 12); }
  };
})(window);

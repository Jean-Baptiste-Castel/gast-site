/* GAST — public homepage grid.
   Read-only port of the Grid Lab engine (CODE/home-grid/grid-lab_v2.7.html).
   Renders /layout.json (written by the lab's 💾 Save) with the SAME placement:
   groups on the computer, pairs on the phone, crop limits law, size ranges,
   hover titles with auto-contrast.
   No editing UI. Cells are <a> links. Videos: HLS muted/loop, lazy via
   IntersectionObserver. Failure guard: red note if an asset errors.
   Keep engine functions in sync with the lab when the lab evolves. */
(function () {
  'use strict';

  /* folder this file is served from: lets the same grid run on the new site
     and inside the Squarespace homepage */
  var BASE = ((document.currentScript && document.currentScript.src) || '/').replace(/[?#].*$/, '').replace(/[^\/]*$/, '');

  var CFU = 'https://customer-p97i3zrfuq59b5ur.cloudflarestream.com';
  var CLD = 'https://res.cloudinary.com/dvyflhlls';
  var OWN = BASE + 'grid-media/';   /* files added in Grid Lab: gi = picture, gv = video */
  var POOL_T = 0.86;
  var COLS = 24, G = 6;

  var board = document.getElementById('board');
  if (!board) return;

  var state = { dens: 100, items: [] };
  var els = {};

  /* ════ helpers (verbatim from the lab) ════ */
  function thumbOf(it) {
    if (it.k === 'cf') return CFU + '/' + it.id + '/thumbnails/thumbnail.jpg?time=2s&width=640';
    if (it.k === 'cv') return CLD + '/video/upload/so_2,w_640/' + it.id.replace(/\.mp4$/, '.jpg');
    if (it.k === 'ci') return picOf(it, 640);
    if (it.k === 'gv') return OWN + it.id + '/poster.jpg';
    return OWN + it.id;
  }
  function picOf(it, w) { /* .png files are huge: 7 MB becomes 0.1 MB. jpg and not webp, which draws steps in soft gradients */
    return CLD + '/image/upload/' + (/\.png$/i.test(it.id) ? 'f_jpg,q_92,' : '') + 'w_' + w + '/' + it.id;
  }
  function clipOf(it) { /* the 2 films on Cloudinary: sized for the tile, no sound track */
    var w = it._w * Math.min(2, window.devicePixelRatio || 1) > 900 ? 900 : 720;
    return CLD + '/video/upload/c_scale,w_' + w + ',h_' + 2 * Math.round(w / it.r / 2) + ',q_auto,vc_h264,ac_none/' + it.id;
  }
  function tinyOf(it) {
    if (it.k === 'cf') return CFU + '/' + it.id + '/thumbnails/thumbnail.jpg?time=2s&width=48';
    if (it.k === 'cv') return CLD + '/video/upload/so_2,w_48/' + it.id.replace(/\.mp4$/, '.jpg');
    if (it.k === 'ci') return picOf(it, 48);
    return '';
  }
  function keyOf(it) { return it.k + ':' + it.id; }

  var AUTO_LIM = 0.05;
  function limOf(it) {
    if (it.lim) return it.lim;
    return { l: AUTO_LIM, t: AUTO_LIM, r: AUTO_LIM, b: AUTO_LIM };
  }
  function hRange(it, hNat) {
    var L = limOf(it);
    return { min: hNat * (1 - L.t - L.b), max: hNat / (1 - L.l - L.r || 1) };
  }
  function isPool(it) { return it.sz <= POOL_T; }
  function szPhone(it) { return it.szP != null ? it.szP : it.sz; }
  function szLow(it) { return it.szMin != null ? Math.min(it.szMin, it.sz) : it.sz; }
  function ranged(it) { return it.szMin != null && it.szMin < it.sz - 0.001; }

  function hueDiff(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }
  function harmony(fc, ncols) {
    if (!fc) return { s: 0.4, tag: '' };
    if (fc.flat || fc.s < 0.12) return { s: 0.7, tag: 'neutral' };
    var best = 0.2, tag = 'contrast';
    ncols.forEach(function (nc) {
      if (!nc) return;
      if (nc.flat || nc.s < 0.12) { if (best < 0.6) { best = 0.6; tag = 'on-neutral'; } return; }
      var dh = hueDiff(fc.h, nc.h);
      if (Math.abs(dh - 180) <= 28) { if (best < 1) { best = 1; tag = 'complement'; } }
      else if (dh <= 35) { if (best < 0.85) { best = 0.85; tag = 'analogous'; } }
      else if (Math.abs(dh - 120) <= 22) { if (best < 0.65) { best = 0.65; tag = 'triadic'; } }
    });
    return { s: best, tag: tag };
  }

  /* link: internal gast.studio URLs become relative so the preview site
     navigates within itself; external links open in a new tab */
  function normHref(h) {
    if (!h) return null;
    h = ('' + h).trim();
    if (!h) return null;
    var m = h.match(/^https?:\/\/(www\.)?gast\.studio(\/[^\s]*)?$/i);
    if (m) {
      var path = m[2] || '/';
      if (/^\/(?:[?#].*)?$/.test(path)) return null;   /* no project: a click must do nothing, not reload the page */
      /* the shop is still on Squarespace (the Shopify store is closed) */
      if (path.indexOf('/store') === 0 && !/(^|\.)gast\.studio$/i.test(location.hostname)) return 'https://www.gast.studio' + path;
      return path;
    }
    return h;
  }
  function isExternal(h) { return /^https?:\/\//i.test(h); }
  function titleOf(it) {
    /* pieces without a project name carry "№ 12" in Grid Lab: visitors see nothing */
    if (it.ttl && !/^№\s*\d+$/.test(it.ttl)) return it.ttl;
    return '';
  }

  /* ════ PLACEMENT: phone = pairs, computer = groups ════ */
  function pack() {
    window.__packStats = {};
    var W = board.clientWidth;
    var densF = state.dens / 100;
    var colW = (W - G * (COLS - 1)) / COLS;
    var unit = colW + G;
    var MAXH = 560 * densF;
    var VCAP = Math.max(420, window.innerHeight - 90);

    var mobile = W < 768;
    if (mobile) {
      var y0 = 0;
      var HCAP = W * 1.45;
      var q = state.items.slice();
      function heroQ(x) { return x.mFull || szPhone(x) >= 1.35; }
      function cls(r) { return r < 0.95 ? 'p' : (r > 1.25 ? 'l' : 's'); }
      function compat(x, y) {
        var ca = cls(x.r), cb = cls(y.r);
        return !((ca === 'p' && cb === 'l') || (ca === 'l' && cb === 'p'));
      }
      var VCAPm = Math.max(420, window.innerHeight - 90);
      function solo(a) {
        var hNat = W / a.r;
        var rng = hRange(a, hNat);
        var h1 = Math.max(Math.min(hNat, HCAP, VCAPm), rng.min);
        a._x = 0; a._y = y0; a._w = W; a._h = h1;
        y0 += h1 + G;
      }
      while (q.length) {
        var a = q.shift();
        a._filler = false; a._harm = null;
        if (heroQ(a) || !q.length) { solo(a); continue; }
        var pj = -1;
        for (var j = 0; j < Math.min(6, q.length); j++) {
          if (heroQ(q[j])) continue;
          if (compat(a, q[j])) { pj = j; break; }
        }
        if (pj === -1) pj = heroQ(q[0]) ? -1 : 0;
        if (pj === -1) {
          for (var j2 = 0; j2 < q.length; j2++) {
            if (!heroQ(q[j2])) { pj = j2; break; }
          }
        }
        if (pj === -1) { solo(a); continue; }
        var b = q.splice(pj, 1)[0];
        b._filler = false; b._harm = null;
        var H2 = (W - G) / (a.r + b.r);
        a._x = 0; a._y = y0; a._w = H2 * a.r; a._h = H2;
        b._x = a._w + G; b._y = y0; b._w = H2 * b.r; b._h = H2;
        y0 += H2 + G;
      }
      board.style.height = (y0 - G) + 'px';
      annotate();
      return;
    }

    /* ▼▼▼ DESKTOP PLACEMENT ▼▼▼  word for word the same in Grid Lab (home-grid/grid-lab_v….html) and on the
       website (gast-site/public/home-grid.js): change one, copy it to the other. tests/placement.js compares them
       and looks for thin lines, gaps, wrong crops and pictures higher than the screen.

       Small pictures stand in groups, never in long thin lines (JB, 2026-12-30).
       Always the lowest free place first. It gets one picture, or a group that ends level at the bottom:
         one  A          two  A | B          row  B | A | D          side  A | B over D
       The widths inside a group are calculated so that nothing has to be cropped. Crop is only used, inside the
       limits of each picture, to let a group end level with its neighbour.
       All groups of the pictures that are due are tried and the cheapest wins. What costs: far from its number in
       the list, another size than set, crop, colours that do not go together, small under small, long straight
       seams, a floor that is hard to go on from. The numbers in P say how much. */
    var P = {
      minPx: 120, minShare: 0.135, minMost: 250,       /* smallest width: 13.5 % of the page, between 120 and 250 px */
      wide: 0.2,                                       /* wide pictures need a little more, or they become a flat strip */
      mid: 0.2,                                        /* sizes up to 100 %: how far from the smallest width to the full one */
      bigMin: 0.75, bigMax: 1.27, norMin: 0.61, norMax: 1.5,   /* how far below and above its size a picture may be shown */
      under: 8, underBig: 20, over: 7, overBig: 5, squeezed: 2, /* what that costs; a squeezed large one costs most */
      range: 4,                                        /* a large one with a size range: rather its full size than its minimum */
      ord: 0.054, ord2: 0.004, late: 0.1, late2: 0.004, wait: 3,  /* earlier or later than its number in the list */
      colour: 0.34, pair: 0.16,                        /* colours that go with the neighbours, and with each other */
      stack: 1.6,                                      /* small under small */
      crop: 0.8,
      step: 0.2, deep: 0.4, deepFrom: 2, tight: 0.8, part: 0.07, flat: 0.39,    /* the floor that is left behind */
      seam: 0.5, seamOk: 0.84,                         /* a straight seam from top to bottom, longer than this many screens */
      room: 1.56, ahead: 2,                            /* a large picture waits for a wider place */
      again: 0.085, odd: 0.17, row: 0.035,             /* the same kind of group again; the less lively kinds */
      look: 11, look3: 7,                              /* so many pictures from the list are tried: alone and in twos, in threes */
      last: 7, even: 195, endFrom: 10, end: 0.67       /* the end of the page: the last ones try more, for an even end */
    };
    var MIN = Math.min(Math.max(P.minPx, Math.min(W * P.minShare, P.minMost)), VCAP * 0.55);
    var SMALL = Math.max(MIN * 1.6, W * 0.26);      /* up to a quarter of the page wide: two of these under each other, three at most */
    var WIDE = Math.min(COLS, Math.ceil((2 * MIN + 2 * G) / unit));    /* no free place narrower than two small ones (in columns) */
    var sky = [], seam = [], placed = [], lastKind = '', need = 0, bestSky = null;
    for(var c0 = 0; c0 <= COLS; c0++){ if(c0 < COLS) sky[c0] = 0; seam[c0] = -1; }

    function minOf(r){ return MIN * Math.pow(Math.max(1, r / 0.8), P.wide); }
    function widthOf(r, s){            /* the width in px that a size stands for: superlinear, never higher than the screen */
      var wide = Math.min(Math.sqrt(55 * densF * Math.pow(s, 2.4) * r), r > 1.25 ? 13 : COLS) * unit - G;
      return Math.max(minOf(r), Math.min(wide, Math.min(MAXH * Math.max(1, s), VCAP) * r));
    }
    var left = state.items.map(function(it, rank){
      var r = it.r > 0 ? it.r : 1, L = limOf(it), bl = it.bl != null ? it.bl : 20, big = it.sz >= 1.3;
      var min = minOf(r), full = widthOf(r, it.sz), low = ranged(it) ? widthOf(r, szLow(it)) : full;
      /* large ones as set, the others only part of the way: every step of the size slider shows, and large stays large */
      var aim = min + (full - min) * (it.sz >= 1.35 ? 1 : it.sz >= 1 ? P.mid + (1 - P.mid) * (it.sz - 1) / 0.35 : P.mid);
      return {it: it, r: r, rank: rank, big: big, min: min, aim: aim, low: Math.min(low, aim),
              least: Math.max(min, big ? Math.min(low, full * P.bigMin) : Math.min(low, aim * P.norMin)),
              most: big ? Math.max(full * P.bigMax, aim) : aim * P.norMax,
              free: 0.6 + bl / 100, reach: bl <= 10 ? 2 : 4 + bl * 0.3, ord: Math.max(0.15, 1.2 - bl / 100),
              dn: 1 - L.t - L.b, up: 1 / (1 - L.l - L.r || 1)};       /* the height may be this much of the uncropped one */
    });

    function lowest(){                 /* the lowest free place; steps of a few px count as level */
      var L = Math.min.apply(null, sky), tol = left.length <= 6 ? 30 : 12, x = 0, y = L, e;
      while(sky[x] > L + 2) x++;
      e = x;
      while(e < COLS && sky[e] <= L + 2) e++;
      while(x > 0 && sky[x - 1] <= L + tol){ x--; y = Math.max(y, sky[x]); }
      while(e < COLS && sky[e] <= L + tol){ y = Math.max(y, sky[e]); e++; }
      return {x: x, w: e - x, y: y, lb: x > 0 ? sky[x - 1] : Infinity, rb: e < COLS ? sky[e] : Infinity};
    }
    function sizeCost(p, w, n){        /* n: so many share the group. A large picture that is squeezed counts in full */
      var u, cost;
      if(w < p.least) return (3 + 8 * (p.least - w) / p.least) * (p.big ? n * P.squeezed : 1);
      if(w > p.most) return 1.5 + 5 * (w - p.most) / p.most;
      if(w <= p.aim){
        u = Math.log(Math.max(w, p.low) / p.aim); cost = p.big ? P.range * u * u : 0;
        if(w < p.low){ u = Math.log(w / p.low); cost += (p.big ? P.underBig : P.under) * u * u; }
        return cost;
      }
      u = Math.log(w / p.aim);
      return (p.big ? P.overBig : P.over) * u * u;
    }
    function floorCost(slot, x0, x1, y){   /* the floor after a group: is it easy to go on from here, and does it stay lively? */
      var cost = 0, a = 0, before = Infinity, widest = 0, s;
      while(a < COLS){
        var h = a >= x0 && a < x1 ? y : sky[a], b = a + 1, hb = 0;
        while(b < COLS && Math.abs((hb = b >= x0 && b < x1 ? y : sky[b]) - h) <= 12) b++;
        var after = b < COLS ? hb : Infinity, depth = Math.min(before, after) - h, w = (b - a) * unit - G;
        if(depth > 0 && depth < 1e6){
          if(depth < w * 0.22) cost += P.step;
          else if(depth > w * P.deepFrom) cost += P.deep * (depth / w - P.deepFrom);
        }
        if(b - a < WIDE) cost += P.tight;
        if(b - a > Math.max(15, need)) cost += P.flat * (b - a - Math.max(15, need)) / 9;      /* a straight line through the page */
        widest = Math.max(widest, b - a);
        cost += P.part;
        before = h; a = b;
      }
      if(widest < need) cost += P.room * Math.min(1, (need - widest) / 6);
      for(s = 0; s < 2; s++){          /* the seams left and right of the group */
        var e = s ? x1 : x0;
        if(e <= 0 || e >= COLS) continue;
        var over = (y - (seam[e] >= 0 ? seam[e] : slot.y)) / VCAP - P.seamOk;
        if(over > 0) cost += P.seam * Math.min(2.5, over) * (Math.abs((s ? sky[x1] : sky[x0 - 1]) - y) <= 12 ? 0.25 : 1);
      }
      return cost;
    }
    function pair(a, b){ return harmony(a.it.col, [b.it.col]).s; }
    function find(slot, few){          /* the cheapest group for this place. few: a list to fill with the best four */
      return search(slot, few, 1) || search(slot, few, 0.8) || search(slot, few, 0.6) || inRow(slot);
    }
    function search(slot, few, part){  /* part: how much of the smallest width is asked for in this round */
      var i, j, k, m, n, p, d, q, done = placed.length, win = null, winC = Infinity, near = [], above = [], due = [], goal = Infinity, wait, must;
      for(i = placed.length - 1; i >= 0 && near.length < 5; i--){           /* the colours around */
        q = placed[i];
        if(q.x < (slot.x + slot.w + 1) * unit && q.x + q.w > (slot.x - 1) * unit && q.y < slot.y + 170 && q.y + q.h > slot.y - 150 && q.p.it.col) near.push(q.p.it.col);
      }
      for(i = placed.length - 1; i >= 0 && above.length < 8; i--)           /* small ones that end right above */
        if(placed[i].w <= SMALL && Math.abs(placed[i].y + placed[i].h + G - slot.y) <= 32) above.push(placed[i]);
      if(left.length <= P.endFrom){    /* near the end: the height the page would have if all that is left were spread evenly */
        goal = 0;
        sky.forEach(function(y){ goal += y * unit; });
        left.forEach(function(p){ goal += (p.aim + G) * (p.aim / p.r + G); });
        goal /= W + G;
      }
      need = 0;                        /* does a large picture wait for a wider place? */
      for(i = 0; i < left.length && i < 4; i++) if(left[i].big && left[i].rank <= done + P.ahead){
        k = Math.min(COLS, Math.ceil((left[i].least + G) / unit));
        if(k > slot.w){ need = k; break; }
      }
      /* the first in the list waits for a few others at most, and not at all at the top of the page: what a group without it costs extra */
      wait = done - left[0].rank;
      must = done < 3 ? 3 : wait >= P.wait ? 0.5 + 0.15 * (wait - P.wait) : 0;
      for(i = 0; i < left.length && due.length < P.look; i++){
        p = left[i]; d = p.rank - done;
        if(i > 2 && d > p.reach) continue;
        p.hm = harmony(p.it.col, near);
        p.c = (d > 0 ? p.ord * (P.ord * d + P.ord2 * d * d) : P.late * d - P.late2 * d * d) - P.colour * p.hm.s * p.free;
        p.at = i;
        due.push(p);
      }
      n = due.length;

      function widths(natural, fn){    /* the whole place, or a part of it that leaves room for another group */
        fn(slot.w);
        for(var bw = Math.max(WIDE, Math.floor(natural * 0.82)); bw <= Math.min(slot.w - WIDE, Math.ceil(natural * 1.15)); bw++) fn(bw);
      }
      function kindCost(kind){ return kind === lastKind ? P.again : 0; }
      function stackOn(x, w){          /* so many small ones already stand on top of each other here */
        if(w <= SMALL) for(var i = 0; i < above.length; i++){ var q = above[i]; if(Math.min(q.x + q.w, x + w) - Math.max(q.x, x) > 0.6 * Math.max(q.w, w)) return q.run; }
        return 0;
      }
      /* spots: [x, y, w, h] in px from the top left of the group. H: its height. dn, up: how much of H the crop limits allow */
      function tryGroup(kind, ps, bw, base, spots, H, dn, up){
        var n = ps.length, rest = slot.w - bw, side, i, c;
        if(H * dn > VCAP * 1.02) return;
        for(side = 0; side < (rest ? 2 : 1); side++){
          var x0 = side ? slot.x + rest : slot.x, cost = base + 0.02 * (done % 2 ? 1 - side : side);
          for(i = 0; i < n; i++) if(spots[i][2] <= SMALL && spots[i][1] === 0){
            var run = stackOn(x0 * unit + spots[i][0], spots[i][2]);
            if(run) cost += P.stack * run * run * (kind === 'side' && i ? 2 : 1);
          }
          /* number 1 stands at the top left */
          if(!done && !ps.some(function(p, i){ return !p.rank && !x0 && !spots[i][0] && !spots[i][1]; })) cost += 2;
          if(cost >= winC) continue;
          for(i = 0; i < 3; i++){      /* uncropped, or level with the neighbour left or right */
            var h = i === 0 ? Math.min(H, VCAP) : (i === 1 ? slot.lb : slot.rb) - slot.y - G;
            if(!(h >= H * dn - 0.5 && h <= H * up + 0.5) || h > VCAP * 1.02) continue;
            var c1 = cost + P.crop * Math.abs(h / H - 1);
            if(c1 >= winC) continue;
            c1 += floorCost(slot, x0, x0 + bw, slot.y + h + G);
            if(slot.y + h > goal + 30) c1 += P.end * (slot.y + h - goal - 30) / VCAP;
            if(left.length === n){     /* the last ones: an even end */
              var lo = Infinity, hi = 0;
              for(c = 0; c < COLS; c++){ var s = c >= x0 && c < x0 + bw ? slot.y + h + G : sky[c]; lo = Math.min(lo, s); hi = Math.max(hi, s); }
              c1 += (hi - lo) / 250;
            }
            if(c1 < winC - 1e-9){      /* the margin: every browser comes to the same result */
              win = {kind: kind, ps: ps, x: x0, w: bw, h: h, H: H, spots: spots, cost: c1};
              if(few) keep(few, win); else winC = c1;
            }
          }
        }
      }

      for(i = 0; i < n; i++) (function(a, late){
        widths((a.aim + G) / unit, function(bw){
          var w = bw * unit - G, h = w / a.r;
          tryGroup('one', [a], bw, late + a.c + sizeCost(a, w, 1) + kindCost('one') + (w <= SMALL ? 1 : 0), [[0, 0, w, h]], h, a.dn, a.up);
        });
      })(due[i], i ? must : 0);

      for(i = 0; i < n; i++) for(j = 0; j < n; j++) if(i !== j) (function(a, b, late){
        var cc = a.c + b.c;
        if(late + cc / 2 >= winC + 1) return;
        widths((a.aim + b.aim + 2 * G) / unit, function(bw){
          var H = (bw * unit - 2 * G) / (a.r + b.r), wa = H * a.r, wb = H * b.r;
          if(wa < a.min * part - 0.5 || wb < b.min * part - 0.5) return;
          var base = late + (cc + sizeCost(a, wa, 2) + sizeCost(b, wb, 2) - P.pair * pair(a, b)) / 2 + kindCost('two') + (a.at > b.at ? 0.01 : 0);
          if(base < winC + 1) tryGroup('two', [a, b], bw, base, [[0, 0, wa, H], [wa + G, 0, wb, H]], H, Math.max(a.dn, b.dn), Math.min(a.up, b.up));
        });
      })(due[i], due[j], i && j ? must : 0);

      m = Math.min(n, P.look3);
      for(i = 0; i < m; i++) for(j = 0; j < m; j++) if(j !== i) for(k = 0; k < m; k++) if(k !== i && k !== j) (function(a, b, d, late){
        var cc = a.c + b.c + d.c;
        if(late + cc / 3 >= winC + 1) return;
        var hue = -P.pair * (pair(a, b) + pair(a, d)) / 2, inv = 1 / a.r + 1 / b.r + 1 / d.r;
        widths((a.aim + (b.aim + d.aim) / 2 + 2 * G) / unit, function(bw){                   /* side: a | b over d */
          var S = bw * unit - 2 * G, wb = (S / a.r - G) / inv, wa = S - wb, H = wa / a.r;
          if(wa < a.min * part - 0.5 || wb < Math.max(b.min, d.min) * part - 0.5) return;
          var base = late + (cc + sizeCost(a, wa, 3) + sizeCost(b, wb, 3) + sizeCost(d, wb, 3) + hue) / 3 + kindCost('side') + (wb > wa ? P.odd : 0);
          if(base >= winC + 1) return;
          var hb = wb / b.r, hd = wb / d.r, dn = Math.max(a.dn, (hb * b.dn + hd * d.dn + G) / H), up = Math.min(a.up, (hb * b.up + hd * d.up + G) / H);
          tryGroup('side', [a, b, d], bw, base, [[0, 0, wa, H], [wa + G, 0, wb, hb], [wa + G, hb + G, wb, hd]], H, dn, up);
          tryGroup('side', [a, b, d], bw, base, [[wb + G, 0, wa, H], [0, 0, wb, hb], [0, hb + G, wb, hd]], H, dn, up);
        });
        if(j < k) widths((a.aim + b.aim + d.aim + 3 * G) / unit, function(bw){               /* row: b | a | d */
          var H = (bw * unit - 3 * G) / (a.r + b.r + d.r), wa = H * a.r, wb = H * b.r, wd = H * d.r;
          if(wa < a.min * part - 0.5 || wb < b.min * part - 0.5 || wd < d.min * part - 0.5) return;
          var base = late + (cc + sizeCost(a, wa, 3) + sizeCost(b, wb, 3) + sizeCost(d, wd, 3) + hue) / 3 + kindCost('row') + P.row;
          if(base < winC + 1) tryGroup('row', [b, a, d], bw, base, [[0, 0, wb, H], [wb + G, 0, wa, H], [wb + wa + 2 * G, 0, wd, H]], H, Math.max(a.dn, b.dn, d.dn), Math.min(a.up, b.up, d.up));
        });
      })(due[i], due[j], due[k], i && j && k ? must : 0);
      return win;
    }
    function inRow(slot){              /* nothing fits by the rules (a very low window, the last pictures): as many side by side as it takes to stay under the screen height */
      var ps = [], sum = 0, bw = slot.w, x = 0, i, H;
      for(i = 0; i < left.length; i++){ ps.push(left[i]); sum += left[i].r; if((slot.w * unit - ps.length * G) / sum <= VCAP) break; }
      while(bw > 1 && (bw * unit - ps.length * G) / sum > VCAP) bw--;
      H = (bw * unit - ps.length * G) / sum;
      return {kind: 'forced', ps: ps, x: slot.x, w: bw, h: H, H: H, cost: 9, spots: ps.map(function(p){ var s = [x, 0, H * p.r, H]; x += H * p.r + G; p.hm = p.hm || {tag: ''}; return s; })};
    }
    function keep(few, g){             /* the best four with different pictures */
      g.id = g.kind + g.ps.map(function(p){ return p.rank; }).sort().join();
      for(var i = 0; i < few.length; i++) if(few[i].id === g.id) break;
      if(i < few.length){ if(few[i].cost <= g.cost) return; few[i] = g; } else few.push(g);
      few.sort(function(a, b){ return a.cost - b.cost; });
      if(few.length > 4) few.pop();
    }
    function share(need, p, hp, q, hq){   /* two on top of each other, together exactly this high, each inside its crop limits */
      var a = Math.max(hp * p.dn, Math.min(hp * p.up, hp * need / (hp + hq))), b = Math.max(hq * q.dn, Math.min(hq * q.up, need - a));
      return [need - b, b];
    }
    function place(slot, g){
      var S = g.spots, ps = g.ps, ys = S.map(function(s){ return s[1]; }), hs = S.map(function(s){ return s[3] * g.h / g.H; }), z, c;
      if(g.kind === 'side'){           /* b over d, together exactly as high as a */
        z = share(g.h - G, ps[1], S[1][3], ps[2], S[2][3]); hs[1] = z[0]; hs[2] = z[1]; ys[2] = z[0] + G;
      }
      ps.forEach(function(p, i){
        var x = g.x * unit + S[i][0], y = slot.y + ys[i], w = S[i][2], run = 1;
        if(w <= SMALL) for(var a = placed.length - 1; a >= 0; a--){
          var q = placed[a];
          if(q.w <= SMALL && Math.abs(q.y + q.h + G - y) <= 32 && Math.min(q.x + q.w, x + w) - Math.max(q.x, x) > 0.6 * Math.max(q.w, w)){ run = q.run + 1; break; }
        }
        placed.push({p: p, x: x, y: y, w: w, h: hs[i], run: run, tag: p.hm.tag, how: g.kind});
      });
      left = left.filter(function(p){ return ps.indexOf(p) < 0; });
      for(c = g.x; c < g.x + g.w; c++){ sky[c] = slot.y + g.h + G; if(c > g.x) seam[c] = -1; }
      if(seam[g.x] < 0) seam[g.x] = slot.y;
      if(seam[g.x + g.w] < 0) seam[g.x + g.w] = slot.y;
      lastKind = g.kind;
    }
    function finish(){                 /* the last pictures: go through the best few groups for each place and keep the evenest end */
      var best = null, bestC = Infinity, tries = 0;
      (function go(cost){
        if(cost >= bestC || tries > 60) return;
        if(!left.length){
          cost += (Math.max.apply(null, sky) - Math.min.apply(null, sky)) / P.even;
          if(cost < bestC){ bestC = cost; best = placed.slice(); bestSky = sky.slice(); }
          return;
        }
        tries++;
        var slot = lowest(), few = [], was = {sky: sky.slice(), seam: seam.slice(), left: left, n: placed.length, kind: lastKind}, g = find(slot, few);
        if(!few.length) few.push(g);
        few.forEach(function(g){
          var hm = g.ps.map(function(p){ return p.hm; });
          place(slot, g);
          go(cost + Math.max(0, g.cost + 1) * g.ps.length / 3);
          sky = was.sky.slice(); seam = was.seam.slice(); left = was.left; placed.length = was.n; lastKind = was.kind;
          g.ps.forEach(function(p, i){ p.hm = hm[i]; });
        });
      })(0);
      placed = best; sky = bestSky; left = [];
    }
    while(left.length > P.last){ var slot = lowest(); place(slot, find(slot)); }
    finish();
    placed.forEach(function(q, i){
      var it = q.p.it;
      it._x = q.x; it._y = q.y; it._w = q.w; it._h = q.h;
      it._filler = isPool(it) && q.p.rank > i + 1; it._harm = q.tag || null; it._seq = i; it._path = q.how;
      window.__packStats[q.how] = (window.__packStats[q.how] || 0) + 1;
    });
    board.style.height = (Math.max.apply(null, sky) - G) + 'px';
    annotate();
    /* ▲▲▲ DESKTOP PLACEMENT ▲▲▲ */
  }

  function annotate() {
    state.items.forEach(function (it) {
      var rd = it._w / it._h;
      if (rd > it.r * 1.005) { it._cropAx = 'Y'; it._cropPct = Math.round((1 - it.r / rd) * 100); }
      else if (rd < it.r * 0.995) { it._cropAx = 'X'; it._cropPct = Math.round((1 - rd / it.r) * 100); }
      else { it._cropAx = null; it._cropPct = 0; }
    });
  }

  /* ════ media geometry (verbatim, incl. the v2.5 video fix) ════ */
  function imgGeom(it) {
    var rd = it._w / it._h, L = limOf(it);
    if (rd >= it.r) {
      var v = 1 - it.r / rd;
      var sumV = L.t + L.b;
      var shareT = sumV > 0 ? L.t / sumV : 0.5;
      var k = it._w, kh = k / it.r;
      return { k: k, kh: kh, left: 0, top: -(kh * v * shareT) };
    }
    var u = 1 - rd / it.r;
    var sumH = L.l + L.r;
    var shareL = sumH > 0 ? L.l / sumH : 0.5;
    var kh2 = it._h, k2 = kh2 * it.r;
    return { k: k2, kh: kh2, left: -(k2 * u * shareL), top: 0 };
  }
  function placeImg(it, el) {
    var g = imgGeom(it);
    el.querySelectorAll('img,video').forEach(function (m) {
      m.style.width = g.k + 'px'; m.style.height = g.kh + 'px';
      m.style.left = g.left + 'px'; m.style.top = g.top + 'px';
      if (m.srcset) m.sizes = Math.ceil(g.k) + 'px';
    });
  }

  /* ════ video loading: HLS muted/loop, lazy via IntersectionObserver ════ */
  function attachHls(v, src) {
    if (window.Hls && Hls.isSupported()) {
      /* light on purpose: never more pixels than the tile can show, and only a few
         seconds ahead (without maxBufferSize: 0 the player fetches the whole film at once) */
      var h = new Hls({ autoStartLoad: true, capLevelToPlayerSize: true, maxDevicePixelRatio: 2,
        maxBufferLength: 6, maxMaxBufferLength: 8, maxBufferSize: 0 });
      h.loadSource(src); h.attachMedia(v);
      h.on(Hls.Events.MANIFEST_PARSED, function () { v.play().catch(function () { }); });
      v._hls = h;
    } else v.src = src;
  }
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var cell = e.target;
      var v = cell.querySelector('video');
      if (!v) return;
      if (e.isIntersecting) {
        if (!v._started) {
          v._started = true;
          if (v.dataset.hls) attachHls(v, v.dataset.hls);
          else if (v.dataset.src) v.src = v.dataset.src;
        }
        var p = v.play();
        if (p && p.catch) p.catch(function () { });
        cell.classList.add('playing');
      } else v.pause();
    });
  }, { rootMargin: '400px 0px' }) : null;

  /* ════ render (read-only: cells are links) ════ */
  function render() {
    state.items.forEach(function (it) {
      var key = keyOf(it);
      var el = els[key];
      if (!el) {
        var href = normHref(it.href);
        el = document.createElement(href ? 'a' : 'div');
        el.className = 'it';
        el.dataset.key = key;
        if (href) {
          el.href = href;
          if (isExternal(href)) { el.target = '_blank'; el.rel = 'noopener'; }
          el.setAttribute('aria-label', titleOf(it) || href);
        }
        var img = document.createElement('img');
        img.loading = 'lazy';
        img.decoding = 'async';
        img.alt = titleOf(it) || '';
        if (it.k === 'ci') { /* the browser takes the size that fits the tile and the screen */
          img.sizes = Math.ceil(it._w) + 'px';
          img.srcset = [640, 900, 1200].map(function (w) { return picOf(it, w) + ' ' + w + 'w'; }).join(', ');
        } else img.src = thumbOf(it);
        img.onload = function () { el.classList.add('ld'); };
        img.onerror = function () {
          /* clips shorter than 2 s have no still at 2 s: use their first frame */
          if (it.k === 'cf' && !img._first) {
            img._first = true;
            var first = CFU + '/' + it.id + '/thumbnails/thumbnail.jpg?time=0s&width=';
            el.style.backgroundImage = 'url("' + first + '48")';
            img.src = first + '640';
            return;
          }
          el.classList.add('err');
        };
        el.appendChild(img);
        if (tinyOf(it)) el.style.backgroundImage = 'url("' + tinyOf(it) + '")';
        else if (it.col) el.style.backgroundColor = 'hsl(' + it.col.h + ',' + Math.round(it.col.s * 60) + '%,' + Math.round(it.col.l * 60) + '%)';
        var isVid = it.k === 'cf' || it.k === 'cv' || it.k === 'gv';
        if (isVid) {
          var v = document.createElement('video');
          v.muted = true; v.loop = true; v.playsInline = true;
          v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
          v.preload = 'none';
          if (it.k === 'cf') v.dataset.hls = CFU + '/' + it.id + '/manifest/video.m3u8';
          else if (it.k === 'gv') v.dataset.hls = OWN + it.id + '/index.m3u8';
          else v.dataset.src = clipOf(it);
          el.appendChild(v);
          if (io) io.observe(el);
          else { v._started = true; if (v.dataset.hls) attachHls(v, v.dataset.hls); else v.src = v.dataset.src; v.play().catch(function () { }); el.classList.add('playing'); }
        }
        var t = titleOf(it);
        if (t) {
          var ttl = document.createElement('span');
          ttl.className = 'ttl' + ((it.col && it.col.cl > 0.6) ? ' dark' : '');
          ttl.textContent = t;
          el.appendChild(ttl);
        }
        board.appendChild(el);
        els[key] = el;
      }
      el.style.left = it._x + 'px';
      el.style.top = it._y + 'px';
      el.style.width = it._w + 'px';
      el.style.height = it._h + 'px';
      placeImg(it, el);
    });
  }

  function repack() { pack(); render(); }

  /* ════ manifest → engine items ════ */
  function fromManifest(d) {
    var items = (d.items || []).slice().sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); });
    return items.filter(function (m) { return m.kind !== 'lo'; }).map(function (m) {
      return {
        k: m.kind,
        id: m.id,
        r: m.ratio,
        href: m.href || '',
        sz: (m.size != null ? m.size : 100) / 100,
        szMin: m.sizeMin != null ? m.sizeMin / 100 : null,
        szP: (m.phone && m.phone.size != null) ? m.phone.size / 100
          : (m.sizePhone != null ? m.sizePhone / 100 : null),
        mFull: !!((m.phone && m.phone.full) || m.phoneFull),
        lim: m.lockedFullFrame ? { l: 0, t: 0, r: 0, b: 0 } : (m.cropLimits || null),
        col: m.dominantColor || null,
        bl: m.placementBlend != null ? m.placementBlend : 20,
        ttl: m.title || null,
        num: m.number || null
      };
    });
  }

  /* ════ boot ════ */
  fetch(BASE + 'layout.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('layout.json ' + r.status); return r.json(); })
    .then(function (d) {
      state.dens = d.density || 100;
      state.items = fromManifest(d);
      repack();
    })
    .catch(function (e) {
      board.innerHTML = '<p style="color:#f87171;font:12px ui-monospace,monospace;padding:20px">Could not load layout.json — ' + e.message + '</p>';
    });
  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(repack, 120); });
})();

/* 海报渲染：抓图脚本等 window.__POSTER_READY__ === true
   数据异常时设置 window.__POSTER_ERROR__，抓图脚本据此判失败 */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');

  const CN = '〇一二三四五六七八九';
  const cnYear = (y) => String(y).split('').map((c) => CN[+c]).join('');
  const cnMonth = (m) => ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][m];
  const cnDay = (d) => {
    if (d <= 10) return ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][d];
    if (d < 20) return '十' + CN[d % 10];
    if (d === 20) return '二十';
    if (d < 30) return '二十' + CN[d % 10];
    if (d === 30) return '三十';
    return '三十一';
  };
  const cnWeek = (w) => '星期' + '日一二三四五六'[w];

  function parseDate(raw) {
    const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(String(raw || '').trim());
    const dt = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
    const start = new Date(dt.getFullYear(), 0, 0);
    return {
      y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(),
      w: dt.getDay(), issue: Math.round((dt - start) / 86400000)
    };
  }

  function normalizeNews(raw) {
    const list = Array.isArray(raw) ? raw : String(raw || '').split(/\r?\n+/);
    return list
      .map((s) => String(s).trim())
      .filter(Boolean)
      .map((s) => s.replace(/^\s*\d+\s*[、.．]\s*/, '').replace(/[；;。]\s*$/, ''))
      .filter(Boolean);
  }

  const cleanWeiyu = (s) => String(s || '').replace(/^\s*【[^】]*】\s*/, '').trim();

  // ── 排版自适应：逐档试字号，按整块内容的真实高度判定装不装得下 ──
  // 是否存在被裁切的速报条目（字体到位后重排可能让内容再次溢出）
  function hasClipped(texts) {
    return texts.some((el) => el.scrollHeight > el.clientHeight + 1);
  }

  // 显式加载页面用到的字体：document.fonts.ready 可能在字体被请求前就绪，
  // 那样量到的会是回退字体宽度，排版就会失准并裁字。
  async function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return;
    const sample = '早报国家统计局今日微语速报0123456789';
    const specs = [
      '400 24px "LXGW WenKai TC"',
      '400 24px "Noto Sans SC"',
      '900 36px "Noto Sans SC"',
      '600 40px "Noto Serif SC"',
      '400 30px "JetBrains Mono"'
    ];
    try {
      await Promise.all(specs.map((spec) => document.fonts.load(spec, sample)));
    } catch (err) {
      /* 某个字体不可用时忽略，退回系统字体 */
    }
    if (document.fonts.ready) await document.fonts.ready;
  }

  function fitIndex() {
    const grid = $('pGrid');
    const poster = $('poster');
    const cells = Array.from(grid.querySelectorAll('.p-item'));
    const texts = Array.from(grid.querySelectorAll('.p-item-text'));
    if (!texts.length) return;

    const rows = Math.ceil(cells.length / 2);
    const available = grid.clientHeight;

    // 解除行数钳制，量出每一行真正需要的高度
    const measure = (size) => {
      const lh = Math.round(size * 1.36);
      poster.style.setProperty('--idx-size', size + 'px');
      poster.style.setProperty('--idx-lh', lh + 'px');
      texts.forEach((el) => { el.style.webkitLineClamp = 'none'; });
      void grid.offsetHeight; // 强制重排，让解除钳制生效

      let total = 0;
      let maxText = 0;
      for (let r = 0; r < rows; r += 1) {
        const a = cells[2 * r];
        const b = cells[2 * r + 1];
        total += Math.max(a ? a.offsetHeight : 0, b ? b.offsetHeight : 0);
      }
      texts.forEach((el) => { maxText = Math.max(maxText, el.scrollHeight); });
      return { lh, total, maxText };
    };

    let chosen = null;
    for (let size = 28; size >= 16; size -= 1) {
      const r = measure(size);
      if (r.total <= available) { chosen = { size, lh: r.lh, maxText: r.maxText }; break; }
      chosen = chosen || { size, lh: r.lh, maxText: r.maxText };
    }

    const apply = (size, lh, maxText) => {
      poster.style.setProperty('--idx-size', size + 'px');
      poster.style.setProperty('--idx-lh', lh + 'px');
      // 行数按真实需要给足，避免正常内容被截断
      const lines = Math.max(2, Math.min(8, Math.ceil(maxText / lh)));
      texts.forEach((el) => { el.style.webkitLineClamp = String(lines); });
    };

    apply(chosen.size, chosen.lh, chosen.maxText);

    // 兜底：字体加载后的重排可能让内容再次溢出，继续缩字号直到没有裁切
    let guard = 0;
    void grid.offsetHeight;
    while (guard < 8 && chosen.size > 13 && hasClipped(texts)) {
      guard += 1;
      const size = chosen.size - 1;
      const r = measure(size);
      chosen = { size, lh: r.lh, total: r.total, maxText: r.maxText };
      apply(size, r.lh, r.maxText);
      void grid.offsetHeight;
    }
  }

  function render(data, meta) {
    const dt = parseDate(data.date);

    $('pDate').textContent = dt.y + '.' + pad(dt.m) + '.' + pad(dt.d);
    $('pIssue').textContent = cnMonth(dt.m) + '月' + cnDay(dt.d) + '日 ' + cnWeek(dt.w) + ' · 第 ' + dt.issue + ' 期';

    const daily = String(data.head_title || '').trim();
    if (daily) {
      $('pDailyText').textContent = daily;
      $('pDaily').hidden = false;
    }

    const items = normalizeNews(data.news);
    if (items.length) $('pLeadText').textContent = items[0];

    const grid = $('pGrid');
    grid.textContent = '';
    items.slice(1).forEach((text, i) => {
      const cell = document.createElement('div');
      cell.className = 'p-item';

      const no = document.createElement('span');
      no.className = 'p-item-no';
      no.textContent = pad(i + 2);

      const p = document.createElement('p');
      p.className = 'p-item-text';
      p.textContent = text;

      cell.append(no, p);
      grid.append(cell);
    });
    $('pCount').textContent = Math.max(items.length - 1, 0) + ' 条';

    const weiyu = cleanWeiyu(data.weiyu);
    if (weiyu) {
      $('pQuoteText').textContent = weiyu;
      $('pQuote').hidden = false;
    }

    const stamp = meta && meta.time ? new Date(meta.time * 1000) : null;
    $('pUpdated').textContent = stamp && !isNaN(stamp)
      ? '接口更新于 ' + pad(stamp.getHours()) + ':' + pad(stamp.getMinutes())
      : (meta && meta.sample ? '示例数据' : '');
  }

  function fail(message) {
    window.__POSTER_ERROR__ = message;
    document.documentElement.dataset.posterError = '1';
    $('pLeadText').textContent = '数据获取失败：' + message;
    $('pLeadText').style.webkitLineClamp = '3';
  }

  async function load() {
    try {
      const res = await fetch('/api/zaobao?fresh=1', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ format: 'json' })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || json.code !== 200 || !json.data) {
        throw new Error((json && (json.message || json.msg)) || ('HTTP ' + res.status));
      }
      render(json.data, { time: json.time });
      // 必须等字体真正加载完再排版：否则量到的是回退字体宽度，正文会被裁切
      await ensureFonts();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      fitIndex();
      // 抓图脚本据此读取数据日期与条数
      window.__POSTER_META__ = {
        date: String(json.data.date || ''),
        newsCount: normalizeNews(json.data.news).length,
        headTitle: String(json.data.head_title || ''),
        title: document.title
      };
      window.__POSTER_READY__ = true;
      document.documentElement.dataset.posterReady = '1';
    } catch (err) {
      fail(err.message || String(err));
    }
  }

  load();
})();

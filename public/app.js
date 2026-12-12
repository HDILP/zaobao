/* 今日早报 · 前端
 * 只请求同源 /api/zaobao（由 server.js 代理并注入 token）。
 * 取不到数据时回退到内置示例，页面依旧完整。 */

(() => {
  'use strict';

  // OpenAPI 示例响应，仅作回退展示
  const SAMPLE = {
    date: '2025-01-06',
    news: [
      '1、中央气象台：冷空气将席卷中东部，预计至9日，西南地区和江南西部有雨雪天气，大部将有4～6℃降温；',
      '2、商务部：拟限制磷酸铁锂和磷酸锰铁锂制备技术出口，旨在保护国内锂电池尖端技术；',
      '3、香港往返西安高铁1月5日起开通运营，全程10小时54分，共设17个站点，沿途经过深圳、长沙、武汉、郑州、洛阳等多个城市；',
      '4、"汕头牛肉丸"有新标准！1月6日起实施：牛肉含量必须超过90%或牛肉与牛筋总含量达到90%以上；',
      '5、福建出台促进入境游新政：组织接待入境团队游的旅行社最高奖励60万元；',
      '6、国家卫健委：目前儿童呼吸道感染以流感病毒和肺炎支原体为主。2-10岁患儿居多，反复感染或为混合感染；',
      '7、攀枝花东区发改委回应"村民生活用水从每吨4.5元涨至5.7元"：过半村民同意涨价；',
      '8、"女乘客因拒绝司机绕路，高速上被顺风车司机拉拽下车"，嘀嗒回应：车主账号已永久封禁。警方通报：对司机罚款并行拘；',
      '9、多地保时捷线下门店被曝关闭，保时捷中国CEO：2026年底减至100家左右；',
      '10、北京、武汉二日内相继出台地方法规：L3级及以上自动驾驶可上路；',
      '11、5日深夜，新疆阿克苏地区拜城县发生4.1级地震，震源深度18千米；',
      '12、当地4日，意大利总理抵达海湖庄园会晤特朗普，俄乌、贸易或为讨论重点；',
      '13、韩国法院驳回逮捕令异议申请，尹锡悦律师方：将考虑向上抗诉；',
      '14、外媒：美官员称拜登政府拟向以色列出售80亿美元武器；胡塞武装：向以色列一发电站发射一枚高超音速导弹；',
      '15、外媒：地面结冰投入重装，乌军称在俄库尔斯克方向发起大规模进攻，俄方：已击退乌军两次反攻；俄国防部：将报复乌使用美制导弹袭击别尔哥罗德州；'
    ],
    weiyu: '【微语】人们总说时间可以改变很多事，但事实上必须由你自己做出那些改变。'
  };

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');

  // 接口地址：默认走同源 /api/zaobao（由 server.js 或边缘函数代理）。
  // 若页面单独静态托管，改 <html data-api="https://你的函数地址"> 即可。
  const API_BASE = (document.documentElement.dataset.api || '').replace(/\/+$/, '');

  // ── 中文日期 ───────────────────────────────────────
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
      y: dt.getFullYear(),
      m: dt.getMonth() + 1,
      d: dt.getDate(),
      w: dt.getDay(),
      issue: Math.round((dt - start) / 86400000)
    };
  }

  // ── 数据清洗 ───────────────────────────────────────
  function normalizeNews(raw) {
    const list = Array.isArray(raw) ? raw : String(raw || '').split(/\r?\n+/);
    return list
      .map((s) => String(s).trim())
      .filter(Boolean)
      .map((s) => s.replace(/^\s*\d+\s*[、.．]\s*/, '').replace(/[；;。]\s*$/, ''))
      .filter(Boolean);
  }

  const cleanWeiyu = (s) => String(s || '').replace(/^\s*【[^】]*】\s*/, '').trim();

  // ── 渲染 ───────────────────────────────────────────
  // payload: { data, time?, sample, reason? }
  function render(payload) {
    const meta = payload;
    const data = payload.data;
    const dt = parseDate(data.date);

    $('heroNum').textContent = pad(dt.d) + '.' + pad(dt.m);
    $('heroCn').textContent = cnMonth(dt.m) + '月' + cnDay(dt.d) + '日';
    $('heroWeek').textContent = cnWeek(dt.w);
    $('heroIssue').textContent = '第 ' + dt.issue + ' 期';
    $('topDate').textContent = dt.y + '.' + pad(dt.m) + '.' + pad(dt.d);

    const items = normalizeNews(data.news);
    const lead = $('lead');
    const news = $('news');
    news.textContent = '';

    if (items.length) {
      $('leadText').textContent = items[0];
      lead.hidden = false;
    }

    items.slice(1).forEach((text, i) => {
      const li = document.createElement('li');
      li.className = 'news__item';
      li.dataset.index = String(i + 1);
      li.style.setProperty('--i', i);

      const no = document.createElement('span');
      no.className = 'news__no';
      no.textContent = pad(i + 2);

      const p = document.createElement('p');
      p.className = 'news__text';
      p.textContent = text;

      li.append(no, p);
      news.append(li);
    });

    $('total').textContent = pad(items.length);
    $('cur').textContent = pad(items.length ? 1 : 0);
    $('indexCount').textContent = items.length > 1 ? pad(items.length - 1) + ' 条' : '';

    const weiyu = cleanWeiyu(data.weiyu);
    if (weiyu) {
      $('weiyuText').textContent = weiyu;
      $('weiyu').hidden = false;
    }

    // 接口实际返回的 head_title（文档里没写），有就当作「今日题」
    const daily = String(data.head_title || '').trim();
    if (daily) {
      $('heroTitleText').textContent = daily;
      $('heroTitle').hidden = false;
    }

    if (meta.sample) {
      const note = $('heroNote');
      note.textContent = '示例数据 · ' + meta.reason;
      note.hidden = false;
    }

    const stamp = meta.time ? new Date(meta.time * 1000) : null;
    $('updated').textContent = stamp && !isNaN(stamp)
      ? '接口更新于 ' + pad(stamp.getHours()) + ':' + pad(stamp.getMinutes())
      : meta.sample ? '未连接接口' : '';

    document.title = cnMonth(dt.m) + '月' + cnDay(dt.d) + '日 · 今日早报';

    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    observeItems();
    updateProgress();
  }

  // ── 取数 ───────────────────────────────────────────
  async function load() {
    if (!/^https?:$/.test(location.protocol)) {
      return { data: SAMPLE, sample: true, reason: '未通过本地服务打开' };
    }
    let reason = '接口无响应';
    try {
      const res = await fetch((API_BASE || '') + '/api/zaobao', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ format: 'json' })
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.code === 200 && json.data) {
        return { data: json.data, time: json.time, sample: false };
      }
      reason = (json && (json.message || json.msg)) || ('HTTP ' + res.status);
    } catch (err) {
      reason = '无法连接本地服务';
    }
    return { data: SAMPLE, sample: true, reason };
  }

  // ── 昼夜：默认跟随钟点，可手动切换 ─────────────────
  const root = document.documentElement;
  const toggle = $('themeToggle');
  const store = {
    get() { try { return localStorage.getItem('zaobao-theme'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('zaobao-theme', v); } catch (e) { /* 忽略 */ } }
  };

  function applyTheme(theme) {
    root.dataset.theme = theme;
    toggle.textContent = theme === 'night' ? '昼' : '夜';
    toggle.setAttribute('aria-label', theme === 'night' ? '切换到白昼' : '切换到夜晚');
  }

  const hour = new Date().getHours();
  applyTheme(store.get() || (hour >= 18 || hour < 6 ? 'night' : 'day'));

  toggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'night' ? 'day' : 'night';
    applyTheme(next);
    store.set(next);
  });

  // ── 阅读进度与当前条目 ─────────────────────────────
  let ticking = false;
  function updateProgress() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    $('progress').style.transform = 'scaleX(' + p.toFixed(4) + ')';
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateProgress);
    }
  }, { passive: true });
  window.addEventListener('resize', updateProgress);

  let observer = null;
  function observeItems() {
    if (observer) observer.disconnect();
    if (!('IntersectionObserver' in window)) return;
    const targets = Array.from(document.querySelectorAll('[data-index]'));
    const counter = $('count');
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const idx = Number(entry.target.dataset.index);
        $('cur').textContent = pad(idx + 1);
        targets.forEach((el) => el.classList.toggle('is-active', el === entry.target));
        counter.classList.add('is-active');
      });
    }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });
    targets.forEach((el) => observer.observe(el));
  }

  load()
    .then(render)
    .catch((err) => {
      console.error('[zaobao] render failed:', err);
      render({ data: SAMPLE, sample: true, reason: '页面脚本异常' });
    });
})();

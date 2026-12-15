'use strict';

(() => {
  const $ = id => document.getElementById('pulse-' + id);
  const cloud = $('cloud');
  const plot = $('plot');
  const canvas = $('stream');
  const constellation = $('constellation');
  const motion = $('motion');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const lang = document.documentElement.lang;
  const labels = {
    ko: {
      title: '지금 뜨는 주제', window: '한국 뉴스 · 최근 24시간', skip: '뉴스 검색',
      size: '같은 색의 보도는 해당 주제로 모입니다.', loading: '주제 집계 중…',
      empty: '이 스냅샷의 최근 24시간에는 집계할 보도가 없습니다.',
      unavailable: '지금은 주제 집계를 가져올 수 없습니다.', map: '주제 관계',
      stars: '지금 뜨는 주제별 별', topics: '보도량 순으로 정렬한 주제',
      search: '관련 보도 ↗', count: n => '보도 ' + n + '건',
      pause: '애니메이션 일시정지', resume: '애니메이션 재생',
      asOf: '기준', stale: '이전 스냅샷',
    },
    zh: {
      title: '此刻热点', window: '韩国新闻 · 近 24 小时', skip: '搜索新闻',
      size: '同色的报道飞向对应热点，指向光点可查看标题及媒体。', loading: '正在统计热点…',
      empty: '这份快照的近 24 小时内暂无可统计的报道。',
      unavailable: '暂时无法获取热点统计。', map: '主题关系',
      stars: '热点恒星', topics: '按报道量排序的主题',
      search: '查看报道 ↗', count: n => n + ' 篇报道',
      pause: '暂停动画', resume: '播放动画',
      asOf: '数据截至', stale: '历史快照',
    },
    en: {
      title: 'What’s trending now', window: 'Korean news · Past 24 hours', skip: 'Search news',
      size: 'Matching colors lead to the same topic. Point at a report to see its details.', loading: 'Counting topics…',
      empty: 'No eligible reports in this snapshot’s 24-hour window.',
      unavailable: 'Trending topics are temporarily unavailable.', map: 'Topic relationships',
      stars: 'Trending topic stars', topics: 'Topics ranked by coverage',
      search: 'View coverage ↗', count: n => n + (String(n) === '1' ? ' report' : ' reports'),
      pause: 'Pause animation', resume: 'Play animation',
      asOf: 'Snapshot', stale: 'Older snapshot',
    },
  };
  const copy = labels[lang] || labels.en;

  $('title').textContent = copy.title;
  $('window').lastChild.textContent = copy.window;
  $('skip').textContent = copy.skip;
  $('size').textContent = copy.size;
  constellation.setAttribute('aria-label', copy.stars);
  $('words').setAttribute('aria-label', copy.topics);
  $('state').textContent = copy.loading;
  $('map-title').textContent = copy.map;
  $('search-link').textContent = copy.search;

  let snapshot;
  let focus;
  let systems = [];
  let particles = [];
  let paused = false;
  let cloudVisible = false;
  let plotVisible = false;
  let frame = 0;
  let lastTime = null;
  let elapsed = 0;
  let refreshing = false;
  let field;
  const backdrop = document.createElement('canvas');
  const tau = 2 * Math.PI;
  const palette = [
    { rgb: '106,217,251', hex: '#6ad9fb' },
    { rgb: '199,156,255', hex: '#c79cff' },
    { rgb: '255,191,117', hex: '#ffbf75' },
    { rgb: '123,236,180', hex: '#7becb4' },
  ];

  function unit(i) {
    const n = Math.sin(i * 87.637 + 19.191) * 43758.5453;
    return n - Math.floor(n);
  }

  const backgroundStars = Array.from({ length: 315 }, (_, i) => [
    unit(i + 903), unit(i + 1305), unit(i + 1707), unit(i + 2110),
  ]);

  function topicName(topic) {
    if (lang === 'zh') return topic.aliases.find(alias => /\p{Script=Han}/u.test(alias)) || topic.label;
    if (lang === 'en') {
      return topic.aliases.find(alias => /^[\x20-\x7e]+$/.test(alias) && /[a-z]/i.test(alias)) || topic.label;
    }
    return topic.label;
  }

  const picker = window.createPulseArticlePicker?.({ cloud, lang });
  const graph = window.createPulseMap?.({ choose, topicName, lang });

  function starOffsets(count) {
    if (count === 1) return [[0, 0]];
    if (count === 2) return [[-.13, -.035], [.13, .035]];
    if (count === 3) return [[-.14, .08], [.01, -.16], [.14, .08]];
    return [[-.13, -.12], [.14, -.115], [-.16, .145], [.13, .15]];
  }

  function journeyFor(system, report, number, count) {
    const seed = system.order * 11 + number + 1;
    const angle = tau * (number + .21 + system.order * .23) / count;
    return {
      system, report, angle,
      bend: (seed % 2 ? 1 : -1) * (.14 + unit(seed + 88) * .13),
      phase: (.18 + number / count + unit(seed + 121) * .31) % 1,
      pace: .125 + system.weight * .083 + unit(seed + 136) * .035,
    };
  }

  function layoutSystems() {
    if (!field) return;
    const { width, height } = field;
    const offsets = starOffsets(systems.length);
    systems.forEach((system, i) => {
      system.x = width * (.5 + offsets[i][0]);
      system.y = height * (.53 + offsets[i][1]);
      system.button.style.left = system.x + 'px';
      system.button.style.top = system.y + 'px';
    });

    for (const particle of particles) {
      const target = particle.system;
      const fromX = width * (.5 + Math.cos(particle.angle) * .61);
      const fromY = height * (.52 + Math.sin(particle.angle) * .66);
      const dx = target.x - fromX;
      const dy = target.y - fromY;
      particle.fromX = fromX;
      particle.fromY = fromY;
      particle.controlX = fromX + dx * .58 - dy * particle.bend;
      particle.controlY = fromY + dy * .58 + dx * particle.bend;
    }
    drawBackdrop(field.background);
  }

  function position(particle, phase) {
    const to = particle.system;
    const t = 1 - Math.pow(1 - phase, 1.22);
    const u = 1 - t;
    return [
      u * u * particle.fromX + 2 * u * t * particle.controlX + t * t * to.x,
      u * u * particle.fromY + 2 * u * t * particle.controlY + t * t * to.y,
    ];
  }

  function trail(ctx, particle, from, to, steps) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = position(particle, from + (to - from) * i / steps);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawBackdrop(ctx) {
    const { width, height } = field;
    ctx.clearRect(0, 0, width, height);

    for (const [sx, sy, size, light] of backgroundStars) {
      const x = width * sx;
      const y = height * sy;
      const bright = light > .961;
      ctx.fillStyle = 'rgba(184,205,255,' + (.09 + light * .35) + ')';
      ctx.beginPath();
      ctx.arc(x, y, bright ? 1.29 : .28 + size * .56, 0, tau);
      ctx.fill();
      if (!bright) continue;
      ctx.strokeStyle = '#aacaff32';
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 4, y);
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y + 4);
      ctx.stroke();
    }

    ctx.lineWidth = .8;
    for (const particle of particles) {
      const { rgb } = particle.system.palette;
      ctx.strokeStyle = 'rgba(' + rgb + ',.19)';
      trail(ctx, particle, 0, 1, 24);
    }

    const auraRadius = width < 520 ? 73 : 110;
    for (const { x, y, palette: { rgb } } of systems) {
      const nebula = ctx.createRadialGradient(x, y, 1, x, y, auraRadius);
      nebula.addColorStop(0, 'rgba(' + rgb + ',.23)');
      nebula.addColorStop(.27, 'rgba(' + rgb + ',.11)');
      nebula.addColorStop(.63, 'rgba(' + rgb + ',.035)');
      nebula.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = nebula;
      ctx.fillRect(x - auraRadius, y - auraRadius, auraRadius * 2, auraRadius * 2);
      for (const scale of [.29, .48, .72]) {
        ctx.strokeStyle = 'rgba(' + rgb + ',' + .17 * (1 - scale) + ')';
        ctx.beginPath();
        ctx.ellipse(x, y, auraRadius * scale, auraRadius * scale * .81, -.24, 0, tau);
        ctx.stroke();
      }
    }
  }

  function sizeField() {
    const { width, height } = cloud.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = backdrop.width = Math.round(width * scale);
    canvas.height = backdrop.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    const background = backdrop.getContext('2d');
    if (!ctx || !background) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    background.setTransform(scale, 0, 0, scale, 0, 0);
    field = { ctx, background, width, height, fontSize: width < 520 ? 10.5 : 12, widths: new Map() };
    layoutSystems();
    schedule();
  }

  function drawParticles(ctx) {
    const { width, height, fontSize, widths } = field;
    const hitPoints = [];
    const occupied = [];
    ctx.font = '560 ' + fontSize + 'px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    for (const system of systems) system.flare = 0;
    for (const particle of particles) {
      const { rgb, hex } = particle.system.palette;
      const progress = (elapsed * particle.pace + particle.phase) % 1;
      const [x, y] = position(particle, progress);
      if (progress > .85) particle.system.flare += (progress - .85) / .15;
      const alpha = Math.min(.94, progress * 8, (1 - progress) * 18);
      ctx.lineWidth = 1.35;
      ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha * .43 + ')';
      trail(ctx, particle, Math.max(0, progress - .20), progress, 6);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha * .77 + ')';
      trail(ctx, particle, Math.max(0, progress - .073), progress, 4);
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, tau);
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha * .15 + ')';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 2.9, 0, tau);
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 1.25, 0, tau);
      ctx.fillStyle = 'rgba(247,251,255,' + alpha + ')';
      ctx.fill();

      if (x < 5 || x > width - 5 || y < 8 || y > height - 8 || alpha < .29 ||
          systems.some(system => Math.abs(x - system.x) < 23 && Math.abs(y - system.y) < 25)) continue;
      hitPoints.push({ x, y, report: particle.report, color: hex });

      const name = particle.system.name;
      const labelWidth = widths.get(name) ?? ctx.measureText(name).width;
      widths.set(name, labelWidth);
      const left = x < particle.system.x ? x - labelWidth - 8 : x + 8;
      const right = left + labelWidth;
      if (left < 10 || right > width - 10 || y < 21 || y > height - 17 ||
          (y < 102 && (left < width * .41 || right > width * .77))) continue;
      if (systems.some(system => Math.abs(y - system.y) < 43 &&
          right > system.x - 50 && left < system.x + 50)) continue;
      if (occupied.some(label => Math.abs(y - label.y) < fontSize + 5 &&
          left < label.right + 7 && right > label.left - 7)) continue;

      occupied.push({ left, right, y });
      ctx.globalAlpha = alpha * .8;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#081020';
      ctx.strokeText(name, left, y);
      ctx.fillStyle = hex;
      ctx.fillText(name, left, y);
      ctx.globalAlpha = 1;
    }
    picker?.setPoints(hitPoints);
  }

  function drawSystems(ctx) {
    for (const { x, y, order, flare, palette: { rgb, hex } } of systems) {
      const radius = 25 + 2 * Math.sin(elapsed * 2 + order * 1.1) + Math.min(9, flare * 7);
      const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
      glow.addColorStop(0, 'rgba(255,255,255,.96)');
      glow.addColorStop(.23, 'rgba(' + rgb + ',.86)');
      glow.addColorStop(.48, 'rgba(' + rgb + ',.30)');
      glow.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.moveTo(x - 19, y);
      ctx.quadraticCurveTo(x, y - 1, x, y - 16);
      ctx.quadraticCurveTo(x + 1, y, x + 19, y);
      ctx.quadraticCurveTo(x + 1, y + 1, x, y + 16);
      ctx.quadraticCurveTo(x - 1, y + 1, x - 19, y);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, tau);
      ctx.fillStyle = '#fcfdff';
      ctx.fill();
    }
  }

  function paintCloud() {
    if (!field) return;
    const { ctx, width, height } = field;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(backdrop, 0, 0, width, height);
    if (!systems.length) return;
    drawParticles(ctx);
    drawSystems(ctx);
  }

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(time) {
    frame = 0;
    const animate = !paused && !reducedMotion.matches && Boolean(particles.length) &&
      (cloudVisible || plotVisible) && !document.hidden;
    if (animate) {
      if (lastTime !== null) elapsed += Math.min(.05, (time - lastTime) / 1000);
      lastTime = time;
    } else {
      lastTime = null;
    }
    if (!animate || cloudVisible) paintCloud();
    if (!animate || plotVisible) graph?.paint(elapsed, animate);
    if (animate) schedule();
  }

  function choose(label) {
    const topic = snapshot?.topics.find(item => item.label === label);
    if (!topic) return;
    focus = label;
    for (const system of systems) {
      system.button.setAttribute('aria-pressed', String(system.topic.label === label));
    }
    $('words').querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.topic === label));
    });
    $('selection').textContent = topicName(topic);
    $('count').textContent = copy.count(topic.reports.toLocaleString(lang));
    const params = new URLSearchParams({ lang, q: label });
    $('search-link').href = '/?' + params + '#results';
    graph?.render(snapshot, focus);
    schedule();
  }

  function setTopics(topics) {
    const byLabel = new Map(systems.map(system => [system.topic.label, system.palette]));
    const leads = topics.slice(0, 4);
    const available = palette.filter(color => !leads.some(topic => byLabel.get(topic.label) === color));
    systems = leads.map((topic, order) => {
      const color = byLabel.get(topic.label) || available.shift();
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pulse-star';
      button.dataset.topic = topic.label;
      button.style.setProperty('--star-color', color.hex);
      button.title = copy.count(topic.reports.toLocaleString(lang));
      const name = topicName(topic);
      const label = document.createElement('span');
      label.textContent = name;
      button.append(label);
      button.addEventListener('click', () => choose(topic.label));
      return { topic, button, name, palette: color, order, weight: topic.reports / topics[0].reports };
    });
    particles = systems.flatMap(system => {
      const rows = snapshot.evidence?.[system.topic.label] ?? [];
      return rows.map((report, i) => journeyFor(system, report, i, rows.length));
    });
    picker?.clear();
    constellation.hidden = !systems.length;
    constellation.replaceChildren(...systems.map(system => system.button));
    layoutSystems();
    field?.widths.clear();
    $('words').hidden = !topics.length;
    const buttons = topics.map(topic => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pulse-word';
      button.dataset.topic = topic.label;
      button.title = copy.count(topic.reports.toLocaleString(lang));
      const number = document.createElement('span');
      number.textContent = topic.reports.toLocaleString(lang);
      button.append(topicName(topic), number);
      button.addEventListener('click', () => choose(topic.label));
      return button;
    });
    $('words').replaceChildren(...buttons);
  }

  function updateMotion() {
    const stopped = paused || reducedMotion.matches;
    motion.hidden = reducedMotion.matches || !particles.length;
    motion.setAttribute('aria-pressed', String(stopped));
    motion.setAttribute('aria-label', copy.pause);
    motion.title = stopped ? copy.resume : copy.pause;
    schedule();
  }

  function updateTimestamp(stamp) {
    const date = new Date(stamp);
    const time = $('time');
    time.dateTime = stamp;
    const formatted = new Intl.DateTimeFormat(lang, {
      timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23',
    }).format(date);
    const stale = Date.now() - date.getTime() > 3 * 60 * 60 * 1000;
    time.dataset.stale = String(stale);
    time.textContent = (stale ? copy.stale : copy.asOf) + ' · ' + formatted + ' KST';
  }

  async function refresh() {
    if (refreshing || document.hidden) return;
    refreshing = true;
    try {
      const response = await fetch('/api/pulse');
      if (!response.ok) throw new Error('Unavailable');
      const next = await response.json();
      updateTimestamp(next.as_of);
      if (next.as_of === snapshot?.as_of) return;
      snapshot = next;
      $('state').hidden = next.topics.length > 0;
      $('state').textContent = copy.empty;
      $('map').hidden = !(graph && next.topics.length);
      setTopics(next.topics);
      if (next.topics.length) {
        const selected = next.topics.find(topic => topic.label === focus) || next.topics[0];
        choose(selected.label);
      }
      updateMotion();
    } catch {
      if (!snapshot) $('state').textContent = copy.unavailable;
      else updateTimestamp(snapshot.as_of);
    } finally {
      refreshing = false;
    }
  }

  new ResizeObserver(sizeField).observe(cloud);
  const visibility = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (target === cloud) cloudVisible = isIntersecting;
      else plotVisible = isIntersecting;
    }
    schedule();
  });
  visibility.observe(cloud);
  visibility.observe(plot);
  motion.addEventListener('click', () => {
    paused = !paused;
    updateMotion();
  });
  reducedMotion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', () => {
    lastTime = null;
    if (!document.hidden) refresh();
    schedule();
  });
  setInterval(refresh, 10 * 60 * 1000);
  refresh();
})();

'use strict';

(() => {
  const messages = {
    zh: {
      guide: '主题越近，越常同见于一篇报道。每簇光点展示部分报道和对应内容块。',
      topic: '主题', report: '报道', block: '内容块', sources: '报道与内容块',
      intro: '选择光点，查看对应报道和可核对的段落。', open: '查看报道出处 ↗',
      paragraph: n => '第 ' + n + ' 段', empty: '这份快照暂无可展示的报道证据。',
      kinds: { fact: '事实', num: '数据', say: '发言', rule: '规定', back: '背景', next: '展望' },
      back: '返回报道列表',
    },
    ko: {
      guide: '가까이 있는 주제는 같은 보도에 더 자주 등장합니다. 각 무리는 보도와 내용 블록의 일부를 보여 줍니다.',
      topic: '주제', report: '보도', block: '내용 블록', sources: '보도와 내용 블록',
      intro: '빛점을 선택해 보도와 확인할 문단을 열어 보세요.', open: '보도 출처 보기 ↗',
      paragraph: n => n + '문단', empty: '이 스냅샷에서 보여 줄 보도 근거가 없습니다.',
      kinds: { fact: '사실', num: '수치', say: '발언', rule: '규정', back: '배경', next: '전망' },
      back: '보도 목록으로',
    },
    en: {
      guide: 'Nearby topics tend to appear in the same reports. Each cluster shows a selection of reports and their blocks.',
      topic: 'Topic', report: 'Report', block: 'Block', sources: 'Reports & blocks',
      intro: 'Select a light to see its report and cited paragraph.', open: 'Open citation ↗',
      paragraph: n => 'Paragraph ' + n, empty: 'This snapshot has no report evidence to display.',
      kinds: { fact: 'Fact', num: 'Figure', say: 'Statement', rule: 'Rule', back: 'Context', next: 'Outlook' },
      back: 'Back to reports',
    },
  };
  const tau = 2 * Math.PI;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const noise = seed => {
    const value = Math.sin(seed * 41.173 + 2.23) * 43758.5453;
    return value - Math.floor(value);
  };
  const stars = Array.from({ length: 135 }, (_, i) => [noise(i), noise(i + 163), noise(i + 321)]);
  const dot = (a, b) => a.reduce((sum, number, i) => sum + number * b[i], 0);

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function polar(center, radius, angle) {
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
  }

  function point(node, { x, y }) {
    node.style.left = x + 'px';
    node.style.top = y + 'px';
  }

  function project(topics, relations) {
    const weight = (a, b) => a === b ? 1 : relations.get(a + '\0' + b) || 0;
    const matrix = topics.map(({ label: a }) => topics.map(({ label: b }) => weight(a, b)));
    const means = matrix.map(row => row.reduce((sum, value) => sum + value, 0) / topics.length);
    const mean = means.reduce((sum, value) => sum + value, 0) / topics.length;
    const centered = matrix.map((row, i) => row.map((value, j) => value - means[i] - means[j] + mean));
    const multiply = vector => centered.map(row => dot(row, vector));
    const axes = [];
    for (let axis = 0; axis < 2; axis++) {
      let vector = topics.map((_, i) => noise(i + axis * 17) - .5);
      for (let step = 0; step < 40; step++) {
        let next = multiply(vector);
        if (axes.length) {
          const previous = axes[0].vector;
          const component = dot(next, previous);
          next = next.map((value, i) => value - component * previous[i]);
        }
        const length = Math.hypot(...next);
        vector = next.map(value => length > 1e-8 ? value / length : 0);
      }
      axes.push({ vector, scale: Math.sqrt(Math.max(0, dot(vector, multiply(vector)))) });
    }
    return topics.map((_, i) => axes.map(({ vector, scale }) => vector[i] * scale));
  }

  function placement(coords, width, height) {
    const step = width < 420 ? 61 : 92;
    const padX = width < 420 ? 42 : 68;
    const padY = width < 420 ? 54 : 70;
    const dimensions = [0, 1].map(axis => {
      const values = coords.map(coordinates => coordinates[axis]);
      const min = Math.min(...values);
      const max = Math.max(...values);
      return { middle: (min + max) / 2, range: Math.max(.4, max - min) };
    });
    const scale = Math.min((width - padX * 2) / dimensions[0].range,
      (height - padY * 2) / dimensions[1].range);
    const stretch = clamp((width - padX * 2) / (scale * dimensions[0].range), 1, 1.55);
    const points = coords.map(([x, y]) => ({
      x: width / 2 + (x - dimensions[0].middle) * scale * stretch,
      y: height / 2 + (y - dimensions[1].middle) * scale,
    }));
    for (let pass = 0; pass < 4; pass++) {
      points.forEach((a, i) => points.slice(i + 1).forEach((b, j) => {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= step) return;
        const angle = distance <= .1 ? noise(i * 6 + j) * tau : Math.atan2(dy, dx);
        const force = (step - distance) / 2;
        const first = polar(a, -force, angle);
        const second = polar(b, force, angle);
        a.x = clamp(first.x, padX, width - padX);
        a.y = clamp(first.y, padY, height - padY);
        b.x = clamp(second.x, padX, width - padX);
        b.y = clamp(second.y, padY, height - padY);
      }));
    }
    return points;
  }

  window.createPulseMap = ({ choose, topicName, lang }) => {
    const copy = messages[lang] || messages.en;
    const map = document.getElementById('pulse-map');
    const plot = document.getElementById('pulse-plot');
    const canvas = document.getElementById('pulse-edges');
    const overlay = document.getElementById('pulse-nodes');
    document.getElementById('pulse-map-key').textContent = copy.guide;
    const ctx = canvas.getContext('2d');
    const panel = create('section', 'pulse-evidence');
    const evidenceHeading = create('h3', 'pulse-evidence-heading', copy.sources);
    const guide = create('p', 'pulse-evidence-guide', copy.intro);
    const evidenceContent = create('div', 'pulse-evidence-content');
    const legend = create('div', 'pulse-galaxy-legend');
    evidenceHeading.id = 'pulse-evidence-heading';
    panel.setAttribute('aria-labelledby', evidenceHeading.id);
    for (const kind of ['topic', 'report', 'block']) {
      const item = create('span', '', copy[kind]);
      item.dataset.kind = kind;
      legend.append(item);
    }
    panel.append(evidenceHeading, guide, evidenceContent);
    plot.append(legend);
    map.append(panel);

    const date = new Intl.DateTimeFormat(lang, { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric' });
    let shown = [];
    let links = [];
    let snapshot;
    let focus;
    let currentReport;
    let currentBlock;
    let width = 0;
    let height = 0;
    let seconds = 0;
    let moving = false;

    function reportStamp(report) {
      const value = new Date(report.published_at);
      return Number.isNaN(value.getTime()) ? '' : date.format(value);
    }

    function blockText(block) {
      return (copy.kinds[block.kind] || copy.block) + ' · ' + copy.paragraph(block.paragraph);
    }

    function reportText(report) {
      return [report.publisher, reportStamp(report)].filter(Boolean).join(' · ');
    }

    function action(className, text, title, run) {
      const button = create('button', className, text);
      button.type = 'button';
      button.title = title;
      button.setAttribute('aria-label', title);
      button.addEventListener('click', run);
      return button;
    }

    function selectEvidence(view, report, block) {
      if (focus !== view.topic.label) choose(view.topic.label);
      currentReport = report;
      currentBlock = block;
      updateEvidence();
      paint(seconds, moving);
    }

    function reportsFor(label) {
      return snapshot.evidence?.[label] || [];
    }

    function pick(view, report, block) {
      selectEvidence(view, report, block);
      evidenceContent.querySelector(block ? '.pulse-evidence-detail' : '.pulse-evidence-article')?.focus();
    }

    function updateEvidence() {
      const view = shown.find(item => item.topic.label === focus);
      const fragment = document.createDocumentFragment();
      const reports = view ? reportsFor(focus) : [];
      if (!reports.length) fragment.append(create('p', 'pulse-evidence-empty', copy.empty));
      if (!currentReport) {
        for (const report of reports) {
          const label = reportText(report);
          const reportButton = action('pulse-evidence-report', label, label, () => pick(view, report));
          fragment.append(reportButton);
        }
      } else {
        const back = action('pulse-evidence-back', '← ' + copy.back, copy.back, () => {
          selectEvidence(view, null);
          evidenceContent.querySelector('button')?.focus({ preventScroll: true });
        });
        const headline = create('p', 'pulse-evidence-article', reportText(currentReport));
        headline.tabIndex = -1;
        fragment.append(back, headline);
        for (const block of currentReport.blocks) {
          if (block === currentBlock) {
            const detail = create('div', 'pulse-evidence-detail');
            detail.tabIndex = -1;
            const terms = block.topics.map(label => {
              const topic = snapshot.topics.find(item => item.label === label);
              return topic ? topicName(topic) : label;
            });
            detail.append(create('strong', '', blockText(block)));
            if (block.line) {
              const line = create('p', '', block.line);
              line.lang = 'ko';
              detail.append(line);
            }
            detail.append(create('p', '', terms.join(' · ')));
            if (block.value != null) detail.append(create('strong', 'pulse-evidence-value', String(block.value)));
            fragment.append(detail);
          } else {
            const label = blockText(block);
            fragment.append(action('pulse-evidence-block', label, label, () => pick(view, currentReport, block)));
          }
        }
        if (/^\d{8}-[a-f0-9]{16}$/.test(currentReport.id)) {
          const citation = create('a', 'pulse-evidence-citation', copy.open);
          citation.href = '/articles/' + currentReport.id;
          fragment.append(citation);
        }
      }
      for (const view of shown) {
        const active = view.topic.label === focus;
        view.button.setAttribute('aria-pressed', String(active));
        for (const report of view.reports) {
          report.button.tabIndex = active ? 0 : -1;
          report.button.setAttribute('aria-pressed', String(active && report.row === currentReport && !currentBlock));
          for (const block of report.blocks) {
            block.button.tabIndex = active ? 0 : -1;
            block.button.setAttribute('aria-pressed', String(active && report.row === currentReport && block.row === currentBlock));
          }
        }
      }
      evidenceContent.replaceChildren(fragment);
    }

    function render(data, activeTopic) {
      if (snapshot === data && focus === activeTopic) return;
      const topics = data.topics.slice(0, 6);
      const selected = data.topics.find(topic => topic.label === activeTopic);
      if (selected && !topics.includes(selected)) topics.splice(5, 1, selected);
      const rebuild = snapshot !== data || shown.map(view => view.topic).some((topic, i) => topic !== topics[i]);
      snapshot = data;
      focus = activeTopic;
      currentReport = null;
      currentBlock = null;
      if (rebuild) {
        const similarity = new Map();
        const positions = new Map(topics.map(({ label }, i) => [label, i]));
        links = [];
        for (const relation of data.relations) {
          const { source, target } = relation;
          if (!positions.has(source) || !positions.has(target)) continue;
          similarity.set(source + '\0' + target, relation.similarity);
          similarity.set(target + '\0' + source, relation.similarity);
          links.push({ ...relation, from: positions.get(source), to: positions.get(target) });
        }
        links.sort((a, b) => b.similarity - a.similarity);
        const coords = project(topics, similarity);
        const fragment = document.createDocumentFragment();
        shown = topics.map((topic, index) => {
          const name = topicName(topic);
          const button = action('pulse-galaxy-topic', name, name, () => choose(topic.label));
          button.dataset.topic = topic.label;
          const view = { topic, button, coordinates: coords[index], reports: [] };
          fragment.append(button);
          view.reports = reportsFor(topic.label).slice(0, 3).map(row => {
            const title = copy.report + ' · ' + reportText(row);
            const button = action('pulse-galaxy-point', '', title, () => pick(view, row));
            button.dataset.kind = 'report';
            fragment.append(button);
            const blocks = row.blocks.slice(0, 3).map(block => {
              const title = row.publisher + ' · ' + blockText(block);
              const button = action('pulse-galaxy-point', '', title, () => pick(view, row, block));
              button.dataset.kind = 'block';
              fragment.append(button);
              return { row: block, button };
            });
            return { row, button, blocks };
          });
          return view;
        });
        overlay.replaceChildren(fragment);
      }
      updateEvidence();
      layout();
    }

    function layout() {
      if (!ctx || !shown.length) return;
      width = plot.clientWidth;
      height = plot.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const points = placement(shown.map(view => view.coordinates), width, height);
      shown.forEach((view, i) => {
        const center = points[i];
        view.center = center;
        const active = view.topic.label === focus;
        const radius = (width < 420 ? 23 : 34) + (active ? 8 : 0);
        view.radius = radius;
        const angle = noise(i + 42) * tau;
        view.reports.forEach((report, j) => {
          const bearing = angle + j * tau / view.reports.length;
          report.position = polar(center, radius, bearing);
          point(report.button, report.position);
          report.blocks.forEach((block, k) => {
            const offset = (k - (report.blocks.length - 1) / 2) * .82;
            block.position = polar(report.position, width < 420 ? 13 : 17, bearing + offset);
            point(block.button, block.position);
          });
        });
      });
      placeLabels();
      paint(seconds, moving);
    }

    function placeLabels() {
      const marks = shown.flatMap(({ center, reports }) => [center, ...reports.flatMap(report =>
        [report.position, ...report.blocks.map(block => block.position)])]);
      const labels = [];
      const collides = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 4 &&
        Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 4;
      const ordered = [...shown].sort((a, b) => Number(b.topic.label === focus) - Number(a.topic.label === focus));
      for (const view of ordered) {
        const { x, y } = view.center;
        const w = view.button.offsetWidth;
        const h = view.button.offsetHeight;
        const v = view.radius + h / 2 + 6;
        const side = view.radius + w / 2 + 7;
        const direction = y + v + h / 2 > height - 22 ? -1 : 1;
        const candidates = [[0, v * direction], [0, -v * direction], [side, 0], [-side, 0],
          [side * .71, v * .71], [-side * .71, v * .71], [side * .71, -v * .71], [-side * .71, -v * .71]]
          .map(([dx, dy]) => ({ x: clamp(x + dx, w / 2 + 4, width - w / 2 - 4),
            y: clamp(y + dy, h / 2 + 4, height - h / 2 - 26), w, h }));
        const clear = candidate => labels.every(label => !collides(candidate, label));
        const position = candidates.find(candidate => clear(candidate) &&
          marks.every(mark => !collides(candidate, { ...mark, w: 8, h: 8 }))) || candidates.find(clear) || candidates[0];
        view.label = position;
        labels.push(position);
        point(view.button, position);
      }
    }

    function line(a, b, color, thickness = 1) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = thickness;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    function light({ x, y }, radius, color) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, tau);
      ctx.fillStyle = color;
      ctx.fill();
    }

    function halo(center, radius, inner, outer) {
      const { x, y } = center;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, inner);
      gradient.addColorStop(1, outer);
      light(center, radius, gradient);
    }

    function paint(time, animate) {
      seconds = time;
      moving = animate;
      if (!ctx || !width || !height || !shown.every(view => view.center)) return;
      ctx.clearRect(0, 0, width, height);
      const elapsed = animate ? time : 0;
      for (const [x, y, level] of stars) {
        if (width < 430 && level < .3) continue;
        const shimmer = level < .92 ? 0 : Math.sin(elapsed * .55 + x * 30) * .12;
        light({ x: x * width, y: y * height }, .35 + level * .65, 'rgba(173,197,255,' + (.08 + level * .43 + shimmer) + ')');
      }
      const focused = links.filter(link => link.source === focus || link.target === focus).slice(0, 3);
      const graphLinks = [...links.filter(link => !focused.includes(link)).slice(0, 7), ...focused];
      for (const link of graphLinks) {
        const a = shown[link.from].center;
        const b = shown[link.to].center;
        const active = focused.includes(link);
        const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        const strength = Math.min(1, link.similarity * 4);
        const alpha = (active ? .25 : .12) + strength * (active ? .38 : .25);
        gradient.addColorStop(0, 'rgba(106,227,240,' + alpha + ')');
        gradient.addColorStop(1, 'rgba(183,155,254,' + alpha + ')');
        line(a, b, gradient, active ? 1.25 : .85);
        if (active && animate) {
          const phase = (elapsed * .19 + noise(link.from * 6 + link.to)) % 1;
          light({ x: a.x + (b.x - a.x) * phase, y: a.y + (b.y - a.y) * phase }, 1.4, '#a9daf9a8');
        }
      }
      for (const [i, view] of shown.entries()) {
        const { center, radius, reports } = view;
        const active = view.topic.label === focus;
        halo(center, radius * 1.8, active ? '#63bfde40' : '#818dec20', '#705deb00');
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, radius * 1.12, radius * .66, -.31 + i * .13, 0, tau);
        ctx.strokeStyle = active ? '#88b8e24a' : '#7f8fb02f';
        ctx.lineWidth = .8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius, 0, tau);
        ctx.strokeStyle = active ? '#86bdc033' : '#9487b522';
        ctx.stroke();
        light(center, active ? 10 : 7, active ? '#6fe8e73b' : '#7f9dfb2d');
        light(center, active ? 4.5 : 3.2, active ? '#bdfdfa' : '#b2c4ff');
        const angle = Math.atan2(view.label.y - center.y, view.label.x - center.x);
        const edge = polar(center, radius * .71, angle);
        line(edge, view.label, active ? '#92dfe758' : '#a5baff47', .75);
        if (animate) {
          light(polar(center, radius, elapsed * (i % 2 ? -.25 : .25) + i), 1.15,
            active ? '#a4f3eaa0' : '#b7baef72');
        }
        for (const report of reports) {
          line(center, report.position, active ? '#76ddd653' : '#75bab438', .85);
          for (const block of report.blocks) line(report.position, block.position, active ? '#baa2ef6b' : '#b9a3e647', .85);
        }
      }
    }

    new ResizeObserver(layout).observe(plot);
    return { render, paint };
  };
})();

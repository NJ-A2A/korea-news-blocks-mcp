'use strict';

(() => {
  const labels = {
    zh: {
      browse: '浏览报道', close: '关闭报道', headline: '报道标题', excerpt: '报道要点',
      previous: '上一篇', next: '下一篇', source: '查看出处 ↗', pin: '点击光点固定',
    },
    ko: {
      browse: '보도 둘러보기', close: '보도 닫기', headline: '보도 제목', excerpt: '보도 요점',
      previous: '이전 보도', next: '다음 보도', source: '출처 보기 ↗', pin: '빛점을 눌러 고정',
    },
    en: {
      browse: 'Browse reports', close: 'Close report', headline: 'Headline', excerpt: 'Report summary',
      previous: 'Previous report', next: 'Next report', source: 'View citation ↗', pin: 'Click the star to pin',
    },
  };
  const interactive = 'button, a, input, select, textarea, [role="button"]';
  const colorPattern = /^#[\da-f]{3}(?:[\da-f]{3})?$/i;
  const articleId = /^\d{8}-[a-f0-9]{16}$/;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function button(className, text, label) {
    const element = make('button', className, text);
    element.type = 'button';
    if (label) {
      element.setAttribute('aria-label', label);
      element.title = label;
    }
    return element;
  }

  window.createPulseArticlePicker = ({ cloud, lang }) => {
    const copy = labels[lang] || labels.en;
    const stamp = new Intl.DateTimeFormat(lang, {
      timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const trigger = button('pulse-article-browse', copy.browse, copy.browse);
    const card = make('section', 'pulse-article-card');
    const mark = make('span', 'pulse-article-mark');
    const header = make('div', 'pulse-article-header');
    const publisher = make('span', 'pulse-article-publisher');
    const time = make('time', 'pulse-article-time');
    const label = make('p', 'pulse-article-label');
    const headline = make('h3', 'pulse-article-headline');
    const hint = make('p', 'pulse-article-hint', copy.pin);
    const controls = make('div', 'pulse-article-controls');
    const paging = make('div', 'pulse-article-paging');
    const previous = button('pulse-article-step', '‹', copy.previous);
    const next = button('pulse-article-step', '›', copy.next);
    const close = button('pulse-article-close', '×', copy.close);
    const citation = make('a', 'pulse-article-link', copy.source);
    const status = make('span', 'pulse-article-position');

    card.id = 'pulse-article-card';
    card.setAttribute('aria-label', copy.browse);
    publisher.id = 'pulse-article-publisher';
    label.id = 'pulse-article-label';
    headline.setAttribute('aria-describedby', publisher.id + ' ' + label.id);
    headline.lang = 'ko';
    headline.tabIndex = -1;
    mark.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-controls', card.id);
    trigger.setAttribute('aria-expanded', 'false');
    header.append(publisher, time, close);
    paging.append(previous, status, next);
    controls.append(paging, citation);
    card.append(header, label, headline, hint, controls);
    cloud.append(mark, card, trigger);
    trigger.hidden = card.hidden = mark.hidden = true;

    let points = [];
    let cursor;
    let press;
    let hover;
    let pinned;
    let pinnedList = [];
    let anchor;
    let expire;

    function inStage(event) {
      const rect = cloud.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function nearest(position, radius, id) {
      let distance = radius * radius;
      let selected;
      for (const point of points) {
        if (id && point.report.id !== id) continue;
        const squared = (point.x - position.x) ** 2 + (point.y - position.y) ** 2;
        if (squared < distance) {
          distance = squared;
          selected = point;
        }
      }
      return selected;
    }

    function placeMark(point) {
      mark.hidden = !point;
      if (!point) return;
      mark.style.left = point.x + 'px';
      mark.style.top = point.y + 'px';
    }

    function placeCard() {
      if (card.hidden) return;
      if (!anchor) {
        card.style.left = Math.max(8, cloud.clientWidth - card.offsetWidth - 14) + 'px';
        card.style.top = Math.max(8, cloud.clientHeight - card.offsetHeight - 54) + 'px';
        return;
      }
      const side = anchor.x + 18 + card.offsetWidth > cloud.clientWidth - 8 ? -1 : 1;
      const x = side > 0 ? anchor.x + 18 : anchor.x - 18 - card.offsetWidth;
      const y = anchor.y + 12 + card.offsetHeight > cloud.clientHeight - 8
        ? anchor.y - 14 - card.offsetHeight : anchor.y + 12;
      card.style.left = clamp(x, 8, cloud.clientWidth - card.offsetWidth - 8) + 'px';
      const bottom = cloud.clientHeight - card.offsetHeight - 8;
      card.style.top = clamp(y, Math.max(8, Math.min(80, bottom)), bottom) + 'px';
    }

    function show(point, isPinned) {
      const report = point.report;
      const blocks = report.blocks || [];
      const summary = blocks.find(block => block.slot === 'lead' && block.line?.trim())?.line ||
        blocks.find(block => block.line?.trim())?.line;
      const title = report.headline?.trim();
      publisher.textContent = report.publisher;
      const published = new Date(report.published_at);
      time.dateTime = report.published_at;
      time.textContent = Number.isNaN(published.getTime()) ? '' : stamp.format(published);
      label.textContent = title ? copy.headline : copy.excerpt;
      label.hidden = !(title || summary);
      headline.textContent = title || summary || '';
      headline.hidden = !(title || summary);
      const color = colorPattern.test(point.color) ? point.color : '#abcaff';
      card.style.setProperty('--article-accent', color);
      mark.style.setProperty('--article-accent', color);
      card.dataset.pinned = String(isPinned);
      card.setAttribute('aria-hidden', String(!isPinned));
      close.hidden = controls.hidden = !isPinned;
      hint.hidden = isPinned;
      citation.hidden = !articleId.test(report.id);
      if (!citation.hidden) citation.href = '/articles/' + report.id;
      const index = pinnedList.findIndex(item => item.report.id === report.id);
      status.textContent = index >= 0 ? (index + 1) + ' / ' + pinnedList.length : '';
      paging.hidden = pinnedList.length < 2;
      card.hidden = false;
      placeCard();
      placeMark(point);
    }

    function hide(restoreFocus = false) {
      clearTimeout(expire);
      expire = undefined;
      hover = pinned = undefined;
      pinnedList = [];
      card.hidden = mark.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && !trigger.hidden) trigger.focus({ preventScroll: true });
    }

    function watchCursor() {
      if (!cursor || pinned) return;
      const point = (hover && nearest(cursor, 24, hover.report.id)) || nearest(cursor, 17);
      if (point) {
        clearTimeout(expire);
        expire = undefined;
        if (hover?.report.id === point.report.id && hover.report.headline === point.report.headline) {
          placeMark(point);
          return;
        }
        hover = point;
        anchor = cursor;
        show(point, false);
      } else if (hover && !expire) {
        expire = setTimeout(() => {
          expire = undefined;
          if (cursor && !nearest(cursor, 17) && !pinned) hide();
        }, 125);
      }
    }

    function uniqueReports() {
      const seen = new Set();
      return points.filter(({ report }) => {
        if (seen.has(report.id)) return false;
        seen.add(report.id);
        return true;
      });
    }

    function pin(point, location, focusCard = false) {
      if (!pinned) pinnedList = uniqueReports();
      cursor = hover = undefined;
      clearTimeout(expire);
      expire = undefined;
      pinned = point;
      anchor = location;
      trigger.setAttribute('aria-expanded', 'true');
      show(point, true);
      if (focusCard) (headline.hidden ? close : headline).focus({ preventScroll: true });
    }

    function changeArticle(direction) {
      if (pinnedList.length < 2) return;
      const index = pinnedList.findIndex(item => item.report.id === pinned.report.id);
      const point = pinnedList[(index + direction + pinnedList.length) % pinnedList.length];
      pin(point, anchor, true);
    }

    function dismiss(restoreFocus) {
      cursor = undefined;
      hide(restoreFocus);
    }

    cloud.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || pinned) return;
      if (event.target.closest(interactive)) {
        if (hover) dismiss(false);
        return;
      }
      cursor = inStage(event);
      watchCursor();
    });
    cloud.addEventListener('pointerleave', () => {
      cursor = undefined;
      if (!pinned) hide();
    });
    cloud.addEventListener('pointerdown', event => {
      press = event.button === 0 && !event.target.closest(interactive) && !card.contains(event.target)
        ? { ...inStage(event), id: event.pointerId } : undefined;
    });
    cloud.addEventListener('pointercancel', () => { press = undefined; });
    cloud.addEventListener('pointerup', event => {
      const start = press;
      press = undefined;
      if (start?.id !== event.pointerId || event.target.closest(interactive) || card.contains(event.target)) return;
      const position = inStage(event);
      if (Math.hypot(start.x - position.x, start.y - position.y) > 12) return;
      const radius = event.pointerType === 'touch' ? 25 : 18;
      const point = (hover && nearest(position, 26, hover.report.id)) || nearest(position, radius);
      if (point) pin(point, position);
      else if (pinned) dismiss(false);
    });
    document.addEventListener('pointerdown', event => {
      if (pinned && !card.contains(event.target) && event.target !== trigger &&
        (!cloud.contains(event.target) || event.target.closest(interactive))) dismiss(false);
    });
    document.addEventListener('keydown', event => {
      if (card.hidden) return;
      if (event.key === 'Escape') {
        const inside = card.contains(document.activeElement);
        if (inside || document.activeElement === trigger) event.preventDefault();
        dismiss(inside);
      } else if (pinned && card.contains(event.target) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        changeArticle(event.key === 'ArrowRight' ? 1 : -1);
      }
    });
    trigger.addEventListener('click', () => {
      if (pinned) dismiss(false);
      else if (points.length) pin(points[0], undefined, true);
    });
    close.addEventListener('click', () => dismiss(true));
    previous.addEventListener('click', () => changeArticle(-1));
    next.addEventListener('click', () => changeArticle(1));
    new ResizeObserver(placeCard).observe(cloud);

    return {
      setPoints(nextPoints) {
        points = nextPoints;
        const empty = !points.length;
        if (trigger.hidden !== empty) trigger.hidden = empty;
        if (pinned) placeMark(nearest(anchor || pinned, Infinity, pinned.report.id));
        else watchCursor();
      },
      clear() {
        points = [];
        trigger.hidden = true;
        dismiss(false);
      },
    };
  };
})();

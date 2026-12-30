// The curve of Magic Find against its effect, with a marker at your total.

import { $ } from './dom.js';

// Top to bottom at the right edge. The colors are in the style sheet.
const LINES = [
  ['magic', 'Magic'],
  ['rare', 'Rare'],
  ['set', 'Set'],
  ['unique', 'Unique'],
];
const HEIGHT = 340;
const EDGE = { top: 16, right: 62, bottom: 44, left: 52 };
const LEAST_WIDTH = 300;
const USUAL = { most: 1000, top: 400 };
const WIDE = { most: 2000, top: 500 };
const SAMPLE = 5;
const X_STEPS = 5;
const Y_STEP = 100;
const NUDGE = 10;
const { unique: UNIQUE_LIMIT } = LOOT.LIMITS;

/** Turn Magic Find and effect into places in the picture. */
function scaleFor(width, total) {
  const { most, top } = total > USUAL.most ? WIDE : USUAL;
  const right = width - EDGE.right;
  const bottom = HEIGHT - EDGE.bottom;
  return {
    width,
    most,
    top,
    right,
    bottom,
    x: (value) => EDGE.left + ((right - EDGE.left) * value) / most,
    y: (effect) => bottom - ((bottom - EDGE.top) * effect) / top,
    valueAt: (x) =>
      Math.min(most, Math.max(0, Math.round((most * (x - EDGE.left)) / (right - EDGE.left)))),
  };
}

const text = (x, y, content, anchor = 'start') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}">${content}</text>`;

function axes({ x, y, most, top, right, bottom }) {
  const levels = Array.from({ length: top / Y_STEP + 1 }, (_, i) => i * Y_STEP);
  const values = Array.from({ length: X_STEPS + 1 }, (_, i) => (i * most) / X_STEPS);
  return `${levels
    .map(
      (n) =>
        `<line class="grid" x1="${EDGE.left}" x2="${right}" y1="${y(n)}" y2="${y(n)}"/>${text(EDGE.left - 8, y(n) + 5, `${n}%`, 'end')}`,
    )
    .join('')}${values.map((n) => text(x(n), bottom + 19, n, 'middle')).join('')}${text(
    (EDGE.left + right) / 2,
    HEIGHT - 6,
    'Your Magic Find',
    'middle',
  )}`;
}

const limitLine = ({ y, right }) =>
  `<line class="limit" x1="${EDGE.left}" x2="${right}" y1="${y(UNIQUE_LIMIT)}" y2="${y(UNIQUE_LIMIT)}"/>${text(
    right - 4,
    y(UNIQUE_LIMIT) + 17,
    `Unique limit ${UNIQUE_LIMIT}%`,
    'end',
  )}`;

/** One quality as a line that stops at the top of the picture, with its name at the end. */
function curve([quality, name], { x, y, most, top }) {
  const points = [];
  for (let value = 0; value <= most; value += SAMPLE) {
    const effect = LOOT.effective(value, quality);
    if (effect > top) break;
    points.push([x(value), y(effect)]);
  }
  const [endX, endY] = points.at(-1);
  return `<polyline class="line-${quality}" points="${points.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')}"/>${text(endX + 8, endY + 5, name)}`;
}

/** A vertical line at a total, with a dot on each curve. */
function marker(value, { x, y, top, bottom }) {
  const dots = LINES.map(([quality]) => [quality, LOOT.effective(value, quality)])
    .filter(([, effect]) => effect <= top)
    .map(
      ([quality, effect]) =>
        `<circle class="dot-${quality}" cx="${x(value)}" cy="${y(effect)}" r="5"/>`,
    );
  return `<line class="cross" x1="${x(value)}" x2="${x(value)}" y1="${EDGE.top}" y2="${bottom}"/>${dots.join('')}`;
}

const readout = (value) =>
  `<b>${value}% Magic Find</b>${LINES.map(
    ([quality, name]) =>
      `<span><i class="key-${quality}"></i><b>+${LOOT.effective(value, quality)}%</b> ${name}</span>`,
  ).join('')}`;

/** Follow the pointer or the arrow keys, and go back to your total afterwards. */
function follow(box, scale, total) {
  const picture = $('svg', box);
  let current = total;
  const show = (value) => {
    current = value;
    $('.marker', box).innerHTML = marker(value, scale);
    $('.readout', box).innerHTML = readout(value);
  };
  picture.addEventListener('pointermove', (e) => {
    const area = picture.getBoundingClientRect();
    show(scale.valueAt(((e.clientX - area.left) * scale.width) / area.width));
  });
  picture.addEventListener('pointerleave', () => show(total));
  picture.addEventListener('blur', () => show(total));
  picture.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -NUDGE, ArrowRight: NUDGE }[e.key];
    if (!step) return;
    e.preventDefault();
    show(Math.min(scale.most, Math.max(0, current + step)));
  });
  show(total);
}

/** Draw the chart into a box as wide as the box is now. */
export function drawMagicFindChart(box, total) {
  const scale = scaleFor(Math.max(LEAST_WIDTH, box.clientWidth), total);
  box.innerHTML = `<div class="readout"></div><svg viewBox="0 0 ${scale.width} ${HEIGHT}" tabindex="0" role="img" aria-label="Effect of Magic Find for magic, rare, set and unique items. The quick table has the same numbers.">${axes(scale)}${limitLine(scale)}${LINES.map((line) => curve(line, scale)).join('')}<g class="marker"></g></svg>`;
  follow(box, scale, Math.min(total, scale.most));
}

// Short names for finding elements and writing text.

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replaceAll(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Text as filters compare it: without case or apostrophes, which phones type in another form. */
export const searchable = (text) => text.toLowerCase().replaceAll(/['\u2018\u2019]/g, '');
export const num = (n) => n.toLocaleString('en-US');

export const main = $('#main');

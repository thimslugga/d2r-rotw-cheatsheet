// What this browser remembers: owned runes, starred runewords and calculator inputs.

const KEY = 'd2r-rotw-cheatsheet';
export const state = { runes: {}, favorites: [], inputs: {} };
try {
  Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {
  /* storage blocked or damaged: start empty */
}
export const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* the page still works without storage */
  }
};
export const toggle = (list, value) => {
  const i = list.indexOf(value);
  if (i < 0) list.push(value);
  else list.splice(i, 1);
  save();
};

export function forgetEverything() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}

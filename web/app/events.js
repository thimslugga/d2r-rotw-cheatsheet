// Blizzard's timed events. Each shows only while it runs.

const isRunning = (event) =>
  Date.now() >= Date.parse(event.start) && Date.now() < Date.parse(event.end);

export const runningEvents = () => D2.events.filter(isRunning);

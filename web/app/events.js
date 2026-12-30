// Blizzard's timed events: whether one runs, and its times.

const TIME = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  timeZoneName: 'short',
});

const isRunning = (event) =>
  Date.now() >= Date.parse(event.start) && Date.now() < Date.parse(event.end);

/** A time as Blizzard announces it, in Pacific time. */
export const eventTime = (time) => TIME.format(new Date(time));

export function eventStatus(event) {
  if (isRunning(event)) return 'Running now';
  return Date.now() < Date.parse(event.start) ? 'Not started yet' : 'Over';
}

export const runningEvents = () => D2.events.filter(isRunning);

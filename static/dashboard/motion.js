// The globe and text waves share a 30 Hz budget. Pass browser frame timestamps.
// A new clock after pause/resume avoids advancing the scene by the time away.
export const backgroundFps = 30;
const period = 1000 / backgroundFps;

export function backgroundClock() {
  let previous, due;
  return now => {
    if (previous === undefined) {
      previous = now;
      due = now + period;
      return 0;
    }
    const elapsed = now - previous;
    // Allow 10 ms of delivery jitter around a 30 Hz remote session. Keep the
    // original deadlines on fast displays, and never replay missed draws.
    if (now < due - 10 || elapsed < 20) return null;
    due = (now - due >= period ? now : due) + period;
    previous = now;
    return Math.min(elapsed, 80) / 1000;
  };
}

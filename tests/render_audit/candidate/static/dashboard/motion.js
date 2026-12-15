// Local simulation candidate. Keep the nominal deadline on fast displays,
// allowing near-30 Hz sources to draw every callback despite delivery jitter.
export const backgroundFps = 30;
const period = 1000 / backgroundFps;
const fastest = 1000 / 30.5;
const jitter = 10;
const epsilon = 1e-7;

export function backgroundClock() {
  let last, input, due, earliest, lead = jitter;
  return now => {
    if (last === undefined) {
      last = input = now;
      due = now + period;
      earliest = now + fastest - 12;
      return 0;
    }
    // Count how far callbacks have run ahead of 30.5 Hz, even on skips.
    // ±10 ms arrival jitter can consume 20 ms between two timestamps.
    lead = Math.min(4 * jitter, Math.max(0, lead + fastest - (now - input)));
    input = now;
    const elapsed = now - last;
    if (elapsed < 12 || now + epsilon < earliest) return null;
    const early = now < due - 12;
    if (early && lead > 2 * jitter + epsilon) return null;
    due = (early || now - due >= period ? now : due) + period;
    // Enforce the ceiling independently of changes in callback cadence.
    earliest = Math.max(now, earliest + fastest);
    last = now;
    return Math.min(elapsed, 80) / 1000;
  };
}

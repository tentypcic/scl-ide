// Admit one scan only after its whole PLC period has elapsed.
// Account for yields inside long scans without starting duplicate scans.
export function scanClock(dt: number, speed: number, now = performance.now()) {
  let credit = 0,
    previous = now;
  return (time: number) => {
    credit += Math.min(250, Math.max(0, time - previous)) * speed;
    previous = time;
    const count = Math.floor(credit / dt);
    credit -= count * dt;
    return count;
  };
}

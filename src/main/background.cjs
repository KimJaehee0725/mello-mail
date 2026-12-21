// The first sample establishes a baseline. Never count existing mail on close.
function monitor({ accounts, check, notify, schedule = setTimeout }) {
  let session;
  function stop() {
    if (session) clearTimeout(session.timer);
    session = null;
  }
  function start(minutes) {
    stop();
    if (![5, 15, 30].includes(minutes)) return;
    const run = (session = { cursors: new Map(), failures: 0 });
    async function poll() {
      let changed = false,
        failed = false;
      await Promise.all(
        accounts().map(async (a) => {
          try {
            const result = await check(a, run.cursors.get(a));
            run.cursors.set(a, result.cursor);
            changed ||= result.changed;
          } catch {
            failed = true;
          }
        }),
      );
      if (session !== run) return;
      if (changed) notify();
      run.failures = failed ? Math.min(3, run.failures + 1) : 0;
      run.timer = schedule(
        poll,
        Math.min(60, minutes * 2 ** run.failures) * 60000,
      );
    }
    return poll();
  }
  return { start, stop };
}
module.exports = monitor;

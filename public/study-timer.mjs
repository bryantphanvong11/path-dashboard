// Running state stays in memory: reopening the page never resumes a timer.
export function formatDuration(seconds) {
  const n = Math.max(0, Math.floor(seconds));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map(v => String(v).padStart(2, '0')).join(':');
}

export function sessionSeconds(session) {
  return session.seconds ?? Math.round(session.minutes * 60);
}

export function createStudyTimer({now = Date.now, id = () => crypto.randomUUID(), onCheckpoint}) {
  let started = null, topic = '', records = new Map(), elapsed = 0;
  function checkpoint() {
    if (started === null) return;
    elapsed = Math.max(elapsed, Math.floor((now() - started) / 1000));
    // Integer second boundaries make midnight splits exact without rounding minutes.
    let cursor = Math.floor(started / 1000) * 1000;
    const end = cursor + elapsed * 1000;
    while (cursor < end) {
      const date = new Date(cursor);
      const day = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
      const midnight = new Date(date); midnight.setHours(24, 0, 0, 0);
      const until = Math.min(end, midnight.getTime());
      const seconds = (until - cursor) / 1000;
      const record = records.get(day) || {id:id(), topic, date:day};
      if (record.seconds !== seconds) {
        Object.assign(record, {seconds, minutes:seconds/60});
        records.set(day, record);
        onCheckpoint({...record});
      }
      cursor = until;
    }
  }
  return {
    get running() { return started !== null; },
    get elapsed() { return elapsed; },
    get topic() { return topic; },
    start(value) {
      if (started !== null) return false;
      topic = value.trim();
      if (!topic || topic.length > 500) return false;
      started = now(); elapsed = 0; records = new Map(); return true;
    },
    checkpoint,
    stop() { checkpoint(); started = null; return elapsed; },
    owns(recordId) { return started !== null && [...records.values()].some(r => r.id === recordId); }
  };
}

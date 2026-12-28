const { randomUUID } = require("node:crypto");
const interrupted =
  "앱이 종료되어 전송 결과를 확인하지 못했습니다. 보낸편지함을 확인한 뒤 다시 보내세요.";

// Mail waits here until its send time. Items are stored with the encrypted settings.
// An item is marked before delivery starts, so a crash never sends it twice.
module.exports = function outbox({
  items,
  persist,
  deliver,
  resolve,
  online = () => true,
  changed = () => {},
  finished = () => {},
  now = Date.now,
  schedule = setTimeout,
}) {
  let timer;
  // Files of a delayed message are read once, when the user presses Send.
  const contents = new Map();
  const list = () =>
    items.map(({ mail, ...item }) => item).sort((a, b) => a.due - b.due);
  const find = (id) => items.find((x) => x.id === id);
  function remove(item) {
    const index = items.indexOf(item);
    if (index >= 0) items.splice(index, 1);
    contents.delete(item.id);
  }
  function plan(wait = 1000) {
    clearTimeout(timer);
    const next = Math.min(
      ...items.filter((x) => !x.error && !x.sending).map((x) => x.due),
    );
    if (next === Infinity) return;
    // Short steps keep the clock right after the Mac sleeps.
    timer = schedule(tick, Math.min(Math.max(next - now(), wait), 30000));
    timer?.unref?.();
  }
  async function send(item) {
    if (item.sending) return;
    item.sending = true;
    delete item.error;
    let result, error;
    try {
      persist();
      changed();
      result = await deliver(item.account, item.mail, contents.get(item.id));
      remove(item);
    } catch (e) {
      error = e;
      item.sending = false;
      item.error = e.message || "전송하지 못했습니다.";
    }
    try {
      persist();
    } catch {}
    changed();
    finished({ error: error && item.error, account: item.account, result });
    plan();
  }
  async function tick() {
    if (!online()) return plan(15000);
    await Promise.all(
      items.filter((x) => !x.error && !x.sending && x.due <= now()).map(send),
    );
    plan();
  }
  for (const item of items)
    if (item.sending)
      Object.assign(item, { sending: false, error: interrupted });
  return {
    list,
    start: plan,
    async add(account, mail, { at, delay, draft }) {
      const scheduled = at !== undefined;
      if (scheduled ? !(at > now()) : !(delay > 0 && delay <= 3600000))
        throw Error("지금 이후의 시각을 선택해 주세요.");
      // Problems with a file surface now, while the composer is still open.
      const files = await resolve(mail.attachments);
      const item = {
        id: randomUUID(),
        account,
        mail,
        draft,
        scheduled,
        due: scheduled ? at : now() + delay,
      };
      items.push(item);
      if (!scheduled) contents.set(item.id, files);
      try {
        persist();
      } catch (e) {
        remove(item);
        throw e;
      }
      changed();
      plan();
      return { id: item.id, due: item.due };
    },
    cancel(id) {
      const item = find(id);
      if (!item || item.sending)
        throw Error("이미 전송을 시작해 취소할 수 없습니다.");
      remove(item);
      persist();
      changed();
      plan();
      return item.draft;
    },
    async sendNow(id) {
      const item = find(id);
      if (!item) throw Error("이미 처리된 메일입니다.");
      if (!online()) throw Error("인터넷 연결을 확인해 주세요.");
      await send(item);
    },
    // Messages held only for undo. Scheduled mail waits for its own time.
    delayed: () => items.filter((x) => !x.scheduled && !x.error),
    async flush() {
      const pending = items.filter((x) => !x.scheduled && !x.error);
      if (!online()) return false;
      await Promise.all(pending.map(send));
      return !pending.some((x) => x.error);
    },
    forget(account) {
      for (const item of items.filter((x) => x.account === account))
        remove(item);
      changed();
      plan();
    },
  };
};

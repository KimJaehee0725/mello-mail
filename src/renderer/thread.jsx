import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  ChevronsRight,
  ChevronsLeft,
} from "lucide-react";
import { conversation, sample } from "./sample";
export function Thread({ Message, Icon, Chip, ...props }) {
  const { demo, editor, revision, target, history, removed, reading } = props;
  // Gmail leaves spam out of conversations, so show the message by itself.
  const m = props.m.spam ? { ...props.m, thread: undefined } : props.m;
  const [items, setItems] = useState([]),
    [wide, expand] = useState(false),
    [active, setActive] = useState(0),
    [error, setError] = useState(false);
  const track = useRef(),
    nav = useRef(),
    last = useRef(null);
  useEffect(() => {
    let valid = true;
    if (!m.thread) return;
    if (demo) {
      if (m.thread === "spring")
        setItems([
          ...conversation,
          sample[0],
          ...history
            .filter((x) => x.sent && x.thread === "spring")
            .reverse()
            .map((x) => ({ ...x, name: "나" })),
        ]);
      return;
    }
    window.mail
      .thread(m.account, m.thread)
      .then((rows) => {
        if (valid)
          setItems(
            rows.length ? rows.map((x) => ({ ...x, loaded: true })) : [m],
          );
      })
      .catch(() => {
        if (valid) setError(true);
      });
    return () => {
      valid = false;
    };
  }, [m.account, m.thread, m.id, revision]);
  // Old inbox cache entries may lack headers present in the freshly fetched thread.
  const fresh = demo ? null : items.find((x) => x.id === m.id);
  const current = fresh
    ? {
        ...m,
        to: fresh.to ?? m.to,
        cc: fresh.cc ?? m.cc,
        files: fresh.files ?? m.files,
        loaded: fresh.loaded,
        body: fresh.body || m.body,
        bodyHtml: fresh.body || fresh.bodyHtml ? fresh.bodyHtml : m.bodyHtml,
      }
    : m;
  const rows = items
    .filter((x) => !removed?.has(x.id))
    .map((x) => (x.id === m.id ? current : x));
  const n = rows.length;
  // Menu commands act on the card being read.
  useEffect(() => {
    reading.current = rows[active] || current;
  });
  useEffect(() => {
    const el = track.current;
    if (!el || !wide || !n) return;
    function settled() {
      const card = el.children[last.current];
      if (
        !card ||
        card.offsetLeft < el.scrollLeft - 2 ||
        card.offsetLeft + card.clientWidth > el.scrollLeft + el.clientWidth + 2
      ) {
        const step = el.firstChild.clientWidth + 16;
        setActive(
          Math.max(
            0,
            Math.min(
              n - 1,
              Math.floor((el.scrollLeft + el.clientWidth / 2) / step),
            ),
          ),
        );
      }
    }
    el.addEventListener("scrollend", settled);
    return () => el.removeEventListener("scrollend", settled);
  }, [n, wide]);
  function jump(i, animate = true) {
    const el = track.current;
    if (!el || i < 0 || i >= n) return;
    const card = el.children[i];
    const left = card.offsetLeft - (el.clientWidth - card.clientWidth) / 2;
    el.scrollTo({ left, behavior: animate ? "smooth" : "instant" });
    setActive(i);
  }
  useLayoutEffect(() => {
    if (!track.current) return;
    const selected = rows.findIndex((x) => x.id === m.id);
    const initial = selected < 0 ? n - 1 : selected;
    const i = editor
      ? rows.findIndex((x) => x.id === target)
      : (last.current ?? initial);
    jump(i < 0 ? n - 1 : i, false);
    const obs = new ResizeObserver(() => jump(last.current ?? initial, false));
    obs.observe(track.current);
    return () => obs.disconnect();
  }, [n, wide, target]);
  useEffect(() => {
    if (n > 1) {
      last.current = active;
      nav.current?.children[active]?.scrollIntoView({
        inline: "nearest",
        block: "nearest",
      });
    }
  }, [active, n]);
  useEffect(() => {
    if (n < 2) return;
    const key = (e) => {
      if (
        e.target.closest(
          "input,select,textarea,[contenteditable],.modal,.mailTable,.mailCode,summary",
        ) ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (e.key === "Escape") expand(false);
      const next = {
        ArrowLeft: active - 1,
        ArrowRight: active + 1,
        Home: 0,
        End: n - 1,
      }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        jump(next);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (m.thread && !demo && !items.length && !error && !editor)
    return <div className="empty">대화 기록을 불러오는 중…</div>;
  if (n < 2)
    return (
      <>
        {error && (
          <p className="error">
            대화 기록을 불러오지 못했습니다. 선택한 메일만 표시합니다.
          </p>
        )}
        <Message {...props} m={current} />
      </>
    );
  return (
    <section className={"thread " + (wide ? "wide" : "")}>
      <div className="subject">
        <h2>{m.subject.replace(/^(re:\s*)+/i, "")}</h2>
        <Chip label={m.label} />
        <span className="grow" />
        <Icon
          title={wide ? "목록으로 돌아가기" : "대화 넓게 보기"}
          onClick={() => expand(!wide)}
        >
          {wide ? <Minimize2 /> : <Maximize2 />}
        </Icon>
      </div>
      <div className="timeline">
        <Icon title="첫 대화" disabled={!active} onClick={() => jump(0)}>
          <ChevronsLeft />
        </Icon>
        <div ref={nav} className="stops">
          {rows.map((r, i) => (
            <button
              key={r.id}
              className={active === i ? "current" : ""}
              onClick={() => jump(i)}
              title={
                r.name +
                " · " +
                (r.time || new Date(r.date).toLocaleString("ko-KR"))
              }
            >
              <b>{i + 1}</b>
              <span>
                {r.sent ? "나" : r.name}
                <small>
                  {r.time ||
                    new Date(r.date).toLocaleDateString("ko-KR", {
                      month: "short",
                      day: "numeric",
                    })}
                </small>
              </span>
            </button>
          ))}
        </div>
        <Icon
          title="최신 대화"
          disabled={active === n - 1}
          onClick={() => jump(n - 1)}
        >
          <ChevronsRight />
        </Icon>
      </div>
      <div
        className="track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const mid = el.scrollLeft + el.clientWidth / 2;
          let nearest = Math.round(
            (mid - el.firstChild.clientWidth / 2) /
              (el.firstChild.clientWidth + 16),
          );
          if (el.scrollLeft < 2) nearest = 0;
          if (el.scrollWidth - el.clientWidth - el.scrollLeft < 2)
            nearest = n - 1;
          if (!wide) setActive(Math.max(0, Math.min(nearest, n - 1)));
        }}
      >
        {rows.map((r, i) => (
          <div
            className={"letter " + (active === i ? "focus" : "")}
            key={r.id}
            onMouseDown={() => setActive(i)}
          >
            <Message
              {...props}
              m={r}
              card
              editor={r.id === target ? editor : null}
            />
          </div>
        ))}
      </div>
      <div className="steps">
        <Icon
          title="이전 대화"
          onClick={() => jump(active - 1)}
          disabled={active === 0}
        >
          <ChevronLeft />
        </Icon>
        <span>
          {active + 1} / {n}
        </span>
        <Icon
          title="다음 대화"
          onClick={() => jump(active + 1)}
          disabled={active === n - 1}
        >
          <ChevronRight />
        </Icon>
      </div>
    </section>
  );
}

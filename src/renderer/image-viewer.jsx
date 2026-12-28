import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
const maxScale = 8;
// Shows one picture over the whole window. `items` are {src, alt} or {load, alt}.
export function ImageViewer({ items, start = 0, close }) {
  const dialog = useRef(),
    stage = useRef(),
    picture = useRef(),
    anchor = useRef(null),
    drag = useRef(null);
  const [index, setIndex] = useState(start);
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState(null);
  const [room, setRoom] = useState({ width: 1, height: 1 });
  // Null follows the window size.
  const [chosen, setChosen] = useState(null);
  const item = items[index];
  const fit = size
    ? Math.min(1, room.width / size.width, room.height / size.height)
    : 1;
  const scale = chosen ?? fit;
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.showModal();
    const measure = () =>
      setRoom({
        width: stage.current.clientWidth,
        height: stage.current.clientHeight,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(dialog.current);
    return () => {
      observer.disconnect();
      previous?.focus?.({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    let active = true;
    setSize(null);
    setChosen(null);
    setFailed(false);
    setSrc(item.src || null);
    if (!item.src)
      item.load().then(
        (data) => active && (data ? setSrc(data) : setFailed(true)),
        () => active && setFailed(true),
      );
    return () => {
      active = false;
    };
  }, [index]);
  function zoom(next, x, y) {
    if (!size) return;
    const box = picture.current.getBoundingClientRect();
    const view = stage.current.getBoundingClientRect();
    x ??= view.left + view.width / 2;
    y ??= view.top + view.height / 2;
    // Keep the point under the pointer in place.
    anchor.current = {
      x,
      y,
      left: (x - box.left) / box.width,
      top: (y - box.top) / box.height,
    };
    setChosen(Math.min(maxScale, Math.max(Math.min(fit, 0.1), next)));
  }
  useLayoutEffect(() => {
    const point = anchor.current;
    anchor.current = null;
    if (!point || !picture.current) return;
    const box = picture.current.getBoundingClientRect();
    stage.current.scrollLeft += box.left + point.left * box.width - point.x;
    stage.current.scrollTop += box.top + point.top * box.height - point.y;
  }, [scale]);
  // A trackpad pinch arrives as a wheel event with the Control key.
  const wheel = useRef();
  wheel.current = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaMode ? e.deltaY * 16 : e.deltaY;
    zoom(
      scale * Math.exp(-Math.max(-50, Math.min(50, delta)) / 100),
      e.clientX,
      e.clientY,
    );
  };
  useEffect(() => {
    const el = stage.current;
    const listen = (e) => wheel.current(e);
    el.addEventListener("wheel", listen, { passive: false });
    return () => el.removeEventListener("wheel", listen);
  }, []);
  const go = (step) =>
    setIndex((i) => Math.max(0, Math.min(items.length - 1, i + step)));
  function key(e) {
    // The conversation behind must not react to these keys.
    e.stopPropagation();
    const larger = scale > fit * 1.001;
    const act = {
      "+": () => zoom(scale * 1.25),
      "=": () => zoom(scale * 1.25),
      "-": () => zoom(scale / 1.25),
      0: () => setChosen(null),
      1: () => zoom(1),
      ...(larger ? {} : { ArrowLeft: () => go(-1), ArrowRight: () => go(1) }),
    }[e.key];
    if (act) {
      e.preventDefault();
      act();
    }
  }
  const button = (title, Glyph, onClick, disabled) => (
    <button
      type="button"
      className="icon"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
    >
      <Glyph />
    </button>
  );
  return (
    <dialog
      ref={dialog}
      className="imageViewer"
      aria-label="이미지 보기"
      onKeyDown={key}
      onClose={close}
    >
      <div className="imageTools">
        {items.length > 1 && (
          <>
            {button("이전 이미지", ChevronLeft, () => go(-1), index === 0)}
            <span>
              {index + 1} / {items.length}
            </span>
            {button(
              "다음 이미지",
              ChevronRight,
              () => go(1),
              index === items.length - 1,
            )}
          </>
        )}
        <span className="imageName">{item.alt}</span>
        {button("축소", ZoomOut, () => zoom(scale / 1.25), !size)}
        <button
          type="button"
          className="imageScale"
          title="실제 크기로 보기"
          disabled={!size}
          onClick={() => zoom(1)}
        >
          {Math.round(scale * 100)}%
        </button>
        {button(
          "확대",
          ZoomIn,
          () => zoom(scale * 1.25),
          !size || scale >= maxScale,
        )}
        {button("창에 맞추기", Maximize2, () => setChosen(null), !size)}
        {button("이미지 닫기", X, () => dialog.current.close())}
      </div>
      <div
        ref={stage}
        className={"imageStage" + (scale > fit * 1.001 ? " larger" : "")}
        tabIndex={0}
        onPointerDown={(e) => {
          if (e.button || e.pointerType === "touch") return;
          const el = stage.current;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: el.scrollLeft,
            top: el.scrollTop,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from) return;
          if (!e.buttons) return (drag.current = null);
          const x = e.clientX - from.x,
            y = e.clientY - from.y;
          if (Math.abs(x) + Math.abs(y) > 4) from.moved = true;
          stage.current.scrollLeft = from.left - x;
          stage.current.scrollTop = from.top - y;
        }}
        onClick={(e) => {
          const moved = drag.current?.moved;
          drag.current = null;
          if (!moved && e.target !== picture.current) dialog.current.close();
        }}
        onDoubleClick={(e) => {
          if (e.target !== picture.current) return;
          if (scale > fit * 1.001) setChosen(null);
          else zoom(fit < 1 ? 1 : 2, e.clientX, e.clientY);
        }}
      >
        <div className="imageArea">
          {failed ? (
            <p>이미지를 표시할 수 없습니다. 첨부파일은 내려받아 열어 보세요.</p>
          ) : src ? (
            <img
              key={src}
              ref={picture}
              src={src}
              alt={item.alt || ""}
              draggable={false}
              referrerPolicy="no-referrer"
              style={
                size
                  ? { width: size.width * scale, height: size.height * scale }
                  : { visibility: "hidden" }
              }
              onLoad={(e) =>
                setSize({
                  width: e.currentTarget.naturalWidth || 300,
                  height: e.currentTarget.naturalHeight || 150,
                })
              }
              onError={() => setFailed(true)}
            />
          ) : (
            <p>이미지를 불러오는 중…</p>
          )}
        </div>
      </div>
    </dialog>
  );
}

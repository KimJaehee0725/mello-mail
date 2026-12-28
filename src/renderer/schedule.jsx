import React, { useState } from "react";

const at = (days, hour, from = new Date()) =>
  new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate() + days,
    hour,
  ).getTime();
const inputValue = (time) => {
  const date = new Date(time);
  return new Date(time - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export const sendTime = (time) =>
  new Date(time).toLocaleString("ko-KR", {
    ...(new Date(time).getFullYear() === new Date().getFullYear()
      ? {}
      : { year: "numeric" }),
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export function SchedulePicker({ busy, onPick }) {
  const now = new Date();
  const [custom, setCustom] = useState(() => inputValue(at(1, 8)));
  const choices = [
    ["1시간 뒤", now.getTime() + 3600000],
    ...(now.getHours() < 17 ? [["오늘 오후 6시", at(0, 18)]] : []),
    ["내일 오전 8시", at(1, 8)],
    // Sunday already offers Monday as tomorrow.
    ...(now.getDay() === 0
      ? []
      : [["다음 월요일 오전 8시", at(8 - now.getDay(), 8)]]),
  ];
  return (
    <div className="schedule" role="group" aria-label="보내기 예약">
      {choices.map(([label, time]) => (
        <button
          type="button"
          key={label}
          disabled={busy}
          onClick={() => onPick(time)}
        >
          {label}
        </button>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onPick(new Date(custom).getTime());
        }}
      >
        <input
          type="datetime-local"
          aria-label="보낼 날짜와 시각"
          value={custom}
          min={inputValue(now.getTime())}
          required
          onChange={(e) => setCustom(e.target.value)}
        />
        <button disabled={busy}>이 시각에 예약</button>
      </form>
      <small>예약 시각에 Mello가 실행 중이어야 제때 보냅니다.</small>
    </div>
  );
}

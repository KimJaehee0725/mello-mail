import {
  recipients,
  recipientFields,
  headerAddresses,
  addressHeader,
  replyAllAddresses,
} from "../main/recipients.cjs";
import { Thread } from "./thread";
import { ImageViewer } from "./image-viewer";
import { SchedulePicker, sendTime } from "./schedule";
import {
  Body,
  bodyPreview,
  listedFiles,
  loadEmbedded,
  Reading,
} from "./message-body";
import {
  forwardDraft,
  replyFiles,
  fileKey,
  withFreshOriginal,
  quotedOriginal,
  isBlank,
  hasText,
  mentionsAttachment,
  fileSize,
} from "./compose";
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import DOMPurify from "dompurify";
import {
  Inbox,
  Star,
  Send,
  Clock,
  FilePenLine,
  Archive,
  ShieldAlert,
  ShieldCheck,
  UsersRound,
  Settings,
  SquarePen,
  Signature,
  Link2,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Mail,
  MailOpen,
  Tag,
  Reply,
  ReplyAll,
  Paperclip,
  Download,
  ZoomIn,
  Sparkles,
  X,
  Plus,
  Check,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Palette,
  ContactRound,
  PanelLeft,
  ArrowUpRight,
  SlidersHorizontal,
  PenLine,
  Undo2,
  Mic,
  Bookmark,
  FolderOpen,
  ArrowLeft,
  Forward,
  TextQuote,
} from "lucide-react";
import { accounts as demos, sample, labels, colors } from "./sample";
const api = window.mail;
const emptySearchFilters = { sender: "", from: "", through: "" };
function matchesSearch(message, query, filters) {
  const sender = filters.sender.trim().toLowerCase();
  const date = new Date(message.date);
  const from = filters.from && new Date(filters.from + "T00:00:00");
  const end = filters.through && new Date(filters.through + "T00:00:00");
  if (end) end.setDate(end.getDate() + 1);
  return (
    [
      message.subject,
      message.body,
      message.name,
      message.from,
      message.to,
      message.cc,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()) &&
    (!sender ||
      (!message.isDraft &&
        [message.name, message.from].some((value) =>
          value?.toLowerCase().includes(sender),
        ))) &&
    (!from || date >= from) &&
    (!end || date < end)
  );
}
const folders = [
  ["inbox", "받은편지함", Inbox],
  ["star", "별표편지함", Star],
  ["sent", "보낸편지함", Send],
  ["draft", "임시보관함", FilePenLine],
  ["archive", "보관함", Archive],
  ["spam", "스팸함", ShieldAlert],
];
function belongs(m, folder) {
  if (folder === "spam" || m.spam) return folder === "spam" && !!m.spam;
  if (folder === "archive") return !m.inbox && !m.sent;
  return labels.includes(folder) ? m.label === folder : m[folder];
}
const clean = (s) =>
  DOMPurify.sanitize(s, {
    ALLOWED_TAGS: [
      "a",
      "p",
      "div",
      "br",
      "b",
      "i",
      "strong",
      "em",
      "u",
      "s",
      "strike",
      "span",
      "font",
      "ul",
      "li",
      "ol",
      "sub",
      "sup",
    ],
    ALLOWED_ATTR: ["style", "color", "face", "size", "align", "href"],
    ALLOWED_URI_REGEXP: /^https?:\/\//i,
  });
const time = (m) =>
  m.time ||
  new Date(m.date).toLocaleString(
    "ko-KR",
    new Date(m.date).toDateString() === new Date().toDateString()
      ? { hour: "numeric", minute: "2-digit" }
      : {
          ...(new Date(m.date).getFullYear() === new Date().getFullYear()
            ? {}
            : { year: "numeric" }),
          month: "short",
          day: "numeric",
        },
  );
const valid = (s) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(s);
const errorText = (text) =>
  String(text).replace(/^Error invoking remote method .*?Error: /, "");
function Icon({ title, children, onClick, ...rest }) {
  return (
    <button
      type="button"
      className="icon"
      aria-label={title}
      title={title}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
}
function Chip({ label }) {
  return label ? (
    <span
      className="chip"
      style={{ "--t": colors[labels.indexOf(label)] || "#708080" }}
    >
      {label}
    </span>
  ) : null;
}
function Avatar({ m }) {
  return (
    <span className={"avatar " + m?.photo?.slice(0, 6)}>
      {m.photo?.startsWith("data:") ? (
        <img src={m.photo} />
      ) : m.photo === "figma" ? (
        <i>
          {["#f24e1e", "#ff7262", "#a259ff", "#1abcfe", "#0acf83"].map((c) => (
            <b key={c} style={{ background: c }} />
          ))}
        </i>
      ) : m.photo === "toss" ? (
        <i />
      ) : m.photo === "notion" ? (
        <b>N</b>
      ) : (
        m.name?.[0]
      )}
    </span>
  );
}
function FormatBar({ target: ref, save, editLink }) {
  const cmd = (key, value) => {
    ref.current.focus();
    document.execCommand("styleWithCSS", false, true);
    document.execCommand(key, false, value);
    save();
  };
  const tools = [
    ["bold", "굵게", Bold],
    ["italic", "기울임", Italic],
    ["underline", "밑줄", Underline],
    ["strikeThrough", "취소선", Strikethrough],
    ["insertUnorderedList", "글머리 기호", List],
    ["insertOrderedList", "번호 매기기", ListOrdered],
    ["justifyLeft", "왼쪽 정렬", AlignLeft],
    ["justifyCenter", "가운데 정렬", AlignCenter],
    ["justifyRight", "오른쪽 정렬", AlignRight],
  ];
  return (
    <div className="format">
      <select
        aria-label="글꼴"
        onChange={(e) => cmd("fontName", e.target.value)}
      >
        {[
          "Apple SD Gothic Neo",
          "Arial",
          "Georgia",
          "Times New Roman",
          "Helvetica Neue",
          "Courier New",
          "AppleMyungjo",
        ].map((x, i) => (
          <option key={x} value={x}>
            {i ? x : "기본 서체"}
          </option>
        ))}
      </select>
      <select
        aria-label="글자 크기"
        defaultValue={3}
        onChange={(e) => cmd("fontSize", e.target.value)}
      >
        {[10, 13, 16, 18, 24, 32, 48].map((n, i) => (
          <option key={n} value={i + 1}>
            {n}
          </option>
        ))}
      </select>
      {tools.map(([cmdName, title, I], i) => (
        <React.Fragment key={title}>
          {[0, 4, 6].includes(i) && <em />}
          <Icon
            title={title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => cmd(cmdName)}
          >
            <I />
          </Icon>
        </React.Fragment>
      ))}
      {editLink && (
        <Icon
          title="서명 링크 삽입"
          onMouseDown={(e) => e.preventDefault()}
          onClick={editLink}
        >
          <Link2 />
        </Icon>
      )}
      <label title="글자색">
        <Palette />
        <input
          type="color"
          onChange={(e) => cmd("foreColor", e.target.value)}
        />
      </label>
    </div>
  );
}
function automaticSignature(profile, reply) {
  if (!profile?.text || !(reply ? profile.replies : profile.newMail))
    return null;
  return { text: profile.text, html: profile.html };
}
function SignatureSettings({ email, profile, onCommit }) {
  const content = useRef(),
    selection = useRef();
  const [link, setLink] = useState(null);
  const [linkError, setLinkError] = useState("");
  const [newMail, setNew] = useState(profile?.newMail ?? true);
  const [replies, setReplies] = useState(profile?.replies ?? true);
  useEffect(() => {
    content.current.innerHTML = clean(profile?.html || "");
  }, []);
  function editLink() {
    const selected = window.getSelection();
    let range = selected.rangeCount
      ? selected.getRangeAt(0).cloneRange()
      : null;
    if (!range || !content.current.contains(range.commonAncestorContainer)) {
      range = document.createRange();
      range.selectNodeContents(content.current);
      range.collapse(false);
    }
    const node = range.startContainer;
    const anchor = (
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement
    )?.closest("a");
    if (
      anchor &&
      content.current.contains(anchor) &&
      anchor.contains(range.endContainer)
    ) {
      range.selectNode(anchor);
    }
    selection.current = range;
    setLink({
      label: range.toString(),
      url: anchor?.getAttribute("href") || "",
    });
    setLinkError("");
  }
  function insertLink(e) {
    e.preventDefault();
    let url;
    try {
      url = new URL(link.url.trim());
      if (!["https:", "http:"].includes(url.protocol)) throw Error();
    } catch {
      setLinkError("https:// 또는 http://로 시작하는 주소를 입력해 주세요.");
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = url.href;
    anchor.textContent = link.label.trim() || url.href;
    content.current.focus();
    const selected = window.getSelection();
    selected.removeAllRanges();
    selected.addRange(selection.current);
    document.execCommand("insertHTML", false, anchor.outerHTML);
    setLink(null);
  }
  function submit() {
    const text = content.current.innerText.trim();
    if (!text && profile && !confirm("이 계정의 서명을 삭제할까요?")) return;
    onCommit(
      text
        ? { text, html: clean(content.current.innerHTML), newMail, replies }
        : null,
    );
  }
  return (
    <div className="signatureSettings">
      <p>{email}</p>
      <div className="signatureBox">
        <FormatBar target={content} save={() => {}} editLink={editLink} />
        <div
          className="writing"
          ref={content}
          contentEditable
          suppressContentEditableWarning
          aria-label="서명 내용"
          role="textbox"
          data-placeholder="이름, 소속, 연락처를 입력하세요"
          onPaste={(e) => {
            e.preventDefault();
            document.execCommand(
              "insertText",
              false,
              e.clipboardData.getData("text/plain"),
            );
          }}
          onDrop={(e) => e.preventDefault()}
          onClick={(e) => {
            if (e.target.closest("a")) e.preventDefault();
          }}
        />
        {link && (
          <form className="signatureLink" onSubmit={insertLink}>
            <label>
              표시할 문구
              <input
                value={link.label}
                onChange={(e) => setLink({ ...link, label: e.target.value })}
              />
            </label>
            <label>
              링크 주소
              <input
                autoFocus
                placeholder="https://example.com"
                value={link.url}
                onChange={(e) => setLink({ ...link, url: e.target.value })}
              />
            </label>
            {linkError && (
              <small className="error" role="alert">
                {linkError}
              </small>
            )}
            <div className="line">
              <button type="submit" className="primary">
                링크 적용
              </button>
              <button type="button" onClick={() => setLink(null)}>
                취소
              </button>
            </div>
          </form>
        )}
      </div>
      <div className="signatureOptions">
        <label>
          <input
            type="checkbox"
            checked={newMail}
            onChange={(e) => setNew(e.target.checked)}
          />
          새 메일에 자동 삽입
        </label>
        <label>
          <input
            type="checkbox"
            checked={replies}
            onChange={(e) => setReplies(e.target.checked)}
          />
          답장에 자동 삽입
        </label>
      </div>
      <div className="line">
        {profile && (
          <button
            onClick={() => {
              if (confirm("이 계정의 서명을 삭제할까요?")) onCommit(null);
            }}
          >
            서명 삭제
          </button>
        )}
        <span className="grow" />
        <button className="primary" onClick={submit}>
          서명 저장
        </button>
      </div>
    </div>
  );
}
function RecipientInput({ label, value = "", contacts, onChange }) {
  const input = useRef();
  const listId = React.useId();
  const [editing, setEditing] = useState(false);
  let names;
  if (!editing) {
    try {
      names = recipients(value, contacts);
    } catch {}
  }
  useEffect(() => {
    if (editing && input.current && input.current !== document.activeElement) {
      input.current.focus();
      input.current.setSelectionRange(value.length, value.length);
    }
  }, [editing]);
  return (
    <div className="recipientInput">
      {names?.length ? (
        <button
          className="recipientNames"
          type="button"
          aria-label={label + " 편집"}
          onClick={() => setEditing(true)}
        >
          {names.map(({ address, name }) => (
            <span title={address} key={address.toLowerCase()}>
              {name || address}
            </span>
          ))}
        </button>
      ) : (
        <input
          ref={input}
          aria-label={label}
          placeholder={label}
          value={value}
          list={value.includes(",") ? undefined : listId}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <datalist id={listId}>
        {contacts.map((c) => (
          <option key={c.email} value={c.email}>
            {c.name}
          </option>
        ))}
      </datalist>
    </div>
  );
}
function Editor({
  draft,
  update,
  close,
  discard,
  send,
  busy,
  canSchedule,
  attach,
  generate,
  profile,
  configureSignature,
  contacts,
  demo,
  enabled,
}) {
  const ref = useRef(),
    edited = useRef(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [fine, setFine] = useState(true),
    [dragging, setDragging] = useState(false),
    [scheduling, setScheduling] = useState(false),
    [showCopies, setShowCopies] = useState(!!(draft.cc || draft.bcc));
  const save = () => {
    edited.current = true;
    update({ html: clean(ref.current.innerHTML) });
  };
  const original = replyFiles(draft, contacts);
  const attached = [...(draft.attachments || []), ...original.files];
  const embedded = attached.filter((file) => file.cid).length;
  async function write() {
    if (loading) return;
    if (
      ref.current.innerText.trim() &&
      !confirm("현재 내용을 새 초안으로 교체할까요?")
    )
      return;
    edited.current = false;
    setLoading(true);
    setError("");
    try {
      const result = await generate();
      if (!ref.current || edited.current) return;
      ref.current.innerText = result;
      save();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    ref.current.innerHTML = clean(draft.html || "");
    if (!draft.html && draft.original && (demo || enabled)) write();
  }, []);
  return (
    <section
      className={"editor" + (dragging ? " dropping" : "")}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
      }}
      onDrop={(e) => {
        setDragging(false);
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        attach(e.dataTransfer.files);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        if (!busy && !loading) send(ref.current.innerText);
      }}
    >
      <div className="eline">
        {draft.replyAll ? (
          <ReplyAll aria-label="전체 답장" />
        ) : draft.original ? (
          <Reply />
        ) : (
          <PenLine />
        )}
        <RecipientInput
          label="받는 사람"
          value={draft.to}
          contacts={contacts}
          onChange={(to) => update({ to })}
        />
        <button
          type="button"
          className="copyToggle"
          aria-expanded={showCopies}
          onClick={() => setShowCopies(!showCopies)}
        >
          {showCopies ? "접기" : "참조 · 숨은 참조"}
        </button>
        <Icon title="임시 저장 후 닫기" onClick={close}>
          <X />
        </Icon>
      </div>
      {showCopies &&
        ["cc", "bcc"].map((field) => {
          const label = field === "cc" ? "참조" : "숨은 참조";
          return (
            <div className="eline copyLine" key={field}>
              <span>{label}</span>
              <RecipientInput
                label={label}
                value={draft[field]}
                contacts={contacts}
                onChange={(value) => update({ [field]: value })}
              />
            </div>
          );
        })}
      {!draft.original && (
        <div className="eline">
          <input
            placeholder="제목"
            value={draft.subject}
            onChange={(e) => update({ subject: e.target.value })}
          />
        </div>
      )}
      {fine && <FormatBar target={ref} save={save} />}
      <div
        className="writing"
        ref={ref}
        role="textbox"
        aria-label="메일 본문"
        contentEditable
        suppressContentEditableWarning
        onInput={save}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand(
            "insertText",
            false,
            e.clipboardData.getData("text/plain"),
          );
        }}
        onDrop={(e) => e.preventDefault()}
        data-placeholder={
          loading ? "답장 초안을 작성하고 있어요…" : "내용을 입력하세요"
        }
      />
      {draft.signature && (
        <div className="outgoingSignature">
          <div
            onClick={(e) => {
              if (e.target.closest("a")) e.preventDefault();
            }}
            dangerouslySetInnerHTML={{ __html: clean(draft.signature.html) }}
          />
          <Icon
            title="이 메일에서 서명 제거"
            onClick={() => update({ signature: null })}
          >
            <X />
          </Icon>
        </div>
      )}
      {draft.forward && (
        <details className="forwarded" open>
          <summary>전달할 원문 · {draft.forward.name}</summary>
          <div>
            <Body
              text={draft.forward.body}
              html={draft.forward.bodyHtml}
              message={draft.forward}
            />
          </div>
        </details>
      )}
      {attached.length > 0 && (
        <ul className="attachments" aria-label="첨부파일">
          {attached
            .filter((file) => !file.cid)
            .map((file) => (
              <li key={file.id}>
                <Paperclip />
                <span className="clip" title={file.name}>
                  {file.name}
                </span>
                <small>{fileSize(file.size)}</small>
                <Icon
                  title={file.name + " 첨부 삭제"}
                  onClick={() =>
                    update(
                      original.files.includes(file)
                        ? {
                            droppedFiles: [
                              ...(draft.droppedFiles || []),
                              fileKey(file),
                            ],
                          }
                        : {
                            attachments: draft.attachments.filter(
                              (x) => x !== file,
                            ),
                          },
                    )
                  }
                >
                  <X />
                </Icon>
              </li>
            ))}
          {embedded > 0 && (
            <li className="embeddedCount">본문 이미지 {embedded}개 포함</li>
          )}
        </ul>
      )}
      {error && <small className="error">{error}</small>}
      <div className="sendbar">
        <button
          className="primary"
          disabled={busy || loading}
          title="보내기 (⌘↩)"
          onClick={() => send(ref.current.innerText)}
        >
          <Send />
          {busy ? "전송 중" : "보내기"}
        </button>
        {canSchedule && (
          <Icon
            title="보내기 예약"
            aria-expanded={scheduling}
            onClick={() => setScheduling(!scheduling)}
          >
            <Clock />
          </Icon>
        )}
        <Icon title="파일 첨부" onClick={() => attach()}>
          <Paperclip />
        </Icon>
        {draft.original && (
          <button
            type="button"
            className={
              "quoteAction" + (draft.includeOriginal ? " pressed" : "")
            }
            aria-pressed={!!draft.includeOriginal}
            title="받은 메일 본문을 답장 아래에 넣습니다"
            onClick={() => update({ includeOriginal: !draft.includeOriginal })}
          >
            <TextQuote />
            원문 포함
          </button>
        )}
        {original.available > 0 && (
          <button
            type="button"
            className={"quoteAction" + (original.carried ? " pressed" : "")}
            aria-pressed={original.carried}
            title="받은 메일의 첨부파일을 함께 보냅니다. 원래 메일을 받지 않은 사람이 있으면 자동으로 켜집니다."
            onClick={() =>
              update({ carryFiles: !original.carried, droppedFiles: undefined })
            }
          >
            <Paperclip />
            원본 첨부 {original.available}
          </button>
        )}
        <button
          className="aa"
          aria-label="서식 도구"
          title="서식 도구"
          onClick={() => setFine(!fine)}
        >
          Aa
        </button>
        <button
          className="signatureAction"
          title={draft.signature ? "서명 편집" : "서명 삽입"}
          onClick={() => {
            if (draft.signature || !profile) configureSignature();
            else
              update({ signature: { text: profile.text, html: profile.html } });
          }}
        >
          <Signature />
          서명
        </button>
        {draft.original && (
          <button className="magic" disabled={loading} onClick={write}>
            <Sparkles />
            {loading
              ? "작성 중"
              : demo
                ? "예시 초안"
                : enabled
                  ? "다시 작성"
                  : "GPT 연결"}
          </button>
        )}
        <span className="grow" />
        <Icon title="초안 버리기" onClick={discard}>
          <Trash2 />
        </Icon>
      </div>
      {scheduling && (
        <SchedulePicker
          busy={busy || loading}
          onPick={(time) => send(ref.current.innerText, time)}
        />
      )}
    </section>
  );
}
function ImapForm({ busy, connect, fail, count }) {
  return (
    <form
      className="imapForm"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const email = form.elements.namedItem("address").value.trim();
        const password = form.elements.namedItem("appPass");
        const value = password.value.replace(/\s/g, "");
        password.value = "";
        if (!/^[A-Za-z0-9]{16}$/.test(value))
          return fail(
            Error("Google에서 발급받은 16자리 앱 비밀번호를 입력하세요."),
          );
        connect(null, { email, password: value });
      }}
    >
      <p>
        Google 계정에서{" "}
        <button
          type="button"
          onClick={() => api.googleGuide("twoStep").catch(fail)}
        >
          2단계 인증
        </button>
        을 켠 뒤{" "}
        <button
          type="button"
          onClick={() => api.googleGuide("passwords").catch(fail)}
        >
          앱 비밀번호 발급
        </button>
        에서 앱 이름을 Mello로 지정하세요.
      </p>
      <label>
        Gmail 주소
        <input
          name="address"
          type="email"
          autoComplete="off"
          placeholder="name@gmail.com"
          required
          disabled={busy}
        />
      </label>
      <label>
        앱 비밀번호
        <input
          name="appPass"
          type="password"
          autoComplete="off"
          placeholder="Google에서 발급한 16자리"
          maxLength={32}
          required
          disabled={busy}
        />
      </label>
      <button type="submit" className="primary" disabled={busy}>
        {busy
          ? "연결 확인 중…"
          : count === 2
            ? "앱 비밀번호 갱신"
            : count
              ? "Gmail 계정 추가"
              : "Gmail 연결"}
      </button>
      <small>
        일반 로그인 비밀번호를 입력하지 마세요. 앱 비밀번호는 이 Mac에 암호화해
        저장하며 Gmail 수신과 발송에만 사용합니다.
      </small>
    </form>
  );
}
function ModelSettings({ prefs, change, enabled }) {
  const [request, refresh] = useState(0);
  const [catalog, setCatalog] = useState({ status: "loading", models: [] });
  useEffect(() => {
    if (!enabled || !api?.modelCatalog) return;
    let active = true;
    setCatalog({ status: "loading", models: [] });
    api.modelCatalog().then(
      (result) => {
        if (active)
          setCatalog({
            status: result.signedIn ? "ready" : "signedOut",
            models: result.models,
          });
      },
      () => {
        if (active) setCatalog({ status: "error", models: [] });
      },
    );
    return () => {
      active = false;
    };
  }, [enabled, request]);

  if (!api) return null;
  if (!enabled)
    return <p>ChatGPT에 로그인하면 모델과 추론 강도를 선택할 수 있습니다.</p>;

  const { status, models } = catalog;
  const defaultModel = models.find((model) => model.isDefault);
  const findModel = (id) =>
    id ? models.find((model) => model.id === id) : defaultModel;
  const ready = status === "ready";
  function changeModel(field, effort, id) {
    const updates = { [field]: id, [effort]: "" };
    if (field === "aiModel") {
      if (!prefs.replyModel) updates.replyEffort = "";
      if (!prefs.labelsModel) updates.labelsEffort = "";
    }
    change(updates);
  }
  const tasks = [
    ["aiModel", "aiEffort", "AI 모델", "기본 추론 강도"],
    ["replyModel", "replyEffort", "답장 작성 모델", "답장 작성 추론 강도"],
    [
      "labelsModel",
      "labelsEffort",
      "받은편지 정리 모델",
      "받은편지 정리 추론 강도",
    ],
  ];
  return (
    <section className="modelSettings" aria-label="AI 모델 설정">
      <div className="modelCatalogHeader">
        <small role="status">
          {status === "loading" && "Codex에서 모델 목록을 불러오는 중…"}
          {status === "signedOut" && "ChatGPT에 다시 로그인해 주세요."}
          {status === "error" && "모델 목록을 가져오지 못했습니다."}
          {ready &&
            (models.length
              ? `Codex 모델 ${models.length}개`
              : "표시할 모델이 없습니다.")}
        </small>
        <button
          type="button"
          className="replaceClient"
          disabled={status === "loading"}
          onClick={() => refresh((n) => n + 1)}
        >
          모델 목록 새로고침
        </button>
      </div>
      {tasks.map(([field, effort, label, effortLabel]) => {
        const base = field === "aiModel";
        const value = prefs[field] || "";
        const effectiveModel = findModel(value || prefs.aiModel);
        const efforts = effectiveModel?.efforts || [];
        const currentEffort = prefs[effort] || "";
        const inheritedEffort = !base && !value && prefs.aiEffort;
        const defaultEffort = effectiveModel?.defaultEffort;
        return (
          <div className="modelTask" key={field}>
            <label className="setting modelSetting">
              <b>{label}</b>
              <select
                aria-label={label}
                value={value}
                disabled={!ready}
                onChange={(e) => changeModel(field, effort, e.target.value)}
              >
                <option value="">
                  {base ? "자동 · Codex 기본값" : "기본 AI 모델 사용"}
                </option>
                {value && !models.some((model) => model.id === value) && (
                  <option value={value} disabled>
                    {ready ? "목록에 없음 · " : ""}
                    {value}
                  </option>
                )}
                {models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="setting modelSetting">
              <span>{effortLabel}</span>
              <select
                aria-label={effortLabel}
                value={currentEffort}
                disabled={!ready || (!efforts.length && !currentEffort)}
                onChange={(e) => change({ [effort]: e.target.value })}
              >
                <option value="">
                  {inheritedEffort
                    ? `기본 설정 사용 · ${inheritedEffort}`
                    : defaultEffort
                      ? `모델 기본값 · ${defaultEffort}`
                      : "모델 기본값"}
                </option>
                {currentEffort && !efforts.includes(currentEffort) && (
                  <option value={currentEffort} disabled>
                    {ready ? "목록에 없음 · " : ""}
                    {currentEffort}
                  </option>
                )}
                {efforts.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
        );
      })}
    </section>
  );
}
function App({ initial }) {
  const [imapAccounts, setImapAccounts] = useState(initial.imapAccounts || []);
  const [method, setMethod] = useState(
    initial.googleReady && !initial.imapAccounts?.length ? "oauth" : "imap",
  );

  const [registration, setRegistration] = useState(initial.googleRegistration);
  const [ready, setReady] = useState(initial.googleReady),
    [authorizing, setAuthorizing] = useState(false);
  const [addresses, setAddresses] = useState(initial.accounts),
    demo = !addresses.length,
    accounts = demo ? demos : addresses;
  const [prefs, setPrefs] = useState(initial.prefs),
    key = demo ? "demo" : "live",
    data = prefs[key] || {},
    signatures = data.signatures || {},
    primary = accounts.includes(data.primary) ? data.primary : accounts[0],
    drafts = data.drafts || {},
    contacts = data.contacts || [],
    enabled = !!prefs.ai;
  const [signatureEdit, editSignature] = useState(null);
  function showSignature(email, fromDraft = false) {
    editSignature({ email, fromDraft });
    setPanel("signature");
  }
  const [messages, setMessages] = useState(
      demo ? sample : initial.cached || [],
    ),
    [folder, setFolder] = useState("inbox"),
    [account, setAccount] = useState(""),
    [query, setQuery] = useState(""),
    [searchFilters, setSearchFilters] = useState(emptySearchFilters),
    [showSearchFilters, setShowSearchFilters] = useState(false),
    [selecting, setSelecting] = useState(false),
    [checked, setChecked] = useState(new Set()),
    [trashing, setTrashing] = useState(false),
    [filter, setFilter] = useState("전체"),
    [id, setId] = useState(demo ? "demo0" : ""),
    [panel, setPanel] = useState(api && demo ? "settings" : ""),
    [menu, setMenu] = useState(""),
    [editing, edit] = useState(""),
    [busy, setBusy] = useState(false),
    [sending, setSending] = useState(false),
    [toast, show] = useState(null),
    [results, setFound] = useState(null),
    [searching, setSearching] = useState(false),
    [collapsed, collapse] = useState(false),
    [status, setStatus] = useState(""),
    [login, setLogin] = useState(false),
    [checkState, setCheckState] = useState(null),
    [pictures, setPictures] = useState(null),
    [noticeResult, setNoticeResult] = useState(""),
    [outbox, setOutbox] = useState(initial.outbox || []);
  const search = useRef(),
    timer = useRef(),
    lock = useRef(false),
    queued = useRef(null),
    version = useRef(0),
    pref = useRef(prefs),
    activeRefresh = useRef(null),
    classifying = useRef(null),
    // Messages moved to Trash since the app opened.
    gone = useRef(new Set()),
    lastCheck = useRef(0),
    // Newest inbox date per account. Later unread mail counts as an arrival.
    newest = useRef(new Map()),
    lookup = useRef(0),
    reading = useRef(null),
    commands = useRef({});
  function notify(t, undo, undoLabel) {
    show({
      text: errorText(t),
      undo,
      undoLabel,
    });
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => show(null),
      undoLabel ? 15000 : undo ? 8000 : 5500,
    );
  }
  // Messages can be open from the synced folders or from a Gmail-wide search.
  function changeMessages(fn) {
    setMessages(fn);
    setFound((prev) => prev && { ...prev, rows: fn(prev.rows) });
  }
  const fail = (e) => notify(e.message);
  function change(p) {
    pref.current = { ...pref.current, ...p };
    setPrefs(pref.current);
    if (api) api.save(pref.current).catch(fail);
    else
      try {
        localStorage.mello = JSON.stringify(pref.current);
      } catch {}
  }
  function save(p) {
    change({ [key]: { ...pref.current[key], ...p } });
  }
  function setDraft(k, d) {
    const ds = { ...pref.current[key]?.drafts };
    if (d) ds[k] = d;
    else delete ds[k];
    save({ drafts: ds });
  }
  const dir = Object.values(drafts)
    .filter((d) => accounts.includes(d.account))
    .map((d) => ({
      ...d,
      name: d.to || "수신인 미지정",
      body: d.html?.replace(/<[^>]+>/g, " ") || "",
      subject:
        (d.replyAll ? "전체 답장 · " : "") + (d.subject || "(제목 없음)"),
      files: [],
      isDraft: true,
    }));
  // Mail waiting for its send time, shown like a folder.
  const waitingMail = (demo ? [] : outbox).map((item) => ({
    ...item,
    ...item.draft,
    id: "outbox/" + item.id,
    item,
    name: item.draft.to || "수신인 미지정",
    subject: item.draft.subject || "(제목 없음)",
    body: item.error
      ? "보내지 못함 · " + item.error
      : item.sending
        ? "전송 중"
        : sendTime(item.due) + (item.scheduled ? " 예약" : " 전송"),
    date: item.due,
    files: [],
    isDraft: true,
    isQueued: true,
  }));
  const localFolder = ["draft", "outbox"].includes(folder);
  // Results only apply to the exact search and view that produced them.
  const lookupKey = JSON.stringify([query, searchFilters, folder, account]);
  const found = results?.key === lookupKey ? results : null;
  const pool = (found?.rows || messages).filter(
    (m) => !account || m.account === account,
  );
  const box =
    folder === "draft"
      ? dir.filter((d) => !account || d.account === account)
      : folder === "outbox"
        ? waitingMail.filter((d) => !account || d.account === account)
        : found
          ? pool
          : pool.filter((m) => belongs(m, folder));
  const matched = found
    ? box
    : box.filter((m) => matchesSearch(m, query, searchFilters));
  const unreadOnly = filter === "안 읽음";
  const visible = matched.filter(
    (m) => filter === "전체" || (unreadOnly ? m.unread : listedFiles(m).length),
  );
  // Keep the opened message in the reader's navigation after it leaves the list.
  const readerRows = unreadOnly
    ? matched.filter((m) => m.unread || m.id === id)
    : visible;
  const selectable = visible.filter((x) => !x.isDraft);
  const selected = selectable.filter((x) => checked.has(x.id));
  const allChecked =
    selectable.length > 0 && selected.length === selectable.length;
  const hasSearchFilters = Object.values(searchFilters).some(Boolean);
  const canSearchGmail =
    !demo &&
    !!api.search &&
    !localFolder &&
    (!!query.trim() || hasSearchFilters);
  useEffect(() => {
    lookup.current++;
    setFound(null);
    setSearching(false);
  }, [lookupKey]);
  async function searchGmail() {
    if (!canSearchGmail || searching) return;
    const request = ++lookup.current;
    const day = (value, add) => {
      if (!value) return;
      const date = new Date(value + "T00:00:00");
      date.setDate(date.getDate() + add);
      return date.getTime();
    };
    const terms = {
      text: query,
      sender: searchFilters.sender,
      ...(folder === "spam" && { spam: true }),
      from: day(searchFilters.from, 0),
      through: day(searchFilters.through, 1),
    };
    setSearching(true);
    const replies = await Promise.allSettled(
      addresses
        .filter((a) => !account || a === account)
        .map((a) => api.search(a, terms)),
    );
    if (request !== lookup.current) return;
    setSearching(false);
    const failure = replies.find((r) => r.status === "rejected");
    if (failure) fail(failure.reason);
    if (replies.every((r) => r.status === "rejected")) return;
    setId("");
    edit("");
    setFound({
      key: lookupKey,
      limited: replies.some((r) => r.value?.length >= 40),
      rows: replies
        .flatMap((r) => r.value || [])
        .sort((a, b) => b.date - a.date),
    });
  }

  useEffect(() => {
    setChecked(new Set());
  }, [query, searchFilters, filter, folder, account]);

  function toggleChecked(id) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const m =
      readerRows.find((x) => x.id === id) || (!unreadOnly ? visible[0] : null),
    draft = drafts[editing],
    title =
      folder === "outbox"
        ? "보낼 편지함"
        : folders.find((x) => x[0] === folder)?.[1] || folder;
  const anchor =
    m &&
    !m.isDraft &&
    (!draft ||
      (m.thread &&
        m.thread === draft.original?.thread &&
        m.account === draft.account))
      ? m
      : draft?.original || m;
  const [revision, bump] = useState(0);
  const [removed, setRemoved] = useState(new Set());
  async function trash(rows) {
    if (trashing || !rows.length) return;
    if (!confirm(rows.length + "통을 휴지통으로 옮길까요?")) return;
    setTrashing(true);
    const groups = Map.groupBy(rows, (x) => x.account);
    let succeeded = 0;
    let failed = 0;
    let firstError;
    await Promise.all(
      [...groups.values()].map(async (group) => {
        for (const row of group) {
          try {
            if (!demo) await api.trash(row.account, row.mid);
            succeeded++;
            activeRefresh.current?.moved.add(row.id);
            gone.current.add(row.id);
            setRemoved((prev) => new Set([...prev, row.id]));
            changeMessages((prev) => prev.filter((x) => x.id !== row.id));
            setChecked((prev) => {
              const next = new Set(prev);
              next.delete(row.id);
              return next;
            });
          } catch (e) {
            failed++;
            firstError ||= e.message;
          }
        }
      }),
    );
    if (succeeded) bump((n) => n + 1);
    setTrashing(false);
    notify(
      failed
        ? `${succeeded}통 이동, ${failed}통 실패. ${firstError}`
        : `${succeeded}통을 휴지통으로 옮겼습니다.`,
    );
  }
  const people = [
    ...contacts,
    ...messages
      .filter(
        (x) =>
          !x.sent && !x.spam && valid(x.from) && !data.hidden?.includes(x.from),
      )
      .map((x) => ({ email: x.from, name: x.name, group: "최근 발신자" })),
  ].filter((x, i, a) => a.findIndex((y) => y.email === x.email) === i);
  const [readingOlder, setReadingOlder] = useState(false);
  async function older() {
    const v = version.current;
    setReadingOlder(true);
    try {
      const rows = await api.older(
        account,
        box.map((x) => x.id),
        folder,
      );
      if (v !== version.current) return;
      if (!rows.length) notify("이 편지함의 메일을 모두 불러왔습니다.");
      preview(rows);
    } catch (e) {
      fail(e);
    } finally {
      setReadingOlder(false);
    }
  }
  function preview(rows) {
    if (!rows.length) return;
    setMessages((prev) => {
      const known = new Set(prev.map((x) => x.id));
      const extra = rows.filter((x) => !known.has(x.id));
      return extra.length
        ? [...prev, ...extra].sort((a, b) => b.date - a.date)
        : prev;
    });
  }
  // Stored mail appears first. Gmail then adds only what is new.
  async function showLocal(which) {
    const v = version.current;
    const rows = await api.local?.(which).catch(() => []);
    if (rows && v === version.current) preview(rows);
  }
  function noteCheck(list, results) {
    const broken = results.findIndex((r) => r.status === "rejected");
    if (broken < 0) lastCheck.current = Date.now();
    setCheckState((prev) => ({
      at: broken < 0 ? Date.now() : prev?.at,
      error:
        broken < 0
          ? null
          : (list.length > 1 ? list[broken] + " · " : "") +
            errorText(results[broken].reason?.message),
    }));
  }
  async function testNotice() {
    if (!api?.testNotice)
      return notify("알림은 Mac 앱에서 확인할 수 있습니다.");
    setNoticeResult("알림을 보내는 중…");
    const result = await api.testNotice().catch(() => "failed");
    setNoticeResult(
      {
        shown:
          "알림을 보냈습니다. 화면에 보이지 않으면 시스템 설정 → 알림 → Mello에서 허용해 주세요.",
        waiting:
          "macOS의 응답을 기다리고 있습니다. 알림 허용 창이 뜨면 허용한 뒤 다시 시험해 주세요.",
        script:
          "macOS가 Mello 이름의 알림을 막아 스크립트 편집기 이름으로 보냈습니다. 보이지 않으면 시스템 설정 → 알림 → 스크립트 편집기에서 허용해 주세요.",
      }[result] ||
        "알림을 보내지 못했습니다. 새 메일은 Dock 아이콘의 숫자로 확인할 수 있습니다.",
    );
  }
  async function classify(rows, v, quiet) {
    if (classifying.current?.v === v) {
      classifying.current.next = rows;
      return;
    }
    const job = (classifying.current = { v, next: rows });
    const tried = new Set();
    const active = () =>
      pref.current.auto && pref.current.ai && v === version.current;
    try {
      while (job.next && active()) {
        const pending = job.next.filter((x) => !x.label && !tried.has(x.id));
        job.next = null;
        while (pending.length && active()) {
          const chunk = pending
            .splice(0, 12)
            .filter((x) => !gone.current.has(x.id));
          if (!chunk.length) continue;
          const tags = await api.ai("labels", {
            labels,
            messages: chunk.map((x) => [x.subject, x.body.slice(0, 600)]),
          });
          if (
            !Array.isArray(tags) ||
            tags.length !== chunk.length ||
            tags.some((t) => !labels.includes(t))
          )
            throw Error("분류 결과를 확인할 수 없습니다.");
          for (const [i, x] of chunk.entries()) {
            if (!active()) break;
            tried.add(x.id);
            if (gone.current.has(x.id)) continue;
            await modify(x, { label: tags[i] }, [], [], tags[i]);
          }
        }
      }
    } catch (e) {
      if (!quiet && v === version.current) fail(e);
    } finally {
      if (classifying.current === job) classifying.current = null;
    }
  }
  async function refresh(which = folder, list = addresses, quiet = false) {
    if (!list.length) {
      notify("예시 메일을 보고 있습니다. 설정에서 Gmail을 연결하세요.");
      return;
    }
    if (lock.current) {
      if (which !== "inbox") queued.current = { which, quiet };
      else if (activeRefresh.current?.which !== "inbox")
        queued.current ||= { which, quiet };
      return;
    }
    lock.current = true;
    setBusy(true);
    let v = version.current;
    const request = { which, moved: new Set(), changes: new Map() };
    const { moved, changes } = request;
    activeRefresh.current = request;
    try {
      const results = await Promise.allSettled(
        list.map(async (a) => {
          const rows = await api.sync(a, which);
          if (v === version.current && which === "inbox" && list.length > 1)
            preview(rows);
          return rows;
        }),
      );
      if (v !== version.current) return;
      const fetched = results
        .flatMap((r) => r.value || [])
        .filter((row) => !moved.has(row.id))
        .map((row) => ({ ...row, ...changes.get(row.id) }));
      const boundaries = results.map((r) =>
        r.value?.length >= 40
          ? Math.min(...r.value.map((x) => x.date))
          : -Infinity,
      );
      // Gmail returned the newest mail only, so older rows are still valid.
      const retained = (p) => p.date <= boundaries[list.indexOf(p.account)];
      if (fetched.length) {
        setRemoved((prev) => {
          if (!fetched.some((row) => prev.has(row.id))) return prev;
          const next = new Set(prev);
          for (const row of fetched) next.delete(row.id);
          return next;
        });
      }
      const err = results.find((r) => r.status === "rejected");
      if (err && !quiet) fail(err.reason);
      const target =
        ["sent", "star", "archive", "spam"].includes(which) ||
        labels.includes(which)
          ? which
          : "inbox";
      if (target === "inbox") {
        let arrived = 0;
        for (const [i, a] of list.entries()) {
          if (results[i].status !== "fulfilled") continue;
          const rows = fetched.filter((x) => x.account === a);
          const last = newest.current.get(a);
          if (last !== undefined)
            arrived += rows.filter((x) => x.unread && x.date > last).length;
          newest.current.set(
            a,
            Math.max(last ?? 0, ...rows.map((x) => x.date)),
          );
        }
        if (arrived) api.arrived?.(arrived).catch(() => {});
      }
      setMessages((prev) =>
        [
          ...fetched,
          ...prev.filter(
            (p) =>
              !fetched.some((x) => x.id === p.id) &&
              !(
                results[list.indexOf(p.account)]?.status === "fulfilled" &&
                !retained(p) &&
                belongs(p, target) &&
                (["archive", "spam", "inbox", "sent"].includes(target) ||
                  (!p.inbox && !p.sent))
              ),
          ),
        ].sort((a, b) => b.date - a.date),
      );
      if (target === "inbox") {
        noteCheck(list, results);
        // Classification can take minutes and must not hold back later checks.
        classify(fetched, v, quiet);
      }
    } catch (e) {
      if (!quiet) fail(e);
    } finally {
      if (activeRefresh.current === request) activeRefresh.current = null;
      if (v === version.current) {
        lock.current = false;
        setBusy(false);
        if (queued.current) {
          const next = queued.current;
          queued.current = null;
          refresh(next.which, list, next.quiet);
        }
      }
    }
  }
  useEffect(() => {
    if (!demo) {
      const off = api.onPreview?.((rows) =>
        preview(rows.filter((x) => addresses.includes(x.account))),
      );
      showLocal("inbox");
      refresh();
      // Waking, focusing and the timer can all ask within a moment.
      const check = () => {
        if (Date.now() - lastCheck.current > 30000)
          refresh("inbox", addresses, true);
      };
      const stop = api.onCheck?.(check);
      window.addEventListener("online", check);
      return () => {
        off?.();
        stop?.();
        window.removeEventListener("online", check);
      };
    }
  }, [addresses]);
  function navigate(f, a = account) {
    setFolder(f);
    setAccount(a);
    setId("");
    setQuery("");
    setSearchFilters(emptySearchFilters);
    setSelecting(false);
    setFilter("전체");
    edit("");
    setMenu("");
    if (!demo && !["draft", "outbox"].includes(f)) {
      showLocal(f);
      refresh(f);
    }
  }
  async function modify(x, patch, add = [], remove = [], label) {
    const v = version.current;
    try {
      if (!demo) await api.modify(x.account, x.mid, add, remove, label);
      if (v !== version.current) return;
      // A sync already in flight may return this message as it was before.
      const changes = activeRefresh.current?.changes;
      changes?.set(x.id, { ...changes.get(x.id), ...patch });
      changeMessages((prev) =>
        prev.map((y) => (y.id === x.id ? { ...y, ...patch } : y)),
      );
      return true;
    } catch (e) {
      fail(e);
      if (label) throw e;
      return false;
    }
  }
  function select(x) {
    setId(x.id);
    edit(x.isDraft && !x.isQueued ? x.id : "");
    if (x.unread && !x.isDraft) modify(x, { unread: false }, [], ["UNREAD"]);
  }
  // One request at a time per account, as bulk Trash does.
  async function each(rows, act) {
    const done = [];
    await Promise.all(
      [...Map.groupBy(rows, (x) => x.account).values()].map(async (group) => {
        for (const row of group) if (await act(row)) done.push(row);
      }),
    );
    return done;
  }
  const moveInbox = (rows, inbox) =>
    each(rows, (x) =>
      modify(x, { inbox }, inbox ? ["INBOX"] : [], inbox ? [] : ["INBOX"]),
    );
  const moveSpam = (rows, spam) =>
    each(rows, (x) =>
      modify(
        x,
        { spam, inbox: !spam },
        [spam ? "SPAM" : "INBOX"],
        [spam ? "INBOX" : "SPAM"],
      ),
    );
  async function notSpam(rows) {
    const done = await moveSpam(rows, false);
    setChecked(new Set());
    if (done.length)
      notify(
        `스팸이 아닌 메일 ${done.length}통을 받은편지함으로 옮겼습니다.`,
        () => moveSpam(done, true),
      );
  }
  async function archive(rows) {
    if (rows[0].spam) return notSpam(rows.filter((x) => x.spam));
    const inbox = !rows[0].inbox;
    const moved = rows.filter((x) => !!x.inbox !== inbox);
    const done = await moveInbox(moved, inbox);
    setChecked(new Set());
    if (done.length)
      notify(
        `${done.length}통을 ${inbox ? "받은편지함으로 옮겼습니다." : "보관했습니다."}`,
        () => moveInbox(done, !inbox),
      );
  }
  async function markRead(rows) {
    const unread = !rows.some((x) => x.unread);
    await each(
      rows.filter((x) => !!x.unread !== unread),
      (x) =>
        modify(
          x,
          { unread },
          unread ? ["UNREAD"] : [],
          unread ? [] : ["UNREAD"],
        ),
    );
    setChecked(new Set());
  }
  function star(x) {
    modify(
      x,
      { star: !x.star },
      x.star ? [] : ["STARRED"],
      x.star ? ["STARRED"] : [],
    );
  }
  function compose(original, to = "", all = false) {
    const k = original
      ? original.id + (all ? "/reply-all" : "")
      : "new" + Date.now();
    const group = all ? replyAllAddresses(original, accounts) : null;
    const sender = original?.account || primary;
    if (!drafts[k])
      setDraft(k, {
        id: k,
        account: sender,
        signature: automaticSignature(signatures[sender], !!original),
        to: group
          ? addressHeader(group.to)
          : original?.replyTo || original?.from || to,
        cc: group ? addressHeader(group.cc) : "",
        replyAll: all,
        date: Date.now(),
        subject: original
          ? "Re: " + original.subject.replace(/^Re:\s*/i, "")
          : "",
        html: "",
        includeOriginal: !!original,
        original,
      });
    if (original) loadOriginal(k, original);
    edit(k);
    setPanel("");
  }
  // A card opened from the local cache can be older than the message in Gmail.
  const originals = useRef(new Map());
  function loadOriginal(k, m) {
    const apply = (latest) => {
      const current = pref.current[key]?.drafts?.[k];
      if (latest && current) setDraft(k, withFreshOriginal(current, latest));
    };
    if (m.loaded) return apply(m);
    if (demo || !m.thread || !api.thread) return;
    const request = api
      .thread(m.account, m.thread)
      .then((rows) => apply(rows.find((x) => x.id === m.id)))
      .catch(() => {})
      .finally(() => originals.current.delete(k));
    originals.current.set(k, request);
  }
  function forward(m) {
    const k = "new" + Date.now();
    setDraft(k, {
      id: k,
      account: m.account,
      signature: automaticSignature(signatures[m.account], true),
      to: "",
      cc: "",
      date: Date.now(),
      html: "",
      ...forwardDraft(m),
    });
    loadOriginal(k, m);
    edit(k);
    setPanel("");
  }
  async function attach(dropped) {
    if (!api?.attach) return notify("파일 첨부는 Mac 앱에서 가능합니다.");
    try {
      const files = dropped
        ? await api.attachDropped(dropped)
        : await api.attach();
      const current = pref.current[key]?.drafts?.[editing];
      if (files.length && current)
        setDraft(editing, {
          ...current,
          attachments: [...(current.attachments || []), ...files],
        });
    } catch (e) {
      fail(e);
    }
  }
  // Leaving a composer without writing anything leaves no draft behind.
  useEffect(
    () => () => {
      const left = pref.current[key]?.drafts?.[editing];
      if (left && isBlank(left)) setDraft(editing, null);
    },
    [editing],
  );
  async function generate() {
    const x = draft.original;
    if (demo)
      return (
        (draft.signature ? x.reply?.replace(/\n재희 드림$/, "") : x.reply) ||
        x.name +
          "님, 안녕하세요.\n\n" +
          x.subject +
          " 관련 메일 잘 받았습니다. 내용을 확인한 후 다시 연락드리겠습니다.\n\n감사합니다."
      );
    if (!enabled) {
      setPanel("settings");
      throw Error("ChatGPT를 연결한 후 다시 작성해 주세요.");
    }
    return api.ai("reply", {
      name: x.name,
      subject: x.subject,
      body: x.body.slice(0, 8000),
      omitSignature: !!draft.signature,
    });
  }
  const sendDelay = prefs.sendDelay ?? 3;
  async function unsend(item) {
    try {
      const saved = await api.unqueue(item);
      const taken = pref.current[key]?.drafts?.[saved.id];
      const k = taken ? "new" + Date.now() : saved.id;
      setDraft(k, { ...saved, id: k });
      show(null);
      edit(k);
    } catch (e) {
      fail(e);
    }
  }
  const outboxDone = useRef();
  outboxDone.current = ({ error, result }) => {
    if (error) return notify("메일을 보내지 못했습니다. " + error);
    notify(
      result?.rejectedCount
        ? `메일을 보냈지만 주소 ${result.rejectedCount}개가 거부됐습니다. 보낸편지함에서 확인해 주세요.`
        : "메일을 보냈습니다.",
    );
    bump((x) => x + 1);
    if (folder === "sent") refresh("sent");
  };
  useEffect(
    () =>
      api?.onOutbox?.(({ items, done }) => {
        setOutbox(items);
        if (done) outboxDone.current(done);
      }),
    [],
  );
  async function send(text, at) {
    if (sending) return;
    if (at !== undefined && !(at > Date.now()))
      return notify("지금 이후의 시각을 선택해 주세요.");
    const later = !demo && !!api.queue && (at !== undefined || sendDelay > 0);
    if (originals.current.has(editing)) {
      setSending(true);
      await originals.current.get(editing);
      setSending(false);
    }
    const draft = pref.current[key]?.drafts?.[editing];
    if (!draft) return;
    const attachments = [
      ...(draft.attachments || []),
      ...replyFiles(draft, people).files,
    ];
    if (!text.trim() && !draft.forward && !attachments.some((x) => !x.cid))
      return notify("메일 본문을 입력해 주세요.");
    let destinations;
    try {
      destinations = recipientFields(draft, people);
    } catch (e) {
      return fail(e);
    }
    const { to, cc, bcc } = destinations;
    const files = attachments.filter((x) => !x.cid);
    const summary = [
      "받는 사람 " + to.map((x) => x.address).join(", "),
      cc.length && "참조 " + cc.map((x) => x.address).join(", "),
      bcc.length && "숨은 참조 " + bcc.map((x) => x.address).join(", "),
      files.length && "첨부 " + files.map((x) => x.name).join(", "),
      later &&
        (at === undefined
          ? `${sendDelay}분 뒤 전송 · 그 전에 취소할 수 있습니다`
          : sendTime(at) + " 전송 예약"),
      !draft.subject?.trim() && "\n제목이 비어 있습니다.",
      !files.length &&
        !draft.forward &&
        mentionsAttachment(text) &&
        "\n본문에서 첨부를 언급했지만 첨부파일이 없습니다.",
    ]
      .filter(Boolean)
      .join("\n");
    if (!demo && !confirm(draft.account + "에서 전송할까요?\n\n" + summary))
      return;
    let html = clean(draft.html);
    if (draft.signature?.text) {
      text = text.trimEnd() + "\n\n" + draft.signature.text;
      html +=
        '<div style="margin-top:16px;white-space:pre-wrap">' +
        clean(draft.signature.html) +
        "</div>";
    }
    const quoted = quotedOriginal(draft);
    text += quoted.text;
    html += quoted.html;
    // A message with only an attachment still needs a body to be accepted.
    if (!text.trim()) {
      text = files.map((x) => x.name).join("\n");
      html = "";
    }
    setSending(true);
    try {
      let delivered;
      const mail = {
        ...destinations,
        subject: draft.subject,
        html: html || undefined,
        text,
        attachments,
        thread: draft.original?.thread,
        ref: draft.original?.ref,
      };
      if (later) {
        const { id } = await api.queue(draft.account, mail, {
          ...(at === undefined ? { delay: sendDelay * 60000 } : { at }),
          draft,
        });
        setDraft(editing, null);
        edit("");
        notify(
          at === undefined
            ? `${sendDelay}분 뒤에 보냅니다.`
            : sendTime(at) + "에 보냅니다.",
          () => unsend(id),
          "보내기 취소",
        );
        return;
      }
      if (!demo) delivered = await api.send(draft.account, mail);
      else
        setMessages((p) => [
          {
            ...draft,
            id: "sent" + Date.now(),
            thread: draft.original?.thread,
            from: draft.account,
            name: to.map((x) => x.name || x.address).join(", "),
            body: text,
            date: Date.now(),
            files,
            bodyHtml: quoted.html ? html : undefined,
            sent: true,
          },
          ...p,
        ]);
      setDraft(editing, null);
      bump((x) => x + 1);
      edit("");
      notify(
        demo
          ? "예시 전송 완료 · 실제 메일은 발송되지 않았습니다."
          : delivered?.rejectedCount
            ? `메일을 보냈지만 주소 ${delivered.rejectedCount}개가 거부됐습니다. 보낸편지함에서 확인해 주세요.`
            : "메일을 보냈습니다.",
      );
    } catch (e) {
      fail(e);
    } finally {
      setSending(false);
    }
  }
  useEffect(() => {
    const keys = (e) => {
      if ((e.metaKey || e.ctrlKey) && ["k", "f"].includes(e.key)) {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") {
        if (panel) dismiss();
        else if (menu) setMenu("");
        else if (editing) edit("");
        else if (found) setFound(null);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const index = readerRows.indexOf(m);
  // Read when a command runs. The thread updates its active card after rendering.
  const target = () =>
    m && !m.isDraft && !draft ? reading.current || m : null;
  const mailTo = useRef();
  mailTo.current = (address) => compose(null, address);
  commands.current = {
    compose: () => compose(),
    refresh: () => refresh(),
    settings: () => setPanel("settings"),
    search: () => search.current?.focus(),
    reply: () => {
      const x = target();
      if (x && !x.sent) compose(x);
      else notify("받은 메일을 선택한 뒤 답장하세요.");
    },
    replyAll: () => {
      const x = target();
      if (x && !x.sent) compose(x, "", true);
      else notify("받은 메일을 선택한 뒤 답장하세요.");
    },
    forward: () => target() && forward(target()),
    archive: () => m && !m.isDraft && archive([m]),
    unread: () => m && !m.isDraft && markRead([m]),
    star: () => m && !m.isDraft && star(m),
    trash: () => m && !m.isDraft && trash([m]),
    previous: () => index > 0 && select(readerRows[index - 1]),
    next: () => index < readerRows.length - 1 && select(readerRows[index + 1]),
  };
  useEffect(
    () =>
      api?.onCommand?.((name) => {
        // An open dialog keeps the keyboard until it is dismissed.
        if (!document.querySelector(".modal, dialog[open]"))
          commands.current[name]?.();
      }),
    [],
  );
  const inboxUnread = messages.filter((x) => x.inbox && x.unread).length;
  useEffect(() => {
    api?.badge?.(demo ? 0 : inboxUnread).catch(() => {});
  }, [demo, inboxUnread]);
  const readingPrefs = useMemo(
    () => ({
      images: prefs.remoteImages !== false,
      mailTo: (address) => mailTo.current(address),
      view: (items, start) => setPictures({ items, start }),
    }),
    [prefs.remoteImages],
  );
  const waiting = authorizing && method === "oauth";
  function dismiss() {
    if (waiting) api.cancelGoogle().catch(fail);
    setPanel("");
  }
  async function configure(manual) {
    try {
      const result = await api.configureGoogle(manual);
      setReady(result.googleReady);
      setRegistration(result.googleRegistration);
    } catch (e) {
      fail(e);
    }
  }
  async function switchAccount(email, credentials, reauthEmail) {
    if (!api) return notify("Gmail 연결은 Mac 앱에서 가능합니다.");
    if (
      email &&
      !confirm(
        "이 Mac에서 계정 연결을 해제할까요? 이 계정의 서명, 임시 초안, 보내기 전인 예약 메일도 삭제됩니다. 직접 저장한 연락처는 남습니다.",
      )
    )
      return;
    if (authorizing) return;
    setAuthorizing(true);
    try {
      const result = email
        ? await api.forget(email)
        : await api.connect(credentials, reauthEmail);
      if (result.cancelled) {
        notify("Google 로그인을 취소했습니다. 다시 시도할 수 있습니다.");
        return;
      }
      setImapAccounts(result.imapAccounts || []);
      if (
        result.accounts.join() === addresses.join() &&
        !result.accounts.length
      )
        return;
      version.current++;
      queued.current = null;
      lock.current = false;
      setBusy(false);
      setAddresses(result.accounts);
      setMessages(result.accounts.length ? [] : sample);
      setAccount("");
      setFolder("inbox");
      setFilter("전체");
      setQuery("");
      setSearchFilters(emptySearchFilters);
      setSelecting(false);
      setChecked(new Set());
      edit("");
      setId("");
      setPanel("");
      if (email && result.prefs) {
        pref.current = result.prefs;
        setPrefs(result.prefs);
      }
    } catch (e) {
      fail(e);
    } finally {
      setAuthorizing(false);
    }
  }
  const unread = messages.filter(
    (x) => x.inbox && x.unread && (!account || x.account === account),
  ).length;
  const editor = draft && (
    <Editor
      key={editing}
      {...{
        draft,
        contacts: people,
        profile: signatures[draft.account],
        configureSignature: () => showSignature(draft.account, true),
        generate,
        send,
        attach,
        demo,
        enabled,
        busy: sending,
        canSchedule: !demo && !!api.queue,
      }}
      update={(p) =>
        setDraft(editing, { ...pref.current[key].drafts[editing], ...p })
      }
      close={() => edit("")}
      discard={() => {
        if (
          (!hasText(draft.html) && !draft.attachments?.length) ||
          confirm("초안을 버릴까요?")
        ) {
          setDraft(editing, null);
          edit("");
        }
      }}
    />
  );
  return (
    <Reading.Provider value={readingPrefs}>
      <main
        className={(collapsed ? "collapsed " : "") + (api ? "mac" : "web")}
        onClick={() => menu && setMenu("")}
      >
        <aside>
          <div className="brand">
            <svg width="33" height="32" viewBox="0 0 36 34">
              <path
                fill="#126756"
                d="M1 6Q1 2 6 4L18 13L30 4Q35 2 35 6V26Q35 30 31 30H26V16L18 23L10 16V30H5Q1 30 1 26Z"
              />
              <path fill="#70bf9e" d="M1 6Q1 2 6 4L18 13L12 18Z" />
            </svg>
            Mello
          </div>
          <button className="primary compose" onClick={() => compose()}>
            <SquarePen />
            메일 쓰기
          </button>
          <nav>
            {folders.map(([k, t, I]) => (
              <button
                key={k}
                className={folder === k ? "active" : ""}
                onClick={() => navigate(k, k === "inbox" ? "" : account)}
              >
                <I />
                {t}
                <span className="grow" />
                {k === "inbox"
                  ? unread || ""
                  : k === "draft"
                    ? dir.length || ""
                    : ""}
              </button>
            ))}
            {(waitingMail.length > 0 || folder === "outbox") && (
              <button
                className={folder === "outbox" ? "active" : ""}
                onClick={() => navigate("outbox")}
              >
                <Clock />
                보낼 편지함
                <span className="grow" />
                {waitingMail.length || ""}
              </button>
            )}
            <button onClick={() => setPanel("contacts")}>
              <UsersRound />
              주소록
            </button>
          </nav>
          <h4>라벨</h4>
          <nav>
            {labels.map((l, i) => (
              <button
                key={l}
                onClick={() => navigate(l)}
                className={folder === l ? "active" : ""}
              >
                <b className="dot" style={{ background: colors[i] }} />
                {l}
              </button>
            ))}
          </nav>
          <div className="grow" />
          <h4>
            계정{" "}
            <Icon title="계정 추가" onClick={() => setPanel("settings")}>
              <Plus />
            </Icon>
          </h4>
          <nav className="accounts">
            {accounts.map((a, i) => (
              <button
                key={a}
                title={a}
                className={account === a ? "active" : ""}
                onClick={() => navigate("inbox", account === a ? "" : a)}
              >
                <span className={"acc a" + i}>{a[0].toUpperCase()}</span>
                <span className="clip">
                  {a.split("@")[0]}
                  <small>@{a.split("@")[1]}</small>
                </span>
                {a === primary && <span className="mainBadge">메인</span>}
              </button>
            ))}
          </nav>
          <button className="settings" onClick={() => setPanel("settings")}>
            <Settings />
            설정
            <span className="grow" />
            {demo && <small>체험 모드</small>}
          </button>
        </aside>
        <section className="list">
          <header>
            <Icon title="사이드바" onClick={() => collapse(!collapsed)}>
              <PanelLeft />
            </Icon>
            <div className="search">
              <Search />
              <input
                ref={search}
                placeholder="메일 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing)
                    searchGmail();
                }}
              />
              {query ? (
                <Icon title="검색 지우기" onClick={() => setQuery("")}>
                  <X />
                </Icon>
              ) : (
                <kbd>⌘ K</kbd>
              )}
            </div>
            <Icon
              title="검색 필터"
              aria-expanded={showSearchFilters}
              className={hasSearchFilters ? "icon searchFiltered" : "icon"}
              onClick={() => setShowSearchFilters(!showSearchFilters)}
            >
              <SlidersHorizontal />
            </Icon>
          </header>
          {showSearchFilters && (
            <section className="searchFilters" aria-label="메일 검색 필터">
              {!localFolder && (
                <label>
                  보낸 사람
                  <input
                    type="search"
                    placeholder="이름 또는 이메일 주소"
                    value={searchFilters.sender}
                    onChange={(e) =>
                      setSearchFilters({
                        ...searchFilters,
                        sender: e.target.value,
                      })
                    }
                  />
                </label>
              )}
              <div className="searchDates">
                <label>
                  시작일
                  <input
                    type="date"
                    value={searchFilters.from}
                    max={searchFilters.through || undefined}
                    onChange={(e) =>
                      setSearchFilters({
                        ...searchFilters,
                        from: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  종료일
                  <input
                    type="date"
                    value={searchFilters.through}
                    min={searchFilters.from || undefined}
                    onChange={(e) =>
                      setSearchFilters({
                        ...searchFilters,
                        through: e.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="line">
                <small>불러온 메일에 바로 적용됩니다.</small>
                <button
                  type="button"
                  disabled={!hasSearchFilters}
                  onClick={() => setSearchFilters(emptySearchFilters)}
                >
                  초기화
                </button>
              </div>
            </section>
          )}
          <div className="heading">
            <h1>
              {found
                ? "Gmail 검색 결과"
                : folder === "inbox" && !account
                  ? "통합 받은편지함"
                  : title}
            </h1>
            <span className="counter">{visible.length}</span>
            <span className="grow" />
            {!localFolder && (
              <button
                className="selectMail"
                disabled={trashing}
                onClick={() => {
                  setSelecting(!selecting);
                  setChecked(new Set());
                }}
              >
                {selecting ? "선택 종료" : "선택"}
              </button>
            )}
            <Icon title="새로고침" onClick={() => refresh()}>
              <RefreshCw className={busy ? "spin" : ""} />
            </Icon>
          </div>
          {!demo && folder === "inbox" && !found && checkState && (
            <p
              className={"checkNote" + (checkState.error ? " failed" : "")}
              role={checkState.error ? "status" : undefined}
            >
              {checkState.error
                ? `새 메일을 확인하지 못했습니다. ${checkState.error}`
                : `마지막 확인 ${new Date(checkState.at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`}
            </p>
          )}
          <div className="tabs">
            {["전체", "안 읽음", "첨부파일"].map((x) => (
              <button
                className={filter === x ? "on" : ""}
                key={x}
                onClick={() => {
                  if (x === "안 읽음" && !unreadOnly) setId("");
                  setFilter(x);
                  edit("");
                }}
              >
                {x}
              </button>
            ))}
          </div>
          {selecting && !localFolder && (
            <div className="mailSelection">
              <label>
                <input
                  type="checkbox"
                  checked={allChecked}
                  disabled={!selectable.length || trashing}
                  onChange={(e) =>
                    setChecked(
                      new Set(
                        e.target.checked ? selectable.map((x) => x.id) : [],
                      ),
                    )
                  }
                />{" "}
                목록 전체
              </label>
              <span aria-live="polite">{selected.length}통 선택</span>
              <Icon
                title="선택한 메일 읽음 상태 전환"
                disabled={!selected.length || trashing}
                onClick={() => markRead(selected)}
              >
                <MailOpen />
              </Icon>
              <Icon
                title={
                  selected[0]?.spam
                    ? "선택한 메일 스팸 아님"
                    : selected[0]?.inbox === false
                      ? "선택한 메일 받은편지함으로"
                      : "선택한 메일 보관"
                }
                disabled={!selected.length || trashing}
                onClick={() => archive(selected)}
              >
                {selected[0]?.spam ? (
                  <ShieldCheck />
                ) : selected[0]?.inbox === false ? (
                  <Inbox />
                ) : (
                  <Archive />
                )}
              </Icon>
              <Icon
                title="선택한 메일 휴지통으로 이동"
                disabled={!selected.length || trashing}
                onClick={() => trash(selected)}
              >
                <Trash2 />
              </Icon>
            </div>
          )}
          <div className="scroll">
            {visible.map((x) => (
              <div
                key={x.id}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
                  if (step) {
                    e.preventDefault();
                    const next =
                      step > 0
                        ? e.currentTarget.nextElementSibling
                        : e.currentTarget.previousElementSibling;
                    const row = visible[visible.indexOf(x) + step];
                    if (!row) return;
                    next.focus();
                    if (!selecting) select(row);
                    return;
                  }
                  if (["Backspace", "Delete"].includes(e.key) && !x.isDraft)
                    return trash([x]);
                  if (e.key !== "Enter") return;
                  if (!selecting || x.isDraft) select(x);
                  else if (!trashing) toggleChecked(x.id);
                }}
                onClick={() => {
                  if (!selecting || x.isDraft) select(x);
                  else if (!trashing) toggleChecked(x.id);
                }}
                className={
                  "row " +
                  (m === x ? "selected " : "") +
                  (x.unread ? "unread" : "")
                }
              >
                {selecting && !x.isDraft && (
                  <input
                    className="mailCheckbox"
                    type="checkbox"
                    aria-label={x.subject + " 선택"}
                    checked={checked.has(x.id)}
                    disabled={trashing}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleChecked(x.id)}
                  />
                )}
                <Avatar m={x} />
                <div className="desc">
                  <div className="line">
                    <strong className="clip">{x.name}</strong>
                    <time>{time(x)}</time>
                  </div>
                  <div className="clip subj">{x.subject}</div>
                  <div className="clip snippet">{bodyPreview(x.body)}</div>
                  <div className="line meta">
                    <Chip label={x.label} />
                    {listedFiles(x).length > 0 && <Paperclip />}
                    <span className="grow" />
                    {!x.isDraft && (
                      <Icon
                        title={x.star ? "별표 해제" : "별표 표시"}
                        onClick={(e) => {
                          e.stopPropagation();
                          star(x);
                        }}
                      >
                        <Star className={x.star ? "gold" : ""} />
                      </Icon>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {canSearchGmail && !found && (
              <button
                className="olderMail"
                disabled={searching}
                onClick={searchGmail}
              >
                {searching ? "Gmail에서 찾는 중…" : "Gmail 전체에서 검색 · ↩"}
              </button>
            )}
            {found?.limited && (
              <p className="searchNote">
                계정마다 최근 40통까지 표시합니다. 검색어를 좁혀 보세요.
              </p>
            )}
            {!demo &&
              api.older &&
              !canSearchGmail &&
              !found &&
              !localFolder && (
                <button
                  className="olderMail"
                  disabled={readingOlder}
                  onClick={older}
                >
                  {readingOlder ? "불러오는 중…" : "이전 메일 더 보기"}
                </button>
              )}
            {!visible.length && (
              <p className="empty">
                {found
                  ? "Gmail에서 일치하는 메일을 찾지 못했습니다."
                  : canSearchGmail
                    ? "불러온 메일 중에는 없습니다. Gmail 전체에서 찾아보세요."
                    : busy
                      ? "동기화 중…"
                      : "표시할 메일이 없습니다."}
              </p>
            )}
          </div>
        </section>
        <article>
          <header>
            {m && !m.isDraft && (
              <>
                <Icon
                  title="휴지통으로 이동"
                  disabled={trashing}
                  onClick={() => trash([m])}
                >
                  <Trash2 />
                </Icon>
                <Icon
                  title={
                    m.spam ? "스팸 아님" : m.inbox ? "보관" : "받은편지함으로"
                  }
                  onClick={() => archive([m])}
                >
                  {m.spam ? <ShieldCheck /> : m.inbox ? <Archive /> : <Inbox />}
                </Icon>
                <Icon
                  title={m.unread ? "읽음으로 표시" : "안 읽음으로 표시"}
                  onClick={() =>
                    modify(
                      m,
                      { unread: !m.unread },
                      m.unread ? [] : ["UNREAD"],
                      m.unread ? ["UNREAD"] : [],
                    )
                  }
                >
                  {m.unread ? <MailOpen /> : <Mail />}
                </Icon>
                {!m.spam && (
                  <div className="relative">
                    <Icon
                      title="라벨 변경"
                      onClick={() => setMenu(menu ? "" : "labels")}
                    >
                      <Tag />
                    </Icon>
                    {menu && (
                      <div className="popover">
                        {labels.map((l) => (
                          <button
                            key={l}
                            onClick={() =>
                              modify(m, { label: l }, [], [], l).catch(() => {})
                            }
                          >
                            <Chip label={l} />
                            {m.label === l && <Check />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <Icon title="별표" onClick={() => star(m)}>
                  <Star className={m.star ? "gold" : ""} />
                </Icon>
              </>
            )}
            <span className="grow" />
            {m && !m.isDraft && (
              <select
                className="readingSize"
                aria-label="본문 글자 크기"
                title="본문 글자 크기"
                value={prefs.readingSize || "medium"}
                onChange={(e) => change({ readingSize: e.target.value })}
              >
                <option value="small">작게</option>
                <option value="medium">기본</option>
                <option value="large">크게</option>
              </select>
            )}
            {index >= 0 && (
              <>
                <small>
                  {index + 1} / {readerRows.length}
                </small>
                <Icon
                  title="이전 메일"
                  disabled={index <= 0}
                  onClick={() => select(readerRows[index - 1])}
                >
                  <ChevronLeft />
                </Icon>
                <Icon
                  title="다음 메일"
                  disabled={index === readerRows.length - 1}
                  onClick={() => select(readerRows[index + 1])}
                >
                  <ChevronRight />
                </Icon>
              </>
            )}
          </header>
          <div
            className="reader"
            data-reading-size={prefs.readingSize || "medium"}
            key={m?.id}
          >
            {draft && !draft.original ? (
              <>
                <h2>{draft.forward ? "메일 전달" : "새 메일"}</h2>
                <label className="from">
                  보내는 계정{" "}
                  <select
                    value={draft.account}
                    onChange={(e) =>
                      setDraft(editing, {
                        ...draft,
                        account: e.target.value,
                        signature: automaticSignature(
                          signatures[e.target.value],
                          false,
                        ),
                      })
                    }
                  >
                    {accounts.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
                {editor}
              </>
            ) : m?.isQueued && !draft ? (
              <QueuedMail
                m={m}
                cancel={() => unsend(m.item.id)}
                sendNow={() => api.sendNow(m.item.id).catch(fail)}
              />
            ) : m?.isDraft && !draft ? (
              <button className="primary" onClick={() => edit(m.id)}>
                초안 이어 쓰기
              </button>
            ) : m || draft ? (
              <Thread
                key={anchor.id}
                target={draft?.original?.id}
                revision={revision}
                removed={removed}
                notSpam={notSpam}
                history={messages}
                Message={Message}
                Icon={Icon}
                Chip={Chip}
                {...{
                  m: anchor,
                  demo,
                  enabled,
                  notify,
                  editor,
                  people,
                  accounts,
                  compose,
                  forward,
                  reading,
                  setPanel,
                }}
              />
            ) : (
              <div className="empty">
                <Inbox />
                <p>메일을 선택하세요</p>
              </div>
            )}
          </div>
        </article>
        {panel && (
          <div
            className="shade"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) dismiss();
            }}
          >
            <section className="modal">
              <div className="line">
                <h2>
                  {panel === "signature"
                    ? "서명 편집"
                    : panel === "contacts"
                      ? "주소록"
                      : panel === "pdf"
                        ? "Spring_Campaign.pdf"
                        : api && demo
                          ? "Mello 시작하기"
                          : "설정"}
                </h2>
                <Icon title="닫기" onClick={dismiss}>
                  <X />
                </Icon>
              </div>
              {panel === "signature" ? (
                <SignatureSettings
                  key={signatureEdit.email}
                  email={signatureEdit.email}
                  profile={signatures[signatureEdit.email]}
                  onCommit={(profile) => {
                    const { email, fromDraft } = signatureEdit;
                    const next = { ...signatures };
                    if (profile) next[email] = profile;
                    else delete next[email];
                    const patch = { signatures: next };
                    if (fromDraft && draft?.account === email) {
                      patch.drafts = {
                        ...drafts,
                        [editing]: {
                          ...draft,
                          signature: profile
                            ? { html: profile.html, text: profile.text }
                            : null,
                        },
                      };
                    }
                    save(patch);
                    setPanel(fromDraft ? "" : "settings");
                  }}
                />
              ) : panel === "contacts" ? (
                <Contacts
                  {...{
                    people,
                    contacts,
                    save,
                    compose,
                    data,
                    notify,
                    enabled,
                    demo,
                  }}
                />
              ) : panel === "pdf" ? (
                <div className="poster">
                  Spring
                  <br />
                  Campaign<small>STUDIO ON　/　CONCEPT 01</small>
                </div>
              ) : (
                <>
                  {(!demo || !api) && (
                    <section className="identity">
                      {!demo && (
                        <>
                          <h3>메일 읽기</h3>
                          <label className="setting">
                            <b>외부 이미지 자동 표시</b>
                            <input
                              type="checkbox"
                              checked={prefs.remoteImages !== false}
                              onChange={(e) =>
                                change({ remoteImages: e.target.checked })
                              }
                            />
                          </label>
                          <p>
                            이미지를 불러오면 보낸 쪽 서버가 열람 시각과 IP
                            주소를 알 수 있습니다. 1픽셀 추적 이미지는 불러오지
                            않고 쿠키도 보내지 않습니다.
                          </p>
                          <h3>보내기</h3>
                          <label className="setting">
                            <b>보내기 취소 시간</b>
                            <select
                              value={sendDelay}
                              onChange={(e) =>
                                change({ sendDelay: Number(e.target.value) })
                              }
                            >
                              <option value="0">사용 안 함 · 바로 전송</option>
                              <option value="1">1분</option>
                              <option value="3">3분</option>
                              <option value="5">5분</option>
                              <option value="10">10분</option>
                            </select>
                          </label>
                          <p>
                            보내기를 누르면 이 시간만큼 기다렸다가 전송합니다.
                            그 전에는 보낼 편지함에서 취소하거나 바로 보낼 수
                            있습니다. 바꾼 시간은 다음 메일부터 적용됩니다.
                          </p>
                          <p>
                            예약 메일은 이 Mac에서 전송합니다. 예약 시각에
                            Mello가 종료됐거나 Mac이 잠자고 있으면 다시 켰을 때
                            보냅니다. 창만 닫은 상태에서는 제때 보냅니다.
                          </p>
                          {waitingMail.length > 0 && (
                            <button
                              className="quoteAction"
                              onClick={() => {
                                setPanel("");
                                navigate("outbox");
                              }}
                            >
                              <Clock />
                              보낼 편지함 보기 · {waitingMail.length}통
                            </button>
                          )}
                          <h3>시작 및 백그라운드</h3>
                          <label className="setting">
                            <b>창이 열려 있을 때 새 메일 알림</b>
                            <input
                              type="checkbox"
                              checked={prefs.notify !== false}
                              onChange={(e) =>
                                change({ notify: e.target.checked })
                              }
                            />
                          </label>
                          <p>
                            다른 앱을 쓰는 동안 새 메일이 오면 알립니다.
                            3분마다, 그리고 Mello로 돌아오거나 Mac이 깨어날 때
                            확인합니다.
                          </p>
                          <button
                            type="button"
                            className="quoteAction"
                            disabled={demo && !api?.testNotice}
                            onClick={testNotice}
                          >
                            알림 시험하기
                          </button>
                          {noticeResult && <p role="status">{noticeResult}</p>}
                          <label className="setting">
                            <b>창을 닫은 뒤 새 메일 확인</b>
                            <select
                              value={prefs.background ?? 5}
                              onChange={(e) =>
                                change({ background: Number(e.target.value) })
                              }
                            >
                              <option value="5">5분마다</option>
                              <option value="15">15분마다</option>
                              <option value="30">30분마다</option>
                              <option value="0">끄기</option>
                            </select>
                          </label>
                          <p>
                            새 메일이 오면 Dock에 점을 표시하고 조용히 알립니다.
                            본문을 받거나 AI 분류를 실행하지 않습니다. ⌘Q로
                            완전히 종료합니다.
                          </p>
                          <label className="setting">
                            <b>불러온 메일을 이 Mac에 저장</b>
                            <input
                              type="checkbox"
                              checked={prefs.cache !== false}
                              onChange={(e) =>
                                change({ cache: e.target.checked })
                              }
                            />
                          </label>
                          <p>
                            한 번 불러온 모든 편지함의 메일을 암호화해 저장하고
                            먼저 보여줍니다. 계정마다 최근 2,000통까지 보관하며,
                            설정을 끄면 로컬 사본만 지웁니다. Gmail 원본과 작성
                            중인 초안은 유지됩니다.
                          </p>
                        </>
                      )}
                      <h3>메인 계정 및 서명</h3>
                      <p>
                        새 메일은 메인 계정으로 작성하고, 답장은 받은 계정으로
                        보냅니다.
                      </p>
                      {accounts.map((a) => (
                        <div key={a} className="identityRow">
                          <label>
                            <input
                              type="radio"
                              name="primary"
                              checked={primary === a}
                              value={a}
                              onChange={() => save({ primary: a })}
                            />
                            <span className="clip">{a}</span>
                          </label>
                          <button
                            disabled={authorizing}
                            onClick={() => showSignature(a)}
                          >
                            <Signature />
                            {signatures[a] ? "서명 편집" : "서명 추가"}
                          </button>
                        </div>
                      ))}
                    </section>
                  )}
                  <h3>Gmail 계정</h3>
                  {api ? (
                    <div className="methods">
                      <button
                        disabled={authorizing}
                        className={method === "imap" ? "active" : ""}
                        onClick={() => setMethod("imap")}
                      >
                        앱 비밀번호 · IMAP
                      </button>
                      <button
                        disabled={authorizing}
                        className={method === "oauth" ? "active" : ""}
                        onClick={() => setMethod("oauth")}
                      >
                        Google OAuth
                      </button>
                    </div>
                  ) : (
                    <p>브라우저 체험판에서는 예시 메일만 표시합니다.</p>
                  )}
                  {addresses.map((a) => (
                    <div key={a} className="setting">
                      <span>
                        {a}{" "}
                        <small>
                          {imapAccounts.includes(a) ? "IMAP" : "OAuth"}
                        </small>
                      </span>
                      {!imapAccounts.includes(a) && (
                        <button
                          disabled={authorizing}
                          onClick={() => {
                            setMethod("oauth");
                            switchAccount(null, null, a);
                          }}
                        >
                          재인증
                        </button>
                      )}
                      <button
                        disabled={authorizing}
                        onClick={() => switchAccount(a)}
                      >
                        연결 해제
                      </button>
                    </div>
                  ))}
                  {api && method === "imap" && (
                    <ImapForm
                      busy={authorizing}
                      connect={switchAccount}
                      fail={fail}
                      count={addresses.length}
                    />
                  )}
                  {api && method === "oauth" && (
                    <>
                      <p>
                        {!ready
                          ? "Google Cloud 데스크톱 앱 등록 파일을 한 번 선택하세요."
                          : authorizing
                            ? "브라우저에서 Google 로그인을 마쳐 주세요. 창을 닫았다면 다시 열거나 대기를 취소하세요."
                            : addresses.length === 2
                              ? "계정별 재인증 버튼을 누르면 연결할 때 사용한 등록 정보로 로그인합니다."
                              : addresses.length
                                ? "두 번째 계정도 같은 Google 프로젝트를 사용하면 바로 추가하세요. 별도 프로젝트라면 아래에서 등록 정보를 먼저 선택하세요. 기존 계정은 유지됩니다."
                                : "Google에서 계정을 선택하고 접근 권한을 허용하세요."}
                      </p>
                      {waiting && (
                        <div className="oauthActions">
                          <button
                            className="primary"
                            onClick={() => api.reopenGoogle().catch(fail)}
                          >
                            로그인 창 다시 열기
                          </button>
                          <button
                            onClick={() => api.cancelGoogle().catch(fail)}
                          >
                            로그인 취소
                          </button>
                        </div>
                      )}
                      {ready && !authorizing && addresses.length < 2 && (
                        <button
                          className="googleSign"
                          disabled={authorizing}
                          onClick={() => switchAccount()}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.84 14.11a6.65 6.65 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"
                            />
                          </svg>
                          {addresses.length
                            ? "Google 계정 추가"
                            : "Google 계정으로 계속하기"}
                        </button>
                      )}
                      {!authorizing && addresses.length < 2 && (
                        <section className="registration">
                          {registration && (
                            <small>
                              다음 로그인에 사용할 클라이언트 ID 끝자리 ·{" "}
                              {registration}
                            </small>
                          )}
                          {!ready && (
                            <ol>
                              <li>
                                Google Cloud에서{" "}
                                <button
                                  onClick={() =>
                                    api.googleGuide("api").catch(fail)
                                  }
                                >
                                  Gmail API
                                </button>
                                를 사용 설정하세요.
                              </li>
                              <li>
                                <button
                                  onClick={() =>
                                    api.googleGuide("audience").catch(fail)
                                  }
                                >
                                  테스트 사용자
                                </button>
                                에 두 계정을 추가하세요.
                              </li>
                              <li>
                                <button
                                  onClick={() =>
                                    api.googleGuide("clients").catch(fail)
                                  }
                                >
                                  OAuth 클라이언트
                                </button>
                                를 데스크톱 앱으로 만들고 JSON을 다운로드하세요.
                              </li>
                            </ol>
                          )}
                          <button
                            className={ready ? "replaceClient" : "primary"}
                            disabled={authorizing}
                            onClick={() => configure()}
                          >
                            {ready
                              ? "다른 OAuth JSON 선택"
                              : "Google 등록 파일 선택 (.json)"}
                          </button>
                          <details className="manualOAuth">
                            <summary>
                              JSON 없이 클라이언트 ID와 보안 비밀번호 입력
                            </summary>
                            <form
                              autoComplete="off"
                              onSubmit={(e) => {
                                e.preventDefault();
                                const form = e.currentTarget;
                                const client_id = form.elements
                                  .namedItem("clientId")
                                  .value.trim();
                                const client_secret = form.elements
                                  .namedItem("clientSecret")
                                  .value.trim();
                                form.elements.namedItem("clientSecret").value =
                                  "";
                                configure({ client_id, client_secret });
                              }}
                            >
                              <p>
                                Google Cloud에서 발급한 데스크톱 앱용 OAuth 정보
                                두 가지가 필요합니다. API 키나 학교 계정
                                비밀번호는 사용할 수 없습니다.
                              </p>
                              <label>
                                클라이언트 ID
                                <input
                                  name="clientId"
                                  required
                                  autoComplete="off"
                                  placeholder="…apps.googleusercontent.com"
                                />
                              </label>
                              <label>
                                클라이언트 보안 비밀번호
                                <input
                                  name="clientSecret"
                                  required
                                  type="password"
                                  autoComplete="off"
                                  placeholder="Client secret"
                                />
                              </label>
                              <button type="submit" className="primary">
                                등록 정보 저장
                              </button>
                            </form>
                          </details>
                          <small>
                            등록 정보는 이 Mac에 암호화하여 저장합니다.
                          </small>
                        </section>
                      )}
                    </>
                  )}
                  {api?.chooseDownloadFolder && (
                    <section className="downloadSettings">
                      <h3>첨부파일</h3>
                      <p
                        className="clip"
                        title={prefs.downloadFolder || initial.downloadsPath}
                      >
                        {prefs.downloadFolder ||
                          initial.downloadsPath ||
                          "다운로드"}
                      </p>
                      <div className="line">
                        <button
                          type="button"
                          className="primary"
                          onClick={async () => {
                            try {
                              const folder = await api.chooseDownloadFolder();
                              if (folder) change({ downloadFolder: folder });
                            } catch (e) {
                              fail(e);
                            }
                          }}
                        >
                          저장 폴더 선택
                        </button>
                        {prefs.downloadFolder && (
                          <button
                            type="button"
                            onClick={() => change({ downloadFolder: null })}
                          >
                            기본값 복원
                          </button>
                        )}
                      </div>
                      <p>첨부파일을 다운로드할 때 이 폴더를 먼저 엽니다.</p>
                    </section>
                  )}
                  <h3>ChatGPT 구독</h3>
                  <ModelSettings
                    prefs={prefs}
                    change={change}
                    enabled={enabled && !login}
                  />
                  <p>
                    받은편지 정리 설정은 자동 라벨 분류에 적용됩니다. 주소록은
                    기본 모델과 추론 강도를 사용합니다.
                  </p>
                  <p>
                    앱에 포함된 Codex로 ChatGPT에 로그인합니다. 연결하면 답장
                    창을 열 때 발신자 이름, 제목과 본문 일부를 OpenAI에 보내
                    초안을 만듭니다. 주소록 요청도 OpenAI에서 처리하며 구독 사용
                    한도가 적용됩니다.
                  </p>
                  <button
                    className="primary"
                    disabled={login}
                    onClick={async () => {
                      if (!api) return notify("Mac 앱에서 연결해 주세요.");
                      setLogin(true);
                      try {
                        if (enabled) {
                          await api.logout();
                          change({ ai: false, auto: false });
                        } else {
                          try {
                            await api.status();
                          } catch {
                            await api.login();
                          }
                          change({ ai: true });
                        }
                        setStatus("");
                      } catch (e) {
                        setStatus(e.message);
                      } finally {
                        setLogin(false);
                      }
                    }}
                  >
                    {login
                      ? "브라우저 로그인 대기 중…"
                      : enabled
                        ? "ChatGPT 로그아웃"
                        : "ChatGPT로 로그인"}
                  </button>
                  {status && <p className="error">{status}</p>}
                  <label className="setting">
                    <b>Gmail 자동 라벨 분류</b>
                    <input
                      type="checkbox"
                      disabled={!enabled || demo}
                      checked={!!prefs.auto}
                      onChange={(e) => {
                        change({ auto: e.target.checked });
                        if (e.target.checked) refresh("inbox");
                      }}
                    />
                  </label>
                  <p>
                    켜면 계정별 최근 수신 메일 40개 중 미분류 메일의 제목과 본문
                    앞 600자를 OpenAI에 보내고 Gmail에 Mello 라벨을 추가합니다.
                    앱을 열어 두면 3분마다 확인합니다.
                  </p>
                  {demo && (
                    <div className="demoHint">
                      <p>
                        계정 연결 전에는 예시 메일만 표시하며 실제 메일은
                        발송하지 않습니다.
                      </p>
                      {api && (
                        <button onClick={dismiss}>예시 메일 둘러보기</button>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}
        {toast && (
          <div className="toast" role="status" onClick={() => show(null)}>
            {toast.text}
            {toast.undo && (
              <button onClick={toast.undo}>
                {toast.undoLabel || "실행 취소"}
              </button>
            )}
          </div>
        )}
      </main>
      {pictures && (
        <ImageViewer {...pictures} close={() => setPictures(null)} />
      )}
    </Reading.Provider>
  );
}
function QueuedMail({ m, cancel, sendNow }) {
  const { item } = m;
  const files = (item.draft.attachments || []).filter((x) => !x.cid);
  return (
    <div className="queuedMail">
      <h2>{m.subject}</h2>
      <p role="status" className={item.error ? "error" : ""}>
        {item.error || m.body}
      </p>
      <p>
        <b>보내는 계정</b> {item.account}
        <br />
        <b>받는 사람</b> {[m.to, m.cc, m.bcc].filter(Boolean).join(", ")}
        {files.length > 0 && (
          <>
            <br />
            <b>첨부</b> {files.map((x) => x.name).join(", ")}
          </>
        )}
      </p>
      <div
        className="queuedBody"
        dangerouslySetInnerHTML={{ __html: clean(item.draft.html || "") }}
      />
      <div className="line">
        <button className="primary" disabled={item.sending} onClick={cancel}>
          보내기 취소하고 편집
        </button>
        <button
          className="quoteAction"
          disabled={item.sending}
          onClick={sendNow}
        >
          <Send />
          {item.error ? "다시 보내기" : "지금 보내기"}
        </button>
      </div>
    </div>
  );
}
function RecipientLine({ label, value }) {
  const entries = headerAddresses(value);
  return (
    <span>
      <b>{label}</b>{" "}
      {entries.length
        ? entries.map(({ name, address }, i) => (
            <React.Fragment key={i}>
              {i > 0 ? ", " : ""}
              <strong>{name || address}</strong>
              {name && address && name !== address && <small> {address}</small>}
            </React.Fragment>
          ))
        : value}
    </span>
  );
}

function Message({
  m,
  card,
  demo,
  enabled,
  notify,
  editor,
  accounts,
  compose,
  forward,
  setPanel,
  notSpam,
}) {
  const files = listedFiles(m);
  const { view } = useContext(Reading);
  const viewable = files.filter((f) =>
    /\.(?:png|jpe?g|gif|webp|bmp)$/i.test(f.name),
  );
  const group = m.sent ? null : replyAllAddresses(m, accounts);
  const canReplyAll =
    group &&
    group.to.length > 0 &&
    (group.to.length > 1 || group.cc.length > 0);
  const [detail, show] = useState(false),
    end = useRef();
  useEffect(() => {
    if (editor)
      end.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [!!editor]);
  return (
    <>
      {!card && (
        <div className="subject">
          <h2>{m.subject}</h2>
          <Chip label={m.label} />
        </div>
      )}
      <div className="sender">
        <Avatar m={m} />
        <div className="grow">
          <div className="who">
            <strong>{m.name}</strong>
            <small>{m.from}</small>
          </div>
          {(m.to || m.cc) && (
            <button
              className={"recipient" + (detail ? " expanded" : "")}
              type="button"
              aria-expanded={detail}
              onClick={() => show(!detail)}
            >
              <span className="recipientLines">
                {m.to && <RecipientLine label="받는 사람" value={m.to} />}
                {m.cc && <RecipientLine label="참조" value={m.cc} />}
              </span>
              <ChevronDown />
            </button>
          )}
        </div>
        <time>{time(m)}</time>
        <div className="senderActions">
          {!m.sent && (
            <Icon title="답장 쓰기" onClick={() => compose(m)}>
              <Reply />
            </Icon>
          )}
          {canReplyAll && (
            <Icon title="전체 답장" onClick={() => compose(m, "", true)}>
              <ReplyAll />
            </Icon>
          )}
          <Icon title="전달" onClick={() => forward(m)}>
            <Forward />
          </Icon>
        </div>
      </div>
      {m.spam && (
        <div className="spamNote">
          <ShieldAlert />
          <span>
            스팸으로 분류된 메일입니다. 링크와 첨부파일을 열 때 주의하세요.
          </span>
          <button type="button" onClick={() => notSpam([m])}>
            스팸 아님
          </button>
        </div>
      )}
      <Body
        key={m.spam ? "spam" : "mail"}
        text={m.body}
        html={m.bodyHtml}
        message={m}
      />
      {files.length > 0 && (
        <div className="files">
          {files.map((f) => (
            <span className="file" key={f.id || f.part || f.name}>
              <button
                onClick={() =>
                  demo
                    ? setPanel("pdf")
                    : api
                        .download(m.account, m.mid, f)
                        .then(
                          (saved) =>
                            saved && notify("첨부파일을 저장했습니다."),
                        )
                        .catch((e) => notify(e.message))
                }
              >
                <b>{f.name.split(".").pop().slice(0, 4).toUpperCase()}</b>
                <span>
                  {f.name}
                  <small>{fileSize(f.size)}</small>
                </span>
                {demo ? <ArrowUpRight /> : <Download />}
              </button>
              {!demo && viewable.includes(f) && (
                <Icon
                  title={f.name + " 크게 보기"}
                  onClick={() =>
                    view(
                      viewable.map((x) => ({
                        alt: x.name,
                        load: () => loadEmbedded(m.account, m.mid, x),
                      })),
                      viewable.indexOf(f),
                    )
                  }
                >
                  <ZoomIn />
                </Icon>
              )}
            </span>
          ))}
        </div>
      )}
      {editor ? (
        <div ref={end}>{editor}</div>
      ) : (
        !m.sent && (
          <button className="reply" onClick={() => compose(m)}>
            <Reply />
            답장 쓰기
            <span className="grow" />
            <Sparkles />
            {demo ? "예시 초안" : enabled ? "GPT 자동 초안" : "직접 작성"}
          </button>
        )
      )}
    </>
  );
}
function Contacts({
  people,
  contacts,
  save,
  compose,
  data,
  notify,
  enabled,
  demo,
}) {
  const [q, Q] = useState(""),
    [request, R] = useState(""),
    [form, F] = useState(null),
    [waiting, W] = useState(false);
  async function parse() {
    W(true);
    try {
      const addr = request.match(/[\w.+-]+@[\w.-]+\.[a-z]+/i)?.[0];
      const known = people.find(
        (x) => request.includes(x.name) || x.email === addr,
      );
      if (!demo && enabled) {
        const parsed = await api.ai("contact", { request, existing: known });
        if (
          !parsed ||
          ["name", "email", "group", "note"].some(
            (k) => typeof parsed[k] !== "string",
          )
        )
          throw Error("연락처를 다시 입력해 주세요.");
        F({ ...parsed, old: known?.email });
      } else {
        const group =
          request.match(/([가-힣A-Za-z]+)\s*(?:그룹|팀|라벨)/)?.[1] || "";
        F({
          name:
            known?.name ||
            request
              .replace(addr || "", "")
              .replace(/^(?:연락처에|주소록에)\s*/, "")
              .split(/[ ,]+/)[0]
              .replace(/(님을|님|을|를)$/, ""),
          email: addr || known?.email || "",
          group: group || known?.group || "",
          note: known?.note || "",
          old: known?.email,
        });
      }
    } catch (e) {
      notify(e.message);
    } finally {
      W(false);
    }
  }
  function store() {
    if (!valid(form.email) || !form.name.trim())
      return notify("이름과 이메일 주소를 확인하세요.");
    const { old, ...item } = form;
    save({
      contacts: [
        item,
        ...contacts.filter((x) => ![old, item.email].includes(x.email)),
      ],
      hidden: [...(data.hidden || []), old].filter(Boolean),
    });
    F(null);
    R("");
    Q("");
  }
  return (
    <>
      <p>
        최근 발신자는 자동으로 표시됩니다. 저장하면 별도 주소록에 남습니다. Mac
        받아쓰기로도 입력할 수 있어요.
      </p>
      <div className="ask">
        <Sparkles />
        <input
          placeholder="김민지 min@example.com 연구팀으로 저장해 줘"
          value={request}
          onChange={(e) => R(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && request && !waiting && parse()}
        />
        <button disabled={!request || waiting} onClick={parse}>
          {waiting ? "정리 중" : "정리"}
        </button>
      </div>
      {form ? (
        <div className="form">
          {Object.entries({
            name: "이름",
            email: "이메일",
            group: "그룹",
            note: "메모",
          }).map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                value={form[k] || ""}
                onChange={(e) => F({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="line">
            <button onClick={() => F(null)}>취소</button>
            <button className="primary" onClick={store}>
              연락처 저장
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="line">
            <input
              placeholder="이름, 이메일, 그룹 검색"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            <Icon title="새 연락처" onClick={() => F({ name: "", email: "" })}>
              <Plus />
            </Icon>
          </div>
          {people
            .filter((x) =>
              Object.values(x)
                .join(" ")
                .toLowerCase()
                .includes(q.toLowerCase()),
            )
            .map((x) => (
              <div className="person" key={x.email}>
                <Avatar m={x} />
                <button
                  className="grow"
                  onClick={() => F({ ...x, old: x.email })}
                >
                  {x.name}
                  <small>{x.email}</small>
                </button>
                <small>{x.group}</small>
                <Icon title="메일 작성" onClick={() => compose(null, x.email)}>
                  <Mail />
                </Icon>
                <Icon
                  title="목록에서 제거"
                  onClick={() => {
                    if (confirm("주소록에서 제거할까요?"))
                      save({
                        contacts: contacts.filter((y) => y.email !== x.email),
                        hidden: [...(data.hidden || []), x.email],
                      });
                  }}
                >
                  <Trash2 />
                </Icon>
              </div>
            ))}
        </>
      )}
    </>
  );
}
async function boot() {
  let initial = { accounts: [], prefs: {} };
  if (api) initial = await api.state();
  else
    try {
      initial.prefs = JSON.parse(localStorage.mello || "{}");
    } catch {}
  createRoot(document.getElementById("root")).render(<App initial={initial} />);
}
boot();

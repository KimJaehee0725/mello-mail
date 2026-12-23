import {
  recipients,
  recipientFields,
  headerAddresses,
  addressHeader,
  replyAllAddresses,
} from "../main/recipients.cjs";
import { Thread } from "./thread";
import { Body, bodyPreview } from "./message-body";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import DOMPurify from "dompurify";
import {
  Inbox,
  Star,
  Send,
  FilePenLine,
  Archive,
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
];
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
      : { month: "short", day: "numeric" },
  );
const valid = (s) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(s);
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
    [showCopies, setShowCopies] = useState(!!(draft.cc || draft.bcc));
  const save = () => {
    edited.current = true;
    update({ html: clean(ref.current.innerHTML) });
  };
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
    <section className="editor">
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
      {error && <small className="error">{error}</small>}
      <div className="sendbar">
        <button
          className="primary"
          disabled={busy || loading}
          onClick={() => send(ref.current.innerText)}
        >
          <Send />
          {busy ? "전송 중" : "보내기"}
        </button>
        <button className="aa" onClick={() => setFine(!fine)}>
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
    [toast, show] = useState(""),
    [collapsed, collapse] = useState(false),
    [status, setStatus] = useState(""),
    [login, setLogin] = useState(false);
  const search = useRef(),
    timer = useRef(),
    lock = useRef(false),
    queued = useRef(null),
    version = useRef(0),
    pref = useRef(prefs),
    activeRefresh = useRef(null);
  function notify(t) {
    show(String(t).replace(/^Error invoking remote method .*?Error: /, ""));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(""), 5500);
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
  const pool = messages.filter((m) => !account || m.account === account);
  const box =
    folder === "draft"
      ? dir.filter((d) => !account || d.account === account)
      : pool.filter((m) =>
          folder === "archive"
            ? !m.inbox && !m.sent
            : labels.includes(folder)
              ? m.label === folder
              : m[folder],
        );
  const matched = box.filter((m) => matchesSearch(m, query, searchFilters));
  const unreadOnly = filter === "안 읽음";
  const visible = matched.filter(
    (m) => filter === "전체" || (unreadOnly ? m.unread : m.files?.length),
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
    title = folders.find((x) => x[0] === folder)?.[1] || folder;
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
            setRemoved((prev) => new Set([...prev, row.id]));
            setMessages((prev) => prev.filter((x) => x.id !== row.id));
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
      .filter((x) => !x.sent && valid(x.from) && !data.hidden?.includes(x.from))
      .map((x) => ({ email: x.from, name: x.name, group: "최근 발신자" })),
  ].filter((x, i, a) => a.findIndex((y) => y.email === x.email) === i);
  const [readingOlder, setReadingOlder] = useState(false);
  async function older() {
    const v = version.current;
    setReadingOlder(true);
    try {
      const rows = await api.older(
        account,
        messages.filter((x) => x.inbox).map((x) => x.id),
      );
      if (v !== version.current || pref.current.cache === false) return;
      if (!rows.length) notify("최근 30일 동안 받은 메일을 모두 불러왔습니다.");
      preview(rows.map((x) => ({ ...x, localOnly: true })));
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
  async function refresh(which = folder, list = addresses) {
    if (!list.length) {
      notify("예시 메일을 보고 있습니다. 설정에서 Gmail을 연결하세요.");
      return;
    }
    if (lock.current) {
      if (which !== "inbox") queued.current = which;
      return;
    }
    lock.current = true;
    setBusy(true);
    let v = version.current;
    const request = { moved: new Set(), unread: new Map() };
    const { moved, unread } = request;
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
        .map((row) =>
          unread.has(row.id) ? { ...row, unread: unread.get(row.id) } : row,
        );
      const boundaries = results.map((r) =>
        r.value?.length >= 40
          ? Math.min(...r.value.map((x) => x.date))
          : -Infinity,
      );
      const retained = (p) =>
        target === "inbox" &&
        pref.current.cache !== false &&
        p.date > Date.now() - 30 * 86400000 &&
        p.date <= boundaries[list.indexOf(p.account)];
      if (fetched.length) {
        setRemoved((prev) => {
          if (!fetched.some((row) => prev.has(row.id))) return prev;
          const next = new Set(prev);
          for (const row of fetched) next.delete(row.id);
          return next;
        });
      }
      const err = results.find((r) => r.status === "rejected");
      if (err) fail(err.reason);
      const target = ["sent", "star", "archive"].includes(which)
        ? which
        : "inbox";
      setMessages((prev) =>
        [
          ...fetched,
          ...prev.filter(
            (p) =>
              !fetched.some((x) => x.id === p.id) &&
              !(
                results[list.indexOf(p.account)]?.status === "fulfilled" &&
                !retained(p) &&
                (target === "archive"
                  ? !p.sent && !p.inbox
                  : target === "star"
                    ? p.star && !p.inbox && !p.sent
                    : p[target])
              ),
          ),
        ].sort((a, b) => b.date - a.date),
      );
      if (pref.current.ai && pref.current.auto && target === "inbox") {
        const pending = fetched.filter((x) => !x.label);
        while (
          pending.length &&
          pref.current.auto &&
          pref.current.ai &&
          v === version.current
        ) {
          const chunk = pending.splice(0, 12);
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
            if (!pref.current.auto || v !== version.current) break;
            if (moved.has(x.id)) continue;
            await modify(x, { label: tags[i] }, [], [], tags[i]);
          }
        }
      }
    } catch (e) {
      fail(e);
    } finally {
      if (activeRefresh.current === request) activeRefresh.current = null;
      if (v === version.current) {
        lock.current = false;
        setBusy(false);
        if (queued.current) {
          const f = queued.current;
          queued.current = null;
          refresh(f, list);
        }
      }
    }
  }
  useEffect(() => {
    if (!demo) {
      const off = api.onPreview?.((rows) =>
        preview(rows.filter((x) => addresses.includes(x.account))),
      );
      refresh();
      const interval = setInterval(() => refresh("inbox"), 180000);
      return () => {
        off?.();
        clearInterval(interval);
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
    if (!demo && ["sent", "archive", "star", "inbox"].includes(f)) refresh(f);
  }
  async function modify(x, patch, add = [], remove = [], label) {
    const v = version.current;
    try {
      if (!demo) await api.modify(x.account, x.mid, add, remove, label);
      if (v !== version.current) return;
      if (typeof patch.unread === "boolean")
        activeRefresh.current?.unread.set(x.id, patch.unread);
      setMessages((prev) =>
        prev.map((y) => (y.id === x.id ? { ...y, ...patch } : y)),
      );
    } catch (e) {
      fail(e);
      if (label) throw e;
    }
  }
  function select(x) {
    setId(x.id);
    edit(x.isDraft ? x.id : "");
    if (x.unread && !x.isDraft) modify(x, { unread: false }, [], ["UNREAD"]);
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
        original: original && { ...original, bodyHtml: undefined },
      });
    edit(k);
    setPanel("");
  }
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
  async function send(text) {
    if (sending) return;
    if (!text.trim()) return notify("메일 본문을 입력해 주세요.");
    let destinations;
    try {
      destinations = recipientFields(draft, people);
    } catch (e) {
      return fail(e);
    }
    const { to, cc, bcc } = destinations;
    const summary = [
      "받는 사람 " + to.map((x) => x.address).join(", "),
      cc.length && "참조 " + cc.map((x) => x.address).join(", "),
      bcc.length && "숨은 참조 " + bcc.map((x) => x.address).join(", "),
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
    setSending(true);
    try {
      let delivered;
      if (!demo)
        delivered = await api.send(draft.account, {
          ...destinations,
          subject: draft.subject,
          html,
          text,
          thread: draft.original?.thread,
          ref: draft.original?.ref,
        });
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
            files: [],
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
        else edit("");
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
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
        "이 Mac에서 계정 연결을 해제할까요? 이 계정의 서명과 임시 초안도 삭제됩니다. 직접 저장한 연락처는 남습니다.",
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
  const unread = pool.filter((x) => x.inbox && x.unread).length;
  const index = readerRows.indexOf(m);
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
        demo,
        enabled,
        busy: sending,
      }}
      update={(p) =>
        setDraft(editing, { ...pref.current[key].drafts[editing], ...p })
      }
      close={() => edit("")}
      discard={() => {
        if (!draft.html || confirm("초안을 버릴까요?")) {
          setDraft(editing, null);
          edit("");
        }
      }}
    />
  );
  return (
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
            {folder !== "draft" && (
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
                    setSearchFilters({ ...searchFilters, from: e.target.value })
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
              <small>현재 폴더에서 불러온 메일을 검색합니다.</small>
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
          <h1>{folder === "inbox" && !account ? "통합 받은편지함" : title}</h1>
          <span className="counter">{visible.length}</span>
          <span className="grow" />
          {folder !== "draft" && (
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
        {selecting && folder !== "draft" && (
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
                if (e.target !== e.currentTarget || e.key !== "Enter") return;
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
                  {x.files?.length > 0 && <Paperclip />}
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
          {!demo &&
            api.older &&
            folder === "inbox" &&
            prefs.cache !== false && (
              <button
                className="olderMail"
                disabled={readingOlder}
                onClick={older}
              >
                {readingOlder
                  ? "불러오는 중…"
                  : "이전 메일 더 보기 · 최근 30일"}
              </button>
            )}
          {!visible.length && (
            <p className="empty">
              {busy ? "동기화 중…" : "표시할 메일이 없습니다."}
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
                title={m.inbox ? "보관" : "받은편지함으로"}
                onClick={() =>
                  modify(
                    m,
                    { inbox: !m.inbox },
                    m.inbox ? [] : ["INBOX"],
                    m.inbox ? ["INBOX"] : [],
                  )
                }
              >
                {m.inbox ? <Archive /> : <Inbox />}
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
              <h2>새 메일</h2>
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
                        <h3>시작 및 백그라운드</h3>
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
                          본문을 받거나 AI 분류를 실행하지 않습니다. ⌘Q로 완전히
                          종료합니다.
                        </p>
                        <label className="setting">
                          <b>최근 30일 받은 메일 저장</b>
                          <input
                            type="checkbox"
                            checked={prefs.cache !== false}
                            onChange={(e) => {
                              if (!e.target.checked)
                                setMessages((prev) =>
                                  prev.filter((x) => !x.localOnly),
                                );
                              change({ cache: e.target.checked });
                            }}
                          />
                        </label>
                        <p>
                          받은 메일을 이 Mac에 암호화해 저장하고 시작할 때 먼저
                          보여줍니다. 수신 후 30일이 지나거나 설정을 끄면 로컬
                          사본만 지웁니다. Gmail 원본과 작성 중인 초안은
                          유지됩니다.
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
                        <button onClick={() => api.cancelGoogle().catch(fail)}>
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
                  앱에 포함된 Codex로 ChatGPT에 로그인합니다. 연결하면 답장 창을
                  열 때 발신자 이름, 제목과 본문 일부를 OpenAI에 보내 초안을
                  만듭니다. 주소록 요청도 OpenAI에서 처리하며 구독 사용 한도가
                  적용됩니다.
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
                      계정 연결 전에는 예시 메일만 표시하며 실제 메일은 발송하지
                      않습니다.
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
        <div className="toast" onClick={() => show("")}>
          {toast}
        </div>
      )}
    </main>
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
  setPanel,
}) {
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
        {!m.sent && (
          <div className="senderActions">
            <Icon title="답장 쓰기" onClick={() => compose(m)}>
              <Reply />
            </Icon>
            {canReplyAll && (
              <Icon title="전체 답장" onClick={() => compose(m, "", true)}>
                <ReplyAll />
              </Icon>
            )}
          </div>
        )}
      </div>
      <Body text={m.body} html={m.bodyHtml} />
      {m.files?.length > 0 && (
        <div className="files">
          {m.files.map((f) => (
            <button
              key={f.name}
              onClick={() =>
                demo
                  ? setPanel("pdf")
                  : api
                      .download(m.account, m.mid, f)
                      .catch((e) => notify(e.message))
              }
            >
              <b>{f.name.split(".").pop().slice(0, 4).toUpperCase()}</b>
              <span>
                {f.name}
                <small>
                  {f.size > 1e6
                    ? (f.size / 1048576).toFixed(1) + " MB"
                    : Math.ceil(f.size / 1024) + " KB"}
                </small>
              </span>
              {demo ? <ArrowUpRight /> : <Download />}
            </button>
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

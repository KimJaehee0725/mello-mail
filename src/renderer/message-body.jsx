import DOMPurify from "dompurify";
import { ZoomIn } from "lucide-react";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  stripNewsletterPadding,
  hidesMailContent,
} from "../main/mail-content.cjs";

const quoteMarker =
  /^(?:>|On .{1,500} wrote:|[-]{2,}\s*(?:Original Message|Forwarded message|전달된 메시지|원본 메시지)\s*[-]{2,}|\d{4}년 .{1,300}님이 작성:)/i;

function webLink(value) {
  if (!/^https?:\/\//i.test(value || "")) return null;
  try {
    return new URL(value).href;
  } catch {
    return null;
  }
}

// Reader preferences and actions, provided once by the app.
export const Reading = createContext({
  images: false,
  mailTo() {},
  view() {},
});

function mailtoAddress(value) {
  const match = /^mailto:([^?]+)/i.exec(value || "");
  if (!match) return null;
  try {
    const address = decodeURIComponent(match[1]).trim();
    return /^[^\s@,;<>"]+@[^\s@,;<>"]+$/.test(address) ? address : null;
  } catch {
    return null;
  }
}

function MailLink({ href, children }) {
  const { mailTo } = useContext(Reading);
  const address = mailtoAddress(href);
  if (address)
    return (
      <button
        type="button"
        className="mailLink mailAddress"
        title={address + "에게 메일 쓰기"}
        onClick={() => mailTo(address)}
      >
        {children}
      </button>
    );
  return (
    <a
      className="mailLink"
      href={href}
      title={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        if (!window.mail?.openLink) return;
        e.preventDefault();
        window.mail.openLink(href).catch(() => alert("링크를 열 수 없습니다."));
      }}
    >
      {children}
    </a>
  );
}

// Turn literal HTML anchors found in older plain-text messages into safe links.
function plainBodyParts(text) {
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(
    /<a\b[^<>]*>[\s\S]*?<\/a\s*>(?:&nbsp;)*/gi,
  )) {
    const fragment = DOMPurify.sanitize(match[0], {
      ALLOWED_TAGS: ["a"],
      ALLOWED_ATTR: ["href"],
      RETURN_DOM_FRAGMENT: true,
    });
    const anchor = fragment.querySelector("a");
    if (!anchor) continue;
    const href = webLink(anchor.getAttribute("href"));
    parts.push({ text: text.slice(offset, match.index) });
    parts.push({
      text: anchor.textContent.replace(/\s+/g, " ").trim() || href || "",
      href,
    });
    if (/&nbsp;$/i.test(match[0])) parts.push({ text: " " });
    offset = match.index + match[0].length;
  }
  parts.push({ text: text.slice(offset) });
  return parts;
}

function labeledLinkParts(text) {
  if (!text.includes("](")) return [{ text }];
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(/\[([^\[\]\r\n]+)\]\((?=https?:\/\/)/gi)) {
    const start = match.index + match[0].length;
    if (match.index < offset || !match[1].trim()) continue;
    let depth = 0;
    // A destination can contain balanced parentheses and percent-encoded data.
    const delimiters = /[()\s<>"'\[\]]/g;
    delimiters.lastIndex = start;
    let end;
    for (let mark; (mark = delimiters.exec(text));) {
      if (mark[0] === "(") depth++;
      else if (mark[0] !== ")") break;
      else if (depth-- === 0) {
        end = mark.index;
        break;
      }
    }
    if (end === undefined) continue;
    const href = webLink(text.slice(start, end).replace(/&amp;/gi, "&"));
    if (!href) continue;
    parts.push(
      { text: text.slice(offset, match.index) },
      { text: match[1], href },
    );
    offset = end + 1;
  }
  parts.push({ text: text.slice(offset) });
  return parts;
}

function readableParts(text) {
  return plainBodyParts(text).flatMap((part) =>
    part.href ? [part] : labeledLinkParts(part.text),
  );
}

export function bodyPreview(text) {
  const cleaned = stripNewsletterPadding(text || "");
  return !cleaned.includes("](") && !/<a\b/i.test(cleaned)
    ? cleaned
    : readableParts(cleaned)
        .map((part) => part.text)
        .join("");
}

function PlainLinks({ text }) {
  const content = [];
  let offset = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"'\[\]]+/gi)) {
    const label = match[0]
      .replace(/[.,!?;:]+$/, "")
      .replace(/\)+$/, (suffix) => {
        const opening = (match[0].match(/\(/g) || []).length;
        const closing = (match[0].match(/\)/g) || []).length;
        return suffix.slice(
          0,
          Math.max(0, suffix.length - Math.max(0, closing - opening)),
        );
      });
    const href = webLink(label);
    if (!href) continue;
    content.push(text.slice(offset, match.index));
    content.push(
      <MailLink key={match.index} href={href}>
        {label}
      </MailLink>,
    );
    offset = match.index + label.length;
  }
  return [...content, text.slice(offset)];
}

function BodyText({ text }) {
  return readableParts(text).map(({ text, href }, index) =>
    href ? (
      <MailLink key={index} href={href}>
        {text}
      </MailLink>
    ) : (
      <PlainLinks key={index} text={text} />
    ),
  );
}

function TextMessage({ text }) {
  const [expanded, setExpanded] = useState(false);
  const body = stripNewsletterPadding(
    text
      .replace(/\r\n?|<br\s*\/?>/gi, "\n")
      .replace(/<\/?mailplug(?:html|head|body)\s*>/gi, ""),
  );
  const cut = body
    .split("\n")
    .findIndex((line) => quoteMarker.test(line.trimStart()));
  const lines = body.split("\n");
  // Quoted-text-only messages still have content, so keep them readable.
  const hasQuote = cut > 0 && lines.slice(0, cut).some((line) => line.trim());
  return (
    <div className="mailPlain" dir="auto">
      <BodyText
        text={hasQuote ? lines.slice(0, cut).join("\n").trimEnd() : body}
      />
      {hasQuote && (
        <>
          <button
            className="quoted"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "인용문 접기" : "이전 인용문 보기"}
          </button>
          {expanded && (
            <blockquote>
              <BodyText text={lines.slice(cut).join("\n")} />
            </blockquote>
          )}
        </>
      )}
    </div>
  );
}

const safeTags = [
  "p",
  "div",
  "span",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "del",
  "sub",
  "sup",
  "mark",
  "small",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "pre",
  "code",
  "blockquote",
  "a",
  "table",
  "caption",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "img",
  "mailplughtml",
  "mailplugbody",
  "mailplughead",
];
const quoteClasses = ["gmail_quote", "yahoo_quoted", "protonmail_quote"];
const flowParents = new Set([
  "root",
  "div",
  "td",
  "th",
  "mailplughtml",
  "mailplugbody",
]);
const whitespaceStyle =
  /(?:^|;)\s*white-space\s*:\s*(pre(?:-wrap|-line)?|break-spaces)\s*(?:!important\s*)?(?:;|$)/i;

function Quote({ children }) {
  return (
    <details className="mailQuote">
      <summary>이전 인용문 보기</summary>
      <blockquote>{children}</blockquote>
    </details>
  );
}

const contentId = (value) => {
  const id = /^cid:(.+)$/i.exec(value?.trim() || "")?.[1];
  if (!id) return null;
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
};
// Attachments already shown inside the message are not listed again below it.
export function listedFiles({ files = [], bodyHtml = "" }) {
  if (!files.some((file) => file.cid) || !bodyHtml) return files;
  const shown = new Set(
    [...bodyHtml.matchAll(/["'=\s](cid:[^"'\s>]+)/gi)].map((match) =>
      contentId(match[1].replace(/&amp;/gi, "&")),
    ),
  );
  return files.filter((file) => !file.cid || !shown.has(file.cid));
}

function imageSource(img) {
  const src = img.getAttribute("src")?.trim();
  if (contentId(src)) return src;
  // The page only permits encrypted image requests.
  return webLink(src)?.replace(/^http:/i, "https:") || null;
}
function imageSize(img, name) {
  const attribute = img.getAttribute(name)?.trim();
  if (/^\d+(?:\.\d+)?(?:px)?$/i.test(attribute || ""))
    return parseFloat(attribute);
  const style = new RegExp(
    `(?:^|;)\\s*${name}\\s*:\\s*(\\d+(?:\\.\\d+)?)px`,
    "i",
  ).exec(img.getAttribute("style") || "");
  return style ? parseFloat(style[1]) : null;
}
// One-pixel images only report opens or act as spacers.
const isPixel = (img) =>
  ["width", "height"].some((name) => {
    const size = imageSize(img, name);
    return size !== null && size <= 2;
  });

const embedded = new Map();
export function loadEmbedded(account, mid, file) {
  const key = [
    account,
    mid,
    file.cid || file.id || file.part || file.name,
  ].join("/");
  if (!embedded.has(key)) {
    const request = window.mail.image(account, mid, file);
    embedded.set(key, request);
    request.catch(() => embedded.delete(key));
    if (embedded.size > 60) embedded.delete(embedded.keys().next().value);
  }
  return embedded.get(key);
}

function MailImage({ src, alt, width, height, decorative, linked, message }) {
  const cid = contentId(src);
  const [url, setUrl] = useState(cid ? null : src);
  const [failed, setFailed] = useState(false);
  const [small, setSmall] = useState(width !== null && width <= 160);
  const [zoomable, setZoomable] = useState(false);
  const holder = useRef();
  useEffect(() => {
    if (!cid) return;
    const file = message.files?.find((file) => file.cid === cid);
    if (!file || !window.mail?.image) return setFailed(true);
    let active = true;
    // Closed quotes and distant cards wait until they are actually read.
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      loadEmbedded(message.account, message.mid, file).then(
        (data) => active && (data ? setUrl(data) : setFailed(true)),
        () => active && setFailed(true),
      );
    });
    observer.observe(holder.current);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);
  if (failed)
    return alt && !decorative ? (
      <span className="mailImageAlt">{alt}</span>
    ) : null;
  if (!url) return <span ref={holder} className="mailImagePending" />;
  return (
    <img
      className={
        "mailImage" +
        (small ? " mailImageSmall" : "") +
        (zoomable ? " mailImageZoom" : "")
      }
      tabIndex={zoomable && !linked ? 0 : undefined}
      role={zoomable && !linked ? "button" : undefined}
      src={url}
      alt={decorative ? "" : alt || ""}
      title={decorative ? undefined : alt || undefined}
      width={width ?? undefined}
      style={width === null && height ? { height, width: "auto" } : undefined}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        const { naturalWidth, naturalHeight } = e.currentTarget;
        setZoomable(Math.max(naturalWidth, naturalHeight) > 160);
        if (width === null && e.currentTarget.naturalWidth <= 160)
          setSmall(true);
      }}
      onError={() => setFailed(true)}
    />
  );
}

const imageFilename =
  /^(?:[^/\\]+[/\\])*[^/\\]+\.(?:png|gif|jpe?g|webp|bmp|svg|ico|avif)$/i;
const arrowDescription =
  /^(?:(?:left|right|up|down) arrow|arrow (?:pointing (?:left|right|up|down)|indicating more content))$/i;
const reactionLabels = new Set([
  "like",
  "celebrate",
  "support",
  "love",
  "insightful",
  "funny",
  "추천",
  "호평",
  "공감",
  "응원",
  "유익",
  "재미",
  "축하",
]);
const visibleLabel = (text) =>
  text.normalize("NFC").replace(/\s+/gu, " ").trim().toLowerCase();

function decorativeImages(root, dataTables) {
  const groups = new WeakMap();
  function nearbyContent(scope) {
    if (!scope) return null;
    if (groups.has(scope)) return groups.get(scope);
    // Keep comparisons within the local layout and out of large wrapper cells.
    groups.set(scope, null);
    const walker = document.createTreeWalker(
      scope,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    );
    const labels = new Set();
    const elements = [scope];
    let size = 0;
    let length = 0;
    for (let node; (node = walker.nextNode());) {
      if (++size > 160) return null;
      if (node.nodeType === Node.TEXT_NODE) {
        length += node.length;
        if (length > 800) return null;
        const label = visibleLabel(node.data);
        if (label) labels.add(label);
      } else if (node.matches("a, span, p, b, strong, td, th")) {
        elements.push(node);
      }
    }
    const links = new Set();
    for (const node of elements) {
      const label = visibleLabel(node.textContent);
      if (!label) continue;
      labels.add(label);
      if (node.localName === "a" && /[\p{L}\p{N}]/u.test(label)) {
        const href = webLink(node.getAttribute("href"));
        if (href) links.add(href);
      }
    }
    const count = [...labels].some((label) =>
      /^\d[\d,.]*(?:\s*(?:[·•|]|comments?\b|댓글)|$)/iu.test(label),
    );
    const group = { labels, links, count };
    groups.set(scope, group);
    return group;
  }

  return [...root.querySelectorAll("img")].filter((img) => {
    const alt = img.getAttribute("alt")?.trim();
    if (!alt || imageFilename.test(alt) || isPixel(img)) return true;
    const link = img.closest("a");
    const href = webLink(link?.getAttribute("href"));
    const row = img.closest("tr");
    const contexts = [
      link,
      row,
      row?.parentElement?.closest("tr"),
      img.closest("p, li"),
      img.parentElement?.parentElement,
    ]
      .map(nearbyContent)
      .filter(Boolean);
    const label = visibleLabel(alt);

    // Do not remove the only accessible name of a distinct image link.
    if (
      href &&
      !/[\p{L}\p{N}]/u.test(link.textContent) &&
      !contexts.some((x) => x.links.has(href))
    )
      return false;
    if (
      img.getAttribute("aria-hidden") === "true" ||
      ["none", "presentation"].includes(img.getAttribute("role"))
    )
      return true;
    if (dataTables.has(img.closest("table"))) return false;
    if (contexts.some((x) => x.labels.has(label))) return true;
    if (arrowDescription.test(alt))
      return Boolean(href || contexts.some((x) => x.links.size));
    return reactionLabels.has(label) && contexts.some((x) => x.count);
  });
}

function compactMailLayout(root, images) {
  for (const node of root.querySelectorAll("[hidden], [style]")) {
    if (
      node.hasAttribute("hidden") ||
      hidesMailContent(node.getAttribute("style"))
    )
      node.remove();
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    if (!node.parentElement?.closest("pre, code"))
      node.data = stripNewsletterPadding(node.data);
  }
  const layoutTables = new WeakSet();
  const signatureTables = new WeakSet();
  const tables = [...root.querySelectorAll("table")];
  const dataTables = new Set(
    [...root.querySelectorAll("th, caption")].map((node) =>
      node.closest("table"),
    ),
  );
  const decorative = decorativeImages(root, dataTables);
  const imageTables = new Set();
  const pictures = images ? root.querySelectorAll("img") : decorative;
  for (const img of pictures) {
    for (
      let table = img.closest("table");
      table;
      table = table.parentElement?.closest("table")
    )
      imageTables.add(table);
  }
  for (const table of tables) {
    const role = table.getAttribute("role");
    const hasHeaders = dataTables.has(table);
    const parentTable = table.parentElement?.closest("table");
    const signature =
      !hasHeaders &&
      (imageTables.has(table) || signatureTables.has(parentTable));
    if (signature) signatureTables.add(table);
    if (
      signature ||
      role === "presentation" ||
      role === "none" ||
      (!hasHeaders && table.querySelector("table"))
    )
      layoutTables.add(table);
  }

  const empty = (node) =>
    !node.textContent.replace(/[\s\u200B\uFEFF]/g, "") &&
    !node.querySelector("img, hr");
  for (const img of decorative) {
    if (images && imageSource(img) && !isPixel(img)) continue;
    const anchor = img.closest("a");
    img.remove();
    if (anchor && empty(anchor)) anchor.remove();
  }

  for (const table of tables.reverse()) {
    if (!signatureTables.has(table)) continue;
    for (const row of [...table.rows]) {
      if (empty(row)) row.remove();
      else {
        while (row.cells[0] && empty(row.cells[0])) row.cells[0].remove();
        while (row.cells.length && empty(row.cells[row.cells.length - 1]))
          row.cells[row.cells.length - 1].remove();
      }
    }
    if (empty(table)) table.remove();
  }

  // Outlook-style blank paragraphs and repeated breaks are common email spacers.
  const blocks = [
    ...root.querySelectorAll("p, div, td, th, mailplugbody, mailplughtml"),
  ];
  for (const block of blocks) {
    if (
      block.closest("pre, code") ||
      whitespaceStyle.test(block.getAttribute("style") || "")
    )
      continue;
    if (
      ["p", "div"].includes(block.localName) &&
      empty(block) &&
      !block.querySelector("pre, table, blockquote")
    ) {
      block.remove();
      continue;
    }
    trimBreaks(block);
  }
  trimBreaks(root);
  return { layoutTables, decorative: new Set(decorative) };
}

function trimBreaks(container) {
  let run = [];
  let atStart = true;
  function flush(atEnd = false) {
    for (const node of run.slice(atStart || atEnd ? 0 : 2)) node.remove();
    run = [];
  }
  for (const node of [...container.childNodes]) {
    if (node.nodeName === "BR") run.push(node);
    else if (node.nodeType === Node.ELEMENT_NODE || node.textContent.trim()) {
      flush();
      atStart = false;
    }
  }
  flush(true);
}

function richBody(html, images, message) {
  if (!html) return null;
  // Only sanitized, explicitly mapped tags and attributes become live React elements.
  const root = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: safeTags,
    ALLOWED_ATTR: [
      "href",
      "src",
      "width",
      "height",
      "alt",
      "class",
      "style",
      "dir",
      "start",
      "colspan",
      "rowspan",
      "role",
      "hidden",
      "aria-hidden",
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    FORBID_TAGS: ["mailplughead"],
    ADD_FORBID_CONTENTS: ["mailplughead"],
    RETURN_DOM_FRAGMENT: true,
  });
  const blocked = [...root.querySelectorAll("img")].some(
    (img) => imageSource(img) && !isPixel(img),
  );
  const { layoutTables, decorative } = compactMailLayout(root, images);
  if (!root.textContent.trim() && !root.querySelector("img, hr"))
    return blocked ? { blocked, content: null } : null;

  function children(nodes, parent, depth, fold) {
    if (depth > 48) return Array.from(nodes, (node) => node.textContent);
    const list = Array.from(nodes);
    // Keep a forwarded header and the content below it in the same expandable section.
    const boundary =
      fold && flowParents.has(parent)
        ? list.findIndex(
            (node) =>
              ["DIV", "P"].includes(node.nodeName) &&
              quoteMarker.test(node.textContent.trimStart().slice(0, 520)),
          )
        : -1;
    if (
      boundary >= 0 &&
      list.slice(0, boundary).some((node) => node.textContent.trim())
    ) {
      return [
        ...list
          .slice(0, boundary)
          .map((node, i) => render(node, i, depth, fold)),
        <Quote key={boundary}>
          {list.slice(boundary).map((node, i) => render(node, i, depth, false))}
        </Quote>,
      ];
    }
    return list.map((node, i) => render(node, i, depth, fold));
  }

  function render(node, key, depth, fold) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.data;
      if (!text.includes("](") || node.parentElement?.closest("a, pre, code"))
        return text;
      return (
        <React.Fragment key={key}>
          {labeledLinkParts(text).map(({ text, href }, i) =>
            href ? (
              <MailLink key={i} href={href}>
                {text}
              </MailLink>
            ) : (
              text
            ),
          )}
        </React.Fragment>
      );
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.localName;
    const quote =
      tag === "blockquote" ||
      quoteClasses.some((name) => node.classList.contains(name));
    if (quote && fold) {
      return (
        <Quote key={key}>
          {children(node.childNodes, tag, depth + 1, false)}
        </Quote>
      );
    }
    const inner = () =>
      children(node.childNodes, tag, depth + 1, fold && !quote);
    if (tag === "a") {
      const link = node.getAttribute("href");
      const href = webLink(link) || (mailtoAddress(link) && link);
      return href ? (
        <MailLink key={key} href={href}>
          {inner()}
        </MailLink>
      ) : (
        <span key={key}>{inner()}</span>
      );
    }
    if (tag === "img") {
      const alt = node.getAttribute("alt")?.trim();
      const src = images && imageSource(node);
      if (src)
        return (
          <MailImage
            key={src + key}
            src={src}
            alt={alt}
            width={imageSize(node, "width")}
            height={imageSize(node, "height")}
            decorative={decorative.has(node)}
            linked={!!node.closest("a[href]")}
            message={message}
          />
        );
      return alt ? (
        <span className="mailImageAlt" key={key}>
          {alt}
        </span>
      ) : null;
    }
    if (tag === "table") {
      const layout = layoutTables.has(node);
      return (
        <div
          key={key}
          className={layout ? "mailTable mailTableLayout" : "mailTable"}
          tabIndex={layout ? undefined : 0}
          role={layout ? undefined : "region"}
          aria-label={layout ? undefined : "메일 표"}
        >
          <table role={layout ? "presentation" : undefined}>{inner()}</table>
        </div>
      );
    }
    if (tag === "pre")
      return (
        <pre key={key} className="mailCode" tabIndex={0}>
          {inner()}
        </pre>
      );
    const props = { key };
    const direction = node.getAttribute("dir");
    if (["ltr", "rtl", "auto"].includes(direction)) props.dir = direction;
    const space = whitespaceStyle
      .exec(node.getAttribute("style") || "")?.[1]
      .toLowerCase();
    if (space)
      props.className =
        space === "pre-line" ? "mailKeepLines" : "mailKeepSpace";
    if (tag === "td" || tag === "th") {
      for (const [attribute, prop] of [
        ["colspan", "colSpan"],
        ["rowspan", "rowSpan"],
      ]) {
        const val = Number(node.getAttribute(attribute));
        if (Number.isInteger(val) && val >= 1 && val <= 100) props[prop] = val;
      }
    }
    if (tag === "ol") {
      const start = parseInt(node.getAttribute("start"), 10);
      if (Number.isSafeInteger(start)) props.start = start;
    }
    const element = tag.startsWith("mailplug") ? "div" : tag;
    return ["br", "hr"].includes(element)
      ? React.createElement(element, props)
      : React.createElement(element, props, inner());
  }
  return { blocked, content: children(root.childNodes, "root", 0, true) };
}

export function Body({ text = "", html, message = {} }) {
  const { images, view } = useContext(Reading);
  const rich = useRef();
  const [hover, setHover] = useState(null);
  const [plain, setPlain] = useState(false);
  const [shown, setShown] = useState(false);
  // Images in spam would tell the sender that this address is read.
  const load = (images && !message.spam) || shown;
  const { files, account, mid } = message;
  const { content: formatted, blocked } = useMemo(
    () => richBody(html, load, { files, account, mid }) || {},
    [html, load, files, account, mid],
  );
  const picture = (target) => target.closest?.(".mailImageZoom");
  function enlarge(img) {
    const all = [...rich.current.querySelectorAll(".mailImageZoom")].filter(
      (x) => x === img || x.getClientRects().length,
    );
    setHover(null);
    view(
      all.map((x) => ({ src: x.currentSrc || x.src, alt: x.alt })),
      all.indexOf(img),
    );
  }
  function point(e) {
    if (e.target.closest(".enlarge")) return;
    const img = picture(e.target);
    if (!img) return setHover(null);
    const box = img.getBoundingClientRect();
    const parent = rich.current.getBoundingClientRect();
    // A picture in a wide table can extend past the visible column.
    const right = Math.min(box.right, parent.right);
    setHover({ img, top: box.top - parent.top, left: right - parent.left });
  }
  return (
    <div className="body">
      {(formatted || blocked) && (
        <div className="bodyToolbar">
          {blocked && !load && !plain && (
            <button type="button" onClick={() => setShown(true)}>
              이미지 표시
            </button>
          )}
          {formatted && (
            <button
              type="button"
              aria-pressed={plain}
              onClick={() => setPlain(!plain)}
            >
              {plain ? "서식 보기" : "텍스트 보기"}
            </button>
          )}
        </div>
      )}
      {formatted && !plain ? (
        <div
          ref={rich}
          className="mailRich"
          dir="auto"
          onMouseOver={point}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const img = picture(e.target);
            // A linked picture still opens its link. Its button enlarges it.
            if (img && !img.closest("a, button")) enlarge(img);
          }}
          onKeyDown={(e) => {
            if (!["Enter", " "].includes(e.key) || !picture(e.target)) return;
            e.preventDefault();
            enlarge(e.target);
          }}
        >
          {formatted}
          {hover && (
            <button
              type="button"
              className="enlarge"
              style={{ top: hover.top, left: hover.left }}
              title="이미지 크게 보기"
              aria-label="이미지 크게 보기"
              onClick={() => enlarge(hover.img)}
            >
              <ZoomIn />
            </button>
          )}
        </div>
      ) : (
        <TextMessage text={text} />
      )}
    </div>
  );
}

const parseAddress = require("nodemailer/lib/addressparser");

const fields = { to: "받는 사람", cc: "참조", bcc: "숨은 참조" };
const valid = (address) =>
  typeof address === "string" &&
  /^[^\s@,;<>:"()\\]+@[^\s@,;<>:"()\\]+\.[^\s@,;<>:"()\\]+$/.test(address) &&
  !/[\x00-\x1f\x7f]/.test(address);

// Keep quoted commas in display names and split bare address-book names individually.
function splitRecipients(value) {
  const segments = [];
  let quoted = false;
  let escaped = false;
  let angle = false;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quoted && char === "\\") escaped = true;
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === "<") angle = true;
    else if (!quoted && char === ">") angle = false;
    else if (!quoted && !angle && char === ",") {
      segments.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (quoted || angle)
    throw Error("이름과 이메일 주소의 괄호 및 따옴표를 확인해 주세요.");
  segments.push(value.slice(start).trim());
  return segments.filter(Boolean).map((segment) => {
    const parsed = parseAddress(segment);
    if (parsed.length !== 1) throw Error("주소를 쉼표로 구분해 주세요.");
    return parsed[0];
  });
}

function recipients(value, contacts = []) {
  if (value == null || value === "") return [];
  if (typeof value === "string" && /[\x00-\x1f\x7f]/.test(value))
    throw Error("주소를 쉼표로 구분해 주세요.");
  const parsed = typeof value === "string" ? splitRecipients(value) : value;
  if (!Array.isArray(parsed)) throw Error("이메일 주소를 확인해 주세요.");
  const unique = new Map();
  for (const item of parsed) {
    if (!item || item.group) throw Error("이메일 주소를 확인해 주세요.");
    let { address, name } = item;
    if (typeof name !== "string" && name != null)
      throw Error("이름을 확인해 주세요.");
    if (name && /[\x00-\x1f\x7f]/.test(name))
      throw Error("이름을 확인해 주세요.");
    if (!address && name) {
      const matches = contacts.filter(
        (c) => c.name?.trim().toLowerCase() === name.trim().toLowerCase(),
      );
      if (matches.length > 1)
        throw Error(
          "같은 이름의 연락처가 있습니다. 이메일 주소를 입력해 주세요.",
        );
      address = matches[0]?.email;
    }
    if (!valid(address)) throw Error("이메일 주소를 확인해 주세요.");
    const key = address.toLowerCase();
    const known = contacts.find((c) => c.email.toLowerCase() === key);
    if (!unique.has(key))
      unique.set(key, { address, name: name || known?.name || "" });
  }
  return [...unique.values()];
}

function recipientFields(mail, contacts) {
  const result = {},
    seen = new Set();
  for (const [field, label] of Object.entries(fields)) {
    try {
      result[field] = recipients(mail[field], contacts);
    } catch (e) {
      throw Error(label + " · " + e.message);
    }
    for (const { address } of result[field]) {
      const key = address.toLowerCase();
      if (seen.has(key))
        throw Error(
          "같은 이메일 주소가 받는 사람, 참조 또는 숨은 참조에 중복됐습니다.",
        );
      seen.add(key);
    }
  }
  if (!result.to.length) throw Error("받는 사람을 한 명 이상 입력해 주세요.");
  return result;
}

function headerAddresses(value = "") {
  return parseAddress((value || "").replace(/[\r\n\t]+/g, " "), {
    flatten: true,
  });
}

function addressHeader(entries = []) {
  return entries
    .map(({ name: label, address }) => {
      const name = label?.replace(/[\x00-\x1f\x7f]+/g, " ").trim();
      if (!name || name === address) return address;
      if (!address) return name;
      const quoted = /[,;:@"\\<>()[\]]/.test(name)
        ? '"' + name.replace(/["\\]/g, "\\$&") + '"'
        : name;
      return `${quoted} <${address}>`;
    })
    .filter(Boolean)
    .join(", ");
}

function replyAllAddresses(message, accounts = []) {
  const used = new Set(
    [...accounts, message.account]
      .filter(Boolean)
      .map((mail) => mail.toLowerCase()),
  );
  function include(entries) {
    return entries.filter(({ address }) => {
      if (!valid(address)) return false;
      const key = address.toLowerCase();
      if (used.has(key)) return false;
      used.add(key);
      return true;
    });
  }
  const replyTo = message.replyTo || message.from;
  return {
    to: include([
      { address: replyTo, name: replyTo === message.from ? message.name : "" },
      ...headerAddresses(message.to),
    ]),
    cc: include(headerAddresses(message.cc)),
  };
}

module.exports = {
  recipients,
  recipientFields,
  headerAddresses,
  addressHeader,
  replyAllAddresses,
};

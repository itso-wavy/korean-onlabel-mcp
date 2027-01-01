const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, ent: string) => {
    if (ent.startsWith("#x") || ent.startsWith("#X")) return String.fromCodePoint(parseInt(ent.slice(2), 16));
    if (ent.startsWith("#")) return String.fromCodePoint(parseInt(ent.slice(1), 10));
    return NAMED[ent.toLowerCase()] ?? whole;
  });
}

function attr(attrs: string, name: string): string | undefined {
  return attrs.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i"))?.[1];
}

/** 제목에는 "정보&lt;sup&gt;주1&lt;/sup&gt;"처럼 이스케이프된 태그가 있다. 엔티티를 푼 뒤에는 이 이름들만 태그로 본다. */
const HTML_TAG =
  /<\/?(?:p|br|div|span|table|thead|tbody|tr|td|th|ul|ol|li|sub|sup|b|strong|i|em|u|font)\b[^>]*>/gi;

/**
 * 문단 안의 HTML(표, 줄바꿈, 위첨자 등)을 평문으로 바꾼다.
 * 엔티티는 태그를 지운 뒤에 푼다. 먼저 풀면 본문의 부등호("&lt; 45")부터 다음 ">"까지가 태그로 지워진다.
 */
function clean(fragment: string): string {
  let s = fragment.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  if (/<(table|tbody|tr|td|th)\b/i.test(s)) {
    // 표: 소스의 서식용 줄바꿈을 없애고, 셀 안의 문단·줄바꿈은 공백으로 바꿔 한 행을 한 줄로 만든다.
    s = s
      .replace(/\s*[\r\n]+\s*/g, " ")
      .replace(/<(t[dh])\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag: string, inner: string) =>
        `${inner.replace(/<br\s*\/?>|<\/?p\b[^>]*>/gi, " ").trim()} | `,
      );
  }
  s = s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(tr|p|li)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<[^>]+>/g, "");
  // "&amp;nbsp;"처럼 두 번 이스케이프된 값도 있어 두 번 푼다.
  s = decodeEntities(decodeEntities(s)).replace(HTML_TAG, "");
  return s
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").replace(/\s*\|\s*$/, "").trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * 식약처 의약품 허가 문서(EE_DOC_DATA 등)를 평문으로 바꾼다.
 * 구조: <DOC><SECTION><ARTICLE title="..."><PARAGRAPH>...</PARAGRAPH></ARTICLE></SECTION></DOC>
 */
export function docToText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return `(원문 문서 링크) ${s}`;
  if (!s.includes("<") && s.includes("&lt;")) s = decodeEntities(s);
  if (!/<(DOC|SECTION|ARTICLE|PARAGRAPH)\b/i.test(s)) return clean(s);

  const lines: string[] = [];
  const re = /<ARTICLE\b([^>]*?)\/?>|<PARAGRAPH\b[^>]*>([\s\S]*?)<\/PARAGRAPH>/gi;
  for (const m of s.matchAll(re)) {
    if (m[1] !== undefined) {
      const title = attr(m[1], "title");
      if (title && clean(title)) lines.push(clean(title));
    } else if (m[2] !== undefined) {
      const text = clean(m[2]);
      if (text) lines.push(text);
    }
  }
  return lines.length ? lines.join("\n") : clean(s);
}

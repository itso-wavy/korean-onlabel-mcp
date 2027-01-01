import { describe, expect, it } from "vitest";
import { decodeEntities, docToText } from "../src/docxml.js";
import { EE_DOC } from "./helpers.js";

describe("docToText", () => {
  it("ARTICLE 제목과 PARAGRAPH 본문을 문서 순서대로 뽑는다", () => {
    expect(docToText(EE_DOC)).toBe("1. 다음 질환의 증상 완화\n두통, 치통, 생리통\n2. 발열");
  });

  it("이스케이프된 XML도 처리한다", () => {
    const escaped = EE_DOC.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    expect(docToText(escaped)).toBe(docToText(EE_DOC));
  });

  it("문단 안의 표와 줄바꿈을 평문으로 바꾼다", () => {
    const doc =
      '<DOC><SECTION><ARTICLE title="표"><PARAGRAPH><![CDATA[<table><tr><td>성인</td><td>1정</td></tr><tr><td>소아</td><td>반 정</td></tr></table>]]></PARAGRAPH></ARTICLE></SECTION></DOC>';
    expect(docToText(doc)).toBe("표\n성인 | 1정\n소아 | 반 정");
  });

  // 아래 세 문단은 식약처 허가 문서에 있는 형태다(자누메트정·뉴론틴캡슐 용법용량, 옵디보주 사용상의 주의사항).
  it.each([
    [
      "문장 속 부등호",
      "만약 CrCl &lt; 45 mL/min 또는 eGFR &lt; 45 mL/min/1.73m<sup>2</sup> 으로 신기능이 감소되는 경우",
      "만약 CrCl < 45 mL/min 또는 eGFR < 45 mL/min/1.73m2 으로 신기능이 감소되는 경우",
    ],
    [
      "부등호로 시작하는 표의 칸",
      "<table><tr><td>15 - 29</td><td>150 ~ 600</td></tr><tr><td>&lt; 15</td><td>150 ~ 300</td></tr></table>",
      "15 - 29 | 150 ~ 600\n< 15 | 150 ~ 300",
    ],
    ["꺾쇠로 묶은 소제목", "&lt;흑색종&gt;", "<흑색종>"],
  ])("%s를 태그로 보고 지우지 않는다", (_name, body, expected) => {
    const doc = `<DOC><SECTION><ARTICLE title=""><PARAGRAPH><![CDATA[${body}]]></PARAGRAPH></ARTICLE></SECTION></DOC>`;
    expect(docToText(doc)).toBe(expected);
  });

  it("제목에 이스케이프된 태그는 지운다", () => {
    const doc = '<DOC><SECTION><ARTICLE title="12. 의약품동등성시험 정보&lt;sup&gt;주1&lt;/sup&gt;"></ARTICLE></SECTION></DOC>';
    expect(docToText(doc)).toBe("12. 의약품동등성시험 정보주1");
  });

  it("두 번 이스케이프된 공백도 푼다", () => {
    expect(docToText("<DOC><PARAGRAPH>1일&amp;nbsp;3회</PARAGRAPH></DOC>")).toBe("1일 3회");
  });

  it("URL이면 링크 문구를 돌려준다", () => {
    expect(docToText("https://nedrug.mfds.go.kr/pbp/cmn/pdfDownload/1")).toContain("원문 문서 링크");
  });

  it("문자열이 아니거나 비어 있으면 빈 문자열", () => {
    expect(docToText(undefined)).toBe("");
    expect(docToText("  ")).toBe("");
  });

  it("DOC 구조가 없는 평문도 정리한다", () => {
    expect(docToText("감기<br/>몸살")).toBe("감기\n몸살");
  });
});

describe("decodeEntities", () => {
  it("이름·10진·16진 엔티티를 푼다", () => {
    expect(decodeEntities("&lt;a&gt; &amp; &#44032; &#xAC00;")).toBe("<a> & 가 가");
  });
});

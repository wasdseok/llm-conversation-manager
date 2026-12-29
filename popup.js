"use strict";

const isKorean = String(navigator.language || "").toLowerCase().startsWith("ko");
const translations = isKorean ? {
  title: "LLM 대화 관리자",
  subtitle: "지원 사이트를 연 뒤 ‘대화 관리’ 버튼을 사용하세요.",
  privacyTitle: "기기 안에서 안전하게 처리",
  privacyBody: "분석, 광고, 외부 서버, 쿠키 또는 인증 토큰 접근이 없습니다.",
  privacyLink: "개인정보처리방침 보기",
  disclaimer: "독립 확장 프로그램이며 OpenAI, Anthropic, Google과 제휴하지 않았습니다."
} : null;

if (translations) {
  document.documentElement.lang = "ko";
  document.querySelectorAll("[data-i18n]").forEach(element => {
    element.textContent = translations[element.dataset.i18n] || element.textContent;
  });
}

document.addEventListener("click", event => {
  const providerButton = event.target.closest("[data-url]");
  if (providerButton) {
    chrome.tabs.create({ url: providerButton.dataset.url });
    window.close();
    return;
  }

  if (event.target.closest("[data-action='privacy']")) {
    chrome.tabs.create({ url: chrome.runtime.getURL("privacy.html") });
    window.close();
  }
});

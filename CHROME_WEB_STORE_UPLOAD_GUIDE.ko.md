# Chrome 웹 스토어 업로드 가이드

대상 패키지: `llm-conversation-manager-1.2.1-chrome.zip`

## 1. 업로드 전에 반드시 완료할 것

- Chrome 웹 스토어 개발자 계정의 연락처 이메일과 2단계 인증을 확인합니다.
- 게시자 지원 이메일 또는 지원 URL을 정합니다.
- 개인정보처리방침은 https://wasdseok.github.io/llm-conversation-manager/privacy.html 에 게시되어 있습니다. `privacy.html`을 고치면 이 페이지도 함께 갱신합니다.
- ChatGPT, Claude, Gemini의 폐기용 대화로 `SUBMISSION_CHECKLIST.md`의 실사이트 테스트를 완료합니다.
- 사이트 DOM이 변경되어 삭제 메뉴를 검증하지 못하는 경우 공개 제출을 미루고 selector를 수정합니다.
- ChatGPT의 연속 indexed-turn 고속 경로와 ChatGPT fallback·Claude·Gemini의 단일 상→하 DOM 순회를 실제 폐기용 대화에서 검증합니다.
- 내보내기 임시 탭이 동시에 2개를 넘지 않고, 10분 안에 작은 선택의 형식을 바꿔 다시 내보낼 때 페이지 메모리 캐시를 사용하는지 확인합니다. 캐시는 최근 사용 기준 최대 250개·64 MiB입니다.
- `node --test`와 `node tools/validate.mjs`가 모두 통과하는지 확인합니다.
- `tools/package.ps1`로 최종 ZIP을 다시 생성합니다.

## 2. 개발자 대시보드

1. [Chrome 웹 스토어 개발자 대시보드](https://chrome.google.com/webstore/devconsole/)에서 **새 항목**을 만듭니다.
2. 스토어용 ZIP을 업로드합니다. ZIP을 열었을 때 최상위에 `manifest.json`이 있어야 합니다.
3. `STORE_LISTING.md`의 이름, 짧은 설명, 상세 설명, 카테고리, 비제휴 문구를 복사합니다.
4. `store-assets`의 아이콘, 1280×800 스크린샷, 440×280 소형 홍보 이미지, 선택 사항인 1400×560 마키 이미지를 등록합니다. 스크린샷은 한국어 등록정보에 `store-assets`의 3장, 영어 등록정보에 `store-assets/en`의 3장을 씁니다.

## 3. 개인정보 보호 관행

다음 항목은 대시보드의 현재 질문 문구에 맞춰 공개합니다.

- 웹사이트 콘텐츠
- 개인 통신
- 사용자 생성 콘텐츠
- 기능에 필요한 대화 URL·식별자 형태의 웹 탐색 활동
- 교차 계정·작업공간 오작동 방지에만 쓰는 일시적 불투명 사용자/작업공간 식별자

로컬 처리도 데이터 처리에 포함됩니다. “데이터를 처리하지 않음”으로 답하면 안 됩니다. 대화 본문에는 사용자가 입력한 민감한 내용이 포함될 수 있으므로, 대시보드의 최신 정의를 확인해 필요한 범주를 빠짐없이 선택합니다.

데이터 사용 답변:

- 확장 프로그램의 단일 목적을 제공하는 데만 사용
- 판매·광고·신용평가·프로파일링에 사용하지 않음
- 개발자 서버·분석 도구·사람의 검토로 전송하지 않음
- 성공한 정규화 추출은 형식 재내보내기를 위해 페이지 메모리에서 10분 동안만 재사용하며 최근 사용 기준 최대 250개·64 MiB로 제한하고, 확장 프로그램 저장소·브라우저 동기화에는 저장하지 않음
- 원격 실행 코드를 사용하지 않음
- Limited Use 인증 완료

개인정보처리방침 URL에 https://wasdseok.github.io/llm-conversation-manager/privacy.html 을 지정하고 실제로 로그인 없이 열리는지 확인합니다.

## 4. 권한 설명

사이트 접근은 다음 세 호스트로만 제한됩니다.

- `https://chatgpt.com/*`
- `https://claude.ai/*`
- `https://gemini.google.com/*`

용도는 현재 열린 대화 목록 탐색, 사용자가 선택한 대화의 렌더링된 DOM 기반 로컬 내보내기, 명시적으로 확인한 삭제를 사이트 기본 UI로 수행하는 것입니다. `<all_urls>`, 쿠키, 인증 토큰, 방문 기록, 다운로드, 디버거 권한은 요청하지 않습니다. ChatGPT, Claude, Gemini의 비공개 API나 인증 세션 endpoint를 호출하지 않습니다.

## 5. 심사자 테스트 안내

`STORE_LISTING.md`의 **Reviewer test instructions**를 입력합니다. 다음을 분명히 적습니다.

- 확장 프로그램 자체 계정은 필요 없음
- 각 타사 서비스의 일반 테스트 계정과 폐기용 대화가 필요함
- 우측 아래 **Manage chats / 대화 관리** 버튼에서 시작
- 현재 열린 목록의 범위만 스캔하며 프로젝트·Gem·보관함은 별도 화면에서 다시 스캔
- ChatGPT는 연속 indexed-turn 증거가 렌더링 경계를 덮고 목록 끝 안정화 확인을 통과할 때만 전체 순회를 생략하며, 그 밖의 대화는 한 번만 위에서 아래로 DOM을 순회함
- 내보내기 임시 탭은 동시에 최대 2개이며, 10분 안의 형식 재내보내기는 최대 250개·64 MiB의 페이지 메모리 캐시를 사용함
- `bounded-indexed`와 `bounded-rendered`는 현재 렌더링된 분기의 증거 수준일 뿐 계정 전체·모든 분기의 완전성 보장이 아님
- 경로 변경, 스트리밍, 메시지 창 겹침, 마지막 창 검증이 실패하면 해당 내보내기 항목을 실패 처리함
- 삭제 전 체크박스와 정확한 `DELETE 1` 문구가 필요함
- 삭제는 병렬화하지 않고 한 건씩 처리함
- 삭제 후 정확한 URL을 다시 불러 결과를 독립 확인함
- DOM을 안전하게 식별하지 못하면 남은 삭제 큐를 중단함

## 6. 제출

- 배포 지역과 공개/비공개 범위를 선택합니다.
- 거래자/비거래자 정보를 사실대로 입력합니다.
- 모든 필수 항목의 경고가 사라졌는지 확인한 뒤 심사에 제출합니다.
- 심사 중에는 개인정보처리방침 URL과 지원 연락처를 변경하거나 비공개로 만들지 않습니다.

## 공식 문서

- [개발자 프로그램 정책](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [2026년 7월 정책 업데이트](https://developer.chrome.com/blog/cws-policy-updates-2026)
- [사용자 데이터 FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/)
- [권한 선언](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [원격 호스팅 코드](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code)
- [확장 프로그램 제출 준비](https://developer.chrome.com/docs/webstore/prepare)
- [이미지 지침](https://developer.chrome.com/docs/webstore/images)

정책은 변경될 수 있으므로 실제 제출 직전에 공식 문서를 다시 확인합니다.

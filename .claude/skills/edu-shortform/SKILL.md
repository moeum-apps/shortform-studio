---
name: edu-shortform
description: 초·중등 과학/지리/일반상식 학습 영상을 만든다. 주제를 받아 10분 롱폼(16:9, 챕터 구조)과 챕터별 세로 숏폼(9:16)을 대본→TTS→장면(HTML)→렌더링으로 제작. "숏폼 만들어줘", "롱폼 만들어줘", "학습 영상", "지식 영상" 요청에 사용.
---

# 학습 숏폼/롱폼 제작 스킬

도구 위치: `.claude/skills/edu-shortform/tools/` (이하 TOOLS). 프로젝트는 `projects/<이름>/`에 만든다.
예시 완성 프로젝트: `projects/hangang/` (한국의 강, 10챕터, 10분 5초). 새 프로젝트는 이걸 본떠 만든다.

## 원칙 (꼭 지킬 것)
1. **정확성 최우선.** 교과서 수준으로 확실한 사실만. 애매한 수치·연도는 빼거나 사용자에게 확인 요청. 숫자는 최종 보고 때 목록으로 따로 알려준다.
2. **챕터는 혼자서 완결.** 각 챕터에 훅→개념→설명→한 줄 정리. 챕터 안에서 "앞에서 말했듯이" 금지 (숏폼으로 잘라 쓰기 때문).
3. **롱폼 첫 문장(lead)과 숏폼 첫 문장(hook)을 따로** 쓴다. lead는 "세 번째. ~일까요?", hook은 "~알고 계셨나요?"처럼 강하게.
4. **화면이 지루하지 않게.** 같은 장면 타입 3번 연속 금지. 챕터당 사진 1~2장 + 그래프/카드/다이어그램 섞기.
5. **사진은 자유 이용 라이선스만** (위키미디어 공용 CC/PD). 출처는 credits.json에 자동 기록 → 설명란 파일에 들어감. 커뮤니티·방송 캡처 사용 금지(저작권).
6. 토큰 절약: 사진 후보는 시트 한 장으로 모아서 한 번에 보고 고른다. 미리보기도 여러 장을 한 이미지로 합쳐서 본다.

## 기본 설정
- 음성: edge-tts `ko-KR-SunHiNeural`. 롱폼 `+10%`, 숏폼 `+30%` (사용자가 "느리다"고 함).
- 롱폼: 1920×1080, 챕터 10개 × 약 1분 = 10분. 숏폼: 1080×1920, 챕터 하나 = 40~60초.
- 폰트: Pretendard (TOOLS/node_modules). 챕터마다 강조색이 바뀜.

## 순서
1. **기획**: 주제 → 10개 질문(챕터) 목록을 사용자에게 먼저 보여주고 OK 받기.
2. **대본**: `projects/<이름>/content.json` 작성 (형식은 hangang 참고).
   - 최상위: title, label, voice, rate, intro[], chapters[], outro[]
   - chapter: id, title, lead, hook, beats[]
   - beat 공통: `v`(장면 타입), `text`(읽을 문장 = 자막)
   - 장면 타입: `big`{kicker,big("*강조*")}, `list`{kicker,items}, `bars`{kicker,rows[[이름,값,표시]],max}, `stat`{kicker,rows[[이름,숫자,(단위)]]}, `cards`{kicker,items[[제목,설명]]}, `photo`{key,q(영문 검색어),cap}, `vs`{left{key,q,label},right{...}}, `slope`/`terrace`(전용 다이어그램 예시 — 새 주제면 render.js의 C 객체에 새 SVG 타입 추가)
3. **음성**: 프로젝트 폴더에서 `node TOOLS/tts.js` → 총 길이 출력. 롱폼 10분이 안 되면 장면 추가 또는 rate 조정.
4. **사진**: photo/vs 의 key·q로 `python3 TOOLS/photos.py search <key> "<q>"` → `photos/cand/<key>_sheet.jpg` 보고 → `python3 TOOLS/photos.py pick <key> <번호>`.
   - 위키미디어가 429(요청 과다)를 자주 줌: 순차 실행, 백그라운드로 돌리고 기다리기. 맞는 사진 없으면 그래픽 장면으로 교체.
   - 엉뚱한 사진(다른 나라 등) 주의: 후보 json의 title 확인.
5. **미리보기**: `PREVIEW=i3,i8 node TOOLS/render.js long x.mp4` → `_build/p_i3.jpg` (i번째 장면). 여러 장 합쳐서 확인.
6. **렌더링**: `node TOOLS/render.js long <출력>.mp4` (10분 영상 약 5분, WORKERS=3). 결과와 함께 `<출력>_description.txt`(챕터 타임스탬프 + 사진 출처) 생성.
7. **숏폼**: render.js에 `short <챕터id>` 모드는 **아직 미구현**. 구현 방법: 같은 content.json의 해당 챕터 hook + beats를 타임라인으로, 1080×1920 뷰포트, 세로용 CSS(상단 고정 제목, 하단 자막). 참고 구현: `reference/short_v2_*` (세로 숏폼 첫 버전). 숏폼은 rate +30%로 tts.js에 별도 캐시가 생기게 할 것.

## 환경 메모
- 필요: Node 18+, Python 3, ffmpeg, `pip install edge-tts`, Playwright Chromium (`npm i -g playwright && npx playwright install chromium`), TOOLS에서 `npm i`.
- 클라우드 세션이면 네트워크 허용 필요: speech.platform.bing.com, commons.wikimedia.org, upload.wikimedia.org, thumb.wikimedia.org. edge-tts는 프록시 환경에서 `--proxy` 필요(tts.js가 HTTPS_PROXY 있으면 자동 처리).
- 배경음악: 아직 없음. 사용자가 음원(유튜브 오디오 보관함 등)을 주면 ffmpeg sidechaincompress로 목소리 나올 때 줄여서 깔기.

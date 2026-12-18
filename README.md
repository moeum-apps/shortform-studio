# shortform-studio

학습 롱폼/숏폼 자동 제작 도구 (클로드 코드 스킬).

## 쓰는 법
1. 압축을 푼 폴더를 클로드 코드로 연다.
2. "물의 비밀 주제로 롱폼 만들어줘" / "hangang 프로젝트에서 숏폼 10편 뽑아줘" 처럼 요청.
   → 클로드가 `.claude/skills/edu-shortform/SKILL.md` 순서대로 진행.

## 처음 한 번 설치 (PC에서)
- Node.js, Python, ffmpeg 설치 (윈도우: `winget install OpenJS.NodeJS Python.Python.3.12 Gyan.FFmpeg`)
- `pip install edge-tts`
- `npm i -g playwright` 후 `npx playwright install chromium`
- `cd .claude/skills/edu-shortform/tools` 에서 `npm i`
(클로드 코드에게 "설치해줘"라고 해도 됨)

## 폴더
- `.claude/skills/edu-shortform/` 스킬 설명서 + 도구
- `projects/hangang/` 예시: 한국의 강 10가지 질문 (대본, 사진 16장, 음성 캐시, 출처)

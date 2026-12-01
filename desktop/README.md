# 컴퓨터용 앱 (Windows 설치 파일)

`public/` 게임을 Electron 앱 안에 넣어 인터넷 없이 돌아가는 Windows 설치 파일을 만든다.
`main`에 게임 파일이 바뀌면 GitHub Actions(`.github/workflows/desktop.yml`)가 windows 컴퓨터에서 설치 파일을 새로 만들어
[Releases의 windows](../../releases/tag/windows)에 `korea-worldbox-setup.exe`로 올린다.

- 게임은 `app://game/` 주소로 열린다. 주소가 늘 같아서 새 버전을 덮어 깔아도 저장한 세계가 남는다.
- 서명하지 않은 설치 파일이라 처음 실행할 때 "Windows의 PC 보호" 창이 뜬다. "추가 정보" → "실행"을 누르면 된다.
- 손으로 만들려면(Windows에서): `cd desktop && npm install && rm -rf www && cp -r ../public www && npx electron-builder --win nsis`

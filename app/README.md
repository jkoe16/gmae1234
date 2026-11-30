# 안드로이드 앱(APK)

`public/` 폴더의 게임을 그대로 앱 안에 넣어 인터넷 없이 돌아가는 APK를 만든다.
`main`에 게임 파일이 바뀌어 올라가면 GitHub Actions(`.github/workflows/apk.yml`)가 APK를 새로 만들어
[Releases의 android](../../releases/tag/android)에 `korea-worldbox.apk`로 올린다.

- `debug.keystore`: APK 서명 열쇠. 늘 같은 열쇠로 서명해야 휴대폰에서 지우지 않고 새 버전으로 덮어 깔 수 있다(저장한 세계도 남는다). 구글 플레이에 올릴 때는 따로 비밀 열쇠를 만들어 써야 한다.
- 손으로 만들려면: `cd app && npm install && rm -rf www && cp -r ../public www && npx cap add android && cd android && ./gradlew assembleDebug`

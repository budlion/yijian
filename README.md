# Yijian · 弈间

[![Verify](https://github.com/budlion/yijian/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/budlion/yijian/actions/workflows/verify.yml)
[Apache-2.0](LICENSE) · [简体中文](README.zh-CN.md)

Yijian brings eight offline board games to iPad, Mac, iPhone, Android and desktop browsers. Play against the computer, share a screen with friends, or work through 33 guided puzzles. Games and preferences stay on your device.

**English is the default language.** Use **Settings → Language** to switch between English and Simplified Chinese. The app remembers your choice.

## Play

| Game | Players | At the table |
| --- | --- | --- |
| Go | 2 | 9×9, 13×13 or 19×19, handicap, komi, byo-yomi, area scoring and SGF export |
| Gomoku | 2 | Connect five stones on a 15×15 board |
| Xiangqi | 2 | Move across the river and protect your general |
| Chess | 2 | Rotate a 3D board, inspect the pieces or switch to an overhead view |
| Chinese Checkers | 2, 3, 4 or 6 | Race ten marbles across a 121-hole star |
| Reversi | 2 | Flank discs to turn them over |
| Kalah | 2 | Sow seeds and capture them in your store |
| Checkers | 2 | Make forced captures and chain jumps |

### Chinese Checkers

Choose **Players** to preview the colors in play. With **Pass & play**, everyone takes a turn on the same device. With **Computer**, choose your color for a multiplayer game and the computer plays every other seat. Amber starts. Turns proceed clockwise, with a separate clock for each seat.

Move one space or hop over an adjacent marble of any color. For a chain of jumps, select the final hole. The outlined camp opposite your starting point is your goal. The first player to fill that camp wins. An opponent's marbles that remain in their own starting camp count as occupied spaces.

Use **History** to filter Chinese Checkers games by player count, resume a game or review moves. Older two-player records remain playable.

## Run locally

```sh
git clone https://github.com/budlion/yijian.git
cd yijian
python3 -m http.server 8000 --bind 127.0.0.1 --directory Web
```

Open the [local board](http://127.0.0.1:8000/) or open `Web/index.html` directly. The game runs without npm or a remote service.

- **macOS 13+** — Open `Yijian.xcodeproj` and run the `YijianMac` scheme. Keep both App Sandbox and the WebKit network client entitlement enabled. The embedded page loads from the app bundle.
- **iPadOS and iOS 16+** — Use the `YijianPad` scheme. Configure your development team and bundle identifier for a physical device.
- **Android** — Use JDK 17 or 21. Point `ANDROID_HOME` at an SDK with platform 36 and Build Tools 35.0.0. The app needs a modern WebView with Web Audio and WebGL.

```sh
dest="$(mktemp -d)"
bash Android/build.sh "$dest"
python3 Tests/check-package.py "$dest/Yijian-debug.apk"
```

## Development and testing

The game lives in `Web/`. The Apple shells use WKWebView and the Android shell uses WebView. Rebuild the native target after changing its bundled files. The checked-in Xcode project can be regenerated with XcodeGen from `project.yml`.

After editing the game engines, rebuild the self-contained offline worker and run the checks from the project root.

```sh
node Web/ai-runner.js --pack
node Web/ai-runner.js --check
npm test
npm ci --ignore-scripts
npm run test:ui
```

The [verification workflow](.github/workflows/verify.yml) uses Node.js 24, Python 3 and Chrome. The UI suite runs with isolated storage. It covers language switching, player counts, moves, clocks, replay, undo, autosave and offline AI. On a Mac with Xcode, run `bash Tests/build-apple.sh "$(mktemp -d)"` to compile and check the Mac, iOS simulator and device bundles. The workflow does not publish builds.

The AI is intended for casual games. Players mark dead stones at the end of a Go game. Check haptics, audio timing and frame rates on physical devices.

## License

Original code and assets are available under the [Apache License 2.0](LICENSE). [Three.js](Web/three.LICENSE), [chess.js](Web/chess.LICENSE) and the bundled fonts retain their own licenses. See [NOTICE](NOTICE) for the complete list and [the Chinese development notes](README.zh-CN.md) for font sources and earlier changes.

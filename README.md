# Pro Billiards

基于 **Three.js + TypeScript + Capacitor** 构建的跨平台美式 8 球桌球游戏，支持 PC 浏览器与 Android 移动端运行，并内置原生局域网联机对战与多人观战功能。

## 核心特性

- **真实 3D 台球物理**：240Hz 子步进物理模拟，支持高低杆、左右加塞（English）、扎杆弧线球（Masse）、库边弹性与 WPA 标准袋口碰撞。
- **三挡瞄准辅助 & 控力系统**：提供「完全辅助 / 仅辅助线 / 无辅助」三挡切换，支持锁力微调、上次力度记忆刻度与 3D 球杆下方实时力度条。
- **赛事级场馆表现**：3 套台呢主题、4 款球杆皮肤、动态 3D LED 场馆计分大屏、仿真裁判动作反馈、观众席欢呼，以及桌底可见的电动机械回球传送系统与前部镂空回球滑槽。
- **第一人称自由漫游**：支持广角自由走位、大幅度升降观察（可俯瞰全场或钻入桌底近距离观看机械回球）。
- **本地局域网联机与观战**：内置纯 Java RFC 6455 WebSocket 服务端与 UDP 自动搜房（无需外部服务器），支持 2 名选手实时对战 + 多名观战者自由切换「跟随选手 / 自由漫游」视角，选手与漫游观战者均以悬浮 3D 笑脸形象同步呈现。

## 快速开始

### 1. 本地 Web 调试

```bash
npm install
npm run dev
```

浏览器访问 `http://localhost:5173/` 即可体验。

### 2. 构建 Android APK

前置依赖：JDK 17+、Android SDK（API 34）。

```bash
# 构建前端资源并同步至 Android 工程
npm run cap:sync

# 编译调试版 APK（输出：android/app/build/outputs/apk/debug/Billiards-v1.0.0.apk）
cd android
./gradlew assembleDebug
```

Windows PowerShell 下使用 `.\gradlew.bat assembleDebug`。

## 项目结构

```text
├── src/
│   ├── main.ts                  # UI 交互、触控/摇杆与联机大厅逻辑
│   ├── styles.css               # 桌面与移动横屏自适应样式
│   └── game/
│       ├── PoolGame.ts          # 比赛主循环、状态机与联机同步
│       ├── physics/             # 3D 台球物理与精准预测引擎
│       ├── graphics/            # Three.js 场景、程序化贴图、裁判与观众
│       ├── rules/               # WPA 美式 8 球规则裁判
│       ├── ai/                  # 三档难度 AI 决策
│       ├── audio/               # Web Audio 实时音效合成
│       ├── net/                 # 局域网联机客户端协议
│       └── native/              # Capacitor 移动端原生桥接
├── android/
│   └── app/src/main/java/com/probilliards/pool/
│       ├── MainActivity.java          # 沉浸全屏与插件注册
│       └── LanMultiplayerPlugin.java  # 原生局域网 WebSocket + UDP 搜房插件
├── capacitor.config.ts          # Capacitor 打包配置 (com.probilliards.pool)
└── index.html
```

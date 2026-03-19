# Gemini Live API Voice Chat (Electron)

Gemini Live APIを使ったリアルタイム音声会話のミニマル実装。

## セットアップ

```bash
npm install
```

## APIキーの設定

`.env.example` を `.env` にコピーして、Gemini APIキーを設定:

```bash
cp .env.example .env
```

## 起動

```bash
npm start
```

## 構成

| ファイル | 役割 |
|---|---|
| `main.js` | Electron メイン + Gemini Live API 接続 |
| `preload.js` | IPC ブリッジ |
| `index.html` | UI + マイク入力 + 音声再生 |
| `mic-processor.js` | AudioWorklet マイクキャプチャ |

## 技術ポイント

- マイク入力: `AudioWorklet` (16kHz PCM)
- 音声再生: `AudioBufferSourceNode` スケジュール再生 (24kHz PCM)
- AI発話中はマイクミュート → 再生完了後500ms待って解除

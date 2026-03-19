const path = require('path');
const fs = require('fs');

// .envを手動読み込み（dotenvがなくても動くように）
try {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
        const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
        for (const line of lines) {
            const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
            if (m && !process.env[m[1]]) {
                process.env[m[1]] = (m[2] || '').replace(/^["']|["']$/g, '');
            }
        }
    }
} catch (e) { console.error('.env load error:', e.message); }

const { app, BrowserWindow, ipcMain } = require('electron');
const { GoogleGenAI, Modality } = require('@google/genai');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const LIVE_MODEL = 'gemini-2.5-flash-native-audio-preview-12-2025';

console.log('[Init] API key length:', GEMINI_API_KEY.length);

if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY が見つかりません。.envファイルを確認してください。');
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

let liveSession = null;
let win = null;

function createWindow() {
    win = new BrowserWindow({
        width: 500, height: 400,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    win.loadFile('index.html');
}

async function connectLive(voiceName) {
    if (liveSession) {
        try { liveSession.close(); } catch (e) {}
        liveSession = null;
    }
    try {
        const systemPrompt = `あなたは「ずんだもん」。一人称は「ボク」。語尾は「〜なのだ」「〜のだ」。可愛らしく生意気。
リアルタイム音声会話中。短く答える（1〜2文）。`;

        const config = {
            responseModalities: [Modality.AUDIO],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
        };

        // 声の指定
        if (voiceName) {
            config.speechConfig = {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName }
                }
            };
            console.log('[Live] Voice:', voiceName);
        }

        liveSession = await ai.live.connect({
            model: LIVE_MODEL,
            config,
            callbacks: {
                onopen: () => {
                    console.log('[Live] 接続完了');
                    if (win) win.webContents.send('status', '接続完了');
                },
                onmessage: (message) => {
                    if (!win) return;
                    // 音声応答
                    if (message.serverContent?.modelTurn?.parts) {
                        for (const part of message.serverContent.modelTurn.parts) {
                            if (part.inlineData?.mimeType?.startsWith('audio/')) {
                                win.webContents.send('audio-chunk', part.inlineData.data);
                            }
                        }
                    }
                    // 出力トランスクリプション
                    if (message.serverContent?.outputTranscription?.text) {
                        const t = message.serverContent.outputTranscription.text;
                        console.log('[Live] AI:', t);
                        win.webContents.send('transcript-out', t);
                    }
                    // 入力トランスクリプション
                    if (message.serverContent?.inputTranscription?.text) {
                        console.log('[Live] User:', message.serverContent.inputTranscription.text);
                        win.webContents.send('transcript-in', message.serverContent.inputTranscription.text);
                    }
                    // ターン完了
                    if (message.serverContent?.turnComplete) {
                        win.webContents.send('turn-complete');
                    }
                },
                onerror: (e) => {
                    console.error('[Live] エラー:', e.message || e);
                    if (win) win.webContents.send('status', 'エラー: ' + (e.message || ''));
                },
                onclose: (e) => {
                    console.log('[Live] 切断:', JSON.stringify(e || {}));
                    liveSession = null;
                    if (win) win.webContents.send('status', '切断');
                },
            },
        });
        return { ok: true };
    } catch (err) {
        console.error('[Live] 接続失敗:', err.message);
        liveSession = null;
        return { ok: false, error: err.message };
    }
}

ipcMain.handle('connect', async (_event, voiceName) => connectLive(voiceName));

ipcMain.handle('disconnect', async () => {
    if (liveSession) {
        try { liveSession.close(); } catch (e) {}
        liveSession = null;
    }
    return { ok: true };
});

ipcMain.on('mic-audio', (_event, base64Pcm) => {
    if (liveSession) {
        try {
            liveSession.sendRealtimeInput({
                audio: { data: base64Pcm, mimeType: 'audio/pcm;rate=16000' },
            });
        } catch (e) {
            console.error('[Live] 音声送信エラー:', e.message);
        }
    }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

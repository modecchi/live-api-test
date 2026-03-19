const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    connect: (voice) => ipcRenderer.invoke('connect', voice),
    disconnect: () => ipcRenderer.invoke('disconnect'),
    sendAudio: (base64) => ipcRenderer.send('mic-audio', base64),
    onAudioChunk: (cb) => ipcRenderer.on('audio-chunk', (_e, data) => cb(data)),
    onTranscriptOut: (cb) => ipcRenderer.on('transcript-out', (_e, text) => cb(text)),
    onTranscriptIn: (cb) => ipcRenderer.on('transcript-in', (_e, text) => cb(text)),
    onTurnComplete: (cb) => ipcRenderer.on('turn-complete', () => cb()),
    onStatus: (cb) => ipcRenderer.on('status', (_e, msg) => cb(msg)),
});

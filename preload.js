const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  executePython: (scriptName) => ipcRenderer.invoke('execute-python', scriptName),
  resetIdleTimer: () => ipcRenderer.send('reset-idle-timer'),
  sendWakewordDetected: () => ipcRenderer.send("wakeword-detected"),

  // This allows the renderer to listen for detection messages
  onWakewordDetected: (callback) => ipcRenderer.on("wakeword-detected", callback),
//  onWakewordDetected: (callback) => ipcRenderer.on('wakeword-detected', callback),
  onStartRecording: (callback) => ipcRenderer.on('start-recording', callback),
  // startRecordingAndProcessing: () => ipcRenderer.invoke('start-record-process'),
  recordWav: () => ipcRenderer.invoke('record-wav'),
  processWav: () => ipcRenderer.invoke('process-wav'),
  setVolume: (value) => ipcRenderer.send('set-volume', value),
  setBrightness: (value) => ipcRenderer.send('set-brightness', value),
  sendText: (text) => ipcRenderer.invoke('send-text', text),
  getRooms: () => loadRooms(),
  getRooms: () => ipcRenderer.invoke('get-rooms'),
  runScript: (scriptName) => ipcRenderer.invoke('run-script', scriptName),
});



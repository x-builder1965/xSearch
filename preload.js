// -- preload.js -------------------------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.11.0';
// ---------------------------------------------------------------------
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    openDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
    openFiles: () => ipcRenderer.invoke('dialog:openFiles'),
    collectMediaFiles: (dirPath) => ipcRenderer.invoke('app:collectMediaFiles', dirPath),
    fastSyncDirectory: (dirPath, items) => ipcRenderer.invoke('fast:syncDirectory', dirPath, items),
    onScanProgress: (callback) => ipcRenderer.on('scan:progress', (event, data) => callback(data)),
    onScanToast: (callback) => ipcRenderer.on('scan:toast', (event, data) => callback(data)),
    onScanItem: (callback) => ipcRenderer.on('scan:item', (event, item) => callback(item)),
    cancelScan: () => ipcRenderer.invoke('scan:cancel'),
    savePlaylist: (items) => ipcRenderer.invoke('save-playlist', items),
    exportSettings: (data) => ipcRenderer.invoke('export-settings', data),
    importSettings: () => ipcRenderer.invoke('import-settings'),
    selectPlayerApp: (appType) => ipcRenderer.invoke('dialog:selectPlayerApp', appType),
    openExternalUrl: (url) => ipcRenderer.invoke('shell:openExternalUrl', url),
    launchPlayer: (data) => ipcRenderer.invoke('app:launchPlayer', data),
    playSelectedPlaylists: (data) => ipcRenderer.invoke('app:playSelectedPlaylists', data),
    showInFolder: (data) => ipcRenderer.invoke('app:showInFolder', data),
    editPlaylistFiles: (data) => ipcRenderer.invoke('app:editPlaylistFiles', data),
    deletePlaylistFiles: (data) => ipcRenderer.invoke('app:deletePlaylistFiles', data),
    readPlaylistEntries: (payload) => ipcRenderer.invoke('app:readPlaylistEntries', payload),
    searchMediaFiles: (payload) => ipcRenderer.invoke('app:searchMediaFiles', payload),
    applyPlaylistUpdatePlans: (plans) => ipcRenderer.invoke('app:applyPlaylistUpdatePlans', plans),
    writePlaylistEntries: (payload) => ipcRenderer.invoke('app:writePlaylistEntries', payload)
});

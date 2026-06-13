const { app, BrowserWindow, ipcMain } = require("electron");
const { execFile } = require("node:child_process");
const path = require("node:path");

const TARGET_DRIVES = ["C:", "D:", "E:"];

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 760,
    minHeight: 520,
    backgroundColor: "#f5f7fb",
    title: "Drive Capacity Viewer",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile("index.html");
}

function queryDriveInfo() {
  const script = [
    "$drives = [System.IO.DriveInfo]::GetDrives()",
    "| Where-Object { @('C:\\','D:\\','E:\\') -contains $_.Name -and $_.DriveType -eq 'Fixed' -and $_.IsReady }",
    "| Select-Object @{Name='DeviceID';Expression={$_.Name.TrimEnd('\\')}}, @{Name='Size';Expression={$_.TotalSize}}, @{Name='FreeSpace';Expression={$_.AvailableFreeSpace}};",
    "$drives | ConvertTo-Json -Compress"
  ].join(" ");

  return new Promise((resolve, reject) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      { windowsHide: true, timeout: 20000 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || error.message));
          return;
        }

        const raw = stdout.trim();
        let parsed = [];

        if (raw.length > 0) {
          try {
            parsed = JSON.parse(raw);
          } catch (parseError) {
            reject(new Error("Unable to parse drive capacity data."));
            return;
          }
        }

        const rows = Array.isArray(parsed) ? parsed : [parsed];
        const found = new Map(rows.filter(Boolean).map((drive) => [drive.DeviceID, drive]));

        resolve(
          TARGET_DRIVES.map((letter) => {
            const drive = found.get(letter);

            if (!drive) {
              return {
                letter,
                detected: false,
                totalBytes: 0,
                freeBytes: 0,
                usedBytes: 0,
                usedPercent: 0
              };
            }

            const totalBytes = Number(drive.Size) || 0;
            const freeBytes = Number(drive.FreeSpace) || 0;
            const usedBytes = Math.max(totalBytes - freeBytes, 0);
            const usedPercent = totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0;

            return {
              letter,
              detected: true,
              totalBytes,
              freeBytes,
              usedBytes,
              usedPercent
            };
          })
        );
      }
    );
  });
}

app.whenReady().then(() => {
  ipcMain.handle("drives:get", queryDriveInfo);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

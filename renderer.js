const refreshButton = document.querySelector("#refreshButton");
const statusText = document.querySelector("#statusText");
const driveGrid = document.querySelector("#driveGrid");

const DRIVE_LABELS = ["C:", "D:", "E:"];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 GB";
  }

  const gib = bytes / 1024 ** 3;

  if (gib >= 1024) {
    return `${(gib / 1024).toFixed(2)} TB`;
  }

  return `${gib.toFixed(1)} GB`;
}

function createEmptyCard(letter) {
  return `
    <article class="drive-card drive-card--missing">
      <div class="drive-header">
        <h2>${letter}</h2>
        <span class="drive-badge">未检测到</span>
      </div>
      <p class="missing-copy">这个盘符当前不存在，或不是固定磁盘。</p>
      <div class="meter" aria-hidden="true"><span style="width: 0%"></span></div>
    </article>
  `;
}

function createDriveCard(drive) {
  const usedPercent = Math.min(Math.max(drive.usedPercent, 0), 100);

  return `
    <article class="drive-card">
      <div class="drive-header">
        <h2>${drive.letter}</h2>
        <span class="drive-badge">${usedPercent.toFixed(1)}% 已用</span>
      </div>
      <div class="capacity-main">
        <span class="capacity-value">${formatBytes(drive.freeBytes)}</span>
        <span class="capacity-label">剩余容量</span>
      </div>
      <div class="meter" aria-label="${drive.letter} 已用 ${usedPercent.toFixed(1)}%">
        <span style="width: ${usedPercent}%"></span>
      </div>
      <dl class="stats">
        <div>
          <dt>总容量</dt>
          <dd>${formatBytes(drive.totalBytes)}</dd>
        </div>
        <div>
          <dt>已用容量</dt>
          <dd>${formatBytes(drive.usedBytes)}</dd>
        </div>
      </dl>
    </article>
  `;
}

function renderSkeleton() {
  driveGrid.innerHTML = DRIVE_LABELS.map(
    (letter) => `
      <article class="drive-card drive-card--loading">
        <div class="drive-header">
          <h2>${letter}</h2>
          <span class="drive-badge">读取中</span>
        </div>
        <div class="skeleton skeleton-title"></div>
        <div class="skeleton skeleton-meter"></div>
        <div class="skeleton skeleton-line"></div>
      </article>
    `
  ).join("");
}

function renderDrives(drives) {
  const byLetter = new Map(drives.map((drive) => [drive.letter, drive]));

  driveGrid.innerHTML = DRIVE_LABELS.map((letter) => {
    const drive = byLetter.get(letter);
    return drive && drive.detected ? createDriveCard(drive) : createEmptyCard(letter);
  }).join("");
}

async function loadDrives() {
  refreshButton.disabled = true;
  statusText.textContent = "正在读取系统磁盘容量...";
  renderSkeleton();

  try {
    const drives = await window.diskApi.getDrives();
    renderDrives(drives);
    statusText.textContent = "读取完成。再次点击按钮可以刷新容量。";
  } catch (error) {
    driveGrid.innerHTML = "";
    statusText.textContent = `读取失败：${error.message || "未知错误"}`;
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", loadDrives);
renderDrives(DRIVE_LABELS.map((letter) => ({ letter, detected: false })));

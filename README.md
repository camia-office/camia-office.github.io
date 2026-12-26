# CAMIA 3D Office

靜態網頁，放在 GitHub Pages 即可開啟。畫面是總裁核准的晨光 3D 辦公室，搭配輕量非同步循環影片、九位夥伴走過來回報片段、名牌與狀態氣泡。

## 檔案

- `index.html`：頁面結構
- `css/office.css`：畫面樣式
- `js/office.js`：循環影片、回報片段、名牌、狀態氣泡與任務卡
- `assets/camia-office-main.jpg`：2K 主圖
- `assets/camia-office-ambient-loop-async-720p.mp4`：非同步循環影片
- `assets/clips/clip_<id>.mp4`：九位夥伴的走過來回報片段
- `assets/camia-logo.png`：金色玫瑰標誌
- `tasks.json`：夥伴任務
- `skills_progress.json`：每日小技能進度表
- `browser_task.json`：瀏覽器任務即時進度
- `config.js`：重新整理間隔

## 使用

用瀏覽器打開 `index.html`，或放到 GitHub Pages。點場景中的夥伴、名牌、名冊按鈕或狀態氣泡，會播放該位夥伴的回報片段並打開任務卡。右上角「隱藏名牌」會同時收起名牌、名冊與氣泡。

# CAMIA 辦公室

靜態網頁，放在 GitHub Pages 即可開啟。畫面是總裁核准的晨光辦公室，搭配循環影片、九位夥伴回報片段、名牌與狀態氣泡。辦公室下方是全隊分工、工作表、五步工作流程與自動化分級。

## 檔案

- `index.html`：頁面結構
- `css/office.css`：畫面樣式
- `js/office.js`：循環影片、回報片段、名牌、狀態氣泡與任務卡
- `js/team.js`：全隊分工頁的捷徑與夥伴卡片
- `assets/camia-office-main.jpg`：主圖
- `assets/camia-office-ambient-loop-v8-1080p.mp4`：循環影片
- `assets/clips/clip_<id>.mp4`：九位夥伴的回報片段
- `assets/avatars/`：從辦公室主圖裁出的夥伴頭像
- `assets/camia-logo.png`：金色玫瑰標誌
- `assets/camia-rose-logo-gold.png`：透明金色玫瑰標誌
- `assets/bgm-sunny-magic-instrumental.m4a` / `.mp3`：全站循環純伴奏
- `tasks.json`：夥伴任務
- `skills_progress.json`：每日小技能進度表
- `browser_task.json`：瀏覽器任務即時進度
- `config.js`：重新整理間隔

## 使用

用瀏覽器打開 `index.html`，或放到 GitHub Pages。先點「進入 CAMIA 辦公室」打開雙門並開始循環配樂，再點場景中的夥伴、名牌、名冊按鈕或狀態氣泡，會播放該位夥伴的回報片段並打開任務卡。往下捲可以看到全隊分工、工作表、工作流程與自動化分級。右上角「隱藏名牌」會同時收起名牌、名冊與氣泡。右上角可切換配樂靜音或播放。

# Focus Flow

手機優先的番茄鐘網頁版，包含：

- 番茄鐘計時
- 待辦清單與優先級
- 行事曆安排
- 專注時長紀錄
- `localStorage` 本地儲存

## 本機開啟

直接打開 `index.html` 即可使用。

## 部署到 Vercel

1. 把整個資料夾上傳到 GitHub。
2. 到 Vercel 匯入這個 repo。
3. Framework Preset 選 `Other`。
4. Build Command 留空。
5. Output Directory 留空或填 `.`。
6. 部署完成後就會拿到正式網址。

## 部署到 Netlify

1. 把整個資料夾上傳到 GitHub。
2. 到 Netlify 建立新站點並連接 repo。
3. Build command 留空。
4. Publish directory 設為 `.`。
5. 部署完成後就會拿到正式網址。

## 注意

目前資料儲存在使用者自己的瀏覽器內，所以：

- 同一台裝置重新開啟資料會保留
- 換手機或換瀏覽器不會自動同步
- 若需要跨裝置同步，下一步可再接 Firebase / Supabase

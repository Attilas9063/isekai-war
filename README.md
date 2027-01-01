# 異世界戰爭

四國並立，州郡相連。調動部隊、經營領土、招募英雄，攻下四座國都的單機回合制大戰略遊戲。

## 開始玩

**[點這裡直接玩](https://attilas9063.github.io/isekai-war/)**

用電腦瀏覽器就能玩，不用安裝。目前沒有手機版。

- 目前版本：v0.4.0
- 三張地圖：八方大陸（400 郡、八國）、四方大陸（200 郡）、內海諸州（120 郡）
- 八個國家、五種兵，每國一位英雄
- 自訂戰役：自選英雄、地圖和開局條件
- 進度會自動存在瀏覽器裡

## 檔案

1. `src/core/`：遊戲規則，不碰畫面。
2. `src/ai/`：電腦對手。
3. `src/render/`：地圖、兵種徽記和動畫。
4. `src/main.ts`、`src/ui/`：選單和操作介面。
5. `src/data/`：兵種、英雄、規則和地圖數值，調整平衡改這裡。
6. `art-source/heroes/`：英雄原圖。
7. `tools/`：產生地圖、裁切英雄圖、更新字型。
8. `tests/`：規則檢查，也會讓電腦互打。
9. `docs/`：計劃書、規格書、建構思路、工作日誌、版本紀錄、AI 協作守則。

## 修改

需要 Node.js 22 以上。

```bash
npm install
npm run dev
npm test
```

推送到 `main` 後會自動測試並更新網頁。

標題字型為 Noto Serif TC，採用 SIL Open Font License 1.1。

## 作者

[Attilas](https://attilas9063.github.io)

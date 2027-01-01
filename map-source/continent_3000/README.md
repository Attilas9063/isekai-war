# 新大陸地圖資料

編輯器與新大陸的備份，不參與遊戲建置。

| 檔案 | 內容 |
|---|---|
| `source.map` | 製作者提供的原始大陸地圖，可用 Azgaar's Fantasy Map Generator 開啟 |
| `extract.py`、`geo.json` | 取出海岸與河流線條的工具與結果 |
| `build.py`、`world.json` | 產生 3,000 塊領地的工具與結果，含地形、山脈、河流、相鄰關係 |
| `render.ts` | 繪製編輯器底圖 |
| `editor/` | 疆域編輯器網頁 |
| `territories.json` | 各時期疆域，2027-01-02 的備份；最新內容以線上編輯器為準 |

`territories.json` 的 `own` 每個字元對應 `world.json` 的一塊領地，數值是 `factions` 的序號（36 進位），`.` 代表無主。

`extract.py` 需要 Playwright，`build.py` 需要 numpy、scipy、shapely。

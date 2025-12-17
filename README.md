# 四川道路网 + 成都 3D 地图验证（MapLibre GL）

这是一个独立的可行性验证项目，用于确认：

- 从 OSM/Overpass 获取道路网（GeoJSON）
- 中国区域 WGS84 / GCJ-02 坐标偏移的处理与对齐验证
- MapLibre（Mapbox GL 兼容）在矢量底图上叠加道路，并实现 3D 地形/建筑渲染

项目只有两个沉浸式全屏页面（无 Header），页面内可一键切换 2D/3D。

## 预览

**2D（四川道路网）**

![2D roads](docs/screenshots/roads.png)

**3D（成都地形/建筑）**

![3D map](docs/screenshots/map3d.png)

## 页面

- `http://localhost:5173/roads`：2D（四川视图）道路网叠加验证
- `http://localhost:5173/map3d`：3D（成都视图）地形 + 建筑 + 道路验证

## 快速开始

```bash
npm i
npm run dev
```

打开 `http://localhost:5173/roads` 或 `http://localhost:5173/map3d`。

## 下载道路数据（OSM / Overpass → GeoJSON）

无需额外 Python 依赖（标准库），建议 Python 3.9+。

默认生成「成都及周边」较大 bbox，并同时输出 WGS84 与 GCJ-02 两份：

```bash
npm run roads:download
# 等价：python3 scripts/osm/download_roads.py
```

自定义 bbox（格式：south,west,north,east）：

```bash
python3 scripts/osm/download_roads.py --bbox "30.0,103.0,31.2,104.8"
# 全四川（更久且可能超时，建议按需分块）：
# python3 scripts/osm/download_roads.py --bbox "26.0,97.3,34.5,108.5"
```

输出位置：

- `public/data/chengdu_roads_wgs84.geojson`（对齐 OSM/Carto 等 WGS84 矢量底图）
- `public/data/chengdu_roads_gcj02.geojson`（对齐高德/腾讯等 GCJ-02 底图）

## 坐标与底图对齐说明（中国区域）

- Carto/OSM 矢量底图：使用 WebMercator（EPSG:3857，数据基于 WGS84）→ 请选择 `WGS84` 道路数据
- 高德栅格底图：GCJ-02 → 请选择 `GCJ-02` 道路数据
- 刻意选错坐标可用来观察偏移量，验证「坐标问题确实存在」

## 3D 页面说明

- 建筑：来自矢量底图中的 building 图层（建议使用 Carto/OSM；高德为栅格，不提供可挤出建筑数据）
- 地形（DEM）：Terrarium 高程瓦片通过开发/预览服务器代理到 `/terrain/terrarium/*`
  - 仅在缩放 ≥ 5 时启用；缩放过远导致 DEM 越界时会自动关闭地形，放大后可再打开
- 道路：为性能考虑，3D 页面道路在缩放 ≥ 7 时开始渲染

交互提示：鼠标左键拖动平移；右键或按住 Shift 拖动可旋转/倾斜；滚轮缩放；点击道路查看属性。

## 常用命令

```bash
npm run build
npm run preview
npm run lint
npm run format
npm run e2e
```

## 关键文件

- `scripts/osm/download_roads.py`：Overpass 下载道路 + 导出 WGS84/GCJ-02
- `src/pages/RoadNetworkPage.tsx`：2D 页面
- `src/pages/Map3DPage.tsx`：3D 页面
- `src/lib/map/roadsLayer.ts`：道路叠加的共享图层/交互封装
- `vite.config.ts`：Terrarium DEM 代理（dev/preview）

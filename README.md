# React Playground (Vite + React + TS)

开箱即用的「全功能」React 项目模板：

- 路由：`react-router-dom`
- 请求与缓存：`axios` + `@tanstack/react-query`（含 Devtools）
- 状态管理：`zustand`（含持久化）
- 表单与校验：`react-hook-form` + `zod`
- 国际化：`i18next` + `react-i18next`
- Mock API：`msw`（dev 默认启用）
- 样式：`tailwindcss`（含 forms/typography）
- 工程化：ESLint + Prettier + Husky + lint-staged + commitlint
- 测试：Vitest + Testing Library（含 MSW Node 端）

## 开始

```bash
npm i
npm run dev
```

## 常用命令

```bash
npm run build
npm run lint
npm run format
npm test
```

## 道路网（成都）验证

本仓库内置了一个「下载 OSM 道路网 + MapLibre(Mapbox GL 兼容) 可视化」的单独验证页，用于确认后续在道路网上做计算的可行性。

### 1) 生成道路 GeoJSON（OSM / Overpass）

默认生成「成都及周边」较大 bbox（同时输出 WGS84 与 GCJ-02 两份）：

```bash
python3 scripts/osm/download_roads.py
# 或者 npm run roads:download
```

自定义 bbox（格式：south,west,north,east）：

```bash
python3 scripts/osm/download_roads.py --bbox "30.0,103.0,31.2,104.8"
# 或更大，例如全四川（时间更久且可能超时，可视情况分块）：
# python3 scripts/osm/download_roads.py --bbox "26.0,97.3,34.5,108.5"
```

输出位置：

- `public/data/chengdu_roads_wgs84.geojson`（对齐 OSM/Mapbox/MapLibre）
- `public/data/chengdu_roads_gcj02.geojson`（对齐高德/腾讯等 GCJ-02 底图）

### 2) 可视化查看

启动后打开 `http://localhost:5173/roads`：

```bash
npm run dev
```

页面内可切换：

- 底图：Carto（矢量 / WGS84）/ OSM（矢量 / WGS84）/ 高德（栅格 / GCJ-02）
- 数据坐标：WGS84 / GCJ-02（用于验证中国地区常见的坐标偏移问题）

## 3D 地形验证

启动后打开 `http://localhost:5173/map3d`，可切换底图并启用地形/阴影/天空，用于验证 MapLibre 的 3D terrain 可行性。

- 地形仅在缩放到 5 级以上时启用；若出现 DEM 越界会自动关闭，可放大后再开。
- 道路/建筑可独立开关；支持滑杆控制夸张度、俯仰与方向（鼠标拖拽也可旋转/倾斜）。

## 说明

- API base：`VITE_API_BASE_URL`（示例见 `.env.example`，默认 `/api`）
- Mock 接口：`src/mocks/handlers.ts`

# Three Env Art Studio · 街景风格台

用 Three.js r160 在浏览器里调建筑、灯光和全屏画风。默认街角包含四座有名字的建筑和一片道路，可按单栋、类别或整场套用。切换到「搪瓷邮筒」或打开本机自包含 GLB，即可在同一套控件里检查自己的材质。

## 启动和试调

Windows 双击 [启动风格台.cmd](启动风格台.cmd)，或在仓库根目录运行 `python serve.py --open`。[打开本机风格台](http://127.0.0.1:18965/)。Python 只用标准库。指定其他端口可运行 `python serve.py --port 19001`。模型与编辑数据留在当前浏览器。纯静态托管可使用 `web/`，网站色板的同源接口由随包服务提供。

1. 从「建筑风格」切到「蜘蛛侠宇宙」，观察不同建筑的墙绘。点建筑、滚轮拉近，在「形体与材质」调墙绘大小和不透明度。A / B 切换保留机位。按「复位机位」回到街区总览，也可切到 3D 漫游。
2. 在「按类别」选择商铺，改「物件明暗对比」或「选区受光与阴影」。同类建筑同时变动。点「全局」后可统一场景。选择不同参数值的多个物件时，建筑滑块显示受支持目标中的中位值；一次调节写入所有适用目标。
3. 在「光源与贴图」确定主光、补光、强度和色温。点、面、条形灯可以定位到当前物件或类别外包围盒中心。它们会照亮附近的表面；只想改某栋的受光时，用「选区受光与阴影」。阴影可调色温、强度、羽化和内部对比。GLB 带受支持的光照贴图时可调烘焙强度。
4. 在「环境编辑模式」选择基础、天气或时段。当前天气和时刻决定生效的条件；每个参数依次读取基础值、当前天气的覆盖值、当前时段的覆盖值。黎明为 05–09 时、白天 09–17 时、黄昏 17–21 时，其余为夜间。可用 Ctrl/Cmd + K 搜索字段。可分别配置风、降水、雾、散射、云隙光、远景模糊、曝光、画面对比度、景深和相机运动模糊。全屏画风另选。
5. 「保存为风格默认中位数」将当前值设为滑块 50% 所在的位置，两侧仍可调到原有边界；点数值框可精确输入。全局保存建筑、条件环境和当前全屏画风；单栋／类别保存该建筑配方的材质默认。各配方分别存储，同一配方的各全屏画风分别保留参数中点。「调用默认值」还原选区。浏览器自动保存工作副本；「导出 JSON」备份默认值及各场景覆盖，可在另一浏览器导入。自带场景可自动载入，自备 GLB 按文件 SHA-256 关联，需再次选择同一文件。兼容 v1 后处理 JSON。

## 风格与模型绑定

| 配方 | 可检查的特点 |
| --- | --- |
| 柔和低多边形、拾荒者统治 | 浅墙与门廊分色，或收肩、拔高和局部排线 |
| 漫威蜘蛛侠、重点色城市 | 钢构、屋面与窗格，或中性建筑与重点色道路 |
| 宝可梦城市、蜘蛛侠宇宙 | 建筑与铺地分开调色；后者将每栋建筑的名称绘入可用墙面，按物件位置贴合 |
| 大字屋顶 | 街角书店提供已有的 M 字形几何；在通用模型上可复用其绑定材质 |
| Lowpoly 角色四阶 | 原锚 A、派生 B 各自沿同角色四个光区执行。用法线、分区、剪影和受光色通道复核 |

六套完整配方保存选定版本的来源指纹、14 个源参数、17 个构件槽与 40 个登记色。几何调节根据资产能力展示。原创街区的建筑带基础形体控制；已变形几何和缺少 rig 信息的导入物件沿用已有形体。没有命名墙面或标准可绑材质的资产可继续用其他适用项。原生自定义 Shader 保留宿主管线。导入优先读取节点 extras 的 `entityId`、`entityName`、`category`，以及构件材质的 `architectureRole`；同材质跨实例使用时，工作副本按选区隔离。代码中的实际识别规则见[建筑绑定](web/src/architecture.js)。

## 色板网站和引用关系

随包服务固定读取本机色板站 8322 的两份 JSON。HKIA 含 200 组三阶，潮流色含 48 个独色。同源入口为 `/api/palettes/hkia` 和 `/api/palettes/trend`。客户端和服务端核验登记版本及 SHA-256。浏览器可手动选用此前已核验的缓存。色板站不可达时，内置配方与本地编辑仍可工作。

在「色板与槽位」选择来源、色卡、色阶和目标，点击应用。支持分阶的 Standard／Physical 槽还可把 HKIA 的 L、M、D 同时交给明暗着色器。可查看源指纹、应用的角色及实际材质或分阶回读。源色是 sRGB，材质和色阶 uniform 在线性工作空间使用；显示色还受光照、条件调色和镜头影响。清除角色覆盖会恢复配方输出。工程 JSON 保留数据集、编号、版本、指纹、阶别和目标绑定。

运行顺序为 GLB 与能力识别 → 构件配方／显式色板覆盖 → 对象色彩、形体与局部明暗 → 环境布光与阴影 → 场景颜色、按需深度及主体遮罩 → 全屏风格与镜头 → sRGB 输出。「画风」包含透明水彩、欧美手绘动画等八个全屏通道；水彩、手绘通过主体可见深度分开处理模型和背景。[同机位全屏样片](web/gallery.jpg)

## 接入现有 Three.js 页面

宿主先加载 `assets/three-r160.js`，渲染器、材质、模型和本工具使用同一个 Three 实例。以下代码可在宿主已创建 `renderer / scene / camera` 后调用。空间派生量使用模型单位。

```js
import {createArchitecture} from './src/architecture.js';
import {createAtmosphere, materialLightMapPlugin} from './src/lighting-weather.js';
import {createPost} from './src/post.js';
import {loadPalette, findPaletteEntry} from './src/palette-feed.js';

const bytes = await (await fetch('assets/postbox.glb')).arrayBuffer();
const model = await window.decodeAssetBytes(bytes, [materialLightMapPlugin]);
scene.add(model);
const binding = createArchitecture(THREE, model);
const item = binding.entities[0];
const card = await loadPalette('trend');
const violet = findPaletteEntry(card, '001', 'single');
binding.apply(item, 'accent', {objectContrast: 1.12}, {[item.roles[0]]: violet});
const env = createAtmosphere(THREE, renderer, scene);
const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
env.fit(sphere.center, sphere.radius);
env.apply({keyKelvin: 4900, shadowSoftness: 3, weather: 'clear'});
const post = createPost(THREE, renderer);
post.render(scene, camera, {style: 'watercolor', washSize: 7}, undefined, {subject: model});
console.log(binding.read(item).slots, env.read(), post.read());

// 编辑期换材质后调用 env.refresh()。换机位或切模型时调用 post.resetHistory()。
// 宿主结束时释放模块，再按宿主所有权移除并释放自有模型、渲染器。
post.dispose();
env.dispose();
binding.dispose();
```

[可运行的宿主色槽示例](web/example.html)演示挂接已有场景、校验配置、应用、读回和恢复。[实际编辑器入口](web/src/style-lab.js)包含街区、GLB、两种投影及按需绘制的完整接线。

## 渲染与适用范围

- 方向主光投影采用 r160 PCF；面光和条形光采用 LTC，在 Standard／Physical 材质上出效。光照贴图支持宿主已有的 `lightMap` 和内嵌 GLB 的材质级 `MOZ_lightmap`，保留源 UV 和强度。摄影棚供材质检查，环境面板调光时选「环境灯组」。
- 景深与远景模糊读取相机深度。运动模糊使用相机矩阵重投影；独立运动物体未提供速度缓冲。屏幕空间云隙光、空气散射及局部雨雪模拟适合地图预览。透明、关闭深度写入的表面使用后方深度。
- 限制 DPR 和像素预算；静帧按需绘制，雨雪、绕行动光按需连续绘制。无后期时可直出，颜色、深度和主体遮罩按通道申请。全屏合成采用一次绘制。Draco、Meshopt、KTX2 资源需宿主另配解码器。

布光步骤参考[《场景地编全流程拆解》](https://blog.csdn.net/weixin_29009881/article/details/167151364)的主补光、烘焙与实时分工及天气联动。参数范围来自本工具与登记配方。Three.js、GLTFLoader、LTC 查表基于 Three.js r160，MIT 许可见[运行文件](web/assets/three-r160.js)。街区、邮筒与浏览器样片为本工具样例。

## 浅池水材

在街景着色台点「浅池水材」，同一机位可切换原材质与金融街 B 水材。初始为原材质。池边和俯视两个机位支持暂停水波后对比。随包示例使用米制试池，部署本机源网格时可打开 `water.html?site=finance-b` 查看实地水池。

宿主可直接挂接 Z 向上、以米为单位的 `finance-b-waterland/1.0.0` 网格。水池需要独立的水面、池底和岸壁。水下石板、砖缝和湿坡跟随水材切换，岸顶和干岛保留原槽。草地由宿主管理。将下例放在 Three.js r160 的 WebGL2 场景中，调用方继续持有场景和渲染器。

```js
import {attachFinanceBWater} from './src/water/binding.js';

const water = attachFinanceBWater(THREE, scene, renderer, site);
water.setMode('lowpoly'); // 'original' 恢复原材质
water.prepare(camera, {timeSeconds: 0});
renderer.render(scene, camera);
console.log(water.readback());
water.dispose();
```

水材开启后，每帧在完整视口采集池底颜色、深度和水域遮罩，再绘制场景。原材质使用零次额外捕获。局部波环默认关闭。金融街 B 的湿石和吸收参数按浅池校准，实地合约可由宿主传入。基础模块来自 [Lowpoly Material Library 87e5af1](https://github.com/wanghezhenwanghezhen/lowpoly-material-library/tree/87e5af165556d632e9278c978e206c8b30cf2b7f/assets/water)，按 [Apache-2.0](web/src/water/LICENSE-Apache-2.0.txt) 分发。

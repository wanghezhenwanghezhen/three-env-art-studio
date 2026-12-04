# Three Env Art Studio

一个可在本机离线运行的 Three.js r160 / WebGL 2 环境美术工具。点「打开本机 GLB」选择模型，浏览器会直接读取所选文件。随附的搪瓷邮筒包含金属饰条、粗糙铸铁和搪瓷，方便在同一机位观察材质变化。

![搪瓷邮筒在八种画风下的实际输出](web/gallery.jpg)

## 启动

在仓库根目录运行 `python serve.py`，打开 [本机风格台](http://127.0.0.1:18964/)。Python 使用标准库，Three.js 和 GLB 加载器随仓库提供。端口可用 `--port` 指定。也可用其他静态服务器托管 `web/`。

- 点击画风切换圆润派对、欧美手绘、日式动画、精细手工像素、电影化材质、赛璐璐描边、波普网点或透明水彩。
- 在轴测与透视视角下，按 A / B 比较原始和风格；摄影棚可检查粗糙度、高光与投影。导出、导入 JSON 可复用参数。
- 水彩和欧美手绘使用主体可见深度分出模型和背景。使用当前 GLB 作为主体时，调晕染半径或笔触尺度只影响模型。半透明且关闭深度写入的表面沿用后方的分区。

## 接入已有 Three.js 场景

以下导入路径以 `web/` 为服务根目录。宿主页先载入 `assets/three-r160.js`，让场景、材质、渲染器和后处理共用同一个 Three 实例。

```js
import {createPost} from './src/post.js';
import {validateStyle} from './src/style-channels.js';

const post = createPost(THREE, renderer);
const values = validateStyle({style: 'watercolor', washSize: 7});
post.render(scene, camera, values, [10, 100], {subject: model, isolatedStage: true});
console.log(post.read());
post.dispose();
```

地图场景可传单个或一组地块根对象，省略 `isolatedStage` 可保留远景层次。工具按需分配颜色、场景深度和主体深度，最终风格化使用一次全屏绘制。

[环境与色板接入示例](web/example.html)演示了给现有场景绑定材质色槽和直射光，校验并应用配置副本、调整曝光、恢复和读回。模型加载与相机可参考 [风格台源码](web/src/style-lab.js)。自包含 GLB 在浏览器本地解码；Draco、Meshopt 和 KTX2 压缩资源需要宿主另外配置解码器。

## 来源

Three.js 和 GLTFLoader 的 MIT 许可随[运行文件](web/assets/three-r160.js)保留。示例邮筒为本工具制作，缩略图与对照图取自浏览器实际渲染。

# Minest 3D 动物园

[在线游览](https://peckzou.github.io/minest-3d/) · [动物图鉴](https://peckzou.github.io/minest-3d/Animals.html) · [七大洲物种清单](https://peckzou.github.io/minest-3d/Minest-Continents.csv)

浏览器中的 3D 自然动物园。主岛七大洲展区收录 321 种动物，另有野生动物园巡游、主题馆、海洋馆和植物园。

GitHub Pages 从 `main` 分支的 `/docs` 发布。在线版按需加载 GLB 模型。持有本地完整构建工作区时，可运行 `python3 scripts/stage-pages.py` 从本地构建产物更新站点。

动物模型来源及授权见 [模型清单](docs/models/manifest.json)。其中 37 种动物的模型与动作来自 [animaJS](https://github.com/maxliebscher/animaJS)，按 [MIT 授权](docs/anima/LICENSE.txt) 使用，另附 [第三方声明](docs/anima/THIRD_PARTY.md)。植物资产声明见 [ProcThreeTree 授权](docs/garden/ProcThreeTree-LICENSE.txt)。

[导入 WildMesh 动画](https://peckzou.github.io/minest-3d/?wildmesh=1) · [转换及使用说明](scripts/WildMesh.md) · [离线动物园与植物园源码下载](https://github.com/peckzou/minest-3d/releases/latest)

主园、主题馆和野生动物园支持导入六套本地动画模型。未导入时使用园内自带的动物。WildMesh 文件不随公开仓库或离线包分发。

[史前动物博物馆](https://peckzou.github.io/minest-3d/?hall=prehistoric) 位于「主题馆」内。60 件本地展品支持步行、旋转观察与慢放。[模型作者与许可](docs/fossils/CREDITS.txt) · [渲染组件](docs/fossils/LICENSES.txt)

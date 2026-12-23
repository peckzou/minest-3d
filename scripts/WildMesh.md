# WildMesh 动物动画

在 [GitHub Pages 导入页](https://peckzou.github.io/minest-3d/?wildmesh=1) 选择下方脚本生成的六个 GLB，或从园内右上角的问号打开导入面板。首次导入后页面自动刷新并定位到动物。模型保存在当前浏览器的 IndexedDB 中，不会上传到 GitHub。选择“恢复原版”会清除该浏览器中导入的模型。

## 从原包转换

下载 [作者的免费动画包](https://www.patreon.com/wildmesh/posts/free-models-160668973) Animated Animals 1.0.zip。克隆本仓库，在项目根目录运行以下命令。请保留原文件并遵守作者授权。

```sh
python3.11 -m venv .wildmesh/env
.wildmesh/env/bin/python -m pip install 'bpy==4.3.0' 'numpy<2'
.wildmesh/env/bin/python scripts/wildmesh-pack.py "$HOME/Downloads/Animated Animals 1.0.zip"
```

生成的文件位于 `.wildmesh/models/`。在 macOS 文件选择器中按 ⌘⇧G 可输入路径。也可双击根目录的 `WildMesh Zoo.command`，或运行 `python3 scripts/wildmesh.py` 打开 http://127.0.0.1:18765/ 使用本地版。该版本自动读取本地模型。

| 原包来源 | 园内用途 |
| --- | --- |
| Moose | 驼鹿 |
| Bear | 棕熊与采用 Black Bear 贴图的美洲黑熊 |
| Deer、Doe | 按尾部和体色选作白尾鹿，雌鹿沿用雄鹿的骨骼动画 |
| Elk | 调整毛色后作为欧洲马鹿的近似模型，原包未标注 Red Deer |

Donkey 携带鞍具，园内非洲野驴保留原模型。Pronghorn 没有同种展区。没有使用独立的 Sketchfab 狼。原包没有单独的喝水片段，饮水时借用进食动画的低头片段。局部覆盖不进入 Pages 构建，禁止把个人下载包放进 docs。

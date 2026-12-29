# Airfold · Inverse shadow design / 三维光影反向设计

Move the light and a hummingbird breaks into fragments. The 34 three-dimensional solids stay in place. Return the light to its design position and their shadows meet again.

移动光源，蜂鸟会散成许多碎片。34 个三维实体始终保持原位。光源复位后，各个零件的影子重新拼合。

[Open interactive demo](https://samuelnnorto-crypto.github.io/airfold/) · [One-page PDF](docs/Airfold.pdf) · [Offline HTML](https://raw.githubusercontent.com/samuelnnorto-crypto/airfold/main/index.html)<br>
[打开中文演示](https://samuelnnorto-crypto.github.io/airfold/#zh) · [英文介绍单页](docs/Airfold.pdf) · [离线 HTML](https://raw.githubusercontent.com/samuelnnorto-crypto/airfold/main/index.html)

![Hummingbird and sailboat with a moving point light / 移动点光源下的蜂鸟与帆船](docs/preview.webp)

[16-second MP4](docs/airfold.mp4) · [Hummingbird OBJ](models/nectar.obj) · [Sailboat OBJ](models/cutter.obj) · [Verification data](models/verification.csv)<br>
[16 秒视频](docs/airfold.mp4) · [蜂鸟模型](models/nectar.obj) · [帆船模型](models/cutter.obj) · [验证数据](models/verification.csv)

## Try it · 动手演示

Drag across the scene or use the light slider. Try −75 mm, toggle the target outline and switch to the shadow-only view. Changing the camera angle leaves the shadow geometry unchanged. Download either the mesh or all vertex coordinates.

在场景中拖动或调节光源滑块。试试 −75 毫米，打开目标轮廓，再切换到“单看影子”。改变相机角度不会改变投影几何。两个模型都支持下载网格和全部顶点坐标。

## From outline to solids · 从轮廓到实体

The [generator](make_solids.py) triangulates the original silhouette and traces rays back toward a light at (0, 0, 860) mm. Two cuts along each triangular beam define a closed six-vertex solid. Neighbouring pieces use separate depth intervals. The receiving plane is z = 0. One OBJ unit is one millimetre.

[生成程序](make_solids.py) 将原创轮廓分成三角形，再从各顶点反向追踪至 (0, 0, 860) 毫米的点光源。沿三条光线截取两层顶点，构造一个六顶点封闭实体。相邻零件采用不同深度区间。接收平面为 z = 0，OBJ 的一个单位为一毫米。

The [viewer](src/projection.js) projects each solid onto the receiving plane. It estimates silhouette overlap as intersection area divided by union area, using scan lines 0.5 mm apart. The figures below use the independent polygon calculation, rounded to one decimal place.

[交互页面](src/projection.js) 将各实体投影到接收面，用间隔 0.5 毫米的扫描线估算交集面积与并集面积之比。下表采用独立的多边形计算结果，保留一位小数。

| Model / 模型 | Parts / 实体 | Design light / 设计灯位 | 75 mm left / 左移 75 毫米 |
| --- | --- | --- | --- |
| Hummingbird / 蜂鸟 | 34 | 100.0% | 17.7% |
| Sailboat / 帆船 | 22 | 100.0% | 27.7% |

An [independent ray–triangle check](verify_solids.py) read the OBJ files and agreed with the analytical shadow on 120,000 sampled rays across two models and three light positions. It also checked closed edges, face orientation and separation.

[独立验证程序](verify_solids.py) 从 OBJ 文件读取实体，用射线与三角形求交核对解析投影。两组模型、三个灯位共抽查 12 万条射线，判断一致。程序也检查了闭合边、面朝向和零件间隔。

This is a digital point-light study. The room and materials are illustrative. A physical installation still needs a finite-emitter study, suitable supports, fabrication tolerances and a prototype.

这是理想点光源的数字实验，室内环境和材质仅供示意。实际制作仍需验证有限尺寸的灯具、支撑结构和加工公差，并打样测试。

## Run and verify · 运行与验证

Save the linked HTML file or download the repository and open `index.html` in a modern browser. The self-contained demo runs offline. Select 中文 to switch languages.

可将上方 HTML 链接另存为文件，或下载仓库后用现代浏览器打开 `index.html`。页面可以离线运行，点击右上角的中文按钮切换语言。

The [source](src) includes all local assets needed to build the page. The checks use Node.js built-ins. Tested on Windows with Python 3.12 and Node.js 24.

构建网页所需的[源码](src)和资源均已包含。测试只用 Node.js 内置模块。已在 Windows 上使用 Python 3.12 和 Node.js 24 验证。

```sh
python build.py
python build.py --check
node tests/check.cjs
```

The optional mesh generator uses the Python standard library. Independent verification requires NumPy and Shapely. Rebuild the page after changing the geometry.

以下可选步骤能重新生成内置模型。生成器只用 Python 标准库，独立验证另需 NumPy 和 Shapely。修改模型后请重新构建网页。

```sh
python -m pip install -r requirements-checks.txt
python make_solids.py models
python verify_solids.py models
python build.py
node tests/check.cjs
```

## Project notes · 项目说明

Independent, AI-assisted portfolio study. The embedded fonts and their [license notices](licenses) are included in the bundle.

独立作品演示，开发过程使用 AI 辅助。网页内嵌字体及其[许可声明](licenses)。

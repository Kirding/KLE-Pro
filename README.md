# 键盘排列编辑器

用 Vue 3 和 daisyUI 重写的键盘排列编辑器。排列数据沿用 Keyboard Layout Editor 的 JSON 格式。界面支持中文、English、日本語、한국어。

## 功能

- 预设和示例布局，也可以打开已有的 JSON。
- 添加、删除、拖动和框选键帽，支持撤销、重做、复制、剪切和粘贴。
- 编辑图例、颜色、字号、轮廓、位置、尺寸、旋转，以及定位凸点、台阶、淡显和装饰。
- 键盘名称、作者、底板颜色、圆角、贴图、轴体和备注。
- 配色、键帽统计，以及按键尺寸和颜色名称的汇总。
- 自定义 CSS，只作用在键帽上。
- 查看和改写元数据，格式与原站互通。
- 导出 JSON、SVG、PNG、JPG 和缩略图。
- 右侧配置栏可拖宽、可收起。
- 「打板」按当前布局生成定位板和外壳，预览和 SVG、DXF、EPS 在弹窗里下载。

## 更新

- 右上角的复制链接换成 GitHub 仓库入口。
- 颜色页的「当前键帽颜色」和「键帽 / 图例」对齐到同一行。
- 键盘页除备注外改成一行两列，备注高度减半。
- 统计页文字统一为 12px。
- 「原始数据」标签改名为「元数据」。

```bash
npm install
npm run dev
npm test
```

打板需要本机的 `kad` 命令。在项目里编译一份即可：

```bash
git clone --depth 1 https://github.com/swill/kad.git
cd kad && go build -o /path/to/keyboard/.tools/kad ./cmd/kad
```

开发服务器会调用 `.tools/kad`。没有这个程序时，仍可以下载设置 JSON。

## Docker

镜像里已经带上前端和 `kad`，本机不用再装 Go。

```bash
docker compose up --build
```

浏览器打开 http://127.0.0.1:8080 。端口只绑在本机。要给局域网里的其他设备用，把 `compose.yaml` 里的 `127.0.0.1:8080:8080` 改成 `8080:8080`。

## 致谢

这个项目站在两个已有作品上完成，感谢它们的作者把工具做出来并公开。

- [Keyboard Layout Editor](https://github.com/ijprest/keyboard-layout-editor)（[keyboard-layout-editor.com](https://www.keyboard-layout-editor.com)），作者 [ijprest](https://github.com/ijprest)。键帽绘制、原始数据格式、预设和编辑方式都参照这个项目。这里的排列文件可以和原站互相打开。
- [KAD](https://github.com/swill/kad)（[builder.swillkb.com](http://builder.swillkb.com/)），作者 [swill](https://github.com/swill)。定位板和外壳的开孔、切缝和文件生成使用这个引擎，设置和 [builder.swillkb.com](http://builder.swillkb.com/) 相同。

# hermes-prompt-link

给 Hermes 桌面端用的小插件：点开链接就新开一个对话，把链接里带的提示词填进输入框，等你按回车再发送。

## 功能

支持两种链接写法，行为一样：

```text
hermes://open/prompt-link?text=<URL 编码的提示词>&k=<密钥>
hermes://prompt-link/go?text=<URL 编码的提示词>&k=<密钥>
```

- 新建空白对话，把提示词写进主输入框并聚焦，不自动发送。
- 密钥 `k` 不对就忽略并提示，防止任意网页伪造链接往输入框塞指令。
- 提示词最长 4000 字，去掉控制字符，保留换行。

## 安装

1. 把 `plugin.js` 放到桌面端本机的插件目录：

   ```text
   <Hermes 数据目录>/desktop-plugins/prompt-link/plugin.js
   ```

   - Windows 默认 `<Hermes 数据目录>`：`C:\Users\<用户名>\AppData\Local\hermes`
   - macOS / Linux：`~/.hermes`（用 profile 时在 `~/.hermes/profiles/<name>/`）
   - 远端后端模式：插件要装在运行桌面应用的这台机器上，后端不会同步过去。

2. 保存后桌面端几秒内自动加载。没反应就在桌面端命令面板（⌘K / Ctrl+K）里执行 **Reload desktop plugins**。

3. 设置密钥（不用改 `plugin.js`）：在命令面板执行 **Prompt link：密钥与说明**，或打开 `hermes://open/prompt-link`。插件页会显示自动生成的随机密钥，可复制、修改或重新生成。把它填进你的链接生成脚本（`&k=<密钥>`）。密钥存在本机插件存储里，改它不需要动代码。

## 用法

用脚本生成链接，提示词做 URL 编码（Python 示例）：

```python
from urllib.parse import quote

prompt = "帮我看看今天的待办"
print(f"hermes://open/prompt-link?text={quote(prompt, safe='')}&k=YOUR_KEY")
```

- 把链接放进邮件、笔记或脚本。
- 点击后：桌面端打开新对话，输入框已有提示词并聚焦。
- 检查后按回车发出；不想要就删掉输入框内容。

## 注意

- 只在装了桌面端的机器上生效；浏览器网页端和手机不支持。
- 邮件客户端会不会把 `hermes://` 识别成可点链接，因客户端而异，建议先自己发一条测测。
- 有些聊天软件或浏览器会先弹「打开 Hermes？」的确认，这是系统行为。
- 任何网页都能触发 `hermes://` 链接，所以插件要求正确的 `k` 密钥；不要公开你的真实密钥。
- 密钥和链接内容都只存在本机：密钥在插件存储里，不在仓库里。
- 插件只写草稿，不调用发送接口，没有自动发送路径。
- 依赖 Hermes 桌面端插件 SDK 的 composer 接口（桌面端 0.21.5 起提供）。

## 卸载

删除 `<Hermes 数据目录>/desktop-plugins/prompt-link/` 目录，然后重启桌面端或执行 **Reload desktop plugins**。

## License

MIT

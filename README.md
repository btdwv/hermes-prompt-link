# hermes-prompt-link

给 Hermes 桌面端用的小插件。点开链接新开一个对话。链接里带的提示词会填进输入框，按回车才发送。

## 功能

支持两种链接写法，行为一样：

```text
hermes://open/prompt-link?text=<URL 编码的提示词>&k=<密钥>
hermes://prompt-link/go?text=<URL 编码的提示词>&k=<密钥>
```

- 新建空白对话，把提示词写进主输入框并聚焦，不自动发送。
- 密钥 `k` 不对就忽略并提示，防止任意网页伪造链接往输入框塞指令。
- 提示词最长 4000 字，去掉控制字符，保留换行。
- 适合放进定时任务或监控邮件：点开直接处理，预设提示词只填不发。

## 安装

1. 把 `plugin.js` 放到桌面端本机的插件目录：

   ```text
   <Hermes 数据目录>/desktop-plugins/prompt-link/plugin.js
   ```

   - Windows 默认 `<Hermes 数据目录>`：`C:\Users\<用户名>\AppData\Local\hermes`
   - macOS / Linux：`~/.hermes`（用 profile 时在 `~/.hermes/profiles/<name>/`）
   - 远端后端模式：插件要装在运行桌面应用的这台机器上，后端不会同步过去。

2. 保存后桌面端自动加载。没反应就在桌面端命令面板（⌘K / Ctrl+K）里执行 **Reload desktop plugins**。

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
- 检查后按回车发出。不想要就删除输入框内容。

## 常见用法：定时任务邮件加链接 + 预设提示词

定时任务（cron、监控脚本或 Hermes 的定时任务）在消息正文里放一条链接。收件人点开后，桌面端新开一个对话，输入框已经填好预设提示词，按回车才发送。

### 1. 脚本直接输出邮件正文（Python 示例）

```python
import os
import urllib.parse

KEY = os.environ["PROMPT_LINK_KEY"]  # 密钥放本机环境变量，不要写进仓库

HANDLE_PROMPT = (
    "处理今天的新事项：先看 /path/to/report.md，"
    "按优先级列出要做的事，改完后用一句话汇总。"
)

def prompt_link(prompt: str) -> str:
    return (
        "hermes://open/prompt-link"
        f"?text={urllib.parse.quote(prompt, safe='')}&k={KEY}"
    )

def build_mail_body(summary: str) -> str:
    return "\n".join([
        "处理入口（点开是桌面端新对话，输入框已预填指令，需手动回车发送）：",
        prompt_link(HANDLE_PROMPT),
        "",
        summary,
    ])

print(build_mail_body("发现 3 条新事项。"))
```

输出（`text=` 后面是 URL 编码串，实际链接会很长）：

```text
处理入口（点开是桌面端新对话，输入框已预填指令，需手动回车发送）：
hermes://open/prompt-link?text=%E5%A4%84%E7%90%86...&k=YOUR_KEY

发现 3 条新事项。
```

要点：

- 链接单独成一行，前后留空行；不要折行、不要换成 `[文字](链接)` 这种 Markdown 写法。
- 提示词整段做 URL 编码（`quote(prompt, safe="")`）；多行提示词先统一成 `\n`。
- 建议把链接放在正文开头：部分投递渠道会截断超长正文，放末尾可能连链接一起丢掉。
- 只有确实需要人处理时才附链接；没有可处理内容时可以省略。

### 2. Agent 提示词里的写法

让 Agent 输出邮件正文时，把生成好的链接原样放在最前面（提示词在生成链接时先编码好）：

```text
正文第一行必须原样放下面这条链接（不改、不加 Markdown 语法、不折行），
第二行写「（点开是桌面端新对话、提示词已填好，需手动回车）」，
再往下写报告正文。没有异常、无需处理时不附这条链接。

hermes://open/prompt-link?text=<URL 编码的指令>&k=<密钥>
```

### 3. 把旧的 WebUI `?prompt=` 链接换成本插件格式

旧格式是 Hermes WebUI（默认 8787 端口）的深链：

```text
http://<主机>:8787/?prompt=<URL 编码的提示词>
```

换成：

```text
hermes://open/prompt-link?text=<同一段 URL 编码的提示词>&k=<密钥>
```

提示词不用重新解码再编码，直接照搬 `prompt=` 后面那串：

```python
import os
import re

KEY = os.environ["PROMPT_LINK_KEY"]
body = re.sub(
    r"http://[^/\s]+:8787/\?prompt=([^\s&]+)",
    rf"hermes://open/prompt-link?text=\1&k={KEY}",
    body,
)
```

注意：

- 旧 WebUI 深链在新对话页预填的是浏览器里的 WebUI；换成新格式后，点开的是桌面端的新对话。
- 如果脚本里有公共的链接拼接函数，改那个函数即可覆盖所有邮件。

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

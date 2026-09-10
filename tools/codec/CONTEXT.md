# Codec Workbench

## 当前交互约定

- 保持双栏实时转换，输入和结果显示 Unicode 码点数量；移动端上下排列。
- 交换输入与结果时同步切换编码/解码或格式化/压缩方向，避免重复编码。
- 输入无效时保留并标注“上次有效结果”，禁用复制、下载及交换；清空后移除旧结果。切换转换类型时不沿用其他类型的结果。
- 无输入时可填入当前模式的示例，已有输入时禁用示例以免覆盖。
- 复制需等待剪贴板写入成功；权限拒绝或浏览器不支持时显示失败信息。结果支持本地文件下载。
- Base64 编码分块构造字节字符串，避免大文本展开为函数参数造成溢出。
- 共用按钮、编辑区样式和复制/下载反馈逻辑，但每次调用持有独立状态，不保存历史或上传输入。

Blade Core's first in-site experiment unit. It performs common text encoding, decoding, and format conversion locally in the browser without uploading user input.

## Language

**Codec Workbench**:
The first in-site micro-tool. It provides Base64, URL, and Unicode encoding or decoding, plus JSON formatting or minification.
_Avoid_: Online decryption service, general developer toolbox

**Dual-pane live workbench**:
The interaction model for the Codec Workbench. Input and output remain side by side; conversion type and direction are controlled centrally; copy, clear, and swap use icon actions.
_Avoid_: Submission form, multi-card tool collection

**Valid result**:
The output from the most recent successful conversion. When current input is invalid, it remains visible alongside a diagnostic error.
_Avoid_: Blank error state, silent failure

**Ephemeral session**:
The tool's data boundary. Input, valid result, and error state exist only in current page memory and are cleared on refresh; the first release stores no history.
_Avoid_: Local history, cross-session retention

**Unicode escape conversion**:
The Unicode mode converts ordinary text to and from `\uXXXX` escape sequences for JSON, API, and source-code work. Character-set transcoding such as UTF-8 or GBK is outside the launch scope.
_Avoid_: Character-set conversion, ambiguous Unicode tool

**URL component conversion**:
The URL mode uses browser-standard component encoding and decoding. It preserves the meaningful structure of a full URL where possible, converts only necessary text or parameter characters, and reports invalid escape sequences explicitly.
_Avoid_: Blind full-string escaping, silent malformed-sequence repair

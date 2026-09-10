# JSON Diff Inspector

## 当前交互约定

- 区分等待输入、语法错误、完全一致、存在差异与上次有效对比；未输入的编辑区不报错，两侧均清空后移除旧结果。
- 左右编辑区支持独立格式化、复制、清空；工具栏支持左右交换、无输入时填入示例、清空全部和下载完整差异报告。
- 新增、删除、修改按钮改为分类筛选；路径搜索与分类条件组合生效。上一处/下一处按筛选结果循环导航并移动键盘焦点。
- 差异每页最多渲染 50 项。跨页导航自动切换页面；输入、分类或搜索变化后重置分页及定位。
- 长值默认截取前 1600 个 UTF-16 代码单元，允许展开完整值，并限制滚动区域高度；每条差异可复制路径。
- 数组继续按索引比较；特殊对象键使用带引号的括号路径，避免含点键名与嵌套路径混淆。只读取对象自有属性。
- 对比异常显示错误并保留上次结果；旧结果禁止导出。导出包含完整对比而非仅当前筛选页。
- 共用操作反馈和样式，左右输入、筛选及结果只存在当前页面内存，不上传或持久化。

Blade Core's second in-site experiment unit. It lets developers inspect and compare JSON locally in the browser for API integration and business-data troubleshooting.

## Language

**JSON Diff Inspector**:
An in-site micro-tool that compares two JSON documents and exposes structural differences and syntax issues without uploading either input.
_Avoid_: Online JSON storage, generic text comparison tool

**Structured difference tree**:
The inspector's comparison view. Formatted JSON appears side by side, with additions, removals, and modifications marked at their structural paths and summarized above the view.
_Avoid_: Plain line diff, difference-field list only

**Index-based array comparison**:
The launch comparison rule for arrays. Element `n` on the left is compared with element `n` on the right; additions, removals, and changes remain visible without inferring a business key or treating arrays as unordered sets.
_Avoid_: Automatic ID matching, unordered-set matching

**Independent input validation**:
The left and right JSON inputs are parsed independently. Each invalid side reports its own parse location; comparison runs only when both inputs are valid, while the last valid difference summary remains available during a correction.
_Avoid_: All-or-nothing validation, blank result on input error

**Difference summary**:
The inspector reports separate addition, removal, and modification counts above the comparison. Selecting a category moves focus to its first corresponding difference in the structured view.
_Avoid_: Undifferentiated total count, summary without navigation

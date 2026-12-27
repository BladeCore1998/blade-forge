"""五十音的可选在线补充。基础课随前端发布，模型只接收公共教材。"""

import re
import unicodedata
from concurrent.futures import Future
from functools import lru_cache
from threading import Lock

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from .agent_config import ContextLimitExceeded, model_config

HIRAGANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
ROMAJI = """a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no
ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n"""
SYLLABLES = dict(zip(ROMAJI.split(), HIRAGANA, strict=True))

# 使用和基础课不同的例词。写法、含义、对照字均只从这张表选取。
EXAMPLES = {
    "あ": ("あめ", "雨", "お"), "い": ("いえ", "家", "り"), "う": ("うた", "歌", "つ"),
    "え": ("えほん", "绘本", "ん"), "お": ("おかし", "点心", "あ"),
    "か": ("かお", "脸", "や"), "き": ("きた", "北方", "さ"), "く": ("くつ", "鞋", "へ"),
    "け": ("けむり", "烟", "は"), "こ": ("ここ", "这里", "に"),
    "さ": ("さくら", "樱花", "き"), "し": ("しま", "岛", "ツ"), "す": ("すし", "寿司", "む"),
    "せ": ("せみ", "蝉", "け"), "そ": ("そと", "外面", "ン"),
    "た": ("たね", "种子", "な"), "ち": ("ちち", "我的父亲", "ら"), "つ": ("つる", "鹤", "シ"),
    "て": ("てら", "寺庙", "と"), "と": ("とけい", "钟表", "て"),
    "な": ("なまえ", "名字", "た"), "に": ("にわ", "庭院", "こ"), "ぬ": ("いぬ", "狗", "め"),
    "ね": ("ねつ", "发热", "れ"), "の": ("のこり", "剩余", "め"),
    "は": ("はこ", "盒子", "ほ"), "ひ": ("ひと", "人", "ゆ"), "ふ": ("ふゆ", "冬天", "む"),
    "へ": ("へた", "不擅长", "く"), "ほ": ("ほん", "书", "は"),
    "ま": ("まめ", "豆子", "も"), "み": ("みせ", "商店", "む"), "む": ("むら", "村庄", "み"),
    "め": ("あめ", "雨", "ぬ"), "も": ("もり", "森林", "ま"),
    "や": ("やさい", "蔬菜", "か"), "ゆ": ("ゆめ", "梦", "ひ"), "よ": ("よこ", "旁边", "ま"),
    "ら": ("さくら", "樱花", "ち"), "り": ("もり", "森林", "い"), "る": ("はる", "春天", "ろ"),
    "れ": ("れつ", "队列", "ね"), "ろ": ("いろ", "颜色", "る"),
    "わ": ("わに", "鳄鱼", "れ"), "を": ("ほんをよむ", "读书", "お"), "ん": ("みかん", "橘子", "ソ"),
}
# 起音和易错点来自基础课。在线补充可以更换练法，但不能随意换掉教学目标。
_CUES = {
    "あ": "下巴放低，张口时保持音色稳定。",
    "い": "嘴角微展，舌面前部抬高。",
    "う": "双唇略收、较扁，避免向前噘嘴。",
    "え": "开口比 i 略大，收尾不滑向 i。",
    "お": "嘴唇稍圆，保持音色稳定，收尾不滑向 u。",
    "かきくけこ": "舌根短暂贴近软腭挡气，放开后直接接元音。",
    "さすせそ": "舌尖附近留细缝，起音时让气流连续通过。",
    "し": "舌面前部靠近硬腭，直接送出摩擦声，舌尖不卷起。シ 末笔从左下挑起，ツ 从右上撇下。",
    "たてと": "舌尖抵住上齿龈短暂挡气，再迅速放开。",
    "ち": "舌面前部先挡气再摩擦，舌尖不卷起。",
    "つ": "舌尖先挡气再放开，接摩擦声和短促的元音，共一拍。ツ 末笔从右上撇下，シ 从左下挑起。",
    "なぬねの": "舌尖抵住上齿龈，先出鼻音再放开，双唇分开。",
    "に": "舌面前部抬高，鼻音后接 i，双唇分开。",
    "はほ": "放松喉部，轻轻呼气后接元音。",
    "ひ": "舌面靠近硬腭，让气流从中间擦过。",
    "ふ": "从双唇之间的窄缝吹气，保持上齿和下唇分开。",
    "へ": "轻轻呼气接 e。例词里的 へ 和方向助词的读法不同。",
    "まみむめも": "双唇先合拢发鼻音，放开后接元音。",
    "やゆよ": "从接近 i 的舌位迅速滑向元音，合为一拍。",
    "らりるれろ": "舌尖轻弹上齿龈一次，立即离开，不连续颤动。",
    "わ": "双唇略收后迅速打开接 a，只占一拍。",
    "を": "例句中 を 是标明动作对象的助词，与 お 通常同音。用语境选字。",
    "ん": "鼻音独占一拍，末尾不添元音。ン 末笔从左下挑起，ソ 从右上撇下。",
}
CUES = {hira: cue for group, cue in _CUES.items() for hira in group}

_pending: dict[str, Future] = {}
_lock = Lock()

PROMPT = """你是给中文初学者上补充课的日语老师。学员已经看过基础讲解，现在用新例词带练。
程序会展示例词、释义、分拍和目标位置。不要重新计算拍数、翻译、添加其他例词或罗马字拼写。
sound 必须写出目标平假名。引用例词时保持原顺序。按教学要点描述发音动作，再给一个听、看或用手感受的自查方法。
memory 只写指定的两个假名，两者都要原样出现。指出一处笔画、位置或形状差别，再让学员遮住、盖住或默写自测。
若对比 お 和 を，请解释词内用字和助词用法，并给一个选字练习。
不要猜测学员的表现，不用汉字谐音，不编造字源或音高。は、へ在给定词中读 ha、he，作助词时读 wa、e。
を 标作 wo，在给定句中读 o，不能让人凭声音区分 お 和 を。ん 单独占一拍，不加元音。
使用简体中文，只输出 JSON，格式为 {"sound":"发音自查","memory":"记忆练习"}，各 15 至 100 字。
不要使用 Markdown、装饰符号或链接。"""


class _Draft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    sound: str = Field(min_length=15, max_length=100)
    memory: str = Field(min_length=15, max_length=100)


class KanaLesson(_Draft):
    # 这些字段只取自教材，分拍和目标位置由界面按原词展示。
    romaji: str
    word: str
    meaning: str
    partner: str


def _check(draft: _Draft, hira: str, letter: str, partner: str, word: str) -> None:
    for text, allowed in ((draft.sound, word), (draft.memory, letter + partner)):
        if (re.search(r"[<>\n\r`]|https?://|www\.|\*\*|\[[^]]*\]\(", text, re.I)
                or any(unicodedata.category(c) == "So" for c in text)
                or len(re.findall(r"[一-鿿]", text)) < 6
                or any(c not in allowed for c in re.findall(r"[ぁ-ゖァ-ヺ]", text))):
            raise ValueError("讲解含无关内容")
    groups = re.findall(r"[ぁ-ゖ]+", draft.sound.replace("・", ""))
    if (draft.sound == draft.memory or hira not in draft.sound or any(group not in word for group in groups)
            or letter not in draft.memory or partner not in draft.memory
            or not re.search(r"嘴|口|唇|舌|腭|齿|牙|鼻|喉|气|声|拍|下巴|发音|元音|开合", draft.sound)
            or not re.search(r"听|看|镜|感受|感觉|观察|检查|核对|注意|确认|敲|摸|触|体会|比较|对比|留意", draft.sound)
            or not re.search(r"遮|盖|挡|写|画|选|填|补|找|圈|指|闭眼|回想|判断", draft.memory)
            or not re.search(r"笔|画|点|横|竖|弯|弧|撇|捺|折|钩|圈|挑|斜|侧|长短|起收|助词|对象", draft.memory)):
        raise ValueError("讲解缺少目标音或字形对照")


def supplement(romaji: str) -> KanaLesson:
    if romaji not in SYLLABLES:
        raise HTTPException(404, "未知的基本假名")
    # 失败也只通知同一批等待者一次，避免等待队列逐个重发。下一批可以重试。
    with _lock:
        pending = _pending.get(romaji)
        if pending is None:
            _pending[romaji] = job = Future()
    if pending is not None:
        return pending.result()
    try:
        result = lesson(romaji)
        job.set_result(result)
        return result
    except Exception as error:
        job.set_exception(error)
        raise
    finally:
        with _lock:
            del _pending[romaji]


@lru_cache(maxsize=len(SYLLABLES))
def lesson(romaji: str) -> KanaLesson:
    hira = SYLLABLES.get(romaji)
    if not hira:
        raise HTTPException(404, "未知的基本假名")
    config = model_config(
        effort="low", context_tokens=8192, output_tokens=1024, timeout=15, max_retries=0,
    )
    if not config:
        raise HTTPException(503, "五十音 Agent 尚未配置")
    kata = chr(ord(hira) + 0x60)
    word, meaning, partner = EXAMPLES[hira]
    letter = kata if partner >= "ァ" else hira
    beats = "・".join(word)
    messages = [
        {"role": "system", "content": PROMPT},
        {"role": "user", "content": (
            f"平假名 {hira}，片假名 {kata}，罗马字 {romaji}。"
            f"例词 {word}（{meaning}），分拍 {beats}。对比 {letter} 和 {partner}。"
            f"教学要点：{CUES[hira]}"
        )},
    ]
    try:
        result = config.complete(messages)
        content = result.json()["choices"][0]["message"]["content"]
        if not isinstance(content, str) or len(content) > 2048:
            raise ValueError
        content = content.strip().removeprefix("```json").removeprefix("```").removesuffix("```")
        draft = _Draft.model_validate_json(content.strip())
        _check(draft, hira, letter, partner, word)
        return KanaLesson(**draft.model_dump(), romaji=romaji, word=word, meaning=meaning, partner=partner)
    except (httpx.HTTPError, ContextLimitExceeded, ValueError, KeyError, IndexError, TypeError, RecursionError):
        raise HTTPException(502, "五十音 Agent 暂时无法讲解") from None

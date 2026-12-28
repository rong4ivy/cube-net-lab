# 空间推理：展开与折叠
# Spatial reasoning: folding nets 
# Räumliches Denken: Netze falten

**https://rong4ivy.github.io/cube-net-lab/**

An interactive trainer for cube and box nets, made for children and anyone who finds spatial reasoning hard.

1. **Fold** – find the opposite face, fold the net up one face at a time, then turn the solid to check it
2. **Rules** – how to spot opposite faces, which nets fold and which do not
3. **Practise** – does this shape fold into a cube or a box (all 11 cube nets, all 54 box nets, and shapes that fail)? Which net makes this cube?

The three parts are linked: a wrong answer leads to the rule behind it, and back to the same question.

Open it in a language: [中文](https://rong4ivy.github.io/cube-net-lab/?lang=zh) · [English](https://rong4ivy.github.io/cube-net-lab/?lang=en) · [Deutsch](https://rong4ivy.github.io/cube-net-lab/?lang=de)

Everything is in `index.html`: no tracking, no external resources, works offline.

## 维护 · Maintenance

| 文件 File | 内容 What it is |
|---|---|
| `index.html` | 整个网站：样式、三种语言的文字、程序 · the whole site |
| `tests/checks.js` | 检查项目 · the checks |
| `tests/run.py` | 运行检查 · runs the checks |

每次改完 `index.html`，先运行检查，全部通过再推送：
After every change to `index.html`, run the checks before pushing:

```
python3 tests/run.py
```

需要 Python 3 和 Chrome，大约 15 秒。出错时会写明是哪一项、哪张图。检查不能代替眼睛：版面好不好看、孩子看不看得懂，要自己打开网页看。
Needs Python 3 and Chrome, takes about 15 seconds. It cannot judge layout or clarity, so look at the page too.

**改文字 · Changing words:** 都在 `index.html` 的 `const TXT=` 里，格式是 `"中文":["English","Deutsch"]`。英文和德文可以直接改；改中文时，要把文件里所有相同的中文一起改，因为程序靠它查找翻译。
All words are in `const TXT=`. English and German can be edited there. The Chinese text is also the lookup key, so change it everywhere in the file.

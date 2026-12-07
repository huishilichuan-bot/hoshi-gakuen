"""ほしの学園 — 読み辞書（HM.YOMI）の二重チェック。
自分で書いた読みを、2つの別の読みとり（SudachiPy 辞書 core と pykakasi）とくらべ、どちらとも合わない読みを出す。
使い方: /workspace/hoshi-gakuen-notes/yomi-venv/bin/python tools/yomi_check.py  （ちがいがあれば一覧。人が見て、正しければ OK リストへ）"""
import json, subprocess, sys, os
from sudachipy import dictionary
import pykakasi, jaconv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js = r'''
const fs=require("fs"),path=require("path");global.window=undefined;require(path.join(process.argv[1],"q-util.js"));
fs.readFileSync(path.join(process.argv[1],"index.html"),"utf8").match(/q-[a-z0-9-]+\.js/g).filter((f,i,a)=>f!=="q-util.js"&&a.indexOf(f)===i).forEach(f=>require(path.join(process.argv[1],f)));
console.log(JSON.stringify(HM.YOMI));'''
Y = json.loads(subprocess.run(["node", "-e", js, ROOT], capture_output=True, text=True, check=True).stdout)
tok = dictionary.Dictionary(dict="core").create(); kks = pykakasi.kakasi()
def sud(w): return jaconv.kata2hira("".join(m.reading_form() for m in tok.tokenize(w))).replace("・", "")
def kak(w): return "".join(x["hira"] for x in kks.convert(w)).replace("・", "")
okfile = os.path.join(ROOT, "tools", "yomi_ok.txt")
OK = set(l.strip() for l in open(okfile, encoding="utf8") if not l.startswith("#")) if os.path.exists(okfile) else set()
bad = 0
for w, ys in sorted(Y.items()):
    s, k = sud(w), kak(w)
    for y in ys:
        if y in (s, k) or (w + "|" + y) in OK: continue
        bad += 1; print(f"{w}\t自分:{y}\tSudachi:{s}\tkakasi:{k}")
print(f"読み {sum(len(v) for v in Y.values())} 件（語 {len(Y)}）、2つの読みとりのどちらとも合わない（未確認）: {bad} 件", file=sys.stderr)

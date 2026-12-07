"""書いて答える問題の答え（と別解）で、読み辞書 HM.YOMI にまだない漢字の語を集め、読みの候補を出す。
使い方: yomi-venv/bin/python tools/yomi_missing.py [教科]  → 「語|読み」の行（2つの読みとりが食いちがう語は # つき）"""
import json, subprocess, sys, os
from sudachipy import dictionary
import pykakasi, jaconv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js = r'''
const fs=require("fs"),path=require("path");global.window=undefined;const R=process.argv[1];require(path.join(R,"q-util.js"));
fs.readFileSync(path.join(R,"index.html"),"utf8").match(/q-[a-z0-9-]+\.js/g).filter((f,i,a)=>f!=="q-util.js"&&a.indexOf(f)===i).forEach(f=>require(path.join(R,f)));
const only=process.argv[2]||"";const miss=new Set();
for(const [s,gs] of Object.entries(HM.SUBJECTS)){if(only&&s!==only)continue;for(const us of Object.values(gs))for(const u of us)for(const st of u.steps){for(let i=0;i<60;i++){let set;try{set=HM.makeSet(st,i*7+1)}catch(e){break}for(const q of set){if(!q||q.t!=="txt")continue;for(const w of [q.a].concat(q.acc||[])){if(HM.JT.KANJI.test(w)&&!(HM.YOMI[w]&&HM.YOMI[w].length)&&!(w===q.a&&q.yomi))miss.add(w)}}}}}
console.log(JSON.stringify([...miss]));'''
M = json.loads(subprocess.run(["node", "-e", js, ROOT, sys.argv[1] if len(sys.argv) > 1 else ""], capture_output=True, text=True, check=True).stdout)
tok = dictionary.Dictionary(dict="core").create(); kks = pykakasi.kakasi()
def sud(w): return jaconv.kata2hira("".join(m.reading_form() for m in tok.tokenize(w))).replace("・", "")
def kak(w): return "".join(x["hira"] for x in kks.convert(w)).replace("・", "")
for w in sorted(M):
    s, k = sud(w), kak(w)
    print(("" if s == k else "#") + w + "|" + s + ("" if s == k else "\t# kakasi:" + k))
print(len(M), "語", file=sys.stderr)

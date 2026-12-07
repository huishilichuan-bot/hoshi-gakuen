/* ほしの学園 — 日本語で答えを打つ問題の判定テスト（node tools/test_txt.js） */
"use strict";
const path = require("path"); const ROOT = path.join(__dirname, "..");
global.window = undefined; require(path.join(ROOT, "q-util.js")); require(path.join(ROOT, "q-txt.js"));
let pass = 0, fail = 0; const bad = [];
const T = (name, a, inp, want, o = {}) => { const r = HM.JT.judge(inp, Object.assign({ t: "txt", a }, o)); const ok = want === "close" ? !r.ok && r.close : want === "empty" ? r.empty : !!r.ok === want; if (ok) pass++; else { fail++; bad.push(name + " : " + a + " ← 「" + inp + "」 期待 " + want + " 結果 " + JSON.stringify(r)); } };
HM.addYomi(["大化の改新|たいかのかいしん", "関ヶ原の戦い|せきがはらのたたかい", "関ヶ原|せきがはら", "中大兄皇子|なかのおおえのおうじ/なかのおおえおうじ", "壇ノ浦の戦い|だんのうらのたたかい", "本初子午線|ほんしょしごせん", "聖徳太子|しょうとくたいし", "厩戸王|うまやどおう", "国会|こっかい", "内閣|ないかく", "源頼朝|みなもとのよりとも", "北条時宗|ほうじょうときむね", "太平洋|たいへいよう"].join("\n"));
// 1) 漢字・ひらがな・カタカナ・まぜ書き
T("漢字", "大化の改新", "大化の改新", true);
T("ひらがな", "大化の改新", "たいかのかいしん", true);
T("カタカナ", "大化の改新", "タイカノカイシン", true);
T("まぜ書き", "大化の改新", "大化のかいしん", true);
T("まぜ書き2", "大化の改新", "たいかの改新", true);
T("空白", "大化の改新", " 大化 の　改新 ", true);
T("ちがう漢字はまちがい・おしい", "大化の改新", "大化の改心", "close");
T("空らん", "大化の改新", "  ", "empty");
// 2) ヶ・ケ・が・ノ・の
T("関が原", "関ヶ原の戦い", "関が原の戦い", true);
T("関ケ原", "関ヶ原の戦い", "関ケ原の戦い", true);
T("別解の関ヶ原", "関ヶ原の戦い", "せきがはら", true, { acc: ["関ヶ原"] });
T("壇の浦", "壇ノ浦の戦い", "壇の浦の戦い", true);
// 3) 読みが2つ
T("読み2つ①", "中大兄皇子", "なかのおおえのおうじ", true);
T("読み2つ②", "中大兄皇子", "なかのおおえおうじ", true);
// 4) 別解
T("別解", "聖徳太子", "厩戸王", true, { acc: ["厩戸王"] });
T("別解の読み", "聖徳太子", "うまやどおう", true, { acc: ["厩戸王"] });
T("別解なしは×", "聖徳太子", "厩戸王", false);
// 5) 短い固有名詞はあいまい一致しない（1文字ちがいは まちがい・おしいも出さない）
T("短い語の1文字ちがい", "国会", "国家", false);
T("短い語の1文字ちがい2", "内閣", "内角", false);
T("人名の1文字ちがい", "源頼朝", "源頼友", false);
T("人名の読みちがい", "北条時宗", "ほうじょうときむら", "close");
// 6) 全角・半角・大文字小文字・記号
T("全角英字", "SDGs", "ＳＤＧｓ", true);
T("小文字", "ODA", "oda", true);
T("＝なし", "モヘンジョ＝ダロ", "モヘンジョダロ", true);
T("・なし", "楽市・楽座", "楽市楽座", true);
T("のばす音", "ユーラシア大陸", "ゆーらしあ大陸", true);
T("半角カナ", "ユーラシア", "ﾕｰﾗｼｱ", true);
T("句点", "太平洋", "太平洋。", true);
// 7) 部分だけはまちがい
T("一部だけ", "大化の改新", "大化", false);
T("よけいな語", "太平洋", "太平洋側", false);
// 8) 読み辞書の検査
let threw = false; try { HM.addYomi("国会|くにかい"); } catch (e) { threw = true; } if (threw) pass++; else { fail++; bad.push("読みの二重登録を止められない"); }
threw = false; try { HM.addYomi("国民|コクミン"); } catch (e) { threw = true; } if (threw) pass++; else { fail++; bad.push("カタカナの読みを止められない"); }
if (HM.JT.segment("大化の改新", "たいかのかいしん")) pass++; else { fail++; bad.push("segment"); }
if (!HM.JT.segment("大化の改新", "たいかかいしん")) pass++; else { fail++; bad.push("かなが合わない読みを見のがした"); }
// 9) 年表
const c = HM.U.chrono("古い順に", [["B", 1600], ["A", 645], ["C", 1868]], "解説");
if (c.items.map((x) => x[0]).join("") === "ABC" && c.a === "A → B → C") pass++; else { fail++; bad.push("chrono の並び"); }
console.log("test_txt " + pass + "/" + (pass + fail) + (bad.length ? "\n" + bad.join("\n") : ""));
process.exit(fail ? 1 : 0);

import pt from "../src/lang/pt.js";
import en from "../src/lang/en.js";
import es from "../src/lang/es.js";

function flattenKeys(obj, prefix = "", out = {}) {
  for (const k in obj) {
    const v = obj[k];
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flattenKeys(v, key, out);
    else out[key] = v;
  }
  return out;
}

const kPt = flattenKeys(pt);
const kEn = flattenKeys(en);
const kEs = flattenKeys(es);
let falhas = 0;

for (const key in kPt) {
  for (const [lang, tbl] of [["en", kEn], ["es", kEs]]) {
    if (tbl[key] === undefined) {
      falhas++;
      console.log(`  ✗ [${lang}] chave ausente: ${key}`);
      continue;
    }
    if (typeof kPt[key] === "string" && typeof tbl[key] === "string") {
      const varsPt = [...kPt[key].matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
      const varsLang = [...tbl[key].matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
      if (JSON.stringify(varsPt) !== JSON.stringify(varsLang)) {
        falhas++;
        console.log(`  ✗ [${lang}] placeholders diferentes em ${key}: ${varsLang} != ${varsPt}`);
      }
    }
  }
}

console.log(falhas ? `❌ i18n: ${falhas} problema(s)` : "✅ i18n: PT/EN/ES 100% sincronizados");
process.exit(falhas ? 1 : 0);
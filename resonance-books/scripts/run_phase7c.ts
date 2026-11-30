import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DemoLlmService } from "@/lib/llm/demo";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";
import type { LlmService } from "@/lib/llm/types";

type Case = { id:string;c:string;q:string;a:number|null;e:string };
const failing: LlmService = { async interpretSearch(){ throw new Error("simulated provider failure"); }, async explainRecommendations(){ throw new Error("unreachable"); } };
async function run(mode:"demo"|"provider_failure") { const root=path.join(process.cwd(),"evaluation","phase7c"); const cases=JSON.parse(await readFile(path.join(root,"locked-independent-cases.json"),"utf8")) as Case[]; const rows=await Promise.all(cases.map(async x=>{const r=await runRecommendationWorkflow({query:x.q,age:x.a??undefined,service:mode==="demo"?new DemoLlmService():failing,mode:"demo"});return {...x,actual:r.intent.status,count:r.recommendations.length,mode:r.mode,state:r.state??null,ids:r.recommendations.map(b=>b.id),scores:r.recommendations.map(b=>b.matchScore),sources:r.recommendations.map(b=>b.explanationSource)};})); const summary={mode,total:rows.length,intentAccuracy:rows.filter(x=>x.e===x.actual).length,nonRetrieval:rows.filter(x=>x.e!=="valid"&&x.count===0).length,validBlocked:rows.filter(x=>x.e==="valid"&&x.count===0).length}; await writeFile(path.join(root,`results-${mode}.json`),JSON.stringify({summary,rows},null,2)+"\n"); console.log(JSON.stringify(summary)); }
run((process.env.PHASE7C_MODE as "demo"|"provider_failure")??"demo");

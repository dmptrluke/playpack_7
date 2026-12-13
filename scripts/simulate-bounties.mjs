#!/usr/bin/env node
// Offline model of the Bountiful 1.20.1 generator.
// Upstream reference: ejektaflex/Bountiful@66e5a499a4cbf77a4d1baf6af65e902363714af3.
// Not a substitute for Forge registry and live generator verification.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const R=["COMMON","UNCOMMON","RARE","EPIC","LEGENDARY"], W=[1024,512,256,128,6], T=[-30,5,15,25,30];
const DEFAULTS={"objectiveModifier":0,"maxNumRewards":2,"flatBonusTimePerBounty":0,"dataPackExclusions":["bounty_pools/bountiful/example_pool","bounty_pools/*/another_example","bounty_decrees/other/*"]};

function rng(seed){let n=seed>>>0;return ()=>{n=(n+0x6D2B79F5)|0;let x=Math.imul(n^(n>>>15),1|n);x=(x+Math.imul(x^(x>>>7),61|x))^x;return ((x^(x>>>14))>>>0)/4294967296}}

function integer(random,min,max){return min+Math.floor(random()*(max-min+1))}

function id(s){return s.includes(":")?s:"minecraft:"+s}

function kind(e){return id(e.type??"null_pool")}

function mergeJson(a,b){if(b===null||typeof b!=="object"||Array.isArray(b))return b;const out={...a};for(const [k,v] of Object.entries(b))out[k]=mergeJson(out[k],v);return out}

function mergePool(a,b){return {...b,content:mergeJson(a.content??{},b.content??{})}}

function mergeDecree(a,b){return {...a,objectives:[...new Set([...a.objectives,...b.objectives])],rewards:[...new Set([...a.rewards,...b.rewards])],requires:[...new Set([...(a.requires??[]),...(b.requires??[])])],replace:!!(a.replace||b.replace),name:a.name??b.name}}

function loadEconomy(resources,configs,settings={},registry=null){
  settings={...DEFAULTS,...settings};
  const warnings=new Set(),pools=new Map(),decrees=new Map();
  const excludes=settings.dataPackExclusions.map(s=>new RegExp("^(?:"+s.replace(/\*/g,"([A-Za-z_/]+)")+")$"));
  const mods=registry?.mods?new Set(registry.mods):null;
  const knownKinds=new Set(["minecraft:item","minecraft:item_tag","minecraft:entity","minecraft:criteria","minecraft:command"]);
  function group(list,folder,exclude){
    const groups=new Map();
    for(const {path,data} of list){
      if(!path.startsWith(folder+"/")||!path.endsWith(".json"))continue;
      if(exclude&&excludes.some(r=>r.test(path.slice(0,-5))))continue;
      const key=path.split("/").at(-1).split(".")[0];
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(data);
    }
    return groups;
  }
  for(const [folder,dest,merge] of [["bounty_pools",pools,mergePool],["bounty_decrees",decrees,mergeDecree]]){
    const stock=group(resources,folder,true),custom=group(configs,folder,false);
    for(const key of new Set([...stock.keys(),...custom.keys()])){
      const cs=custom.get(key)??[];
      if(cs.length>1)throw Error("Duplicate config ID: "+key);
      const c=cs[0];
      const upstream=(stock.get(key)??[]).filter(d=>{
        if(d.requires?.length&&!mods)warnings.add("Unverified mod requirements for "+key);
        return !mods||(d.requires??[]).every(m=>mods.has(m));
      });
      let data,normalize=false;
      if(c?.replace||!upstream.length)data=c;
      else{data=upstream.reduce(merge);if(c)data=merge(data,c);else normalize=true}
      if(!data)continue;
      if(folder==="bounty_decrees"){dest.set(key,{...data,id:key});continue}
      const entries=Object.entries(data.content??{}).filter(([,e])=>e!==null&&knownKinds.has(kind(e))).map(([entryId,e])=>{
        if(!e.amount||!Number.isInteger(e.amount.min)||!Number.isInteger(e.amount.max)||e.amount.min<1||e.amount.max<e.amount.min||!Number.isFinite(e.unitWorth)||e.unitWorth<=0||!R.includes(e.rarity??"COMMON")||!Number.isFinite(e.weightMult??1)||(e.weightMult??1)<0)throw Error("Invalid entry "+key+"/"+entryId);
        return {...e,id:entryId,pool:key,type:kind(e),rarity:e.rarity??"COMMON",weightMult:e.weightMult??1,repRequired:e.repRequired??0,timeMult:e.timeMult??1};
      });
      if(normalize)for(const e of entries)e.weightMult*=(data.weightMult??1)/entries.length;
      dest.set(key,entries);
    }
  }
  const items=registry?.items?new Set(registry.items):null,entities=registry?.entities?new Set(registry.entities):null,tags=registry?.tags??{};
  function valid(e){
    if(e.type==="minecraft:item_tag"||(e.type==="minecraft:item"&&e.content.startsWith("#"))){
      const tag=id(e.content.replace(/^#/,""));if(!(tag in tags)){warnings.add("Unresolved item tag (excluded): "+tag);return false}return tags[tag].length>0
    }
    if(e.type==="minecraft:item"&&items&&!items.has(id(e.content))){warnings.add("Invalid item: "+e.content);return false}
    if(e.type==="minecraft:entity"&&entities&&!entities.has(id(e.content))){warnings.add("Invalid entity: "+e.content);return false}
    return true;
  }
  for(const d of decrees.values()){
    for(const p of [...d.objectives,...d.rewards])if(!pools.has(p))warnings.add("Missing pool: "+d.id+"/"+p);
    for(const p of d.rewards)for(const e of pools.get(p)??[])if(e.type==="minecraft:item_tag")warnings.add("Item-tag reward cannot be granted: "+p+"/"+e.id);
  }
  if(!items||!entities)warnings.add("No complete runtime registry: literal item/entity IDs are assumed valid.");
  return {pools,decrees,settings,warnings,tags,valid};
}

function weight(e,rep){const r=R.indexOf(e.rarity);const tier=T.filter(t=>rep>=t).length-1;return e.weightMult*W[r]/(2.25**Math.max(0,tier-r))}

function weighted(random,entries,rep){
  const weights=entries.map(e=>weight(e,rep)),sum=weights.reduce((a,b)=>a+b,0);
  if(!sum)return entries[integer(random,0,entries.length-1)];
  let point=random()*sum;
  for(let i=0;i<entries.length;i++){point-=weights[i];if(point<=0)return entries[i]}
  return entries.at(-1);
}

function distance(e,w){return Math.trunc(Math.max(e.amount.min*e.unitWorth-w,w-e.amount.max*e.unitWorth,0))}

function related(e,tags){return ["minecraft:item","minecraft:item_tag"].includes(e.type)?tags[id(e.content.replace(/^#/,""))]??[]:[]}

function forbids(a,b,tags){return (a.forbids??[]).some(f=>kind(f)===b.type&&f.content===b.content)||related(a,tags).includes(b.content)}

function makeEntry(random,e,tags,w=null){
  const amount=w===null?integer(random,e.amount.min,e.amount.max):Math.min(e.amount.max,Math.max(e.amount.min,Math.max(1,Math.ceil(w/e.unitWorth))));
  const content=e.type==="minecraft:item"&&e.content.startsWith("#")?related(e,tags)[integer(random,0,related(e,tags).length-1)]:e.content;
  return {id:e.id,pool:e.pool,type:e.type,content,amount,worth:amount*e.unitWorth,rarity:e.rarity,timeMult:e.timeMult,...(e.nbt?{nbt:e.nbt}:{})};
}

function prepare(economy,names,rep){
  rep=Math.max(-30,Math.min(30,rep));
  const ds=names.map(n=>{const d=economy.decrees.get(n);if(!d)throw Error("Unknown decree: "+n);return d});
  const collect=(key,types)=>[...new Set(ds.flatMap(d=>d[key]))].flatMap(p=>economy.pools.get(p)??[]).filter(e=>types.includes(e.type)&&economy.valid(e));
  return {rep,objectives:collect("objectives",["minecraft:item","minecraft:item_tag","minecraft:entity","minecraft:criteria"]),rewards:collect("rewards",["minecraft:item","minecraft:item_tag","minecraft:command"]).filter(e=>rep>=e.repRequired),settings:economy.settings,tags:economy.tags};
}

function generate(random,p){
  const rewardEntries=[],rewards=[],objectives=[];
  const nr=integer(random,1,p.settings.maxNumRewards);
  for(let i=0;i<nr;i++){
    const eligible=p.rewards.filter(e=>!rewardEntries.some(x=>x.content===e.content));
    if(!eligible.length)break;
    rewardEntries.push(weighted(random,eligible,p.rep));
  }
  for(const e of rewardEntries)rewards.push(makeEntry(random,e,p.tags));
  if(!rewards.length)return {objectives,rewards,rarity:null,target:0,ticks:-1};
  const worth=rewards.reduce((n,e)=>n+e.worth,0);
  const target=worth*(1+p.settings.objectiveModifier*0.01)*(1-p.rep/75);
  const bits=Array.from({length:integer(random,1,2)},()=>random()),sum=bits.reduce((a,b)=>a+b,0);
  const groups=bits.map(x=>x/sum*target);
  const possible=p.objectives.filter(e=>!rewards.some(r=>r.content===e.content)&&!rewardEntries.some(r=>forbids(e,r,p.tags)||forbids(r,e,p.tags)));
  let ticks=14999+p.settings.flatBonusTimePerBounty;
  while(groups.length){
    const w=groups.shift(),unpicked=possible.filter(e=>!objectives.some(o=>o.content===e.content));
    if(!unpicked.length)break;
    const nearby=unpicked.filter(e=>distance(e,w)<=Math.ceil(w*0.25));
    const chosen=nearby.length?weighted(random,nearby,p.rep):unpicked.reduce((a,b)=>distance(b,w)<distance(a,w)?b:a);
    const e=makeEntry(random,chosen,p.tags,w);
    objectives.push(e);ticks+=Math.trunc(chosen.timeMult*e.worth)*7;
    if(e.worth<w*0.5)groups.push(w-e.worth);
  }
  return {objectives,rewards,rarity:R[Math.max(...rewardEntries.map(e=>R.indexOf(e.rarity)))],target,ticks};
}

function modded(e){return !["minecraft","bountiful","forge"].includes(id(e.content.replace(/^#/,"")).split(":")[0])&&["minecraft:item","minecraft:entity"].includes(e.type)}

function simulate(economy,names,rep,count,seed,sampleCount=10){
  const random=rng(seed),p=prepare(economy,names,rep),ratios=[],classes={neither:0,rewardOnly:0,objectiveOnly:0,both:0},frequency={objectives:{},rewards:{}},counts={emptyObjective:0,emptyReward:0,over125:0,under50:0,moreThanTwoObjectives:0,sameItemBothSides:0},samples=[],worst=[],rarity={};
  function tally(side,entries){for(const e of entries){const k=e.type+"/"+e.content;frequency[side][k]=(frequency[side][k]??0)+1}}
  for(let i=0;i<count;i++){
    const b=generate(random,p),cost=b.objectives.reduce((n,e)=>n+e.worth,0),reward=b.rewards.reduce((n,e)=>n+e.worth,0),ratio=reward?cost/reward:null;
    if(ratio!==null){ratios.push(ratio);if(ratio>1.25)counts.over125++;if(ratio<0.5)counts.under50++}
    if(!b.objectives.length)counts.emptyObjective++;
    if(!b.rewards.length)counts.emptyReward++;
    if(b.objectives.length>2)counts.moreThanTwoObjectives++;
    if(b.objectives.some(o=>o.type==="minecraft:item"&&b.rewards.some(r=>r.type===o.type&&r.content===o.content)))counts.sameItemBothSides++;
    const om=b.objectives.some(modded),rm=b.rewards.some(modded);
    classes[om?(rm?"both":"objectiveOnly"):(rm?"rewardOnly":"neither")]++;
    rarity[b.rarity??"EMPTY"]=(rarity[b.rarity??"EMPTY"]??0)+1;
    tally("objectives",b.objectives);tally("rewards",b.rewards);
    if(samples.length<sampleCount)samples.push({...b,ratio});
    if(ratio!==null&&sampleCount>0&&(worst.length<sampleCount||ratio>worst.at(-1).ratio)){worst.push({...b,ratio});worst.sort((a,b)=>b.ratio-a.ratio);worst.splice(sampleCount)}
  }
  ratios.sort((a,b)=>a-b);
  const quantile=q=>ratios.length?ratios[Math.min(ratios.length-1,Math.floor(q*ratios.length))]:null;
  return {decrees:names,rep:p.rep,count,seed,eligible:{objectives:p.objectives.length,rewards:p.rewards.length},classes,counts,rarity,ratios:{p10:quantile(.1),median:quantile(.5),p90:quantile(.9)},frequency,samples,worst};
}

function selfTest(){
  const assert=(v,m)=>{if(!v)throw Error("Self-test failed: "+m)};
  const e=(content,unitWorth=100,extra={})=>({type:"item",content,amount:{min:1,max:64},unitWorth,...extra});
  const configs=[{path:"bounty_pools/o.json",data:{content:{a:e("minecraft:iron_ingot"),b:e("create:shaft")}}},{path:"bounty_pools/r.json",data:{content:{r:e("create:andesite_casing",100,{amount:{min:2,max:2},forbids:[{type:"item",content:"create:shaft"}]})}}},{path:"bounty_decrees/d.json",data:{objectives:["o"],rewards:["r"]}}];
  const resources=[{path:"bounty_pools/bountiful/o.json",data:{weightMult:3,content:{x:e("minecraft:stone")}}},{path:"bounty_pools/bountiful/shared.json",data:{weightMult:2,content:{x:e("minecraft:stone"),y:e("minecraft:coal")}}}];
  let a=loadEconomy(resources,configs,{maxNumRewards:1});
  assert(a.pools.get("o").length===3&&a.pools.get("o")[0].weightMult===1,"merged config bypasses stock normalization");
  assert(a.pools.get("shared").every(x=>x.weightMult===1),"stock normalization");
  a=loadEconomy(resources,configs,{maxNumRewards:1,dataPackExclusions:["bounty_pools/bountiful/*"]});
  assert(a.pools.get("o").length===2&&!a.pools.has("shared"),"resource exclusions preserve config-only pools");
  const p=prepare(a,["d"],0),random=rng(10);
  for(let i=0;i<1000;i++){const b=generate(random,p);assert(b.rewards.length===1&&b.rewards[0].amount===2,"fixed reward amount");assert(b.target===200,"base target");assert(b.objectives.every(o=>o.content==="minecraft:iron_ingot"),"reciprocal forbids");assert(b.objectives.length===1,"no repeated objective")}
  assert(Math.abs(generate(rng(5),prepare(loadEconomy([],configs,{objectiveModifier:-20,maxNumRewards:1}),["d"],30)).target-96)<1e-9,"stacked reputation and discount");
  assert(weight({rarity:"COMMON",weightMult:1},0)===1024&&weight({rarity:"COMMON",weightMult:1},15)===1024/2.25**2,"rarity adjustment");
  const s=simulate(a,["d"],0,2000,12,3);assert(JSON.stringify(s)===JSON.stringify(simulate(a,["d"],0,2000,12,3)),"seed reproducibility");
  const tagConfigs=JSON.parse(JSON.stringify(configs));tagConfigs[1].data.content.r=e("#forge:ingots",100,{amount:{min:1,max:1}});const te=loadEconomy([],tagConfigs,{maxNumRewards:1},{tags:{"forge:ingots":["minecraft:iron_ingot"]}});
  assert(generate(rng(5),prepare(te,["d"],0)).objectives.every(o=>o.content!=="minecraft:iron_ingot"),"resolved tag reward exclusion");
  return "Self-tests passed: loader, exclusions, rarity, quantities, reputation, RNG, tags";
}


function readConfig(root){
  const entries=[];
  for(const folder of ["bounty_pools","bounty_decrees"]){
    const dir=join(root,folder);
    if(existsSync(dir))for(const name of readdirSync(dir).sort())if(name.endsWith(".json"))entries.push({path:folder+"/"+name,data:JSON.parse(readFileSync(join(dir,name),"utf8"))});
  }
  return entries;
}
function jarResources(jar){
  const entries=execFileSync("unzip",["-Z1",jar],{encoding:"utf8",maxBuffer:64*1024*1024}).split(/\r?\n/);
  const paths=entries.filter(p=>/^data\/[^/]+\/bounty_(pools|decrees)\/.+\.json$/.test(p));
  return paths.map(p=>({path:p.split("/").slice(2).join("/"),data:JSON.parse(execFileSync("unzip",["-p",jar,p],{encoding:"utf8"}))}));
}
function main(){
  const {values}=parseArgs({options:{
    config:{type:"string",default:"config/bountiful"},jar:{type:"string",multiple:true},registry:{type:"string"},decrees:{type:"string",multiple:true},rep:{type:"string",multiple:true},count:{type:"string",default:"20000"},seed:{type:"string",default:"7132026"},samples:{type:"string",default:"10"},"objective-modifier":{type:"string"},"self-test":{type:"boolean"},help:{type:"boolean"}
  }});
  if(values.help){console.log("Usage: node scripts/simulate-bounties.mjs --jar mods/Bountiful-6.0.4+1.20.1-forge.jar [--decrees a,b] [--rep 0 --rep 30] [--count 20000] [--registry registry.json] [--objective-modifier=-20] [--self-test]");return}
  if(values["self-test"]){console.log(selfTest());return}
  const count=Number(values.count),seed=Number(values.seed),samples=Number(values.samples),reps=(values.rep??["0"]).map(Number);
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(seed)||!Number.isSafeInteger(samples)||samples<0||reps.some(r=>!Number.isInteger(r)||r<-30||r>30))throw Error("Invalid count, seed, samples or reputation");
  const configFile=join(values.config,"bountiful.json");
  const settings=existsSync(configFile)?JSON.parse(readFileSync(configFile,"utf8")):{};
  if(values["objective-modifier"]!==undefined)settings.objectiveModifier=Number(values["objective-modifier"]);
  if(!Number.isFinite(settings.objectiveModifier??0)||(settings.objectiveModifier??0)<-50||(settings.objectiveModifier??0)>100||!Number.isInteger(settings.maxNumRewards??2)||(settings.maxNumRewards??2)<1||(settings.maxNumRewards??2)>4)throw Error("Invalid generator settings");
  const registry=values.registry?JSON.parse(readFileSync(values.registry,"utf8")):null;
  const economy=loadEconomy((values.jar??[]).flatMap(jarResources),readConfig(values.config),settings,registry);
  if(!values.jar?.length)economy.warnings.add("No resource jars supplied; only config-defined pools/decrees are loaded.");
  const groups=values.decrees?values.decrees.map(d=>d.split(",")):[...economy.decrees.keys()].sort().map(d=>[d]);
  if(!groups.length)throw Error("No decrees loaded");
  const results=groups.flatMap(g=>reps.map(r=>simulate(economy,g,r,count,seed,samples)));
  console.log(JSON.stringify({settings:economy.settings,warnings:[...economy.warnings].sort(),results},null,2));
}
main();

import {getStore} from "@netlify/blobs";
const PA=5,PO=3;
const J=(d,c=200)=>new Response(JSON.stringify(d),{status:c,headers:{"content-type":"application/json"}});
export default async(req)=>{
 const s=getStore("orders"),u=new URL(req.url),a=u.searchParams.get("a"),id=u.searchParams.get("id")||"",key=req.headers.get("x-key")||"";
 const adm=!!key&&key===Netlify.env.get("ADMIN_PIN"),agt=!!key&&key===Netlify.env.get("AGENT_KEY");
 const body=req.method==="POST"?await req.json().catch(()=>({})):{};
 const get=()=>s.get("o-"+id,{type:"json"}),put=o=>s.setJSON("o-"+o.id,o);
 const all=async()=>{const {blobs}=await s.list({prefix:"o-"});return (await Promise.all(blobs.map(b=>s.get(b.key,{type:"json"})))).filter(Boolean)};
 if(a==="create"){
  const files=(body.files||[]).slice(0,30).map(f=>({name:String(f.name).slice(0,80),type:f.type==="pdf"?"pdf":"img",copies:Math.max(1,Math.min(500,+f.copies||1)),sel:String(f.sel||"all").slice(0,60),pages:Math.max(1,Math.min(1000,+f.pages||1)),aadhaar:!!f.aadhaar}));
  if(!files.length)return J({e:1},400);
  const total=files.reduce((t,f)=>t+f.pages*f.copies*(f.aadhaar?PA:PO),0);
  const o={id:String(Math.floor(100000+Math.random()*900000)),status:"uploading",total,col:body.col==="B&W"?"B&W":"Colour",size:String(body.size||"A4").slice(0,12),files,t:Date.now()};
  await put(o);return J({id:o.id,total});}
 if(a==="file"){const o=await get();if(!o||o.status!=="uploading")return J({e:1},400);await s.set("f-"+id+"-"+(parseInt(u.searchParams.get("i"))||0),String(body.data||""));return J({ok:1})}
 if(a==="submit"){const o=await get();if(o&&o.status==="uploading"){o.status="pending";await put(o)}return J({ok:1})}
 if(a==="status"){const o=await get();return J({status:o?o.status:"none"})}
 if(a==="list"&&adm){return J((await all()).filter(o=>o.status!=="uploading").sort((x,y)=>y.t-x.t).slice(0,300))}
 if((a==="confirm"||a==="reject")&&adm){const o=await get();if(o&&o.status==="pending"){o.status=a==="confirm"?"paid":"rejected";await put(o)}return J({ok:1})}
 if(a==="next"&&agt){const o=(await all()).filter(o=>o.status==="paid").sort((x,y)=>x.t-y.t)[0];if(!o)return J({});
  for(let i=0;i<o.files.length;i++)o.files[i].data=await s.get("f-"+o.id+"-"+i);return J(o)}
 if(a==="printed"&&agt){const o=await get();if(o){o.status="printed";await put(o);for(let i=0;i<o.files.length;i++)await s.delete("f-"+id+"-"+i)}return J({ok:1})}
 return J({e:"no"},404)}

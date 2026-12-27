const json=(obj,status=200)=>Response.json(obj,{status,headers:{"Cache-Control":"private,no-store"}});
const dayOK=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"");

const garminBase = "https://personal.connectapi.garmin.com";
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const un64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function cipherKey(env) {
  if (!env.GARMIN_STORAGE_KEY) throw Error("missing secret");
  return crypto.subtle.importKey("raw", un64(env.GARMIN_STORAGE_KEY), "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function getToken(key) {
  const r = await fetch(garminBase + "/personalapitoken-service/personal-api/personal-api-key/token", {
    method:"POST", headers: {Authorization:"ApiKey " + key, Accept:"*/*"}, redirect:"error"
  });
  if (!r.ok) throw Error(r.status === 401 || r.status === 403 ? "invalid" : "unavailable");
  const raw = await r.text();
  let token = raw.trim();
  if (token.startsWith("{")) { try { token = JSON.parse(token).access_token || JSON.parse(token).accessToken || ""; } catch { token = ""; } }
  if (!token || token.length > 8192 || /[\r\n]/.test(token)) throw Error("unavailable");
  return token;
}
async function storeGarmin(bucket, storage, owner, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(owner)},storage,enc.encode(key));
  await bucket.put(encodeURIComponent(owner)+"/garmin/credential",JSON.stringify({iv:b64(iv),data:b64(sealed)}));
}
async function readGarmin(bucket,storage,owner) {
  const o=await bucket.get(encodeURIComponent(owner)+"/garmin/credential");
  if(!o)return null;
  const p=await o.json();
  return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(p.iv),additionalData:enc.encode(owner)},storage,un64(p.data)));
}
async function garminRoute(req,env,owner,p,u) {
  if(!env.BUCKET || !env.GARMIN_STORAGE_KEY)return json({error:"Chưa thể mở kết nối Garmin."},503);
  const keyPath=encodeURIComponent(owner)+"/garmin/credential";
  if(req.method!=="GET" && (req.headers.get("sec-fetch-site")==="cross-site" || (req.headers.get("origin") && req.headers.get("origin")!==u.origin)))return json({error:"Yêu cầu không hợp lệ."},403);
  try {
    if(p==="/api/garmin/status" && req.method==="GET")return json({connected:!!await env.BUCKET.head(keyPath)});
    if(p==="/api/garmin/connect" && req.method==="POST") {
      if(!req.headers.get("content-type")?.includes("application/json"))return json({},415);
      const raw=await req.text();if(raw.length>4096)return json({},413);
      let value;try {value=JSON.parse(raw).key?.trim()}catch{return json({},400)}
      if(typeof value!=="string" || value.length<8 || value.length>2048 || /[\r\n]/.test(value))return json({error:"Khóa Garmin không hợp lệ."},400);
      await getToken(value);
      await storeGarmin(env.BUCKET,await cipherKey(env),owner,value);
      return json({connected:true});
    }
    if(p==="/api/garmin/connect" && req.method==="DELETE") {await env.BUCKET.delete(keyPath);return json({connected:false});}
    if(p==="/api/garmin/day" && req.method==="GET") {
      const day=u.searchParams.get("day");if(!dayOK(day))return json({},400);
      const key=await readGarmin(env.BUCKET,await cipherKey(env),owner);
      if(!key)return json({error:"Chưa kết nối Garmin."},404);
      const token=await getToken(key);
      const headers={Authorization:"Bearer "+token,Accept:"*/*"};
      const call=path=>fetch(garminBase+path,{headers,redirect:"error"});
      const [summary,activities]=await Promise.all([
        call("/usersummary-service/usersummary/daily?calendarDate="+encodeURIComponent(day)),
        call("/activitylist-service/activities/search/activities?startDate="+encodeURIComponent(day)+"&endDate="+encodeURIComponent(day)+"&start=0&limit=100")
      ]);
      if(!summary.ok || !activities.ok)return json({error:"Garmin chưa trả dữ liệu cho ngày này. Thử đồng bộ đồng hồ và thử lại."},502);
      const daily=await summary.json(), list=await activities.json();
      if(!Array.isArray(list))return json({error:"Garmin trả dữ liệu hoạt động không hợp lệ."},502);
      const items=list.map(a=>({id:String(a.activityId||""),name:String(a.activityName||a.activityType?.typeKey||"Hoạt động").slice(0,120),type:String(a.activityType?.typeKey||a.activityTypeDTO?.typeKey||""),minutes:Math.round(Number(a.duration||a.summaryDTO?.duration||0)/60),start:String(a.startTimeLocal||a.summaryDTO?.startTimeLocal||"").slice(0,19)})).filter(a=>a.id);
      return json({steps:Number.isFinite(daily.totalSteps)?daily.totalSteps:null,activities:items,truncated:list.length>=100});
    }
  } catch(e) {
    if(e.message==="invalid")return json({error:"Khóa Garmin không hợp lệ hoặc đã hết hạn."},401);
    return json({error:"Chưa kết nối được Garmin. Hãy thử lại."},502);
  }
  return json({},404);
}
export default {async fetch(req,env){
  const u=new URL(req.url),p=u.pathname,owner=req.headers.get("oai-authenticated-user-id");
  if(p==="/")return new Response(PAGE,{headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store"}});
  if(ASSETS[p]){const [mime,bytes]=ASSETS[p];return new Response(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)),{headers:{"Content-Type":mime,"Cache-Control":"public,max-age=86400"}});}
  if(p==="/app.js")return new Response(APP,{headers:{"Content-Type":"text/javascript;charset=utf-8"}});
  if(p==="/style.css")return new Response(STYLE,{headers:{"Content-Type":"text/css;charset=utf-8"}});
  if(!owner)return json({error:"Đăng nhập để mở nhật ký"},401);
  if(p.startsWith("/api/garmin/"))return garminRoute(req,env,owner,p,u);
  const b=env.BUCKET,prefix=encodeURIComponent(owner)+"/",date=u.searchParams.get("day");
  if(!b)return json({error:"Kho lưu trữ chưa sẵn sàng"},503);
  if(p==="/api/log"&&req.method==="GET"){
    const page=await b.list({prefix:prefix+"days/",limit:40,cursor:u.searchParams.get("cursor")||undefined});
    const entries=await Promise.all(page.objects.map(async o=>{const f=await b.get(o.key);return f?{day:o.key.slice(-10),data:await f.json(),etag:f.etag}:null;}));
    return json({entries:entries.filter(Boolean),cursor:page.truncated?page.cursor:"",scope:owner});
  }
  if(!dayOK(date))return json({error:"Ngày không hợp lệ"},400);
  if(req.method!=="GET"&&req.headers.get("sec-fetch-site")==="cross-site")return json({},403);
  if(p==="/api/log"&&req.method==="PUT"){
    if(!req.headers.get("content-type")?.includes("application/json"))return json({},415);
    const raw=await req.text();if(raw.length>500000)return json({},413);
    let model;try{model=JSON.parse(raw)}catch{return json({},400)}
    if(!model||!Array.isArray(model.sessions)||!Array.isArray(model.meals)||!Array.isArray(model.sports)||!Array.isArray(model.checks))return json({},400);
    const tag=req.headers.get("x-fit-version"),key=prefix+"days/"+date;
    const saved=await b.put(key,raw,{onlyIf:tag?{etagMatches:tag}:{etagDoesNotMatch:"*"},httpMetadata:{contentType:"application/json"}});
    if(!saved){const f=await b.get(key);if(f&&await f.text()===raw)return json({etag:f.etag});return json({error:"Ngày này vừa được sửa trên thiết bị khác",etag:f?.etag||""},409);}
    return json({etag:saved.etag});
  }
  if(p==="/api/photo"){
    const id=u.searchParams.get("id");if(!/^[0-9a-f-]{36}$/.test(id||""))return json({},400);
    const key=prefix+"photos/"+date+"/"+id;
    if(req.method==="PUT"){
      if(req.headers.get("content-type")!=="image/jpeg"||Number(req.headers.get("content-length"))>4000000)return json({},415);
      const bytes=new Uint8Array(await req.arrayBuffer());if(bytes.length>4000000||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return json({},400);
      await b.put(key,bytes);return json({ok:true});
    }
    if(req.method==="GET"){const f=await b.get(key);return f?new Response(f.body,{headers:{"Content-Type":"image/jpeg","Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}}):json({},404);}
  }
  return json({},404);
}};

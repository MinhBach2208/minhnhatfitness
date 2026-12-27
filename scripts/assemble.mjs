import fs from "node:fs";
const read=f=>fs.readFileSync("src/"+f,"utf8"),assets={};
for(const [f,t] of [["hero.webp","image/webp"],["head.woff","font/woff"],["italic.woff","font/woff"]])assets["/"+f]=[t,fs.readFileSync("src/"+f).toString("base64")];
fs.writeFileSync("worker/index.js","const PAGE="+JSON.stringify(read("page.html"))+",STYLE="+JSON.stringify(read("style.css"))+",APP="+JSON.stringify(read("app.js"))+",ASSETS="+JSON.stringify(assets)+";\n"+read("server.js"));

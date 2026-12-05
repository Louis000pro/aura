import http from "http"; import fs from "fs"; import path from "path";
const root = process.argv[2]; const port = +process.argv[3];
const parts = {};
http.createServer((req,res)=>{
  const u = new URL(req.url,"http://x");
  console.log(req.method, u.pathname, (req.url||"").length);
  if (u.pathname==="/up"){
    const name=(u.searchParams.get("n")||"x.png").replace(/[^\w.\-]/g,"_"); const i=+u.searchParams.get("i"); const of=+u.searchParams.get("of");
    (parts[name] ||= [])[i]=u.searchParams.get("d")||"";
    let msg="partie "+(i+1)+"/"+of+" de "+name;
    if (parts[name].filter(x=>x!==undefined).length===of){ const f=path.join(root,"in",name); fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,Buffer.from(parts[name].join(""),"base64")); delete parts[name]; msg+=" · enregistré "+fs.statSync(f).size; console.log("recu",name); }
    const next=u.searchParams.get("next")||"";
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
    return res.end(`<!doctype html><meta charset=utf-8><body style="font:16px sans-serif;color:#fff;background:#222">${msg}<script>setTimeout(()=>location.replace(${JSON.stringify(next)}),200)</script>`);
  }
  const f = path.join(root, decodeURIComponent(u.pathname));
  fs.readFile(f,(e,d)=>{ if(e){res.writeHead(404);return res.end("no")} res.writeHead(200); res.end(d)});
}).listen(port,"127.0.0.1",()=>console.log("listening",port));

const fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const out=process.argv[2];
if(!out)throw Error("Output file required");
const js=["network","transport","list"].map(id=>read("unlimited/"+id+".mjs")
  .replace(/^import .*$/gm,"").replace(/^export /gm,"")).join("\n");
const icon=fs.readFileSync(path.join(__dirname,"../assets/stellar-mark.png")).toString("base64");
const html=read("unlimited/index.html")
 .replace("../assets/stellar-mark.png","data:image/png;base64,"+icon)
 .replace('<script type="module" src="./list.mjs"></script>',()=>'<script type="module">\n'+js+'\n</script>')
 .replace("<h1>UnlimitedSMP</h1>","<h1>UnlimitedSMP</h1><p>Server status preview · Game runtime unavailable</p>");
const urls=[...new Set(html.match(/wss?:\/\/[^"\s]+/g))];
if(urls.length!==3||urls.some(u=>!u.startsWith("wss://"))) throw Error("Unexpected server URLs");
if(/\b(?:\d{1,3}\.){3}\d{1,3}\b|ipify|ipinfo|ip-api|icanhazip|api[_-]?key\s*[:=]|bearer\s+|PRIVATE KEY|github_pat_|ghp_|AKIA[A-Z0-9]{16}/i.test(html))throw Error("Unexpected sensitive pattern");
console.log(urls);
fs.writeFileSync(out,html);

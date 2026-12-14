const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
const modules=['player','prerender','zip-store','filmepage','zip-reader','fur-reader','filmepage-audio','filmepage-player','filmepage-host'];
fs.mkdirSync(out,{recursive:true});
const code=modules.map(name=>fs.readFileSync(path.join(root,'js',name+'.js'),'utf8')).join('\n;\n');
fs.writeFileSync(path.join(out,'furo-runtime.js'),"/* Furo v1.1 experimental runtime — browser classic script */\n"+code);
console.log('dist/furo-runtime.js');

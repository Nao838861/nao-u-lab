import fs from 'fs';const j=JSON.parse(fs.readFileSync(process.argv[2]));const re=new RegExp(process.argv[3]??'.'),ty=process.argv[4]??'';
for(const k in j.spots){if(!re.test(k))continue;const J=j.spots[k].filter(x=>ty?ty.includes(x[0]):x[0]!='滑り');if(J.length)console.log(k,J.map(x=>x[0]=='跳び'?x[1]+':'+Math.round(x[2]/1000)+'k'+x[3]:x.join(':')).join(' ').slice(0,900))}

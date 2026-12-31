const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
process.chdir(__dirname)
const universe=['005930 삼성전자 반도체','000660 SK하이닉스 반도체','035420 NAVER 플랫폼','035720 카카오 플랫폼','005380 현대차 자동차','000270 기아 자동차','105560 KB금융 금융','055550 신한지주 금융','006400 삼성SDI 배터리','373220 LG에너지솔루션 배터리','247540 에코프로비엠 소재','005490 POSCO홀딩스 소재']
const get=url=>execFileSync(process.platform==='win32'?'curl.exe':'curl',['-fsS','--retry','1','--max-time','18',url],{encoding:'utf8',windowsHide:true})
const now=new Date(Date.now()+9*3600000).toISOString(),today=+now.slice(0,10).replaceAll('-','')
const data=universe.map(item=>{
 const [code,name,sector]=item.split(' ')
 const xml=get('https://fchart.stock.naver.com/sise.nhn?symbol='+code+'&timeframe=day&count=600&requestType=0')
 const rows=Array.from(xml.matchAll(/<item data="([\d|]+)"/g),m=>m[1].split('|').map(Number)).filter(r=>r[0]<today)
 if(rows.length<430)throw Error(code+' history incomplete')
 for(const [i,r] of rows.entries()){
 const [d,o,h,l,c,v]=r
 if(r.length!==6||r.some(x=>!Number.isSafeInteger(x))||d<20000101||d<=(rows[i-1]?.[0]||0)||c<=0||v<0||v>0&&(l<=0||l>Math.min(o,c)||h<Math.max(o,c)))throw Error(code+' invalid '+r)
 }
 console.log(code,rows.length,rows[0][0],rows.at(-1))
 return {code,name,sector,rows}
})
const last=data[0].rows.at(-1)[0]
if(data.some(x=>x.rows.length!==data[0].rows.length||x.rows.some((r,i)=>!r[5]||r[0]!==data[0].rows[i][0])))throw Error('Missing trades or date mismatch. Previous snapshot kept.')
const snapshot=JSON.stringify({asof:last,kst:now.slice(0,19),data})
// 파일 이름을 넘기면 그 파일만, 없으면 PC의 두 목업을 갱신한다.
const asked=process.argv.slice(2),files=asked.length?asked:['Solo-Hedge.html','Solo-Hedge-Report.html'].filter(f=>fs.existsSync(f)),pat=/<script id="daily" type="application\/json">.*?<\/script>/
if(!files.length)throw Error('No mockup file found')
// 모든 파일을 먼저 검사하고 임시 파일까지 쓴 뒤에만 교체한다.
const pages=files.map(file=>{
 const html=fs.readFileSync(file,'utf8')
 if(!pat.test(html))throw Error(file+' missing data section')
 const prev=JSON.parse(html.match(pat)[0].split('>')[1].split('<')[0])
 if(prev.asof>last)throw Error(file+' stale data')
 return {file,tmp:file+'.partial',next:html.replace(pat,()=>'<script id="daily" type="application/json">'+snapshot+'</script>')}
})
for(const p of pages)fs.writeFileSync(p.tmp,p.next)
for(const p of pages)fs.renameSync(p.tmp,p.file)
console.log('Updated to '+last+'. Reload '+files.join(', '))

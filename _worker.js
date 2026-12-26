export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname!='/api')return env.ASSETS.fetch(req);
 const error=(msg,status=400)=>new Response(msg,{status});
 if(req.method!='GET')return error('GET only',405);
 const p=u.searchParams,slug=p.get('slug')||'',n=Number(p.get('n')),base='https://www.rekhta.org/';
 if(!/^[a-zA-Z0-9_-]{1,250}$/.test(slug)||!Number.isInteger(n)||n<0||n>15000)return error('Invalid book');
 async function read(path){
 const r=await fetch(path,{redirect:'manual',headers:{Referer:base}});
 if(!r.ok)throw Error('Rekhta HTTP '+r.status);
 return r}
 try{
 const html=await (await read(base+'ebooks/'+slug)).text();
 const id=html.match(/var\s+bookid\s*=\s*['"]([a-f0-9-]{36})/i)?.[1];
 const count=Number(html.match(/totalPageCount\s*=\s*(\d+)/)?.[1]);
 if(!id||!count||count>15000)return error('Reader unavailable',422);
 if(!n)return Response.json({count});
 if(n>count)return error('Invalid page');
 const k=n-1,api=base+'EbookData/';
 let pg=html.match(new RegExp('pageIds\\['+k+'\\]\\s*=\\s*"([a-fA-F0-9-]+)"'))?.[1];
 if(!pg){
 const start=Math.max(0,k-8);
 const data=await (await read(api+'GetEbookPageIds/?slug='+slug+'&lang=1&from='+start+'&count='+Math.min(count-start,k+9-start))).json();
 pg=data.ids[k-data.from]}
 if(!/^[a-f0-9-]{36}$/i.test(pg))return error('Page unavailable',422);
 const m=await (await read(api+'GetEbookFromApi/?bkId='+id+'&pgIdx='+n+'&pgid='+pg)).json();
 if(!m.Sub?.length)return error('Missing page data',422);
 const img=await read('https://ebooksapi.rekhta.org/images/'+id+'/'+String(n).padStart(3,'0')+'.jpg');
 const meta=new TextEncoder().encode(JSON.stringify(m));
 return new Response(new Blob([meta,await img.arrayBuffer()]),{headers:{'X-Size':String(meta.length),'Cache-Control':'no-store'}})
 }catch(e){return error('Rekhta unavailable. '+e.message,502)}
}}
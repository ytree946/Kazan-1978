const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const page=path.join(__dirname,'index.html');
const server=http.createServer((req,res)=>{
  fs.readFile(page,(err,data)=>{
    if(err){res.writeHead(500);return res.end('index.html not found')}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(data);
  });
});
const wss=new WebSocketServer({server,maxPayload:16384}),rooms=new Map();
const send=(s,o)=>{if(s.readyState===1)s.send(JSON.stringify(o))};
wss.on('connection',ws=>{
  ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
  ws.on('message',raw=>{
    let m;try{m=JSON.parse(raw)}catch(e){return}
    if(!m)return;
    if(m.t==='create'&&!ws.room){
      let code;do{code=String(Math.floor(1000+Math.random()*9000))}while(rooms.has(code));
      ws.room=code;rooms.set(code,[ws]);send(ws,{t:'code',code});
    }else if(m.t==='join'&&!ws.room){
      const r=rooms.get(String(m.code));
      if(!r)return send(ws,{t:'error',text:'Комната не найдена'});
      if(r.length>1)return send(ws,{t:'error',text:'Комната занята'});
      ws.room=String(m.code);r.push(ws);r.forEach((s,i)=>send(s,{t:'start',me:i}));
    }else if(ws.room){
      const d=m.t==='ch2'&&m.d&&m.d.t==='c3'?m.d:null,r=rooms.get(ws.room)||[];
      if(d&&d.k==='punch'){const now=Date.now();if(now-(ws.punch||0)<250)return;ws.punch=now}
      // 30-секундную драку отсчитывает сервер: оба игрока заканчивают одновременно
      if(d&&d.k==='s'&&d.n===7&&!r.fight)r.fight=setTimeout(()=>r.forEach(s=>send(s,{t:'ch2',d:{t:'c3',k:'s',n:8}})),30000);
      (rooms.get(ws.room)||[]).forEach(s=>{if(s!==ws)send(s,m)});
    }
  });
  ws.on('close',()=>{
    const r=rooms.get(ws.room);if(!r)return;
    rooms.delete(ws.room);clearTimeout(r.fight);r.forEach(s=>{if(s!==ws){s.room=null;send(s,{t:'left'})}});
  });
});
setInterval(()=>wss.clients.forEach(s=>{if(!s.alive)return s.terminate();s.alive=false;s.ping()}),30000);
server.listen(process.env.PORT||3000,()=>console.log('KAZAN 1978: http://localhost:'+(process.env.PORT||3000)));

// Exact in-memory release server for qualification. There is deliberately no
// repository/static fallback: offline tests must load the generated package.
import {createServer} from 'node:http';
import {extname} from 'node:path';

const APP='/Office_work/Excel_study/';
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8',
  '.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.png':'image/png'};
export async function servePersonalStudyRelease(build){
  let release='legacy',worker='legacy',manifest=null,port;
  const overrides=new Map(),requests=[];
  const server=createServer((req,res)=>{
    if(req.method!=='GET'){res.writeHead(405).end();return;}
    if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403).end();return;}
    let path;
    try{path=new URL(req.url,'http://127.0.0.1:'+port).pathname;}catch{res.writeHead(400).end();return;}
    if(path===APP)path=APP+'index.html';
    requests.push({path,release,worker});
    const bytes=overrides.has(path)?overrides.get(path):path===APP+'sw.js'?build[worker].worker:
      path===APP+'offline-assets.json'?Buffer.from(JSON.stringify(manifest??build[release].manifest)):
        build[release].assets.get(path);
    if(!bytes){res.writeHead(404,{'Cache-Control':'no-store'}).end();return;}
    res.writeHead(200,{'Content-Type':MIME[extname(path)]??'application/octet-stream','Cache-Control':'no-store'});
    res.end(bytes);
  });
  async function start(){
    if(server.listening)return;
    await new Promise((resolve,reject)=>{
      const onError=error=>{server.off('listening',onListening);reject(error);};
      const onListening=()=>{server.off('error',onError);resolve();};
      server.once('error',onError);server.once('listening',onListening);
      server.listen(port??0,'127.0.0.1');
    });
    port=server.address().port;
  }
  async function stop(){
    if(!server.listening)return;
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  }
  const valid=name=>{if(!['legacy','candidate'].includes(name))throw Error('Unknown study release');};
  await start();
  return {root:'http://127.0.0.1:'+port+APP,start,stop,requests,
    select(name){valid(name);release=name;worker=name;manifest=null;overrides.clear();},
    useWorker(name){valid(name);worker=name;},
    overrideManifest(value){manifest=value;},
    overrideAsset(path,value){if(!path.startsWith('/'))throw Error('Expected absolute asset path');overrides.set(path,value);},
    clearAssetOverride(path){overrides.delete(path);}};
}

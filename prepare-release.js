const fs=require('node:fs');
const path=require('node:path');
const pkg=require('./package.json');
const lock=require('./package-lock.json');
if(process.platform!=='win32'||process.arch!=='x64')throw Error('Build on Windows x64.');
if(lock.version!==pkg.version||lock.packages[''].version!==pkg.version)throw Error('Version mismatch');
require('electron'); // Resolve the pinned binary, including on a fresh npm ci.
if(fs.readFileSync('node_modules/electron/dist/version','utf8').trim()!==pkg.devDependencies.electron)throw Error('Reinstall Electron with npm ci.');
fs.mkdirSync('build',{recursive:true});
// Windows ICO can contain the original 256px PNG without rasterizing it again.
const png=fs.readFileSync('icon-light.png');
if(png.readUInt32BE(16)!==256||png.readUInt32BE(20)!==256)throw Error('Expected 256px icon');
const icon=Buffer.from([0,0,1,0,1,0,0,0,0,0,1,0,32,0,0,0,0,0,22,0,0,0]);
icon.writeUInt32LE(png.length,14);
fs.writeFileSync('build/app.ico',Buffer.concat([icon,png]));
const notices=['Agent Company '+pkg.version+' | Third-party notices',
  'Electron '+pkg.devDependencies.electron,fs.readFileSync('node_modules/electron/LICENSE','utf8'),
  'See LICENSES.chromium.html in the application directory for additional licenses.'];
for(const [dir,dep] of Object.entries(lock.packages)){
  if(!dir||dep.dev)continue;
  const licenses=fs.readdirSync(dir).filter(f=>/^(licen[cs]e|notice)(\.|$)/i.test(f));
  // lazy-val 1.0.5 declares MIT and its author in package.json but ships no LICENSE.
  if(dir==='node_modules/lazy-val'&&dep.version==='1.0.5'&&dep.license==='MIT'&&!licenses.length){
    const mit=fs.readFileSync('node_modules/electron-updater/LICENSE','utf8');
    const start=mit.indexOf('Permission is hereby granted');
    if(start<0)throw Error('Missing MIT terms');
    notices.push('lazy-val 1.0.5 (MIT) · Vladimir Krivosheev\nhttps://github.com/develar/lazy-val\n\n'+mit.slice(start));
    continue;
  }
  if(!licenses.length)throw Error('Check license for '+dir);
  notices.push(dir.split('node_modules/').at(-1)+' '+dep.version+' ('+dep.license+')');
  for(const f of licenses)notices.push(fs.readFileSync(path.join(dir,f),'utf8'));
}
fs.writeFileSync('build/THIRD-PARTY-NOTICES.txt',notices.join('\n\n'));

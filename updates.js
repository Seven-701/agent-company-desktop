// The feed and installer are controlled by the main process. No renderer URLs or tokens.
function updates(updater,notify,showFile,signed=false){
  updater.autoDownload=false;
  updater.autoInstallOnAppQuit=false;
  updater.allowPrerelease=String(updater.currentVersion||'').includes('-beta.');
  updater.allowDowngrade=false;
  updater.logger=null;
  updater.on('error',()=>{});
  let state={status:'idle'},running=false,installer;
  function set(status,version){
    state={status,version};notify(state);return state;
  }
  async function run(op){
    if(running)return state;
    if(op==='install'&&state.status==='ready'){
      if(signed)updater.quitAndInstall(false,true);
      else showFile(installer);
      return state;
    }
    if(state.status==='ready')return state;
    running=true;
    try{
      if(op==='download'&&state.status==='available'){
        const version=state.version;
        set('downloading',version);
        [installer]=await updater.downloadUpdate();
        if(!installer||!installer.toLowerCase().endsWith('.exe'))throw Error();
        return set('ready',version);
      }
      if(op!=='check')return state;
      set('checking');
      const result=await updater.checkForUpdates();
      if(!result)throw Error();
      return result.isUpdateAvailable?set('available',result.updateInfo.version):set('current');
    }catch{return set('unavailable');}
    finally{running=false;}
  }
  return {run,get:()=>state};
}
module.exports={updates};

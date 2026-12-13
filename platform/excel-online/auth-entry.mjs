// Packaged as /platform/auth/entry.mjs only by the isolated online builder.
import {authConfiguration} from './config.mjs';
import {validateOnlineConfiguration} from './configuration.mjs';
import {mountLogin} from './login.mjs';
import {createDeliveryBridge} from '../excel-online/session-bridge.mjs';
const root=document.querySelector('#app');
try{
 const config=validateOnlineConfiguration(authConfiguration);
 if(location.origin!==config.origin)throw Error('Wrong origin');
 const {client}=await import('./client.mjs');
 const gateway=createDeliveryBridge({client,challenge:document.querySelector('meta[name="cp-ea-challenge"]')?.content});
 await mountLogin(root,{client,config,location,history,storage:localStorage,gateway});
}catch{
 root.textContent='Online sign-in is unavailable. Reopen the approved learner website.';
}

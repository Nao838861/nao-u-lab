import {open} from './lib.mjs';const o=await open('new','labh.html',1800,1000);await o.p.waitForFunction('window.__ready',null,{timeout:60000});await o.p.screenshot({path:'h.png'});await o.close();

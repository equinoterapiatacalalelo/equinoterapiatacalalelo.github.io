import {initializeApp,getApps} from 'firebase/app';
import {getFirestore,connectFirestoreEmulator} from 'firebase/firestore';
import config from '../data/firebase-web.json';
let ready;
export function publicDatabase(){return ready??=(async()=>{
 const {appCheckSiteKey,...sdk}=config;
 const local=import.meta.env.DEV&&import.meta.env.PUBLIC_FIREBASE_EMULATORS==='true'&&['localhost','127.0.0.1'].includes(location.hostname);
 const name=local?'tacala-public-reader-demo':'tacala-public-reader';
 const app=getApps().find(a=>a.name===name)||initializeApp(local?{...sdk,apiKey:'demo-api-key',projectId:'demo-equinoterapia-tacala',authDomain:'demo-equinoterapia-tacala.firebaseapp.com'}:sdk,name);
 if(!local&&appCheckSiteKey){const{initializeAppCheck,ReCaptchaV3Provider}=await import('firebase/app-check');initializeAppCheck(app,{provider:new ReCaptchaV3Provider(appCheckSiteKey),isTokenAutoRefreshEnabled:true});}
 const db=getFirestore(app);if(local)connectFirestoreEmulator(db,'127.0.0.1',8080);return db;
})();}

import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,signInWithCredential,GoogleAuthProvider} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,getDocFromServer,doc} from 'firebase/firestore';
import {moderateTestimonial} from '../src/lib/testimonio-moderation.js';
const app=initializeApp({apiKey:'demo-api-key',projectId:'demo-equinoterapia-tacala'},'demo-review');const auth=getAuth(app),db=getFirestore(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);
try{const{user}=await signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:'demo-review-admin',email:'equinoterapiatacalalelo@gmail.com',email_verified:true,name:'Administración Prueba'})));
for(const n of [1,4,7,17]){const id='test_historias_local_v1_'+String(n).padStart(2,'0'),snapshot=await getDocFromServer(doc(db,'testimonialSubmissions',id));const data=snapshot.data();await moderateTestimonial(db,user,id,data,'approved',{includeAttachment:data.hasAttachment===true});console.log('Aprobado mediante moderación:',n);}
}finally{await deleteApp(app);}

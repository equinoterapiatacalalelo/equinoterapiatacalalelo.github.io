import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInAnonymously, signOut, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import config from '../data/firebase-web.json';
let services;
export function firebaseServices() {
 if (services) return services;
 const {appCheckSiteKey,...sdk} = config;
 const local = import.meta.env.DEV && import.meta.env.PUBLIC_FIREBASE_EMULATORS === 'true' && ['localhost','127.0.0.1'].includes(location.hostname);
 const name = local ? 'tacala-testimonios-emulator' : 'tacala-testimonios-public';
 const settings = local ? {...sdk, apiKey:'demo-api-key', projectId:'demo-equinoterapia-tacala', authDomain:'demo-equinoterapia-tacala.firebaseapp.com'} : sdk;
 const app = getApps().find(app=>app.name===name) || initializeApp(settings,name);
 const auth = getAuth(app), db = getFirestore(app);
 if (local) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true}); connectFirestoreEmulator(db,'127.0.0.1',8080); }
 else if (appCheckSiteKey) initializeAppCheck(app,{provider:new ReCaptchaV3Provider(appCheckSiteKey),isTokenAutoRefreshEnabled:true});
 services = {auth, db}; return services;
}
export async function guest() {
 const {auth} = firebaseServices(); await auth.authStateReady();
 if(auth.currentUser?.isAnonymous)return auth.currentUser;
 if(auth.currentUser)await signOut(auth);
 return (await signInAnonymously(auth)).user;
}
export async function google(institutional = false) {
 const {auth} = firebaseServices();
 const provider = new GoogleAuthProvider(); provider.setCustomParameters({prompt:'select_account',...(institutional?{login_hint:'equinoterapiatacalalelo@gmail.com'}:{})});
 return (await signInWithPopup(auth,provider)).user;
}
export function friendlyError(error) {
 if (error.code?.includes('popup-closed') || error.code?.includes('cancelled-popup')) return 'Se cerró el acceso con Google. Puedes volver a intentarlo.';
 if (import.meta.env.DEV) console.error('[Testimonios Firebase]', error.code || error.name || 'error', error.message);
 if (error.code === 'testimonials/duplicate') return 'Ya enviaste este mismo testimonio. No es necesario volver a enviarlo.';
 if (error.code === 'testimonials/cooldown') return 'Ya enviaste un testimonio. Puedes enviar otro cuando se cumplan 24 horas desde tu último envío.';
 if (error.code === 'permission-denied') return 'La operación fue rechazada por los permisos de Firebase. No se completó el envío ni la modificación.';
 if (error.code === 'auth/admin-restricted-operation') return 'Firebase tiene restringida la creación de cuentas. Es necesario revisar Authentication en Firebase Console.';
 if (error.code === 'auth/operation-not-allowed' || error.code === 'auth/configuration-not-found') return 'El método de acceso no está habilitado en Firebase. Comunícate por los canales oficiales.';
 if (error.code === 'auth/unauthorized-domain') return 'Este dominio no está autorizado para el acceso con Google.';
 if (error.code === 'auth/popup-blocked') return 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes y vuelve a intentarlo.';
 if (['auth/invalid-user-token','auth/user-token-expired','auth/user-disabled','testimonials/session'].includes(error.code)) return 'Tu sesión no es válida. Cierra sesión y vuelve a identificarte.';
 if (error.code?.includes('network') || error.code === 'unavailable') return 'No hay conexión disponible. Inténtalo nuevamente cuando se restablezca.';
 if (error.code === 'resource-exhausted') return 'El servicio alcanzó su límite temporal. Inténtalo más tarde.';
 return 'El servicio no está disponible. Si el problema continúa, comunícate por los canales oficiales.';
}

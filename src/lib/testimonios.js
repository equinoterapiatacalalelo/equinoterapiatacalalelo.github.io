export const ADMIN_EMAIL = 'equinoterapiatacalalelo@gmail.com';
export const FAMILY_CATEGORIES = ['Padre de familia','Madre de familia','Familiar'];
export const COMMUNITY_CATEGORIES = ['Voluntario','Exvoluntario','Efectivo policial','Visitante'];
export const LEGACY_FAMILY_CATEGORY = 'Padre, madre o familiar';
export const CATEGORIES = [...FAMILY_CATEGORIES,...COMMUNITY_CATEGORIES];
export const IDENTITIES = { completo: 'Nombre completo', nombre: 'Primer nombre', iniciales: 'Iniciales', anonimo: 'Anónimo' };
export const cleanName = value => value.trim().replace(/\s+/gu, ' ');
export function publicName(name, identity) {
 const parts = cleanName(name).split(' ');
 return ({ completo: cleanName(name), nombre: parts[0], iniciales: `${parts[0][0]}.${parts.at(-1)[0]}.`.toUpperCase(), anonimo: 'Anónimo' })[identity];
}
export const isModerator = async user => {
 if (!user || user.email !== ADMIN_EMAIL || !user.emailVerified) return false;
 return (await user.getIdTokenResult()).signInProvider === 'google.com';
};
export function publicRecord(submission, timestamp, {includeAttachment=false}={}) {
 return { displayName: publicName(submission.fullName, submission.identity), category: submission.category, text: submission.text, publishedAt: timestamp, ...(authorizedGooglePhoto(submission)?{photoURL:authorizedGooglePhoto(submission)}:{}), ...(includeAttachment && submission.hasAttachment===true?{hasAttachment:true}:{}) };
}

export const testimonialGroup = category => [...FAMILY_CATEGORIES,LEGACY_FAMILY_CATEGORY].includes(category) ? 'familias' : 'voluntariado';

export function validGooglePhoto(url) {
 try {
  const parsed=new URL(url);
  return typeof url==='string' && url.length<=2048 && parsed.protocol==='https:' && !parsed.username && !parsed.password && !parsed.port && /^(lh[0-9]+\.googleusercontent\.com|[a-z0-9-]+\.ggpht\.com)$/.test(parsed.hostname) ? url : null;
 } catch {return null;}
}
export function googlePhoto(user) {
 return validGooglePhoto(user?.providerData?.find(provider=>provider.providerId==='google.com')?.photoURL);
}
export const authorizedGooglePhoto = submission => submission.photoConsent===true && submission.identity!=='anonimo' ? validGooglePhoto(submission.photoURL) : null;

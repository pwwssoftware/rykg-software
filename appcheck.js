// Firebase App Check: lets Firebase tell this website apart from scripts and copies.
// Paste the reCAPTCHA Enterprise site key (public) between the quotes. Empty = switched off.
const KEY='';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js";
export default function guard(app){
 if(KEY)initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(KEY),isTokenAutoRefreshEnabled:true});
 return app;
}

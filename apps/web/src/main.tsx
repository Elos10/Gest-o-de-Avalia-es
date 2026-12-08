import React from 'react';import ReactDOM from 'react-dom/client';import App from './App';import './index.css';import './workspace-identity.css';
import './mobile-workspace.css';
import {supabase} from './lib/supabase';
if(location.hostname==='semed-integrado.vercel.app'){
 const lockModule='/portal-idle-lock.js';
 void import(/* @vite-ignore */ lockModule).then(({installIdleLock})=>installIdleLock({client:supabase,url:import.meta.env.VITE_SUPABASE_URL,key:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY})).catch(()=>location.replace('/?select=1'));
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);

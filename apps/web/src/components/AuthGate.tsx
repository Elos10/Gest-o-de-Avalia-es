import {useEffect,useState,type ReactNode} from 'react';
import {Navigate,Outlet} from 'react-router-dom';
import {isSupabaseConfigured,supabase} from '../lib/supabase';
import {api} from '../lib/api';
import {watchSessionAccess,type AccessState} from '../lib/sessionAccess';

export function AuthGate({publicOnly=false,children}:{publicOnly?:boolean;children?:ReactNode}){
 const [state,setState]=useState<AccessState>({status:'loading'});
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!isSupabaseConfigured){setState({status:'error',message:'O serviço de autenticação não está configurado.'});return;}
  return watchSessionAccess({
   readSession:async()=>{const {data,error}=await supabase.auth.getSession();if(error)throw error;return data.session;},
   subscribe:listener=>{const {data}=supabase.auth.onAuthStateChange((_event,session)=>listener(session));return()=>data.subscription.unsubscribe();},
   validate:()=>api('/api/me'),
  },setState);
 },[attempt]);
 if(state.status==='loading')return <div role="status" className="grid min-h-screen place-items-center">Verificando acesso…</div>;
 if(state.status==='error')return <main className="grid min-h-screen place-items-center bg-paper p-6"><section role="alert" className="card max-w-lg"><h1 className="text-xl font-bold">Acesso não concluído</h1><p className="my-4">{state.message}</p><button className="btn" onClick={()=>setAttempt(value=>value+1)}>Tentar novamente</button><a className="ml-4 underline" href="https://semed-integrado.vercel.app/">Voltar ao Portal</a></section></main>;
 if(publicOnly)return state.status==='in'?<Navigate to="/" replace/>:<>{children}</>;
 return state.status==='in'?<Outlet/>:<Navigate to="/login" replace/>;
}

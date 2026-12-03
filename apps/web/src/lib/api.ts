import {supabase} from './supabase';
import {createSessionFetch} from './sessionFetch';
export const apiBase=(import.meta.env.VITE_API_URL??'').replace(/\/$/,'');
export async function authToken(){return (await supabase.auth.getSession()).data.session?.access_token;}
const sessionFetch=createSessionFetch({
 getSession:async()=>{const {data,error}=await supabase.auth.getSession();if(error)throw error;return data.session?{token:data.session.access_token,userId:data.session.user.id}:null;},
 refreshSession:async()=>{const {data,error}=await supabase.auth.refreshSession();if(error)throw error;return data.session?{token:data.session.access_token,userId:data.session.user.id}:null;},
});
export async function api<T>(path:string,init?:RequestInit):Promise<T>{const hasJsonBody=init?.body!==undefined&&init.body!==null&&!(init.body instanceof FormData);const headers=new Headers(init?.headers);if(hasJsonBody&&!headers.has('Content-Type'))headers.set('Content-Type','application/json');const r=await sessionFetch(apiBase+path,{...init,headers});if(!r.ok)throw new Error((await r.json().catch(()=>({}))).message??(r.status===401?'Não foi possível validar a sessão de Avaliações. Atualize a página ou retorne ao portal.':'Falha na operação'));return r.status===204?undefined as T:r.json();}
export async function download(path:string,filename:string){const token=await authToken();const r=await fetch(apiBase+path,{headers:{Authorization:`Bearer ${token??''}`}});if(!r.ok)throw new Error('Não foi possível baixar o arquivo.');const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);}

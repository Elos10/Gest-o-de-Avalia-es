type SessionIdentity={token:string;userId:string};
type Dependencies={getSession:()=>Promise<SessionIdentity|null>;refreshSession:()=>Promise<SessionIdentity|null>;fetcher?:typeof fetch};

// Bound recovery without signing out the session shared with the portal.
export function createSessionFetch({getSession,refreshSession,fetcher=fetch}:Dependencies){
 let refreshing:Promise<SessionIdentity|null>|undefined;
 return async(path:string,init?:RequestInit)=>{
  const session=await getSession();
  const send=(token?:string)=>{
   (globalThis as typeof globalThis & {SEMED_IDLE_LOCK?:{assertActive:()=>void}}).SEMED_IDLE_LOCK?.assertActive();
   const headers=new Headers(init?.headers);
   if(token)headers.set('Authorization',`Bearer ${token}`);else headers.delete('Authorization');
   return fetcher(path,{...init,headers});
  };
  const response=await send(session?.token);
  if(response.status!==401||!session)return response;
  if(!refreshing)refreshing=refreshSession().catch(()=>null).finally(()=>{refreshing=undefined;});
  const renewed=await refreshing;
  if(!renewed||renewed.userId!==session.userId)return response;
  return send(renewed.token);
 };
}

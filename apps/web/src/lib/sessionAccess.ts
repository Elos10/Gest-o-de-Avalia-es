export type AccessState={status:'loading'|'in'|'out'|'error';message?:string};
type Session={access_token:string;user:{id:string}};
type Dependencies={readSession:()=>Promise<Session|null>;subscribe:(listener:(session:Session|null)=>void)=>()=>void;validate:()=>Promise<unknown>};

// Authentication events are synchronous. Validate outside the callback to avoid
// locking Supabase Auth, and discard results from an older account/session.
export function watchSessionAccess({readSession,subscribe,validate}:Dependencies,notify:(state:AccessState)=>void){
 let current=true,revision=0,identity:string|null|undefined;
 const resolve=(session:Session|null)=>{
  const id=session?.user.id??null;
  if(id===identity)return;
  identity=id;const version=++revision;
  if(!session){notify({status:'out'});return;}
  notify({status:'loading'});
  void Promise.resolve().then(validate).then(()=>{
   if(current&&revision===version)notify({status:'in'});
  }).catch((error:unknown)=>{
   if(current&&revision===version)notify({status:'error',message:error instanceof Error?error.message:'Não foi possível validar o acesso. Tente novamente.'});
  });
 };
 notify({status:'loading'});
 const unsubscribe=subscribe(session=>{if(current)resolve(session);});
 const initialRevision=revision;
 void readSession().then(session=>{if(current&&revision===initialRevision)resolve(session);}).catch(()=>{
  if(current&&revision===initialRevision)notify({status:'error',message:'Não foi possível verificar a sessão. Confira a conexão e tente novamente.'});
 });
 return()=>{current=false;revision++;unsubscribe();};
}

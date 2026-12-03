import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {createSessionFetch} from '../apps/web/src/lib/sessionFetch';
import {watchSessionAccess,type AccessState} from '../apps/web/src/lib/sessionAccess';
const session={token:'old-test-token',userId:'user-a'};
const authSession={access_token:'test-token',user:{id:'user-a'}};
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
describe('portal session fetch',()=>{
 it('keeps valid session and request headers without refresh',async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response('{}',{status:200}));const refreshSession=vi.fn();
  const request=createSessionFetch({getSession:async()=>session,refreshSession,fetcher});
  await request('/api/me',{headers:{'X-Test':'kept'}});
  expect(fetcher.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer old-test-token');
  expect(fetcher.mock.calls[0][1].headers.get('X-Test')).toBe('kept');expect(refreshSession).not.toHaveBeenCalled();
 });
 it('refreshes once after 401 and retries with the renewed token',async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(new Response('',{status:401})).mockResolvedValueOnce(new Response('{}',{status:200}));
  const refreshSession=vi.fn().mockResolvedValue({...session,token:'renewed-test-token'});
  const response=await createSessionFetch({getSession:async()=>session,refreshSession,fetcher})('/api/me');
  expect(response.status).toBe(200);expect(refreshSession).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer renewed-test-token');
 });
 it('never loops when server still rejects the renewed session',async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response('',{status:401}));const refreshSession=vi.fn().mockResolvedValue(session);
  expect((await createSessionFetch({getSession:async()=>session,refreshSession,fetcher})('/api/me')).status).toBe(401);
  expect(fetcher).toHaveBeenCalledTimes(2);expect(refreshSession).toHaveBeenCalledTimes(1);
 });
 it('does not retry permission denial or requests without a session',async()=>{
  for(const [identity,status]of [[session,403],[null,401]] as const){
   const fetcher=vi.fn().mockResolvedValue(new Response('',{status}));const refreshSession=vi.fn();
   await createSessionFetch({getSession:async()=>identity,refreshSession,fetcher})('/api/me');
   expect(fetcher).toHaveBeenCalledTimes(1);expect(refreshSession).not.toHaveBeenCalled();
  }
 });
 it('does not replay a request under a different account',async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response('',{status:401}));
  await createSessionFetch({getSession:async()=>session,refreshSession:async()=>({...session,userId:'user-b'}),fetcher})('/api/me');
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('shares refresh between concurrent 401 responses',async()=>{
  let finish!:(value:typeof session)=>void;
  const pending=new Promise<typeof session>(resolve=>{finish=resolve;});
  const refreshSession=vi.fn(()=>pending);
  const fetcher=vi.fn(async(_path:string,init?:RequestInit)=>new Response('',{status:new Headers(init?.headers).get('Authorization')==='Bearer renewed'?200:401}));
  const request=createSessionFetch({getSession:async()=>session,refreshSession,fetcher});
  const first=request('/api/me'),second=request('/api/dashboard');await tick();finish({...session,token:'renewed'});
  expect((await first).status).toBe(200);expect((await second).status).toBe(200);expect(refreshSession).toHaveBeenCalledTimes(1);
 });
 it('preserves rejection when refresh fails instead of signing out globally',async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response('',{status:401}));
  expect((await createSessionFetch({getSession:async()=>session,refreshSession:async()=>{throw Error('offline');},fetcher})('/api/me')).status).toBe(401);
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
});
describe('portal entry session lifecycle',()=>{
 it('checks backend profile before allowing a stored portal session',async()=>{
  const states:AccessState[]=[];const validate=vi.fn().mockResolvedValue({});
  const stop=watchSessionAccess({readSession:async()=>authSession,subscribe:()=>()=>{},validate},s=>states.push(s));
  expect(states.at(-1)?.status).toBe('loading');await tick();expect(validate).toHaveBeenCalledTimes(1);expect(states.at(-1)?.status).toBe('in');stop();
 });
 it('keeps an unauthenticated user out without a backend request',async()=>{
  const states:AccessState[]=[];const validate=vi.fn();
  watchSessionAccess({readSession:async()=>null,subscribe:()=>()=>{},validate},s=>states.push(s));await tick();
  expect(states.at(-1)?.status).toBe('out');expect(validate).not.toHaveBeenCalled();
 });
 it('shows backend permission failure without pretending the session is absent',async()=>{
  const states:AccessState[]=[];
  watchSessionAccess({readSession:async()=>authSession,subscribe:()=>()=>{},validate:async()=>{throw Error('Perfil inativo');}},s=>states.push(s));await tick();
  expect(states.at(-1)).toEqual({status:'error',message:'Perfil inativo'});
 });
 it('discards a stale initial read after a sign-in event',async()=>{
  let resolveRead!:(value:null)=>void,emit!:(value:typeof authSession|null)=>void;const states:AccessState[]=[];
  watchSessionAccess({readSession:()=>new Promise(resolve=>{resolveRead=resolve;}),subscribe:listener=>{emit=listener;return()=>{};},validate:async()=>({})},s=>states.push(s));
  emit(authSession);await tick();resolveRead(null);await tick();expect(states.at(-1)?.status).toBe('in');
 });
 it('does not reopen a dashboard after sign-out while validation is pending',async()=>{
  let finish!:()=>void,emit!:(value:typeof authSession|null)=>void;const states:AccessState[]=[];
  watchSessionAccess({readSession:async()=>authSession,subscribe:listener=>{emit=listener;return()=>{};},validate:()=>new Promise<void>(resolve=>{finish=resolve;})},s=>states.push(s));
  await tick();emit(null);finish();await tick();expect(states.at(-1)?.status).toBe('out');
 });
 it('routes authenticated login visits back to the initial screen, without global logout in API errors',()=>{
  const read=(path:string)=>readFileSync(new URL('../apps/web/src/'+path,import.meta.url),'utf8');
  expect(read('App.tsx')).toContain('<AuthGate publicOnly><Login/></AuthGate>');
  expect(read('components/AuthGate.tsx')).toContain('<Navigate to="/" replace/>');
  expect(read('lib/api.ts')).not.toContain('signOut');
  expect(read('pages/Login.tsx')).not.toContain('signOut');
 });
});

import {afterEach,describe,expect,it,vi} from 'vitest';
import {createSessionFetch} from '../apps/web/src/lib/sessionFetch';
import {readFileSync} from 'node:fs';
afterEach(()=>vi.unstubAllGlobals());
describe('shared portal privacy lock',()=>{
 it('denies API submission before sending the request while locked',async()=>{
  vi.stubGlobal('SEMED_IDLE_LOCK',{assertActive(){throw new Error('locked');}});
  const fetcher=vi.fn();const request=createSessionFetch({getSession:async()=>({token:'synthetic',userId:'a'}),refreshSession:async()=>null,fetcher});
  await expect(request('/api/assessments',{method:'POST'})).rejects.toThrow('locked');expect(fetcher).not.toHaveBeenCalled();
 });
 it('uses the existing authenticated request flow when not locked',async()=>{
  vi.stubGlobal('SEMED_IDLE_LOCK',{assertActive(){}});
  const fetcher=vi.fn(async()=>new Response('{}'));const request=createSessionFetch({getSession:async()=>({token:'synthetic',userId:'a'}),refreshSession:async()=>null,fetcher});
  expect((await request('/api/me')).ok).toBe(true);expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('reuses its Auth client and only loads shared lock inside the portal',()=>{
  const main=readFileSync(new URL('../apps/web/src/main.tsx',import.meta.url),'utf8');
  expect(main).toContain("location.hostname==='semed-integrado.vercel.app'");expect(main).toContain('client:supabase');expect(main).not.toContain('portal-runtime.js');
 });
});

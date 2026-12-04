import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import type {FastifyReply,FastifyRequest} from 'fastify';
const mocks=vi.hoisted(()=>{const upstream=vi.fn();vi.stubGlobal('fetch',upstream);return {upstream,findProfile:vi.fn()};});
vi.mock('../apps/api/src/config.js',()=>({authConfig:{url:'https://portal.example',key:'sb_publishable_test',source:'web-deployment'}}));
vi.mock('../apps/api/src/db.js',()=>({db:{profile:{findUnique:mocks.findProfile}}}));
import {authenticate,permit} from '../apps/api/src/plugins/auth';
let sequence=0;
function request(token:string|undefined=`test-${++sequence}`){return {headers:token?{authorization:`Bearer ${token}`}:{},log:{warn:vi.fn()}} as unknown as FastifyRequest;}
function reply(){return {sent:false,code:vi.fn().mockReturnThis(),send:vi.fn(function(this:{sent:boolean}){this.sent=true;return this;})} as unknown as FastifyReply;}
beforeEach(()=>{mocks.upstream.mockReset();mocks.findProfile.mockReset();vi.stubGlobal('fetch',mocks.upstream);});
afterEach(()=>vi.unstubAllGlobals());
describe('server authentication remains authoritative',()=>{
 it('uses only trusted deployment settings with no browser session storage',()=>{
  const source=readFileSync(new URL('../apps/api/src/plugins/auth.ts',import.meta.url),'utf8');
  expect(source).toContain('createClient(authConfig.url,authConfig.key');
  expect(source).toContain('persistSession:false,autoRefreshToken:false,detectSessionInUrl:false');
 });
 it('rejects missing and forged tokens without consulting a profile',async()=>{
  const missing=request();delete missing.headers.authorization;const a=reply();await authenticate(missing,a);expect(a.code).toHaveBeenCalledWith(401);
  mocks.upstream.mockResolvedValue(new Response(JSON.stringify({msg:'invalid JWT'}),{status:401}));const b=reply();await authenticate(request(),b);expect(b.code).toHaveBeenCalledWith(401);expect(mocks.findProfile).not.toHaveBeenCalled();
 });
 it('reports upstream failure without accepting a session or reading protected data',async()=>{
  mocks.upstream.mockResolvedValue(new Response(JSON.stringify({msg:'invalid API key'}),{status:401}));const r=reply();await authenticate(request(),r);expect(r.code).toHaveBeenCalledWith(503);expect(mocks.findProfile).not.toHaveBeenCalled();
 });
 it('rejects a verified user without an active profile',async()=>{
  mocks.upstream.mockResolvedValue(new Response(JSON.stringify({id:'verified-user'}),{status:200}));mocks.findProfile.mockResolvedValue({active:false});const r=reply();await authenticate(request(),r);expect(r.code).toHaveBeenCalledWith(403);
 });
 it('takes organization and role from the database, never from request claims',async()=>{
  mocks.upstream.mockResolvedValue(new Response(JSON.stringify({id:'verified-user',user_metadata:{role:'ADMIN',organizationId:'forged'}}),{status:200}));mocks.findProfile.mockResolvedValue({active:true,role:'TEACHER',organizationId:'real-unit-org'});const q=request(),r=reply();await authenticate(q,r);expect(q.auth).toEqual({userId:'verified-user',role:'TEACHER',organizationId:'real-unit-org'});expect(r.send).not.toHaveBeenCalled();expect(String(mocks.upstream.mock.calls[0][0])).toBe('https://portal.example/auth/v1/user');
 });
 it('keeps administrator-only operations denied to other roles',async()=>{
  mocks.upstream.mockResolvedValue(new Response(JSON.stringify({id:'teacher'}),{status:200}));mocks.findProfile.mockResolvedValue({active:true,role:'TEACHER',organizationId:'org'});const r=reply();await permit('ADMIN')(request(),r);expect(r.code).toHaveBeenCalledWith(403);
 });
});

import {describe,it,expect} from 'vitest';
import {resolveAuthConfig,authFailure} from '../apps/api/src/authConfig';
const web={VITE_SUPABASE_URL:'https://portal.example',VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test_web'};
const server={SUPABASE_URL:'https://legacy.example',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test_server'};
const legacyKey=(role:string)=>`header.${Buffer.from(JSON.stringify({role})).toString('base64url')}.signature`;
describe('trusted Auth deployment configuration',()=>{
 it('uses the complete web deployment pair instead of a stale server pair',()=>expect(resolveAuthConfig({...server,...web})).toEqual({url:web.VITE_SUPABASE_URL,key:web.VITE_SUPABASE_PUBLISHABLE_KEY,source:'web-deployment'}));
 it('supports standalone server deployment and normalizes whitespace',()=>expect(resolveAuthConfig({...server,SUPABASE_URL:' https://legacy.example/ '})).toEqual({url:server.SUPABASE_URL,key:server.SUPABASE_PUBLISHABLE_KEY,source:'server-deployment'}));
 it('never mixes a web URL with another deployment key',()=>{
  expect(()=>resolveAuthConfig({...server,VITE_SUPABASE_URL:web.VITE_SUPABASE_URL})).toThrow('par completo');
  expect(()=>resolveAuthConfig({...server,VITE_SUPABASE_PUBLISHABLE_KEY:web.VITE_SUPABASE_PUBLISHABLE_KEY})).toThrow('par completo');
 });
 it('rejects credentials, query strings and insecure remote URLs',()=>{
  for(const url of ['https://user:password@portal.example','https://portal.example?token=x','https://portal.example#x','http://portal.example'])expect(()=>resolveAuthConfig({...web,VITE_SUPABASE_URL:url})).toThrow();
 });
 it('accepts local development and legacy public anon keys',()=>{
  expect(resolveAuthConfig({SUPABASE_URL:'http://localhost:54321',SUPABASE_PUBLISHABLE_KEY:legacyKey('anon')}).url).toBe('http://localhost:54321');
 });
 it('never treats secret or service-role keys as a public Auth setting',()=>{
  for(const key of ['sb_secret_fake',legacyKey('service_role'),'invalid'])expect(()=>resolveAuthConfig({...web,VITE_SUPABASE_PUBLISHABLE_KEY:key})).toThrow('chave pública');
 });
});
describe('safe authentication failure classification',()=>{
 it('distinguishes service and configuration failure from a rejected user session',()=>{
  for(const error of [{message:'Invalid API key',status:401},{name:'AuthRetryableFetchError'},{status:503},{status:429}])expect(authFailure(error).status).toBe(503);
  expect(authFailure({message:'invalid JWT',status:401}).status).toBe(401);expect(authFailure(null).status).toBe(401);
 });
});

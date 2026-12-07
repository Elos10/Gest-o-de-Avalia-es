import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
const read=(p:string)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
describe('assessment institutional identity',()=>{
 it('is scoped to authenticated Shell and never changes login or auth',()=>{
  const shell=read('apps/web/src/components/Shell.tsx'),css=read('apps/web/src/workspace-identity.css');
  expect(shell).toContain('data-assessment-canvas');expect(shell).toContain('data-assessment-sidebar');
  expect(read('apps/web/src/main.tsx')).toContain("import './workspace-identity.css'");
  expect(read('apps/web/src/pages/Login.tsx')).not.toContain('data-assessment-canvas');
  expect(css).not.toMatch(/auth|token|password/);
 });
 it('bundles a decorative non-interactive watermark and excludes it from printing',()=>{
  const css=read('apps/web/src/workspace-identity.css');
  expect(existsSync(new URL('../apps/web/src/assets/institutional-watermark.png',import.meta.url))).toBe(true);
  expect(css).toContain("url('./assets/institutional-watermark.png')");expect(css).toContain('pointer-events:none');
  expect(css).toContain('@media print');expect(css).toContain('[data-assessment-canvas]::before { display:none!important; }');
 });
 it('keeps portal controls at the top, mobile menu accessible and standalone logout unchanged',()=>{
  const shell=read('apps/web/src/components/Shell.tsx');
  expect(shell).toContain('aria-label="Navegação do sistema"');expect(shell).toContain("onClick={()=>navigate('/')}");
  expect(shell).toContain('portalMenu&&<a href="/?select=1"');expect(shell).toContain('!portalMenu&&<button');
  expect(shell).toContain("aria-label={open?'Fechar menu':'Abrir menu'}");
  expect(shell).toContain('<Outlet/>');
 });
 it('retains white fields, visible focus and responsive layout with no forced menu expansion',()=>{
  const css=read('apps/web/src/workspace-identity.css');
  expect(css).toContain('background-color:#fff;color:#000');expect(css).toContain(':focus-visible');
  expect(css).toContain('@media(max-width:767px)');expect(css).toContain('@media(prefers-reduced-transparency:reduce)');
  expect(css).toContain('aria-current="page"');expect(css).toContain('background:transparent');
 });
});

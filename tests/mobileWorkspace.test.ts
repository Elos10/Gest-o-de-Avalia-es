import {describe,it,expect} from 'vitest';import {readFileSync} from 'node:fs';
const read=(p:string)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
describe('mobile and tablet layout',()=>{
 it('uses tablet breakpoint and local table scrolling without print overrides',()=>{const css=read('apps/web/src/mobile-workspace.css');expect(css).toContain('max-width:1023px');expect(css).toContain('overflow-x:auto');expect(css).toContain('font-size:16px');expect(css).toContain('.assessment-menu-backdrop{display:none}');expect(css).not.toContain('@media print');});
 it('provides close backdrop, Escape and non-focusable closed navigation',()=>{const shell=read('apps/web/src/components/Shell.tsx'),css=read('apps/web/src/mobile-workspace.css');expect(shell).toContain('data-menu-open={open}');expect(shell).toContain('assessment-menu-backdrop');expect(shell).toContain("event.key==='Escape'");expect(css).toContain('visibility:hidden');expect(css).toContain('100dvh');});
 it('loads refinements after identity styles',()=>{const main=read('apps/web/src/main.tsx');expect(main.indexOf("import './mobile-workspace.css'")).toBeGreaterThan(main.indexOf("import './workspace-identity.css'"));});
});

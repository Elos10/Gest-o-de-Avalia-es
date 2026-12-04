type AuthEnvironment=Partial<Record<'VITE_SUPABASE_URL'|'VITE_SUPABASE_PUBLISHABLE_KEY'|'SUPABASE_URL'|'SUPABASE_PUBLISHABLE_KEY',string>>;

// Both are trusted deployment settings, never request data or JWT claims.
// The web build and its API must validate sessions against the same Auth project.
export function resolveAuthConfig(env:AuthEnvironment){
 const webUrl=env.VITE_SUPABASE_URL?.trim(),webKey=env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
 const useWeb=Boolean(webUrl||webKey);
 const url=useWeb?webUrl:env.SUPABASE_URL?.trim();
 const key=useWeb?webKey:env.SUPABASE_PUBLISHABLE_KEY?.trim();
 if(!url||!key)throw new Error('Configure o par completo de URL e chave pública do Supabase usado pela aplicação Web.');
 const parsed=new URL(url);
 const local=['localhost','127.0.0.1','[::1]'].includes(parsed.hostname);
 if((parsed.protocol!=='https:'&&!(parsed.protocol==='http:'&&local))||parsed.username||parsed.password||parsed.search||parsed.hash)throw new Error('URL de autenticação inválida na configuração da aplicação.');
 let publicKey=key.startsWith('sb_publishable_');
 if(!publicKey){
  try{publicKey=key.split('.').length===3&&JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString('utf8')).role==='anon';}catch{publicKey=false;}
 }
 if(!publicKey)throw new Error('A autenticação deve utilizar uma chave pública publishable ou anon.');
 return {url:url.replace(/\/+$/,''),key,source:useWeb?'web-deployment':'server-deployment'} as const;
}

export function authFailure(error:{status?:number;code?:string;name?:string;message?:string}|null){
 const configurationError=/invalid api key|api.?key.*invalid|no api key/i.test(error?.message??'');
 const unavailable=configurationError||error?.name==='AuthRetryableFetchError'||error?.status===0||error?.status===429||(error?.status??0)>=500;
 return unavailable?{status:503,code:'AUTH_SERVICE_UNAVAILABLE',message:'Não foi possível consultar o serviço de autenticação de Avaliações. Tente novamente em instantes.'}:{status:401,code:'SESSION_INVALID',message:'Sessão inválida. Retorne ao portal para entrar novamente.'};
}

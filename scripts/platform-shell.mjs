/** Canonical registry of the static platform routes. No runtime dependency. */
export const pages=Object.freeze([
 ['', 'Mercados', 'Painel de mercados'],
 ['research','Gráficos','Research Lab'],
 ['fundamentals','Fundamentos','Fundamental Research'],
 ['portfolio','Carteira','Portfolio Intelligence'],
 ['quant','Quant Lab','Quantitative Lab'],
 ['risk','Risco','Risk Engine'],
 ['economy','Economia','Economic Intelligence'],
].map(row=>Object.freeze(row)));
const logo='<svg viewBox="0 0 40 32" width="34" height="28" aria-hidden="true"><path d="M2 27V8L16 1l11 7-8 6-7-4v8z" fill="currentColor"/><path d="m16 22 10-8 12-9v10L25 28z" fill="currentColor"/><path d="m28 20 10 7v5l-15-9z" fill="#4d7bff"/></svg>';
export function shellParts(page){
 const entry=pages.find(row=>row[0]===page);
 if(!entry)throw Error('Unknown module: '+page);
 const root=page?'../':'./';
 const theme=page==='research'||page==='fundamentals'?'<button id="theme" class="px-theme" type="button" aria-pressed="false" aria-label="Alternar tema" title="Alternar tema"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20.8 14.4A9 9 0 0 1 9.6 3.2 9 9 0 1 0 20.8 14.4Z"/></svg><span>Tema</span></button>':'';
 return {
  style:`<link rel="stylesheet" href="${root}platform/shell.css">`,
  skip:'<a class="px-skip" href="#px-content">Pular para o conteúdo</a>',
  header:page?`<header class="px-lab-header"><div class="px-topbar"><a href="${root}" class="px-brand"${page==='research'?' id="back-home"':''} aria-label="PxEconomy, voltar ao painel">${logo}<span>PxEconomy</span></a><span class="px-module-title">${entry[2]}</span><div class="px-header-actions"><span class="px-release">PLATFORM 0.17</span>${theme}</div></div></header>`:'',
  nav:`<nav class="px-module-nav" aria-label="Módulos do PxEconomy">${pages.map(([path,label])=>`<a href="${root}${path?path+'/':''}"${path===page?' aria-current="page"':''}>${label}</a>`).join('')}</nav>`,
 };
}
function region(html,name,content,initial){
 const start=`<!-- px-platform:${name}:start -->`,end=`<!-- px-platform:${name}:end -->`;
 const block=`${start}\n${content}\n${end}`;
 const a=html.indexOf(start),b=html.indexOf(end);
 if(a>=0||b>=0){if(a<0||b<a||html.indexOf(start,a+1)>=0||html.indexOf(end,b+1)>=0)throw Error('Invalid region '+name);return html.slice(0,a)+block+html.slice(b+end.length);}
 return initial(html,block);
}
function replaceOnce(html,pattern,replacer){
 const matches=[...html.matchAll(pattern)];
 if(matches.length!==1)throw Error('Expected one anchor '+pattern+'; got '+matches.length);
 return html.replace(pattern,replacer);
}
export function syncPage(html,page){
 const parts=shellParts(page);
 let out=region(html,'style',parts.style,(s,b)=>replaceOnce(s,/<\/head>/g,m=>b+'\n'+m));
 out=region(out,'skip',parts.skip,(s,b)=>replaceOnce(s,/<body(?: class="px-lab")?>/g,m=>m+'\n'+b+'\n'));
 if(page&&out.includes('<body>'))out=out.replace('<body>','<body class="px-lab">');
 if(page)out=region(out,'header',parts.header,(s,b)=>replaceOnce(s,/<header>[\s\S]*?<\/header>/g,()=>b));
 out=region(out,'nav',parts.nav,(s,b)=>page?replaceOnce(s,/<\/header>\n<!-- px-platform:header:end -->/g,m=>m+'\n'+b):replaceOnce(s,/<div class="header-spacer" aria-hidden="true"><\/div>/g,m=>m+'\n'+b));
 if(!out.includes('id="px-content"'))out=replaceOnce(out,/<main(?=[\s>])/g,m=>m+' id="px-content" tabindex="-1"');
 return out;
}

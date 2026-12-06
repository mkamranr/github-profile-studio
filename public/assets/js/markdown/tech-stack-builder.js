import{shieldsBadge as m,img as c,hex as a}from"./markdown-utils.js";import{section as h,headingFor as g,heading as p}from"./section-builder.js";import{simpleIconUrl as u}from"./social-builder.js";function f(n,l){const e=n.state.tech,s=Math.min(80,Math.max(16,+e.iconSize||40));return e.style==="names"?l.map(o=>"`"+o.name.replace(/`/g,"'")+"`").join(" \xB7 "):l.map(o=>{const r=()=>c(m({base:n.providers.shields,label:o.name,color:o.color,logo:o.logo||"",style:e.badgeStyle||"for-the-badge"}),o.name);if(e.style==="icons"&&o.logo){const i=e.iconSource==="self"&&n.providers.self?`${n.providers.self}/api/icon.php?slug=${encodeURIComponent(o.logo)}&color=${e.iconColor==="white"?"ffffff":e.iconColor==="custom"?a(e.customColor,"ffffff"):a(o.color,"555555")}`:u(n,o.logo,o.color,e.iconColor,e.customColor);return c(i,o.name,{width:s,height:s})}return r()}).filter(Boolean).join(e.style==="icons"?`&nbsp;
`:`
`)}export function buildTechStack(n){const l=n.state.tech,e=(l.items||[]).filter(t=>t&&t.name);if(!e.length)return"";let s;if(l.group){const t=new Map;for(const o of e){const r=o.category||"other";t.has(r)||t.set(r,[]),t.get(r).push(o)}s=[...t.entries()].map(([o,r])=>{const i=n.categories[o]||"Other";return`${p(i,n,4)}

${f(n,r)}`}).join(`

`)}else s=f(n,e);return h(n,g(n,"tech_stack"),s)}

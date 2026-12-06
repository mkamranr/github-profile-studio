import{img as g,safeUrl as u,escMdInline as f,oneLine as l}from"./markdown-utils.js";import{section as p}from"./section-builder.js";export function buildCustomSection(o,n){if(!n)return"";const e=[],r=(n.content||"").trim();r&&e.push(r);const m=/^\d{1,4}%?$/.test(String(n.imageWidth||""))?n.imageWidth:"",t=g(n.image,l(n.heading)||"image",{width:m});t&&e.push(o.align==="center"?`<p align="center">
  ${t}
</p>`:t);const s=(n.links||[]).map(a=>{const i=u(a.url,{allowMailto:!0});return i?`- [${f(l(a.label)||i)}](${i})`:""}).filter(Boolean);return s.length&&e.push(s.join(`
`)),p(o,n.heading,e.join(`

`),{centered:!1})}

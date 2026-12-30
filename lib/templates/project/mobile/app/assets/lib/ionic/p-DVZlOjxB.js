/*!
 * (C) Ionic http://ionicframework.com - MIT License
 */
import{a as o,w as s}from"./p-v-tP7ZtA.js";import{a as t,s as r}from"./p-DCwvZpoF.js";import{c as a}from"./p-BiRLcSr1.js";import"./p-o8OKV5aD.js";const p=()=>{const p=window;p.addEventListener("statusTap",()=>{o(()=>{const o=document.elementFromPoint(p.innerWidth/2,p.innerHeight/2);if(!o)return;const i=t(o);i&&new Promise(o=>a(i,o)).then(()=>{s(async()=>{i.style.setProperty("--overflow","hidden"),await r(i,300),i.style.removeProperty("--overflow")})})})})};export{p as startStatusTap}
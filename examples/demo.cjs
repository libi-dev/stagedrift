module.exports = function demo() {
  const sources = new Map([
    ['tsconfig.json','{"compilerOptions":{"paths":{"@/*":["src/*"]}}}'],
    ['src/App.tsx',"import React from 'react';\nimport Nav from '@/ui/navbar';\nimport './theme.css';"],
    ['src/api/client.ts',"import {url} from './localConfig';\nexport {fetchJSON} from './fetch';"],
    ['src/api/fetch.ts',"import {read} from './headers';\nexport const fetchJSON = () => read();"],
    ['src/pages/Home.tsx',"import {Total} from '../widgets/Total';\nimport './home.css';\nimport icon from './brand.svg';"],
    ['src/ui/Navbar.tsx',"export default function Nav(){return <nav/>}"],
    ['src/widgets/Total.ts','export const Total = 42;']
  ]);
  const files = new Set([...sources.keys(),'src/theme.css','src/pages/home.css']);
  const local = new Map([['src/api/localConfig.ts','ignored'],['src/pages/brand.svg','local-only']]);
  return {mode:'Example index',files,sources,local};
};

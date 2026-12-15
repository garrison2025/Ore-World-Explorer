import {defineConfig} from 'astro/config';
export default defineConfig({output:'static',...(process.env.ORE_RELEASE_CANDIDATE==='1'?{site:'https://orefindertools.com',outDir:'./dist-release-candidate'}:{}),trailingSlash:'always',build:{format:'directory'}});

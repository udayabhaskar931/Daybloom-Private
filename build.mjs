import {build} from 'esbuild'
import {rmSync,cpSync} from 'node:fs'
rmSync('desktop/assets',{recursive:true,force:true})
cpSync('public','desktop/assets',{recursive:true})
cpSync('app/globals.css','desktop/assets/globals.css')
await build({bundle:true,entryPoints:['app/main.tsx'],minify:true,jsx:'automatic',target:'chrome105',outfile:'desktop/assets/app.js',legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}})

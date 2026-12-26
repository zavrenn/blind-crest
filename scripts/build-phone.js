import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {build} from 'vite'

const sdk=process.argv[2]
if(!sdk)throw new Error('Usage: npm run build:phone -- path/to/controller-plus-sdk')
const revision='6576f93d770b32155411834ddc157269d927481c' // v0.40.4
// Read only the pinned Git objects. Never run SDK scripts or copy a working tree.
const git=(...args)=>execFileSync('git',['--no-replace-objects','-C',sdk,...args])
const files=git('ls-tree','-r','--name-only',revision,'src').toString().split('\n')
  .filter(path=>/^src\/[a-z0-9-]+\.mjs$/.test(path))
if(!files.includes('src/relay-host.mjs'))throw new Error('Missing Controller+ browser modules')
await build({mode:'phone'})
mkdirSync('dist/controller-plus/src',{recursive:true})
for(const path of ['LICENSE.md',...files]){
  writeFileSync('dist/controller-plus/'+path,git('cat-file','blob',revision+':'+path))
}

// Allow the page to run only its own inline code: writes the hashes of index.html's style and scripts into its CSP.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const file=new URL('../index.html',import.meta.url);
const hash=text=>`'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const blocks=(html,tag)=>[...html.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`,'g'))].map(match=>hash(match[1])).join(' ');
export const policy=html=>`default-src 'none'; style-src ${blocks(html,'style')}; script-src ${blocks(html,'script')}; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'`;
export const seal=html=>html.replace(/(http-equiv="Content-Security-Policy" content=")[^"]*/,(_,start)=>start+policy(html));

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const html=readFileSync(file,'utf8'),sealed=seal(html);
  writeFileSync(file,sealed);
  console.log(sealed===html?'Already sealed.':'Sealed.');
}

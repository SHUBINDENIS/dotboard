// Renews the pictures in the read me files.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {launch,serve} from './chrome.mjs';

const path=name=>fileURLToPath(new URL(`../docs/images/${name}.png`,import.meta.url));
const {toLink,EXAMPLE}=new Function(readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1]+'\nreturn {toLink,EXAMPLE};')();
const press=text=>`[...document.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(text)}).click();`;
const family=`Todd, green\n? Which flight suits you? [Morning / Evening]\nIggy, pink\n~ Drafting the newsletter\nFelipe, blue\n. Sorted the photos`;
const site=await serve(),chrome=await launch();
try{
  const phone={width:390,height:844,scale:2};
  const take=async(name,address,options,action)=>{
    const page=await chrome.open(address,options);
    if(action){await page.run(action+'document.activeElement.blur();scrollTo(0,0)');await page.wait();}
    await page.shot(path(name));
    await page.close();
  };
  await take('needs-you',toLink(site.url,EXAMPLE.en),phone);
  await take('answered',toLink(site.url,EXAMPLE.en),phone,press('Send')+press('Done'));
  await take('several',toLink(site.url,family),phone);
  await take('wide',toLink(site.url,EXAMPLE.en),{width:1280,height:800,scale:1.5,dark:true});
}finally{await chrome.close();site.close();}

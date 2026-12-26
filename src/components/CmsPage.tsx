import { useEffect, useState, type CSSProperties } from 'react'
import { apiBase } from '../lib/api'
import { loadPublicSiteConfig, usePublicSiteConfig } from '../lib/publicSiteConfig'

type Section={id:string;type:'hero'|'text'|'cards'|'table'|'gallery'|'faq'|'callout'|'divider'|'html';title:string;visible:boolean;design?:{background?:string;color?:string;borderRadius?:number;paddingTop?:number;paddingBottom?:number;maxWidth?:number;widthPercent?:number;minHeight?:number;columns?:number;float?:'left'|'right'|'none';textAlign?:'left'|'center'|'right'};content:{text?:string;eyebrow?:string;buttonText?:string;buttonUrl?:string;image?:string;html?:string;items?:{title?:string;text?:string;image?:string;value?:string}[]}}
type CmsSettings={maintenanceMode?:boolean;maintenanceMessage?:string;seo?:{title?:string;description?:string;keywords?:string;ogTitle?:string;ogDescription?:string;ogImage?:string;favicon?:string}}
type CmsResult={page:{title:string;slug?:string;seo:{title?:string;description?:string;image?:string;ogTitle?:string;ogDescription?:string;ogImage?:string;canonical?:string;robots?:string};sections:Section[]};settings:CmsSettings}
type CmsPageRecord=CmsResult['page'] & {slug:string}
function MarkdownContent({value}:{value:string}){
 const lines=(value||'').split(/\n/)
 return <div className="cms-markdown">{lines.map((line,index)=>{
  const heading=/^(#{1,3})\s+(.+)$/.exec(line)
  const content=heading?heading[2]:line.replace(/^-\s+/,'')
  const parts=content.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  const rendered=parts.map((part,i)=>part.startsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:part.startsWith('*')?<em key={i}>{part.slice(1,-1)}</em>:part)
  if(!line.trim())return <div key={index} className="cms-markdown-spacer"/>
  if(heading){const level=heading[1].length;return level===1?<h3 key={index}>{rendered}</h3>:level===2?<h4 key={index}>{rendered}</h4>:<h5 key={index}>{rendered}</h5>}
  if(line.startsWith('- '))return <p key={index} className="cms-markdown-list">• {rendered}</p>
  return <p key={index}>{rendered}</p>
 })}</div>
}
function SectionView({section,isHomepage=false}:{section:Section;isHomepage?:boolean}){
 const c=section.content||{}
 const d=section.design||{}
 const designStyle:CSSProperties={backgroundColor:d.background||undefined,color:d.color||undefined,borderRadius:d.borderRadius?d.borderRadius+'px':undefined,paddingTop:d.paddingTop?d.paddingTop+'px':undefined,paddingBottom:d.paddingBottom?d.paddingBottom+'px':undefined,maxWidth:d.maxWidth?d.maxWidth+'px':undefined,width:!isHomepage&&d.widthPercent&&d.widthPercent<100?d.widthPercent+'%':undefined,float:!isHomepage&&(d.float==='left'||d.float==='right')?d.float:undefined,minHeight:!isHomepage&&d.minHeight?d.minHeight+'px':undefined,clear:!isHomepage&&d.float!=='left'&&d.float!=='right'?'both':undefined,textAlign:d.textAlign||undefined,marginLeft:!isHomepage&&(d.float==='left'||d.float==='right')?undefined:'auto',marginRight:!isHomepage&&(d.float==='left'||d.float==='right')?undefined:'auto'}
 if(section.type==='hero')return <section className="content-section page-section" style={designStyle}><div className="server-card" style={c.image?{backgroundImage:'linear-gradient(90deg,rgba(0,0,0,.78),rgba(0,0,0,.25)),url("'+c.image.replace(/["'()]/g,'')+'")',backgroundSize:'cover',backgroundPosition:'center'}:{}}><p className="eyebrow">{c.eyebrow}</p><h1>{section.title}</h1><MarkdownContent value={c.text||''}/>{c.buttonText&&<a className="steam-button" href={c.buttonUrl||'#'}>{c.buttonText}</a>}</div></section>
 if(section.type==='text')return <section className="content-section page-section" style={designStyle}><div className="server-card"><h2>{section.title}</h2><MarkdownContent value={c.text||""}/></div></section>
 if(section.type==='faq')return <section className="content-section page-section" style={designStyle}><div className="server-card"><h2>{section.title}</h2>{(c.items||[]).map((item,i)=><details key={i} className="cms-faq-item"><summary>{item.title}</summary><MarkdownContent value={item.text||""}/></details>)}</div></section>
 if(section.type==='callout')return <section className="content-section page-section" style={designStyle}><div className="server-card cms-callout"><strong>{section.title}</strong><MarkdownContent value={c.text||''}/></div></section>
 if(section.type==='divider')return <div className="content-section page-section" style={{...designStyle,paddingTop:0,paddingBottom:0}}><hr style={{borderColor:d.color||'currentColor',opacity:.35}}/></div>
 if(section.type==='html')return <section className="content-section page-section" style={designStyle}><div className="server-card"><iframe title={section.title||'HTML section'} sandbox="" srcDoc={'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px system-ui;margin:16px;color:#222}img{max-width:100%}</style></head><body>'+(c.html||'')+'</body></html>'} style={{width:'100%',minHeight:220,border:0,background:'#fff'}}/></div></section>
 if(section.type==='cards'||section.type==='gallery')return <section className="content-section page-section" style={designStyle}><div className="section-heading"><h2>{section.title}</h2></div><div className="page-columns" style={!isHomepage&&d.columns?{gridTemplateColumns:'repeat('+d.columns+',minmax(0,1fr))'}:undefined}>{(c.items||[]).map((item,i)=><article className="server-card" key={i}>{item.image&&<img src={item.image} alt="" loading="lazy" style={{width:'100%',maxHeight:220,objectFit:'cover'}}/>}<h3>{item.title}</h3><p>{item.text}</p>{!isHomepage&&item.value&&<strong>{item.value}</strong>}</article>)}</div></section>
 return <section className="content-section page-section" style={designStyle}><div className="server-card"><h2>{section.title}</h2><div style={{overflowX:'auto'}}><table className="data-table"><thead><tr><th>Позиция</th><th>Описание</th><th>Значение</th></tr></thead><tbody>{(c.items||[]).map((item,i)=><tr key={i}><td>{item.title}</td><td>{item.text}</td><td>{item.value}</td></tr>)}</tbody></table></div></div></section>
}
export function CmsPageFallback({path,existingPage,isEnglish}:{path:string;existingPage:React.ReactNode;isEnglish:boolean}){
 const publicConfig=usePublicSiteConfig()
 const [data,setData]=useState<CmsResult|null>(null)
 const [siteSettings,setSiteSettings]=useState<CmsSettings|null>(null)
 useEffect(()=>{
  let active=true
  const routeSlug=path==='/'?'home':path.replace(/^\//,'')
  const slug=isEnglish?(routeSlug==='home'?'en/home':'en/'+routeSlug):routeSlug
  setData(null)
  const encodedSlug=slug.split('/').map(encodeURIComponent).join('/')
  const pageRequest=slug?fetch(apiBase+'/public/pages/'+encodedSlug,{cache:'no-store'}).then(async response=>response.ok?await response.json() as Promise<CmsResult>:null).catch(()=>null):Promise.resolve(null)
  const siteRequest=publicConfig?Promise.resolve(publicConfig):loadPublicSiteConfig()
  Promise.all([pageRequest,siteRequest]).then(([page,site])=>{
   if(!active)return
   setSiteSettings(site?.settings||null)
   const cachedPage=(site?.pages as CmsPageRecord[]|undefined)?.find(item=>item.slug===(slug==="home"?"/":slug)) || null
   const activePage=page?.page || cachedPage
   if(activePage)setData({page:activePage,settings:{...page?.settings,seo:page?.settings?.seo||site?.settings?.seo}})
   else if(site?.settings?.maintenanceMode)setData({page:{title:"",seo:{title:"",description:"",image:""},sections:[]},settings:site.settings || {}})
   else setData(null)
  })
  const refreshPage=()=>{
   fetch(apiBase+'/public/pages/'+encodedSlug,{cache:'no-store'}).then(async response=>{
    if(!active)return
    if(response.ok){const latest=await response.json() as CmsResult;setData(latest);setSiteSettings(latest.settings||null)}
    else if(response.status===404)setData(current=>current?.settings.maintenanceMode?current:null)
   }).catch(()=>{})
  }
  const timer=window.setInterval(refreshPage,4000)
  const onVisible=()=>{if(document.visibilityState==='visible')refreshPage()}
  document.addEventListener('visibilitychange',onVisible)
  return()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',onVisible)}
 },[path,publicConfig,isEnglish])
 useEffect(()=>{
  const seo=data?.page.seo
  const globalSeo=data?.settings.seo||siteSettings?.seo
  if(!data&&!globalSeo)return
  if(data){
   const title=seo?.title||globalSeo?.title||data.page.title
   if(title)document.title=title
  }else if(globalSeo?.title&&document.title!==globalSeo.title&&!document.title.endsWith(' | '+globalSeo.title)){
   document.title=(document.title?document.title+' | ':'')+globalSeo.title
  }
  const description=seo?.description||globalSeo?.description||''
  const keywords=globalSeo?.keywords||''
  const ogTitle=seo?.ogTitle||globalSeo?.ogTitle||seo?.title||globalSeo?.title||data?.page.title||document.title
  const ogDescription=seo?.ogDescription||globalSeo?.ogDescription||description
  const ogImage=seo?.ogImage||seo?.image||globalSeo?.ogImage||''
  const canonical=document.querySelector('link[rel="canonical"]')
  let canonicalUrl=window.location.origin+(window.location.pathname==='/'?'/':window.location.pathname)
  if(seo?.canonical){
   try{canonicalUrl=new URL(seo.canonical,window.location.origin).toString()}catch{/* keep the current page URL */}
  }
  const setMeta=(selector:string,value:string)=>{
   const element=document.querySelector(selector)
   if(element&&value)element.setAttribute('content',value)
  }
  setMeta('meta[name="description"]',description)
  setMeta('meta[name="keywords"]',keywords)
  setMeta('meta[property="og:title"]',ogTitle)
  setMeta('meta[property="og:description"]',ogDescription)
  setMeta('meta[property="og:image"]',ogImage)
  setMeta('meta[property="og:url"]',canonicalUrl)
  setMeta('meta[name="twitter:title"]',ogTitle)
  setMeta('meta[name="twitter:description"]',ogDescription)
  setMeta('meta[name="twitter:image"]',ogImage)
  if(canonical)canonical.setAttribute('href',canonicalUrl)
  const robots=document.querySelector('meta[name="robots"]')
  if(robots&&data)robots.setAttribute('content',data.settings.maintenanceMode?'noindex,nofollow':seo?.robots||'index,follow')
  const favicon=document.querySelector('link[rel="icon"]')
  if(favicon&&globalSeo?.favicon)favicon.setAttribute('href',globalSeo.favicon)
 },[data,siteSettings])
 if(data?.settings.maintenanceMode)return <main className="content-section page-section"><div className="server-card"><p className="eyebrow">RUSTY.LUB</p><h1>{isEnglish?'Maintenance':'Технические работы'}</h1><p>{data.settings.maintenanceMessage}</p></div></main>
 if(data){const rendered=(data.page.sections||[]).filter(section=>section.visible&&section.id!=="activity-points") .map(section=><SectionView key={section.id} section={section} isHomepage={path==='/'}/>);return path==='/'?<>{rendered}</>:<div className="rl-cms-layout" style={{display:'flow-root'}}>{rendered}</div>}
 return <>{existingPage}</>
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, Plus, Bookmark, LayoutGrid, Clock3, Sparkles, ChevronDown, Check, Copy, X, SlidersHorizontal, PenLine, Image, Film, Code2, Search, ArrowLeft, RotateCcw, Menu, Trash2 } from 'lucide-react';
import { type Category, type GenerationResult, type GenerationRequest, type Question, decisionSchema } from '../lib/contracts';
import { detectCategory, generateLocally } from '../lib/local-generation';
import { usePreferences } from '../lib/use-preferences';
import { PreferencesPanel } from '../components/preferences-panel';
import { AI_GENERATION_ENABLED } from '../lib/features';
import { ThemeToggle } from '../components/theme-toggle';
import { AIStatus } from '../components/ai-status';
import { GenerationLoader } from '../components/generation-loader';
import { ToolHandoff } from '../components/tool-handoff';

type Entry = { id: string; idea: string; category: Category; text: string; date: string; result?: GenerationResult };
const categories: {name: Category; icon: typeof PenLine}[] = [{name:'Anything',icon:Sparkles},{name:'Writing',icon:PenLine},{name:'Images',icon:Image},{name:'Video',icon:Film},{name:'Code',icon:Code2},{name:'Research',icon:Search}];
const examples = [
  {category:'Writing' as Category, label:'Find the right words', title:'An email that sounds like me.', description:'Say what you mean, with a little more clarity.', idea:'Write a friendly email to a client asking for feedback on our latest design proposal.', className:'writing', icon:PenLine},
  {category:'Images' as Category, label:'Make something visual', title:'An image worth imagining.', description:'Turn the picture in your head into a prompt.', idea:'Create an editorial photograph of a sunlit coffee shop with warm textures and a calm Sunday morning mood.', className:'images', icon:Image},
  {category:'Code' as Category, label:'Bring an idea to life', title:'That app you keep thinking about.', description:'Give your next build a better starting point.', idea:'Build a simple habit tracker app that makes keeping a daily routine feel rewarding.', className:'code', icon:Code2},
];

export default function Home() {
  const [view,setView] = useState<'create'|'library'|'recent'>('create');
  const [step,setStep] = useState<'idea'|'clarify'|'result'>('idea');
  const [idea,setIdea] = useState('');
  const [category,setCategory] = useState<Category>('Anything');
  const prefs = usePreferences();
  const { tone, depth, target } = prefs.preferences;
  const [questions,setQuestions] = useState<Question[]>([]);
  const [answers,setAnswers] = useState<Record<string,string>>({});
  const [result,setResult] = useState<GenerationResult | null>(null);
  const [online,setOnline] = useState(true);
  const [error,setError] = useState('');
  const [guided,setGuided] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const lastRequest = useRef<{request:GenerationRequest;local:boolean}|null>(null);
  const [settings,setSettings] = useState(false);
  const [prompt,setPrompt] = useState('');
  const [saved,setSaved] = useState<Entry[]>([]);
  const [recent,setRecent] = useState<Entry[]>([]);
  const [ready,setReady] = useState(false);
  const [busy,setBusy] = useState(false);
  const [toast,setToast] = useState('');
  const [mobile,setMobile] = useState(false);
  const [query,setQuery] = useState('');
  const [versions,setVersions] = useState<{text:string; result:GenerationResult | null}[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{try {const valid=(value:unknown):Entry[]=>Array.isArray(value)?value.filter((item):item is Entry=>!!item&&typeof item==='object'&&typeof item.id==='string'&&typeof item.idea==='string'&&typeof item.text==='string'&&typeof item.date==='string'&&categories.some(c=>c.name===item.category)).map(item=>({...item,result:item.result&&decisionSchema.safeParse(item.result).success?item.result:undefined})):[];setSaved(valid(JSON.parse(localStorage.getItem('bp-saved') || '[]')));setRecent(valid(JSON.parse(localStorage.getItem('bp-recent') || '[]')));} catch {} setReady(true);},[]);
  useEffect(()=>{if(ready){try{localStorage.setItem('bp-saved',JSON.stringify(saved));localStorage.setItem('bp-recent',JSON.stringify(recent));}catch{setToast('Storage is full or unavailable. Copy your prompt to keep it.');}}},[saved,recent,ready]);
  useEffect(()=>{const update=()=>setOnline(navigator.onLine);update();window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);requestRef.current?.abort();};},[]);
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[step,view]);
  useEffect(()=>{if(toast){const timer=setTimeout(()=>setToast(''),2800);return ()=>clearTimeout(timer);}},[toast]);
  const notify=(text:string)=>setToast(text);
  function cancel(){requestRef.current?.abort();requestRef.current=null;setBusy(false);}
  function newPrompt(){cancel();prefs.restoreSaved();setView('create');setStep('idea');setIdea('');setPrompt('');setCategory('Anything');setVersions([]);setMobile(false);setQuestions([]);setAnswers({});setResult(null);setError('');setGuided(false);}
  async function run(request: GenerationRequest, local=false){
    cancel();lastRequest.current={request,local};const controller=new AbortController();requestRef.current=controller;setBusy(true);setError('');window.scrollTo({top:0,behavior:'instant'});
    try{
      let response:GenerationResult;
      if(local||!AI_GENERATION_ENABLED){response={...generateLocally(request),source:'local'};}
      else{
        const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:controller.signal});
        const data=await res.json();
        if(!res.ok)throw new Error(data.error||'Generation failed. Try again or use guided mode.');
        response={...decisionSchema.parse(data),source:data.source==='openrouter'?'openrouter':'openai',model:data.model,usage:data.usage};
        window.dispatchEvent(new CustomEvent('bp-ai-result',{detail:{ok:true}}));
      }
      if(requestRef.current!==controller)return;
      response.preferences=request.preferences;
      setGuided(response.source==='local');setCategory(response.category);setResult(response);
      if(response.status==='clarify'){setQuestions(response.questions);setAnswers({});setStep('clarify');}
      else{
        if(request.refinement)setVersions(prev=>[...prev,{text:prompt,result}]);else setVersions([]);
        setPrompt(response.prompt);setStep('result');
        setRecent(prev=>[{id:crypto.randomUUID(),idea:request.idea,category:response.category,text:response.prompt,date:new Date().toISOString(),result:response},...prev].slice(0,30));
      }
    }catch(err){if(!controller.signal.aborted){setError(err instanceof Error?err.message:'Could not connect. Your input is preserved. Try again or use guided mode.');if(!local&&AI_GENERATION_ENABLED)window.dispatchEvent(new CustomEvent('bp-ai-result',{detail:{ok:false}}));}}
    finally{if(requestRef.current===controller){setBusy(false);requestRef.current=null;}}
  }
  function begin(text=idea,cat=category,local=false){if(!text.trim()){inputRef.current?.focus();return;}setIdea(text);setView('create');setQuestions([]);setAnswers({});void run({idea:text,category:cat,preferences:prefs.preferences,answers:[],finalize:false},local||!online);}
  function generate(local=guided){void run({idea,category,preferences:prefs.preferences,answers:questions.map(q=>({question:q.question,answer:answers[q.id]?.trim()||'Choose for me'})),finalize:true},local||!online);}
  function save(){if(saved.some(item=>item.text===prompt)){notify('This version is already in your library.');return;}setSaved(prev=>[{id:crypto.randomUUID(),idea,category,text:prompt,date:new Date().toISOString(),result:result||undefined},...prev]);notify('Saved to your library');}
  async function copy(){try{await navigator.clipboard.writeText(prompt);notify('Prompt copied. Go make something good.');}catch{notify('Select the prompt text to copy it manually.');}}
  function refine(kind:'Shorter'|'Detailed'){void run({idea,category,preferences:result?.preferences||prefs.preferences,answers:[],finalize:true,currentPrompt:prompt,refinement:kind});}
  function openEntry(entry:Entry){cancel();setIdea(entry.idea);setCategory(entry.category);setPrompt(entry.text);setStep('result');setView('create');setVersions([]);setResult(entry.result||null);setError('');setQuestions([]);setAnswers({});}
  const list=(view==='library'?saved:recent).filter(item=>`${item.idea} ${item.category}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="app-shell">
    <aside className={`sidebar ${mobile?'is-open':''}`}>
      <a className="brand" href="/" onClick={event=>{event.preventDefault();newPrompt();}}><span className="brand-symbol">b<span>p</span><i/></span><span>betterprompt<span className="brand-dot">.</span></span></a>
      <button className="new-button" onClick={newPrompt}><Plus size={17}/> New prompt <span>↗</span></button>
      <div className="nav-caption">YOUR WORKSPACE</div>
      <nav aria-label="Main navigation">
        <button className={view==='create'?'active':''} onClick={()=>{setView('create');setMobile(false);}}><LayoutGrid size={17}/> The studio <span className="tiny-dot"/></button>
        <button className={view==='library'?'active':''} onClick={()=>{cancel();setView('library');setQuery('');setMobile(false);}}><Bookmark size={17}/> Saved prompts <span className="count">{saved.length.toString().padStart(2,'0')}</span></button>
        <button className={view==='recent'?'active':''} onClick={()=>{cancel();setView('recent');setQuery('');setMobile(false);}}><Clock3 size={17}/> Recently made</button>
      </nav>
      <div className="sidebar-note"><div className="note-spark">✳</div><p>Big ideas.<br/>Better beginnings.</p><span>A little clarity goes a long way.</span><div className="note-line"/></div>
      <div className="sidebar-bottom"><span className="local-dot"/> Library saved on this device<button onClick={()=>notify(AI_GENERATION_ENABLED?'Your library stays on this device. Online generation sends your request and preferences to the configured AI provider through our server.':'Your prompts and preferences stay on this device. Generation uses local guidance.')} aria-label="About local storage">↗</button></div>
      <div className="profile"><div className="avatar">Y</div><div><strong>Your workspace</strong><span>Free to explore</span></div><span className="prototype-badge">PREVIEW</span></div>
    </aside>
    {mobile&&<button className="mobile-overlay" aria-label="Close menu" onClick={()=>setMobile(false)}/>}
    <main>
      <header className="topbar"><div><button className="menu-button" onClick={()=>setMobile(!mobile)} aria-label="Open menu" aria-expanded={mobile}><Menu size={20}/></button><span className="breadcrumb">Workspace <span>/</span> <strong>{view==='library'?'Saved prompts':view==='recent'?'Recently made':'The studio'}</strong></span></div><div className="topbar-right"><AIStatus/><ThemeToggle/></div></header>
      <div className="workspace">
        {busy&&<GenerationLoader refining={!!lastRequest.current?.request.refinement} onCancel={cancel} onLocal={!lastRequest.current?.request.refinement?()=>{if(lastRequest.current)void run(lastRequest.current.request,true);}:undefined}/>}
        {error&&view==='create'&&<div className="generation-error" role="alert"><p>{error}</p><div><button className="secondary" disabled={busy} onClick={()=>{if(lastRequest.current)void run(lastRequest.current.request,lastRequest.current.local);}}>Try again</button>{AI_GENERATION_ENABLED&&step!=='result'&&<button className="secondary" disabled={busy} onClick={()=>step==='clarify'?generate(true):begin(idea,category,true)}>Use guided mode · no AI</button>}</div></div>}
        {!online&&<p className="offline-notice" role="status">Offline · You can edit, copy, save, and create with local guidance.</p>}
        {view==='create'&&step==='idea'&&<>
          <section className="hero"><div className="eyebrow"><span/> LESS GUESSWORK. MORE POSSIBILITY.</div><h1>A rough idea.<br/>A <em>better</em> beginning<span className="heading-period">.</span></h1><p>You bring the thought. We’ll help you find the words.<br className="desktop-break"/> Create a better prompt for whatever comes next.</p><div className="hero-doodle" aria-hidden="true"><span>✳</span><svg viewBox="0 0 120 70"><path d="M8 48 Q60 80 98 14 M78 18 L99 12 L100 35"/></svg><small>good things<br/>start here</small></div></section>
          <section className="composer" aria-label="Create a prompt"><div className="composer-heading"><span className="mini-spark">✳</span> What’s on your mind?<span>No perfect words needed.</span></div><textarea ref={inputRef} aria-label="Your idea" value={idea} disabled={busy} onChange={event=>setIdea(event.target.value)} placeholder="An idea, a task, a ‘what if’..." maxLength={6000} onKeyDown={event=>{if(!busy&&(event.ctrlKey||event.metaKey)&&event.key==='Enter')begin();}}/><div className="composer-bottom"><button className={`settings-button ${settings?'selected':''}`} onClick={()=>setSettings(!settings)} aria-expanded={settings}><SlidersHorizontal size={16}/> Preferences {settings?<X size={13}/>:<ChevronDown size={13}/>}</button><button className="primary" onClick={()=>begin()} disabled={!idea.trim()||busy}>{busy?'Finding your prompt…':'Find my prompt'} <ArrowUpRight size={17}/></button></div>{settings&&<PreferencesPanel value={prefs.preferences} onChange={prefs.update} category={category==='Anything'?detectCategory(idea):category} temporary={prefs.temporary} onTemporary={prefs.changeTemporary} onReset={prefs.reset} status={prefs.status}/>}</section>
          {AI_GENERATION_ENABLED?<p className="privacy-note">Online generation sends your request and preferences to your configured AI provider. <button onClick={()=>begin(idea,category,true)} disabled={!idea.trim()||busy}>Use local guidance instead</button></p>:<p className="privacy-note">Created on your device with guided templates. Make the details yours.</p>}
          <div className="category-row"><span>I’m thinking about</span><div>{categories.map(({name,icon:Icon})=><button key={name} className={category===name?'chosen':''} onClick={()=>setCategory(name)}><Icon size={14}/>{name}</button>)}</div></div>
          <section className="inspiration"><div className="section-title"><h2>A little inspiration</h2><span>Start somewhere. Make it yours.</span></div><div className="example-grid">{examples.map(example=><button className={`example-card ${example.className}`} key={example.category} onClick={()=>begin(example.idea,example.category)}><div className="card-top"><span className="card-icon"><example.icon size={19}/></span><ArrowUpRight size={19}/></div><span className="card-label">{example.label}</span><h3>{example.title}</h3><p>{example.description}</p><span className="card-action">Try this idea <ArrowRight size={14}/></span></button>)}</div></section>
          <div className="studio-footer"><span className="footer-flower">✳</span><span>For the things you do every day.<br/><strong>And the things you haven’t tried yet.</strong></span><span className="footer-index">YOUR NEXT THING STARTS HERE — 001</span></div>
        </>}
        {view==='create'&&step==='clarify'&&<section className="flow-page"><button className="back-link" onClick={()=>{cancel();setStep('idea');setError('');}}><ArrowLeft size={15}/> Back to your idea</button><div className="eyebrow">JUST THE DETAILS THAT MATTER</div><h1>A little <em>clarity.</em></h1><p className="flow-subtitle">{result?.intent} Answer what you know, or let us choose sensible defaults.</p><div className="idea-summary"><span>{category} · Guided details</span><p>{idea}</p></div>{questions.map(question=><div className="question-block" key={question.id}><h2>{question.question}</h2><p>{question.reason}</p><div className="options">{[...question.options,'Choose for me'].filter((item,index,items)=>items.indexOf(item)===index).map(option=><button key={option} disabled={busy} className={answers[question.id]===option?'selected':''} aria-pressed={answers[question.id]===option} onClick={()=>setAnswers(prev=>({...prev,[question.id]:option}))}>{answers[question.id]===option&&<Check size={14}/>} {option}</button>)}</div><label className="custom-answer">Or tell us in your own words<input aria-label={`Your answer: ${question.question}`} maxLength={500} disabled={busy} value={answers[question.id]||''} placeholder="Optional — leave blank to choose for me" onChange={event=>setAnswers(prev=>({...prev,[question.id]:event.target.value}))}/></label></div>)}<div className="flow-actions"><span>No more question rounds. We’ll mark any remaining assumptions.</span><button className="primary" onClick={()=>generate()} disabled={busy}>{busy?'Putting it together…':'Create my prompt'} <Sparkles size={16}/></button></div><p className="demo-note">Your answers help shape this draft.</p></section>}
        {view==='create'&&step==='result'&&<section className="result-page">
          <button className="back-link" onClick={()=>{cancel();setStep('idea');setSettings(true);setError('');}}><ArrowLeft size={15}/> Adjust idea & preferences</button>
          <div className="result-heading"><div><div className="eyebrow"><span/> READY FOR YOUR NEXT STEP</div><h1>An idea, <em>well put.</em></h1><p>{result?.intent||'Your prompt is ready. Tweak it, copy it, make it happen.'}</p></div><span className="result-category">{category}</span></div>
          {result?.source==='local'&&<div className="local-result-notice"><span>Guided draft · Review and edit the details before use.</span>{AI_GENERATION_ENABLED&&online&&<button disabled={busy} onClick={()=>{void run({idea,category,preferences:result.preferences||prefs.preferences,answers:[],finalize:true,currentPrompt:prompt,refinement:'Improve'});}}>Improve with AI <Sparkles size={14}/></button>}</div>}
          <div className="result-layout"><div className="prompt-panel"><div className="prompt-toolbar"><span><PenLine size={15}/> YOUR PROMPT</span><span>{AI_GENERATION_ENABLED&&result&&result.source!=='local'?'AI generated · Editable':'Editable draft'}</span></div><textarea aria-label="Edit your prompt" disabled={busy} value={prompt} onChange={event=>setPrompt(event.target.value)}/><div className="prompt-actions"><button className="secondary" onClick={save} disabled={!prompt.trim()||busy}><Bookmark size={15}/> Save prompt</button><button className="primary" onClick={copy} disabled={!prompt.trim()||busy}><Copy size={15}/> Copy prompt</button></div></div>
          <aside className="result-aside"><h3>The little details</h3><dl><dt>Voice</dt><dd>{result?.preferences?.tone||tone}</dd><dt>Detail</dt><dd>{result?.preferences?.depth||depth}</dd><dt>Destination</dt><dd>{result?.preferences?.target||target}</dd><dt>Language</dt><dd>{result?.preferences?.language||prefs.preferences.language}</dd></dl>{AI_GENERATION_ENABLED&&<><hr/><h3>Give it a nudge</h3><button disabled={busy||!online||!prompt.trim()} onClick={()=>refine('Shorter')}>Make it shorter <ArrowUpRight size={15}/></button><button disabled={busy||!online||!prompt.trim()} onClick={()=>refine('Detailed')}>Add more detail <Plus size={15}/></button>{versions.length>0&&<button disabled={busy} onClick={()=>{const previous=versions[versions.length-1];setPrompt(previous.text);setResult(previous.result);setVersions(prev=>prev.slice(0,-1));}}><RotateCcw size={14}/> Undo refinement</button>}<p className="refinement-note">Refinements use one AI request and preserve your edited text.</p></>}</aside></div>
          <ToolHandoff prompt={prompt} target={result?.preferences?.target||target} disabled={busy||!prompt.trim()} onTargetChange={nextTarget=>{prefs.update({...prefs.preferences,target:nextTarget});setResult(previous=>previous?{...previous,preferences:{...(previous.preferences||prefs.preferences),target:nextTarget}}:previous);}}/>
          {result&&<div className="result-context">{result.assumptions.length>0&&<section><h2>Assumptions you can change</h2><ul>{result.assumptions.map((item,index)=><li key={index}>{item}</li>)}</ul></section>}{(result.preferences?.explanation??prefs.preferences.explanation)&&result.improvements.length>0&&<section><h2>What improved</h2><ul>{result.improvements.map((item,index)=><li key={index}>{item}</li>)}</ul></section>}</div>}
          <p className="demo-note">Saved prompts stay on this device.</p>
        </section>}
        {view!=='create'&&<section className="library-page"><div className="eyebrow">YOUR COLLECTION OF POSSIBILITIES</div><h1>{view==='library'?'Good ideas,':'Your latest'} <em>{view==='library'?'kept.':'beginnings.'}</em></h1><p className="flow-subtitle">{view==='library'?'A home for prompts you’ll want to come back to.':'Pick up where your last idea left off.'}</p><div className="library-search"><Search size={17}/><input aria-label="Search prompts" placeholder="Find a prompt…" value={query} onChange={event=>setQuery(event.target.value)}/><span>{list.length} prompts</span></div>{list.length===0?<div className="empty-state"><Bookmark size={30}/><h2>{query?'No matching prompts':'A little room for possibility.'}</h2><p>{query?'Try a different search.':'Create your first prompt and give it a home here.'}</p><button className="primary" onClick={newPrompt}>Create a prompt <Plus size={15}/></button></div>:<div className="saved-list">{list.map(entry=><article key={entry.id}><button className="saved-entry" onClick={()=>openEntry(entry)}><span className="entry-category">{entry.category}</span><h2>{entry.idea}</h2><span>{new Date(entry.date).toLocaleDateString(undefined,{month:'short',day:'numeric'})} <ArrowUpRight size={16}/></span></button><button className="delete-entry" aria-label={`Delete ${entry.idea}`} onClick={()=>{if(view==='library')setSaved(prev=>prev.filter(item=>item.id!==entry.id));else setRecent(prev=>prev.filter(item=>item.id!==entry.id));notify('Prompt removed');}}><Trash2 size={15}/></button></article>)}</div>}</section>}
      </div>
    </main>
    {toast&&<div className="toast" role="status"><Check size={16}/>{toast}</div>}
  </div>;
}

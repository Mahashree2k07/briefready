'use client';

import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {analyse,categories,fields,MAX_REQUEST,mergeCandidates,sample,segments,TBC,type Category,type Review} from '../lib/review';
import {outputSchema} from '../lib/schema';
import {exportDraft,makeDraft,openQuestions,withReviewGaps,type Draft} from '../lib/draft';

type ModelState='check'|'off'|'enabled'|'unreachable';
type Pass='local'|'loading'|'ready'|'off'|'timeout'|'invalid'|'unavailable'|'cancelled';
type Workspace={source:string;review:Review;draft:Draft;pass:Pass};
const STORAGE='briefready:v1';
const states={local:'Rules-only review. The hosted pass did not run.',loading:'Rules-only review is ready. Checking for additional wording…',ready:'Hosted check finished. Any new phrases are marked Unclear until reviewed.',off:'Deeper extraction is off. This review uses browser rules only.',timeout:'The hosted check took too long. Only the browser rules were used.',invalid:'The hosted result could not be verified. Only the browser rules were used.',unavailable:'The hosted check was unavailable. Only the browser rules were used.',cancelled:'Hosted check stopped. This review uses browser rules only.'};
function Icon({name,size=18}:{name:'brand'|'arrow'|'lock'|'copy'|'print'|'spark'|'plus'|'trash'|'check';size?:number}){
  const paths={brand:'M7 3h8l4 4v14H5V3h2Zm7 0v5h5M8 12h8m-8 4h5',arrow:'M5 12h14m-6-6 6 6-6 6',lock:'M7 11V8a5 5 0 0 1 10 0v3m-12 0h14v10H5z',copy:'M9 9h11v11H9zM16 6V4H4v12h2',print:'M7 8V3h10v5m-10 9H4V8h16v9h-3M7 14h10v7H7zM16 11h1',spark:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2z',plus:'M5 12h14m-7-7v14',trash:'M4 7h16m-11 0V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7',check:'m5 12 4 4L19 6'};
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
function Pill({status,children}:{status:'confirmed'|'unclear'|'missing';children:ReactNode}){return <span className={`pill ${status}`}><span aria-hidden="true"/>{children}</span>;}
function Title({step,title,children}:{step:string;title:string;children?:ReactNode}){return <div className="section-title"><span className="step" aria-hidden="true">{step}</span><div><h2>{title}</h2>{children&&<p>{children}</p>}</div></div>;}

export default function Home(){
  const [source,setSource]=useState('');
  const [work,setWork]=useState<Workspace|null>(null);
  const [model,setModel]=useState<ModelState>('check');
  const [allowModel,setAllowModel]=useState(false);
  const [remember,setRemember]=useState(false);
  const [hydrated,setHydrated]=useState(false);
  const [storageError,setStorageError]=useState(false);
  const [notice,setNotice]=useState('');
  const [addCategory,setAddCategory]=useState<Category>('features');
  const [manualCopy,setManualCopy]=useState('');
  const copyField=useRef<HTMLTextAreaElement>(null);
  const abort=useRef<AbortController|null>(null);
  const run=useRef(0);
  const focusInput=useRef<HTMLTextAreaElement>(null);
  const results=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    try{
      const raw=localStorage.getItem(STORAGE);
      if(raw){const saved=JSON.parse(raw);if(typeof saved.source==='string')setSource(saved.source.slice(0,MAX_REQUEST));
        if(saved.work&&typeof saved.work.source==='string'&&saved.work.review&&saved.work.draft){setWork({...saved.work,pass:saved.work.pass==='loading'?'cancelled':saved.work.pass});}
        setRemember(true);
      }
    }catch{setStorageError(true);}finally{setHydrated(true);}
    const controller=new AbortController();
    fetch('/api/analyze',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(2500)]),cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject())
      .then(({enabled})=>setModel(enabled?'enabled':'off')).catch(()=>{if(!controller.signal.aborted)setModel('unreachable');});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    if(!hydrated)return;
    try{if(remember)localStorage.setItem(STORAGE,JSON.stringify({source,work}));else localStorage.removeItem(STORAGE);setStorageError(false);}catch{setStorageError(true);}
  },[remember,source,work,hydrated]);
  useEffect(()=>{if(manualCopy){copyField.current?.focus();copyField.current?.select();}},[manualCopy]);
  function stop(){abort.current?.abort();abort.current=null;}
  function clear(){stop();run.current++;setSource('');setWork(null);setNotice('Request and review cleared.');setManualCopy('');focusInput.current?.focus();}
  function useExample(){setSource(sample);focusInput.current?.focus();}
  async function reviewRequest(event:FormEvent){
    event.preventDefault(); if(!source.trim()||source.length>MAX_REQUEST)return;
    if(work){
      const edited=Object.values(work.draft.brief).some(f=>f?.edited)||work.draft.checklist.some(i=>i.edited||i.done)||work.draft.checklist.length!==makeDraft(work.review).checklist.length;
      if(edited&&!window.confirm('Start a new review and replace your brief and checklist edits?'))return;
    }
    stop();const id=++run.current;const original=source;const review=analyse(original);
    const hosted=allowModel&&model==='enabled';
    setWork({source:original,review,draft:makeDraft(review),pass:hosted?'loading':model==='off'?'off':'local'});
    setNotice('Review ready.');setManualCopy('');
    requestAnimationFrame(()=>results.current?.focus({preventScroll:true}));
    if(!hosted)return;
    const controller=new AbortController();abort.current=controller;const timeout=AbortSignal.timeout(6800);
    try{
      const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source:original,consent:true}),signal:AbortSignal.any([controller.signal,timeout])});
      const data=await response.json(); const checked=outputSchema.safeParse({items:data.items});
      if(run.current!==id||controller.signal.aborted)return;
      if(response.ok&&data.state==='ready'&&checked.success){
        const merged=mergeCandidates(original,review,checked.data.items);
        setWork(prev=>prev?{...prev,review:merged,draft:withReviewGaps(prev.draft,merged),pass:'ready'}:prev);
      }else{
        const pass=data.state==='timeout'||data.state==='invalid'||data.state==='off'?data.state:data.state==='ready'?'invalid':'unavailable';
        setWork(prev=>prev?{...prev,pass}:prev);
      }
    }catch{if(run.current===id&&!controller.signal.aborted)setWork(prev=>prev?{...prev,pass:timeout.aborted?'timeout':'unavailable'}:prev);}
    finally{if(abort.current===controller)abort.current=null;}
  }
  function editDraft(fn:(draft:Draft)=>Draft){setWork(prev=>prev?{...prev,draft:fn(prev.draft)}:prev);}
  async function copy(text:string,label:string){
    try{await navigator.clipboard.writeText(text);setManualCopy('');setNotice(`${label} copied.`);}
    catch{setManualCopy(text);setNotice('Clipboard blocked. The text is selected for manual copying.');}
  }
  const confirmed=work?.review.findings.filter(f=>f.status==='confirmed')??[];
  const unclear=work?.review.findings.filter(f=>f.status==='unclear')??[];
  const qs=work?openQuestions(work.draft,work.review):[];
  return <>
    <header className="site-header no-print"><div className="wrap header-inner"><a className="brand" href="#top" aria-label="BriefReady, back to top"><span><Icon name="brand" size={20}/></span>BriefReady</a><span className="edition">PROJECT BRIEF REVIEW</span></div></header>
    <main className="wrap" id="top">
      <div className="intro no-print"><div className="eyebrow"><span/> FROM REQUEST TO BRIEF</div><h1>A clear brief, without the guesswork.</h1><p>Paste a client message to see what's agreed, what's vague, and what still needs an answer.</p></div>
      <section className="panel no-print" aria-labelledby="request-title"><form onSubmit={reviewRequest}>
        <div className="section-title"><span className="step" aria-hidden="true">01</span><div><h2 id="request-title">Project request</h2><p>Use the original wording from a chat or email.</p></div><button className="text-button example ml-auto" type="button" onClick={useExample}>Load example</button></div>
        <label htmlFor="source" className="sr-only">Original project request</label>
        <textarea ref={focusInput} id="source" className="request-input" value={source} onChange={e=>setSource(e.target.value)} maxLength={MAX_REQUEST} placeholder="Paste the client's request here…" aria-describedby="source-length"/>
        <div className="input-meta"><span><Icon name="lock" size={14}/> {allowModel?'Hosted check sends this request to OpenAI.':'Requests stay in this browser unless you turn on the hosted check.'}</span><span id="source-length">{source.length.toLocaleString('en-US')} / {MAX_REQUEST.toLocaleString('en-US')}</span></div>
        <div className="form-actions"><button className="button primary" type="submit" disabled={!source.trim()||work?.pass==='loading'}>Review request <Icon name="arrow"/></button>{(source||work)&&<button type="button" className="text-button" onClick={clear}>Clear workspace</button>}</div>
        <div className="settings">
          <label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Remember on this device</label>
          {model==='enabled'?<label><input type="checkbox" checked={allowModel} onChange={e=>setAllowModel(e.target.checked)}/> Include optional hosted check with OpenAI</label>:<span><Icon name="spark" size={14}/>{model==='check'?'Checking whether deeper extraction is available…':model==='off'?'Deeper extraction is off. Browser rules still work.':'Hosted check unavailable. Browser rules still work.'}</span>}
        </div>
        {storageError&&<p className="note">Browser storage is unavailable. Copy your draft before closing this tab.</p>}
      </form></section>
      {!work&&<div className="empty no-print"><span><Icon name="brand"/></span><div><strong>Good briefs start with a better question.</strong><p>Your source review, editable brief and client questions will appear here.</p></div></div>}
      {work&&<>
        <section className="panel review-panel no-print" aria-labelledby="review-title">
          <div className="section-title"><span className="step" aria-hidden="true">02</span><div><h2 id="review-title" ref={results} tabIndex={-1}>Request review</h2><p>Check each finding against the client's own words.</p></div></div>
          {source!==work.source&&<p className="note">The input has changed. This review still shows the last request you ran.</p>}
          <div className="review-meta"><div className="legend"><Pill status="confirmed">Confirmed {confirmed.length}</Pill><Pill status="unclear">Unclear {unclear.length}</Pill><Pill status="missing">Missing {work.review.missing.length}</Pill></div></div>
          <div className="source-card"><div className="mini-label">ORIGINAL REQUEST <span>Unchanged</span></div><div className="source-text" data-testid="original">{segments(work.source,work.review).map(part=>part.status?<mark key={part.start} className={`highlight-${part.status}`} title={part.status==='unclear'?'Unclear wording':'Confirmed wording'}>{part.text}</mark>:<span key={part.start}>{part.text}</span>)}</div><p>Missing decisions have no source text to highlight.</p></div>
          <div className="pass" role="status"><Icon name="spark" size={16}/><span>{states[work.pass]}</span>{work.pass==='loading'&&<button type="button" className="text-button" onClick={()=>{stop();setWork(w=>w?{...w,pass:'cancelled'}:w);}}>Stop hosted check</button>}</div>
          <div className="findings">
            <div><h3><Pill status="confirmed">Confirmed</Pill></h3>{confirmed.length?<ul>{confirmed.map((f,i)=><li key={i}><div className="finding-label">{fields[f.category].label}</div><q>{f.quote}</q></li>)}</ul>:<p>No requirement was clear enough to confirm.</p>}</div>
            <div><h3><Pill status="unclear">Unclear</Pill></h3>{unclear.length?<ul>{unclear.map((f,i)=><li key={i}><div className="finding-label">{fields[f.category].label}{f.origin==='model'?' · Hosted suggestion':''}</div><q>{f.quote}</q><p>{TBC}: {f.decision.toLowerCase()}.</p></li>)}</ul>:<p>No unclear wording was flagged. Review the source for anything the rules missed.</p>}</div>
            <div><h3><Pill status="missing">Missing</Pill></h3>{work.review.missing.length?<ul>{work.review.missing.map(c=><li key={c}><div className="finding-label">{fields[c].label}</div><p>{TBC}: {fields[c].decision.toLowerCase()}.</p></li>)}</ul>:<p>Each core category has some wording to review.</p>}</div>
          </div>
        </section>
        <section className="panel output-panel">
          <Title step="03" title="Draft brief">Only confirmed wording is filled in. Mark a gap as resolved only after you've checked it with the client.</Title>
          <div className="brief-fields">{categories.map(c=>{
            const field=work.draft.brief[c];if(!field)return null;
            return <div className="brief-field" key={c}>
              <div className="field-heading"><label htmlFor={`field-${c}`}>{fields[c].label}</label>{field.edited&&<span className="manual-tag">Edited by you</span>}</div>
              <textarea className="edit-field no-print" id={`field-${c}`} rows={Math.max(2,Math.min(5,field.text.split('\n').length+1))} value={field.text} onChange={e=>editDraft(d=>({...d,brief:{...d.brief,[c]:{...field,text:e.target.value,edited:true,unresolved:true}}}))} placeholder="Add a detail once agreed"/>
              {field.text.trim()&&<div className="print-only print-text">{field.text}</div>}
              {(field.unresolved||!field.text.trim())&&<div className="gap-label">{TBC}</div>}
              {(field.edited&&field.text.trim())&&<label className="resolve-toggle no-print"><input type="checkbox" checked={!field.unresolved} onChange={e=>editDraft(d=>({...d,brief:{...d.brief,[c]:{...field,unresolved:!e.target.checked}}}))}/> Mark as agreed</label>}
            </div>;
          })}</div>
        </section>
        <section className="panel output-panel">
          <Title step="04" title="Deliverables checklist">Edit a row or add your own. Open decisions remain marked until you agree the details.</Title>
          <ul className="checklist">{work.draft.checklist.map((item,i)=><li key={item.id}>
            <input type="checkbox" className="no-print" aria-label={`Complete ${fields[item.category].label} row ${i+1}`} checked={item.done} disabled={item.unresolved||!item.text.trim()} onChange={e=>editDraft(d=>({...d,checklist:d.checklist.map(x=>x.id===item.id?{...x,done:e.target.checked}:x)}))}/>
            <span className="print-only">{item.done?'[x]':'[ ]'}</span>
            <div className="checklist-edit"><label htmlFor={`row-${item.id}`}>{fields[item.category].label}{item.edited&&<span className="manual-tag">Edited by you</span>}</label>
            <textarea className="edit-field no-print" rows={2} id={`row-${item.id}`} value={item.text} placeholder={TBC} onChange={e=>editDraft(d=>({...d,checklist:d.checklist.map(x=>x.id===item.id?{...x,text:e.target.value,done:false,edited:true,unresolved:true}:x)}))}/>
            {item.text.trim()&&<div className="print-only print-text">{item.text}</div>}
            {(item.unresolved||!item.text.trim())&&<div className="gap-label">{TBC}</div>}
            {item.edited&&item.text.trim()&&<label className="resolve-toggle no-print"><input type="checkbox" checked={!item.unresolved} onChange={e=>editDraft(d=>({...d,checklist:d.checklist.map(x=>x.id===item.id?{...x,unresolved:!e.target.checked,done:e.target.checked?x.done:false}:x)}))}/> Mark as agreed</label>}</div>
            <button type="button" className="icon-button no-print" aria-label={`Remove ${fields[item.category].label} row ${i+1}`} onClick={()=>editDraft(d=>({...d,checklist:d.checklist.filter(x=>x.id!==item.id)}))}><Icon name="trash" size={16}/></button>
          </li>)}</ul>
          <div className="add-row no-print"><label htmlFor="new-row" className="sr-only">New checklist row category</label><select id="new-row" value={addCategory} onChange={e=>setAddCategory(e.target.value as Category)}>{categories.map(c=><option key={c} value={c}>{fields[c].label}</option>)}</select><button type="button" className="button secondary" onClick={()=>editDraft(d=>({...d,checklist:[...d.checklist,{id:`custom-${globalThis.crypto?.randomUUID?.()??Date.now()}`,category:addCategory,text:'',done:false,unresolved:true,edited:true}]}))}><Icon name="plus" size={16}/> Add row</button></div>
        </section>
        <section className="panel output-panel">
          <Title step="05" title="Questions for the client">Start with the decisions most likely to affect the deadline, scope or handoff.</Title>
          {qs.length?<ol className="questions">{qs.map((q,i)=><li key={q.question}><span className="question-number">{i+1}</span><div><span className="finding-label">{fields[q.category].label}</span><p>{q.question}</p>{q.quote&&<q>{q.quote}</q>}</div></li>)}</ol>:<p className="note">No open questions from this review. Check the source before sending the brief.</p>}
          {qs.length>0&&<button type="button" className="button secondary no-print" onClick={()=>copy(qs.map((q,i)=>`${i+1}. ${q.question}`).join('\n'),'Questions')}><Icon name="copy" size={16}/> Copy questions</button>}
        </section>
        <section className="panel export no-print" aria-label="Export brief"><div><h2>Take the brief with you</h2><p>Exports include the draft, checklist and client questions.</p></div><div className="export-actions"><button type="button" className="button secondary" onClick={()=>copy(exportDraft(work.draft,work.review,false),'Plain text')}><Icon name="copy" size={16}/> Copy text</button><button type="button" className="button secondary" onClick={()=>copy(exportDraft(work.draft,work.review,true),'Markdown')}>Copy Markdown</button><button type="button" className="button secondary" onClick={()=>window.print()}><Icon name="print" size={16}/> Print / save PDF</button></div></section>
      </>}
      {manualCopy&&<section className="panel no-print" aria-label="Manual copy"><label htmlFor="manual">Copy the selected text</label><textarea id="manual" ref={copyField} readOnly value={manualCopy} rows={7}/><button type="button" className="text-button" onClick={()=>setManualCopy('')}>Close copy box</button></section>}
      <div className={notice&&notice!=='Review ready.'?'toast no-print':'sr-only'} role="status">{notice}{notice&&notice!=='Review ready.'&&<button type="button" aria-label="Dismiss message" onClick={()=>setNotice('')}>×</button>}</div>
    </main>
    <footer className="wrap site-footer no-print"><span>BRIEFREADY</span><span>Check the wording before you share.</span></footer>
  </>;
}

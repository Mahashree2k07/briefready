import { categories, fields, questions, TBC, type Category, type Review } from './review';
export type BriefField = { text:string; edited:boolean; unresolved:boolean };
export type ChecklistItem = { id:string;category:Category; text:string; done:boolean; unresolved:boolean; edited:boolean };
export type Draft = { brief:Partial<Record<Category,BriefField>>; checklist:ChecklistItem[] };
export function makeDraft(review:Review):Draft {
  const brief:Draft['brief']={}; const checklist:ChecklistItem[]=[];
  for(const c of categories){
    const related=review.findings.filter(f=>f.category===c);
    if((c==='constraints'||c==='project')&&related.length===0)continue;
    const confirmed=[...new Set(related.filter(f=>f.status==='confirmed').map(f=>f.quote))];
    const unresolved=confirmed.length===0||related.some(f=>f.status==='unclear');
    brief[c]={text:confirmed.join('\n'),edited:false,unresolved};
    if(c==='pages'||c==='features'||c==='content') confirmed.forEach((text,i)=>checklist.push({id:`${c}-${i}`,category:c,text,done:false,unresolved:false,edited:false}));
    if(unresolved)checklist.push({id:`${c}-open`,category:c,text:'',done:false,unresolved:true,edited:false});
  }
  return {brief,checklist};
}
export function withReviewGaps(draft:Draft,review:Review):Draft {
  const next=makeDraft(review);
  return {...draft,brief:{...next.brief,...draft.brief},checklist:[...draft.checklist,...next.checklist.filter(row=>!draft.brief[row.category])]};
}
function md(text:string){return text.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]!)).replace(/[\\`*_{}\[\]()#+.!|~\-]/g,'\\$&');}
export const openQuestions=(draft:Draft,review:Review)=>questions(review).filter(({category})=>{
  const field=draft.brief[category];
  return !(field?.edited&&field.text.trim()&&!field.unresolved);
});
export function exportDraft(draft:Draft,review:Review,markdown:boolean){
  const escape=markdown?md:(s:string)=>s;
  const lines=[`${markdown?'# ':''}Project brief`,''];
  for(const c of categories){const field=draft.brief[c];if(!field)continue;
    lines.push(`${markdown?'### ':''}${fields[c].label}${field.edited?' (edited by you)':''}`);
    if(field.text.trim())lines.push(...field.text.split('\n').map(s=>`${markdown&&!field.edited?'> ':''}${escape(s)}`));
    if(field.unresolved||!field.text.trim())lines.push(TBC);
    lines.push('');
  }
  lines.push(`${markdown?'## ':''}Deliverables checklist`,'');
  for(const item of draft.checklist)lines.push(`${markdown?'- ':''}[${item.done?'x':' '}] ${fields[item.category].label}: ${escape(item.text.trim().replace(/\s*\n\s*/g,' '))||TBC}${item.unresolved&&item.text.trim()?` (${TBC})`:''}${item.edited?' (edited by you)':''}`);
  lines.push('',`${markdown?'## ':''}Questions for the client`,'');
  openQuestions(draft,review).forEach(({question},i)=>lines.push(`${i+1}. ${escape(question)}`));
  return lines.join('\n');
}

export const MAX_REQUEST = 8000;
export const TBC = 'To be confirmed';
export const categories = ['project','pages','features','content','dates','responsibilities','acceptance','constraints'] as const;
export type Category = typeof categories[number];
export const fields: Record<Category,{label:string; decision:string; question:string; priority:number}> = {
  project:{label:'Project type',decision:'What kind of project is requested',question:'What kind of project are we building?',priority:1},
  pages: {label:'Pages & scope',decision:'Which pages are in scope',question:'Which pages should the project include?',priority:1},
  features:{label:'Features',decision:'What the project must do',question:'What should visitors be able to do?',priority:2},
  content:{label:'Content',decision:'Which content is needed',question:'What copy, images or other content needs to be included?',priority:4},
  dates:{label:'Dates',decision:'The target date and milestone',question:'What is the exact launch or handoff date?',priority:0},
  responsibilities:{label:'Responsibilities',decision:'Who owns the work and sign-off',question:'Who provides the content and who signs off?',priority:3},
  acceptance:{label:'Acceptance',decision:'How success will be checked',question:'How will we check that the work is ready to accept?',priority:5},
  constraints:{label:'Constraints',decision:'Which limit or standard applies',question:'Which limits or technical standards are mandatory?',priority:6},
};
type Slice = {quote:string;start:number;end:number};
export type Finding = Slice & {category:Category;status:'confirmed'|'unclear';decision:string;question:string; origin:'rules'|'model'};
export type Review = {findings:Finding[];missing:Category[]};
export type Candidate = {category:Category; quote:string};
const vague = [
  [/\b(?:a few|some|several|a couple of)\s+(?:web\s+)?pages\b/gi,'pages','The exact page count and names','How many pages do you need, and what are their names?'],
  [/\b(?:modern|clean|minimal(?:ist)?)\b/gi,'constraints','The visual style and examples to match','Can you share one or two examples of the visual style you want?'],
  [/\b(?:simple|basic)\b/gi,'features','The minimum scope for the first release','What must be included in the first release, and what can wait?'],
  [/\b(?:asap|quickly|soon|urgent|end of (?:the )?week|next week|in a few days)\b/gi,'dates','The exact date and what must be ready','What exact date is this needed by, and is it for review or launch?'],
  [/\b(?:fast|performant)\b/gi,'acceptance','The speed target and test conditions','What load time should we target, and on which device and network?'],
  [/\b(?:user[ -]friendly|easy to use|intuitive)\b/gi,'acceptance','The users and tasks that define ease of use','Which tasks should a visitor be able to complete easily?'],
  [/\b(?:seo[ -]friendly|good seo)\b/gi,'features','The SEO work in scope','Which SEO tasks should be included?'],
  [/\b(?:responsive|mobile[ -]friendly)\b/gi,'acceptance','The devices or screen sizes to test','Which devices or screen sizes must pass review?'],
] as const;
const evidence = {
  pages:/\b(?:pages?|screens?)\b/i,
  features:/\b(?:forms?|checkout|booking|payment|search|login|sign[- ]in|sign[- ]up|newsletter|cart|filters?|maps?|galler(?:y|ies)|download|upload|authentication|contact submissions?|registration|features?)\b/i,
  content:/\b(?:content|copy|text|photos?|images?|logo|videos?|assets?|headshots|wordmarks?|menu PDFs?)\b/i,
  dates:/\b(?:deadlines?|delivery dates?|launch(?:es)?|handoff|milestones?|due|deliver|review|go live|finish|ready|ship|submit|publish)\b/i,
  responsibilities:/\b(?:provide|provides|supply|supplies|send|sends|own|owns|writ(?:e|es)|handle|handles|approve|approves|sign off|responsib(?:le|ility))\b/i,
  acceptance:/\b(?:done|accept(?:ed|ance)?|test(?:ed|ing)?|pass(?:es)?|success criteria|must work|approve[ds]?)\b/i,
  constraints:/\b(?:budget|cap|constraint|limit(?:ed)?|only|maximum|minimum|must use|WCAG|GB|MB|INR|USD|EUR)\b/i,
};
const month = String.raw`(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)`;
const day = String.raw`(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?`;
const date = new RegExp(String.raw`\b(?:\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])|${day}[ \t]+${month}(?:[ ,]+\d{4})?|${month}[ \t]+${day}(?:[ ,]+\d{4})?)\b`, 'i');
const relativeDate = /\b(?:today|tomorrow|(?:this |next |by |on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|[0-9]{1,2}[/.][0-9]{1,2}(?:[/.][0-9]{2,4})?)\b/i;
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function hasValidDate(phrase:string){
  const match=phrase.match(date)?.[0]; if(!match)return false;
  const iso=match.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const year=iso?Number(iso[1]):Number(match.match(/\b\d{4}\b/)?.[0]??2000);
  const monthNo=iso?Number(iso[2]):months.indexOf(match.match(new RegExp(month,'i'))![0].slice(0,3).toLowerCase())+1;
  const dayNo=iso?Number(iso[3]):Number(match.match(/\d{1,2}/)?.[0]);
  return new Date(Date.UTC(year,monthNo-1,dayNo)).getUTCDate()===dayNo;
}
const amount = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:web|landing|product)\s+)?(?:pages?|screens?)\b/i;
const requestVerb = /\b(?:build|create|redesign|add|include|need|require|want|deliver|develop|implement|provide|use|will|must|should|please|let visitors|enable|set up|ship)\b/i;
const actorBeforeAction = /\b(?:[Ww]e|[Ii]|[Yy]ou|(?:the )?(?:client|designer|developer|agency|team|owner)|[A-Z][a-z]+)\s+(?:(?:will|must|shall)\s+|is responsible for\s+)?(?:provide|provides|supply|supplies|send|sends|own|owns|write|writes|handle|handles|approve|approves|sign off)\b/;
const tentative = /\b(?:if|unless|might|may|maybe|possibly|perhaps|probably|optional|ideally|roughly|around(?=\s+\d)|about(?=\s+\d)|approximately|could|would like to consider|nice to have|depending on|tbd|not sure|to be (?:agreed|confirmed|decided)|not yet|either|or|decide later|used to|previously|consider(?:ing)?|suggest(?:ed|ion)?|example|draft|changed?|instead|ignore|disregard|supersed\w*|cancel\w*|don['’]t|doesn['’]t|won['’]t|do not|does not|will not)\b/i;
const ambiguousRange = /\b\d+\s*[-–]\s*\d+\s+(?:pages?|screens?)\b/i;
function split(source:string, boundary:RegExp, offset=0):Slice[] {
  const out:Slice[]=[];
  let from=0;
  for(const hit of source.matchAll(boundary)) {
    const end=hit.index!;
    const raw=source.slice(from,end);
    const quote=raw.trim();
    if(quote) {const start=from+raw.indexOf(quote)+offset;out.push({quote,start,end:start+quote.length});}
    from=end+hit[0].length;
  }
  const tail=source.slice(from); const quote=tail.trim();
  if(quote) {const start=from+tail.indexOf(quote)+offset;out.push({quote,start,end:start+quote.length});}
  return out;
}
export const sentences=(source:string)=>split(source,/(?:[.!?](?=\s|$)|\r?\n)/g);
const clauses=(part:Slice)=>split(part.quote,/;|,(?=\s*(?:and\s+|but\s+)?(?:we|i|you|the client|the developer|the team|launch|deadline|we'll|i'll|deliver|add|include|build|need)\b)|\s+(?:and|but)\s+(?=(?:we|i|you|the client|the developer|the team|launch|deadline|deliver|add|include|build)\b)/gi,part.start);
const row=(slice:Slice,category:Category,status:'confirmed'|'unclear',decision=fields[category].decision,question=fields[category].question,origin:Finding['origin']='rules'):Finding=>({...slice,category,status,decision,question,origin});
const categorise=(findings:Finding[]):Review=>({findings:findings.sort((a,b)=>a.start-b.start||b.end-a.end||a.category.localeCompare(b.category)),missing:categories.filter(c=>c!=='constraints'&&c!=='project'&&!findings.some(f=>f.category===c))});
export function analyse(source:string):Review {
  const findings:Finding[]=[];
  for(const sentence of sentences(source)) {
    const conditional=tentative.test(sentence.quote)||source[sentence.end]==='?'||/^\s*(?:no|without)\b/i.test(sentence.quote);
    for(const clause of clauses(sentence)) {
      const q=clause.quote;
      const flags=new Set<Category>();
      for(const [pattern,category,decision,question] of vague) {
        for(const match of q.matchAll(pattern)) {
                  flags.add(category);
          const start=clause.start+match.index!; const quote=match[0];
          findings.push(row({quote,start,end:start+quote.length},category,'unclear',decision,question));
        }
      }
      const projectType=q.match(/\b(?:build|create|redesign|develop)\s+(?:a\s+|an\s+|the\s+)?(?:(?:modern|clean|simple|basic|responsive|fast|new|small|custom|[a-z]+-friendly)\s+){0,3}(websites?|web apps?|mobile apps?|android apps?|ios apps?|online stores?)\b/i);
      if(projectType&&!conditional){
        const quote=projectType[1]; const start=clause.start+projectType.index!+projectType[0].lastIndexOf(quote);
        findings.push(row({quote,start,end:start+quote.length},'project','confirmed'));
      }
      const context=requestVerb.test(q)||/^[^:]{2,30}:\s*\S+/.test(q);
      const pageScope=amount.test(q)||/\b(?:home|about(?: us)?|contact|services|pricing|faq|portfolio|menu|gallery)\s+pages?\b/i.test(q)||/\bpages?\s*:\s*\S+/i.test(q);
      const hasOwner=actorBeforeAction.test(q)||/^(?:we|i|you|they)['’]ll\s+(?:provide|send|supply|write|pay|approve|handle)\b/i.test(q)||/\b(?:owner|provided by|supplied by|copy by|photos by)\s*[: ]+\s*[\p{L}]/iu.test(q);
      const validDate=hasValidDate(q);
      const hasDate=evidence.dates.test(q)||new RegExp(String.raw`\bby\s+(?:\d|${month})`,'i').test(q)||/^date\s*:/i.test(q);
      const checks:Partial<Record<Category, boolean>> = {
        ...(evidence.pages.test(q)?{pages:pageScope&&context&&!ambiguousRange.test(q)}:{}),
        ...(evidence.features.test(q)?{features:context&&!/^(?:please\s+)?(?:(?:add|include|build|create)\s+(?:a\s+|the\s+)?)?(?:features?|forms?)\s*(?:needed|required)?$/i.test(q)&&!/^\s*(?:use|deploy to)\b/i.test(q)}:{}),
        ...(evidence.content.test(q)?{content:(context||hasOwner)&&!(/\b(?:provide|supply|send)\s+(?:the\s+)?content\s*$/i.test(q))}:{}),
        ...(hasDate&&(date.test(q)||relativeDate.test(q)||/\b(?:deadline|dates?)\b/i.test(q))?{dates:validDate&&!relativeDate.test(q)}:{}),
        ...(evidence.responsibilities.test(q)&&!(/^please\s+(?:send|provide|write|approve)\b/i.test(q))?{responsibilities:hasOwner}:{}),
        ...(evidence.acceptance.test(q)?{acceptance:/\b(?:done when|accept(?:ed|ance)?\s+(?:when|requires?)|test(?:ed|ing)?\s+(?:on|with|by)|must\s+(?:work on|pass|load in|support)|passes?\s+(?:the\s+)?\S+|success criteria(?=\s*:))\b/i.test(q)}:{}),
        ...(evidence.constraints.test(q)||/\b(?:₹|\$|€)\s?\d/.test(q)||/\b(?:next\.js|wordpress|shopify|webflow)\b/i.test(q)?{constraints:/(?:₹|\$|€)\s?\d|\b(?:\d+(?:\.\d+)?\s*(?:GB|MB|INR|USD|EUR)|(?:must|only|please)\s+use\s+\S+|use\s+(?:next\.js|wordpress|shopify|webflow)|WCAG\s+\d)\b/i.test(q)}:{}),
      };
      for(const c of categories) {
        const explicit=checks[c];
        if(explicit===undefined||flags.has(c)) continue;
        // A tentative sentence stays tentative, including its later clauses.
        const status=explicit&&!conditional?'confirmed':'unclear';
        if(status==='unclear'&&flags.size>0&&!explicit&&c!=='pages') continue;
        findings.push(row(clause,c,status));
        if(status==='confirmed'&&c==='pages'&&amount.test(q)&&!/[,:]/.test(q)&&!q.match(/\b(?:home|about(?: us)?|contact|services|pricing|faq|portfolio|menu|gallery)\b/i)) {
          findings.push(row(clause,c,'unclear','The names of the pages','What are the names of the pages you want?'));
        }
        if(status==='confirmed'&&c==='dates'&&!/\b\d{4}\b/.test(q)) {
          findings.push(row(clause,c,'unclear','The calendar year','What year does this date refer to?'));
        }

      }
    }
  }
  // Cross-sentence retractions can remove context from an earlier quote. Don't choose what was retracted.
  if(/(?:^|[.!?;\n])\s*(?:please\s+)?(?:ignore|forget|cancel|disregard)\s+(?:that|it|the (?:above|previous)|my (?:last|earlier))\b/i.test(source)) {
    for(const f of findings){f.status='unclear';f.decision='Whether this wording still applies';f.question='Which of the earlier requirements still apply?';}
  }
  // Different page counts or dates can represent separate milestones; don't pick one for the user.
  for(const [category,pattern] of [['pages',amount],['dates',date]] as const) {
    const hits=findings.filter(f=>f.category===category&&f.status==='confirmed');
    const values=new Set(hits.map(f=>f.quote.match(pattern)?.[0].toLowerCase()).filter(Boolean));
    const multipleInClause=(f:Finding)=>[...f.quote.matchAll(new RegExp(pattern.source,'gi'))].length>1;
    if(values.size>1||hits.some(multipleInClause)) for(const f of hits) {
      f.status='unclear'; f.decision=category==='dates'?'Which date applies to each milestone':'Which page count applies to which scope';
      f.question=category==='dates'?'Which date applies to each milestone?':'Can you confirm the page count and list the pages in scope?';
    }
  }
  return categorise(findings);
}
export function mergeCandidates(source:string,review:Review,candidates:Candidate[]):Review {
  const findings=[...review.findings];
  const context=sentences(source);
  for(const c of candidates) {
    if(!categories.includes(c.category)||c.quote.length<4||c.quote.trim()!==c.quote) continue;
    const start=source.indexOf(c.quote);
    if(start<0||source.indexOf(c.quote,start+1)>=0) continue;
    const end=start+c.quote.length;
    if (/[\p{L}\p{N}]/u.test(source.slice(Math.max(0,start-1),start))&&/^[\p{L}\p{N}]/u.test(c.quote)) continue;
    if (/[\p{L}\p{N}]/u.test(source.slice(end,end+1))&&/[\p{L}\p{N}]$/u.test(c.quote)) continue;
    if(!context.some(slice=>start>=slice.start&&end<=slice.end+1)) continue;
    if(findings.some(f=>f.category===c.category&&f.start<end&&f.end>start)) continue;
    // Exact text proves provenance, not meaning. An independently unverified model suggestion never enters the confirmed brief.
    findings.push(row({quote:c.quote,start,end},c.category,'unclear',undefined,undefined,'model'));
  }
  return categorise(findings);
}
export function questions(review:Review) {
  const ordered:{category:Category;question:string;quote?:string}[]=[];
  for(const f of review.findings) if(f.status==='unclear') ordered.push({category:f.category,question:f.question,quote:f.quote});
  for(const c of review.missing) ordered.push({category:c,question:fields[c].question});
  const seen=new Set<string>();
  return ordered.sort((a,b)=>fields[a.category].priority-fields[b.category].priority)
    .filter(q=>seen.has(q.question)?false:(seen.add(q.question),true));
}
export function segments(source:string,review:Review) {
  const points=[...new Set([0,source.length,...review.findings.flatMap(f=>[f.start,f.end])])].sort((a,b)=>a-b);
  return points.slice(0,-1).map((start,i)=>{
    const end=points[i+1];
    const covering=review.findings.filter(f=>f.start<=start&&f.end>=end);
    const status=covering.find(f=>f.status==='unclear')?.status??covering[0]?.status;
    return {start,text:source.slice(start,end),status};
  });
}
export const sample = `Please build three pages: Home, Menu and Contact.\nInclude a table booking form.\nUse the menu PDF and photos.\nThe website must look modern and be responsive. We need to launch ASAP.`;

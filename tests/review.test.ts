import {describe,expect,it} from 'vitest';
import {analyse,mergeCandidates,questions,segments,TBC,sample,type Category} from '../lib/review';
import {exportDraft,makeDraft,openQuestions,withReviewGaps} from '../lib/draft';
import {outputSchema,requestSchema} from '../lib/schema';

// Hand-authored fixtures. They are developer tests, not feedback from users.
const golden:[string,string,Category,string][]=[
  ['named page count','Please build three pages: Home, Menu and Contact.','pages','confirmed'],
  ['digit count','Build 4 pages.','pages','confirmed'],
  ['named page','Add a contact page.','pages','confirmed'],
  ['list shorthand','Pages: Home, About and FAQ.','pages','confirmed'],
  ['range','Please make 2-5 pages.','pages','unclear'],
  ['vague count','We need a few pages.','pages','unclear'],
  ['conditional count','If the budget works, build 4 pages.','pages','unclear'],
  ['optional scope','We might add a booking form.','features','unclear'],
  ['confirmed feature','Include a table booking form.','features','confirmed'],
  ['basic needs','We need a basic login.','features','unclear'],
  ['responsiveness','It should be responsive.','acceptance','unclear'],
  ['style','Make it look clean and modern.','constraints','unclear'],
  ['speed target','The site should be fast.','acceptance','unclear'],
  ['unclear SEO','Please make it SEO-friendly.','features','unclear'],
  ['photos and actor','We will supply the menu PDF and photos.','content','confirmed'],
  ['responsibility','The client will send the logo.','responsibilities','confirmed'],
  ['ambiguous day','Deadline: Friday.','dates','unclear'],
  ['ambiguous numeric date','Deadline: 02/03/2027.','dates','unclear'],
  ['ISO deadline','Deadline: 2027-01-04.','dates','confirmed'],
  ['named calendar date','Launch by 15 January 2027.','dates','confirmed'],
  ['impossible date','Deadline: 2027-02-31.','dates','unclear'],
  ['two deadlines','Launch by 15 January 2027. Launch by 18 January 2027.','dates','unclear'],
  ['question','Could we add three pages?','pages','unclear'],
  ['budget','Budget: ₹20,000.','constraints','confirmed'],
  ['acceptance','The site must pass keyboard navigation testing.','acceptance','confirmed'],
  ['detached retraction','Build 4 pages. Please ignore that.','pages','unclear'],
  ['technology constraint','Please use WordPress.','constraints','confirmed'],
];

describe('golden requests',()=>{
  it.each(golden)('%s',(_label,input,category,status)=>{
    const review=analyse(input);
    expect(review.findings.some(f=>f.category===category&&f.status===status)).toBe(true);
    if(status==='unclear') expect(review.findings.some(f=>f.category===category&&f.status==='confirmed')).toBe(false);
    for(const finding of review.findings) expect(input.slice(finding.start,finding.end)).toBe(finding.quote);
  });
});

describe('source, provenance and exports',()=>{
  it('does not manufacture evidence for absent decisions',()=>{
    const review=analyse('Hello. Thanks for looking.');
    expect(review.findings).toEqual([]);expect(review.missing).toHaveLength(6);
    expect(questions(review)[0].category).toBe('dates');
  });
  it('preserves text, whitespace and punctuation across overlapping annotations',()=>{
    const source=`  Include a simple booking form.\r\nWe will supply the photos.\n\nIt should be fast. 😊  `;
    const review=analyse(source);
    expect(segments(source,review).map(x=>x.text).join('')).toBe(source);
    expect(segments(source,review).some(x=>x.text==='simple'&&x.status==='unclear')).toBe(true);
  });
  it('drops fabricated, repeated, partial-word and duplicate model evidence',()=>{
    const source='Build two pages. Pick a slot with a calendar widget. Blue. Blue.';
    const start=analyse(source);
    const result=mergeCandidates(source,start,[{category:'dates',quote:'By April'},{category:'pages',quote:'two pages'},{category:'features',quote:'Blue'},{category:'features',quote:'alendar widget'},{category:'features',quote:'calendar widget'}]);
    expect(result.findings.filter(f=>f.origin==='model').map(f=>[f.quote,f.status])).toEqual([['calendar widget','unclear']]);
    expect(result.findings.filter(f=>f.status==='confirmed')).toEqual(start.findings.filter(f=>f.status==='confirmed'));
  });
  it('never adds uncertain quotes to the generated brief',()=>{
    const review=analyse(sample);const draft=makeDraft(review);
    expect(draft.brief.pages?.text).toContain('three pages');
    expect(draft.brief.features?.text).toContain('table booking form');
    expect(draft.brief.dates).toMatchObject({text:'',unresolved:true});
    expect(draft.checklist.some(x=>x.unresolved&&x.category==='dates')).toBe(true);
    const text=exportDraft(draft,review,false);
    expect(text).toContain(TBC);expect(text.split('Questions for the client')[0]).not.toContain('ASAP');
    expect(exportDraft(draft,review,true)).toContain('> Include a table booking form');
  });
  it('separates an explicit project type from style and timing, without inferring scope',()=>{
    const input='Please build a clean website soon';
    const review=analyse(input);
    expect(review.findings.find(f=>f.category==='project')).toMatchObject({status:'confirmed',quote:'website'});
    expect(review.missing).toContain('pages');
  });
  it('keeps open questions until a manually entered detail is marked agreed',()=>{
    const review=analyse(sample);const draft=makeDraft(review);
    draft.brief.dates={text:'Launch 18 January',unresolved:true,edited:true};
    expect(openQuestions(draft,review)[0].category).toBe('dates');
    draft.brief.dates.unresolved=false;
    expect(openQuestions(draft,review).find(q=>q.category==='dates')).toBeUndefined();
  });
  it('preserves a manual edit and adds only new gaps after the second pass',()=>{
    const source='Build three pages. Use an internal browser plug-in.';
    const review=analyse(source);const draft=makeDraft(review);
    draft.brief.pages={text:'Home, Contact and Pricing',unresolved:false,edited:true};
    const merged=mergeCandidates(source,review,[{category:'constraints',quote:'Use an internal browser plug-in'}]);
    const next=withReviewGaps(draft,merged);
    expect(next.brief.pages).toEqual(draft.brief.pages);
    expect(next.brief.constraints).toMatchObject({text:'',unresolved:true});
  });
  it('rejects unrecognised schema fields and missing consent',()=>{
    expect(outputSchema.safeParse({items:[{category:'features',quote:'test',claim:'invented'}]}).success).toBe(false);
    expect(outputSchema.safeParse({items:[{category:'untrusted',quote:'test'}]}).success).toBe(false);
    expect(requestSchema.safeParse({source:'hello'}).success).toBe(false);
    expect(requestSchema.safeParse({source:'   ',consent:true}).success).toBe(false);
  });
});

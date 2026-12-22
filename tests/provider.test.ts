import {afterEach,describe,expect,it,vi} from 'vitest';
import {extractExtra} from '../lib/provider';
import {GET,POST} from '../app/api/analyze/route';
const source='Build two pages. Let customers pick seats using a calendar widget.';
const request=(body:unknown)=>new Request('http://localhost/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('optional hosted adapter with a mock provider',()=>{
  it('validates the response and removes hallucinated quotes',async()=>{
    const fake=vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({items:[{category:'features',quote:'calendar widget'},{category:'dates',quote:'April 11 by noon'}]})}}]}),{status:200}));
    vi.stubGlobal('fetch',fake);
    await expect(extractExtra(source,'dummy-test-value','mock-model')).resolves.toEqual([{category:'features',quote:'calendar widget'}]);
    expect(fake).toHaveBeenCalledTimes(1);
  });
  it('reports schema errors and provider failure without returning response details',async()=>{
    vi.stubGlobal('fetch',async()=>new Response(JSON.stringify({choices:[{message:{content:'{"items":[{"category":"unknown","quote":"calendar widget"}]}'}}]})));
    await expect(extractExtra(source,'dummy-test-value','mock-model')).rejects.toMatchObject({reason:'invalid'});
    vi.stubGlobal('fetch',async()=>new Response('provider unavailable',{status:503}));
    await expect(extractExtra(source,'dummy-test-value','mock-model')).rejects.toMatchObject({reason:'unavailable'});
  });
  it('reports abort timeout',async()=>{
    vi.useFakeTimers();
    const controller=new AbortController();
    vi.spyOn(AbortSignal,'timeout').mockReturnValueOnce(controller.signal);
    vi.stubGlobal('fetch',async (_url:string,{signal}:{signal:AbortSignal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true})));
    const result=expect(extractExtra(source,'dummy-test-value','mock-model')).rejects.toMatchObject({reason:'timeout'});
    controller.abort();await result;vi.restoreAllMocks();vi.useRealTimers();
  });
  it('checks configuration without ever sending request text',async()=>{
    vi.stubEnv('OPENAI_API_KEY','');const provider=vi.fn();vi.stubGlobal('fetch',provider);
    await expect(GET().json()).resolves.toEqual({enabled:false});
    await expect((await POST(request({source,consent:true}))).json()).resolves.toEqual({state:'off'});
    expect(provider).not.toHaveBeenCalled();
  });
  it('requires explicit opt-in and bounds body size',async()=>{
    vi.stubEnv('OPENAI_API_KEY','dummy-test-value');const provider=vi.fn();vi.stubGlobal('fetch',provider);
    expect((await POST(request({source,consent:false}))).status).toBe(400);
    expect((await POST(request({source:'x'.repeat(8001),consent:true}))).status).toBe(400);
    expect((await POST(request({source:'x'.repeat(50_004),consent:true}))).status).toBe(413);
    expect(provider).not.toHaveBeenCalled();
  });
});

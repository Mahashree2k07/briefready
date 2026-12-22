import {NextResponse} from 'next/server';
import {extractExtra, ModelError} from '../../../lib/provider';
import {requestSchema} from '../../../lib/schema';
export const dynamic='force-dynamic';
export const maxDuration=10;
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function GET(){return reply({enabled:Boolean(process.env.OPENAI_API_KEY?.trim())});}
export async function POST(request:Request){
  const key=process.env.OPENAI_API_KEY?.trim();
  if(!key)return reply({state:'off'});
  const origin=request.headers.get('origin');
  if(origin){
    try { const host=request.headers.get('host')??new URL(request.url).host;
      if(new URL(origin).host!==host) return reply({state:'invalid'},403);
    } catch {return reply({state:'invalid'},403);}
  }
  if(!request.headers.get('content-type')?.startsWith('application/json'))return reply({state:'invalid'},415);
  if(Number(request.headers.get('content-length'))>50_000)return reply({state:'invalid'},413);
  let body:unknown;
  try {
    const reader=request.body?.getReader(); if(!reader)return reply({state:'invalid'},400);
    let bytes=0; let raw=''; const decoder=new TextDecoder();
    for(;;){const {done,value}=await reader.read(); if(done)break; bytes+=value.byteLength;
      if(bytes>50_000){void reader.cancel();return reply({state:'invalid'},413);} raw+=decoder.decode(value,{stream:true});}
    body=JSON.parse(raw+decoder.decode());
  } catch {return reply({state:'invalid'},400);}
  const checked=requestSchema.safeParse(body);
  if(!checked.success)return reply({state:'invalid'},400);
  try {
    return reply({state:'ready',items:await extractExtra(checked.data.source,key,process.env.OPENAI_MODEL?.trim()||'gpt-5.4-mini')});
  } catch (error) {
    const reason=error instanceof ModelError?error.reason:'unavailable';
    return reply({state:reason},reason==='timeout'?504:502);
  }
}

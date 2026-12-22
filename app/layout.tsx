import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata={title:'BriefReady | Project brief review',description:'Turn a client message into an editable project brief without guessing what is missing.'};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}

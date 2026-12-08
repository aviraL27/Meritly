import type {Metadata} from "next";
import Link from "next/link";import {Asterisk,ArrowUpRight} from "lucide-react";
import "./style.css";
const base=new URL(process.env.SITE_URL||"http://localhost:3000");
export const metadata:Metadata={metadataBase:base,title:{default:"Meritly | Hackathon judging for live panels",template:"%s | Meritly"},description:"Run panel-based hackathon judging with pitch queues, weighted scorecards and results by theme.",verification:{google:process.env.GOOGLE_SITE_VERIFICATION},openGraph:{siteName:"Meritly",type:"website"}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><header><Link className="brand" href="/"><i><Asterisk size={26}/></i>Meritly</Link><nav><Link className="inklink" href="/#workflow">How it works</Link><Link className="navcta" href="/studio">Organizer studio <ArrowUpRight size={15}/></Link></nav></header>{children}<footer><Link className="brand" href="/">Meritly</Link><span>Hackathon judging for live panels</span></footer></body></html>}


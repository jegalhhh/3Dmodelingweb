'use client';
import { useState } from 'react'; import axios from 'axios';
const API = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8000';
type Status = { status: string; message?: string };
export default function Page(){
  const [files,setFiles]=useState<FileList|null>(null);
  const [jobId,setJobId]=useState<string|null>(null);
  const [status,setStatus]=useState<Status|null>(null);
  const [error,setError]=useState<string|null>(null);
  const upload=async()=>{
    setError(null);
    if(!files || files.length<3){ setError('최소 3장의 사진을 선택해 주세요.'); return; }
    const form=new FormData(); Array.from(files).forEach(f=>form.append('files',f));
    try{ const res=await axios.post(`${API}/api/reconstruct`,form,{headers:{'Content-Type':'multipart/form-data'}});
      setJobId(res.data.job_id); poll(res.data.job_id);
    }catch(e:any){ setError(e?.response?.data?.detail||e.message); }
  };
  const poll=(jid:string)=>{ const t=setInterval(async()=>{
      try{ const s=await axios.get(`${API}/api/jobs/${jid}/status`); setStatus(s.data as Status);
        if((s.data as Status).status==='done'||(s.data as Status).status==='error') clearInterval(t);
      }catch{ clearInterval(t); } },3000);
  };
  return(<div className="space-y-6">
    <div className="p-4 bg-white rounded-xl shadow">
      <label className="block text-sm font-medium mb-2">사진 업로드 (JPG/PNG, 3~12장)</label>
      <input type="file" accept="image/*" multiple onChange={e=>setFiles(e.target.files)} className="block w-full text-sm"/>
      <button onClick={upload} className="mt-4 px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-black">업로드 & 재구성</button>
      {error && <p className="text-red-600 mt-2 text-sm">{error}</p>}
    </div>
    {jobId && <div className="p-4 bg-white rounded-xl shadow">
      <p className="text-sm">작업 ID: <b>{jobId}</b></p>
      <p className="text-sm mt-1">상태: {status?`${status.status} — ${status.message||''}`:'대기 중...'}</p>
      {status?.status==='done' && <a href={`/view/${jobId}`} className="inline-block mt-3 px-3 py-2 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700">결과 보기</a>}
      {status?.status==='error' && <details className="mt-3"><summary className="cursor-pointer text-sm text-red-700">오류 상세</summary><pre className="text-xs whitespace-pre-wrap">{status.message}</pre></details>}
    </div>}
  </div>);
}
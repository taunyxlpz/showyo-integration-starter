import React, { useState } from 'react'

async function postJSON(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type':'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new Error(`POST ${url} ${res.status}`)
  return res.json()
}

export default function App() {
  const [file, setFile] = useState(null)
  const [kind, setKind] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function onPick(e){
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setKind(f.type.startsWith('image/') ? 'photo' : (f.type.startsWith('video/') ? 'video' : null))
  }

  async function onPay(){
    setError('')
    if(!file || !kind){ setError('Choose an image or video first.'); return; }
    setBusy(true)
    try{
      setStatus('Requesting upload URL...')
      const { uploadUrl, key } = await postJSON('/api/upload-url', { filename: file.name, contentType: file.type, kind })
      setStatus('Uploading to secure storage...')
      const put = await fetch(uploadUrl, { method:'PUT', headers:{ 'content-type': file.type }, body: file })
      if(!put.ok) throw new Error(`S3 upload failed: ${put.status}`)
      setStatus('Creating Stripe checkout...')
      const { url } = await postJSON('/api/stripe/checkout', { kind, s3Key: key })
      setStatus('Redirecting to Stripe...'); window.location.href = url
    }catch(e){ console.error(e); setError(e.message || 'Failed'); }
    finally{ setBusy(false) }
  }

  return (
    <div className="card">
      <h1>ShowYo Upload Portal</h1>
      <p className="muted">Upload a photo or video. After payment, we’ll moderate it and publish to the public playlist.</p>
      <div className="dropzone" onDragOver={(e)=>e.preventDefault()} onDrop={(e)=>{e.preventDefault(); if(e.dataTransfer.files?.[0]){ const f=e.dataTransfer.files[0]; setFile(f); setKind(f.type.startsWith('image/')?'photo':'video'); }}}>
        <input type="file" accept="image/*,video/*" onChange={onPick} />
      </div>
      {file && (
        <div style={{marginTop:12}} className="row">
          <span className="pill">{kind?.toUpperCase()}</span>
          <span>{file.name}</span>
          <span className="muted">{(file.size/1_000_000).toFixed(2)} MB</span>
        </div>
      )}
      <div style={{marginTop:16}}>
        <button className="btn" disabled={!file || !kind || busy} onClick={onPay}>{busy ? 'Working…' : 'Pay & Submit'}</button>
      </div>
      {status && <p className="muted" style={{marginTop:10}}>{status}</p>}
      {error && <p style={{marginTop:10, color:'#ff6b6b'}}>{error}</p>}
      <hr style={{margin:'24px 0', borderColor:'#222'}} />
      <h3>Pricing (configured in Stripe):</h3>
      <ul>
        <li>Photo → <code>STRIPE_PRICE_ID_PHOTO</code></li>
        <li>Video → <code>STRIPE_PRICE_ID_VIDEO</code></li>
      </ul>
    </div>
  )
}
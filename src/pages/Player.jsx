import React, { useEffect, useState } from 'react'

const PLAYLIST_URL = import.meta.env.VITE_PLAYLIST_URL || 'https://cdn.showyo.live/public/playlist.json'

export default function Player(){
  const [items, setItems] = useState([])
  const [idx, setIdx] = useState(0)

  useEffect(()=>{
    async function load(){
      try{
        const res = await fetch(PLAYLIST_URL, { cache:'no-cache' })
        const json = await res.json()
        setItems(Array.isArray(json)? json : [])
      }catch(e){ console.error('playlist fetch failed', e) }
    }
    load()
    const t = setInterval(load, 30000)
    return ()=>clearInterval(t)
  }, [])

  useEffect(()=>{
    if(!items.length) return
    const cur = items[idx % items.length]
    const ms = (cur?.duration || 8) * 1000
    const t = setTimeout(()=> setIdx(i => (i+1) % items.length), ms)
    return ()=>clearTimeout(t)
  }, [idx, items])

  if(!items.length) return <div className="card"><h2>Player</h2><p className="muted">No items in playlist yet.</p></div>
  const it = items[idx % items.length]
  return (
    <div>
      <div className="row" style={{marginBottom:12}}>
        <span className="pill">{it.type}</span>
        <span className="muted">{it.url}</span>
        <span className="pill">{it.duration}s</span>
      </div>
      {it.type === 'photo' ? <img src={it.url} alt="" /> : <video src={it.url} autoPlay muted playsInline onLoadedData={e=>e.currentTarget.play()} />}
    </div>
  )
}
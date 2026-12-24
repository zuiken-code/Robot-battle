import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { loadPilots } from './model/pilots'
import App from './App.tsx'

const mount=document.getElementById('root')!
mount.textContent='機体を読み込み中…'
loadPilots().then(()=>{
  createRoot(mount).render(<StrictMode><App /></StrictMode>)
}).catch(error=>{
  console.error(error)
  mount.textContent='機体を読み込めませんでした。ページを再読み込みしてください。'
})

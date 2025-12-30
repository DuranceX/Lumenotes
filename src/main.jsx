import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import annotationDB from './utils/annotationDB'

// 在开发环境中暴露 annotationDB 到全局,方便调试
if (import.meta.env.DEV) {
  window.annotationDB = annotationDB;
  console.log('AnnotationDB available as window.annotationDB');
  console.log('Try: await window.annotationDB.getAllData()');
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

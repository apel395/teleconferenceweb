import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function PilgrimDetailDialog({title,closeLabel,onClose,children,busy=false}:{
  title:string; closeLabel:string; onClose:()=>void; children:ReactNode; busy?:boolean;
}){
  const id=useId();
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const panel=dialog.current;
    if(!panel)return;
    const trigger=document.activeElement;
    panel.showModal();
    return ()=>{
      panel.close();
      if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus();
    };
  },[]);
  return <dialog ref={dialog} className="pilgrim-dialog managed-form" aria-labelledby={id}
    onCancel={event=>{event.preventDefault();if(!busy)onClose()}}>
    <header className="pilgrim-dialog-head">
      <h2 id={id}>{title}</h2>
      <button type="button" className="btn light" aria-label={closeLabel} disabled={busy} onClick={onClose}>
        <X size={17} aria-hidden="true"/>
      </button>
    </header>
    <div className="pilgrim-dialog-content">{children}</div>
  </dialog>;
}

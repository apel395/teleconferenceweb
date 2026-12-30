import type {ComponentPropsWithRef,ReactNode} from 'react';
type Props=Omit<ComponentPropsWithRef<'button'>,'aria-label'|'title'> & {label:string;children:ReactNode};
export function IconButton({label,children,className='btn light',type='button',...props}:Props){
 return <button {...props} type={type} aria-label={label} title={label} className={`${className} icon-btn`}>{children}</button>;
}

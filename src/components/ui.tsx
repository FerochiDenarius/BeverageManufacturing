import { AlertCircle, CheckCircle2, LoaderCircle, Search, X } from 'lucide-react';
import { useId, useEffect, type FormEvent, type ReactNode } from 'react';

export function PageTitle({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="page-title-row"><div><h1>{title}</h1><p>{description}</p></div>{action && <div className="title-actions">{action}</div>}</div>;
}

export function Panel({ title, description, action, children, className = '' }: { title?: string; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>
    {(title || description || action) && <header className="panel-header"><div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}</header>}
    {children}
  </section>;
}

export function StatCard({ label, value, note, icon, tone = 'blue' }: { label: string; value: string; note?: string; icon: ReactNode; tone?: 'blue' | 'green' | 'orange' | 'purple' | 'red' }) {
  return <article className={`stat-card tone-${tone}`}><span className="stat-icon">{icon}</span><div className="stat-label">{label}</div><strong>{value}</strong>{note && <small>{note}</small>}</article>;
}

export function StatusBadge({ status }: { status: string }) {
  const tone = /failed|unpaid|out of stock|inactive/i.test(status) ? 'bad'
    : /low|pending|part paid|preparing|production|dispatched|hold/i.test(status) ? 'warn'
      : /paid|passed|completed|delivered|active|in stock|received/i.test(status) ? 'good' : 'neutral';
  return <span className={`status-badge ${tone}`}>{status}</span>;
}

export function DataTable({ headers, children, emptyText = 'No records to show.' }: { headers: string[]; children: ReactNode; emptyText?: string }) {
  const isEmpty = Array.isArray(children) ? children.length === 0 : !children;
  return <div className="table-wrap"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{isEmpty ? <tr><td className="empty-cell" colSpan={headers.length}>{emptyText}</td></tr> : children}</tbody></table></div>;
}

export function LoadingState({ label = 'Loading records…' }: { label?: string }) { return <div className="state-box"><LoaderCircle className="spin" size={20} />{label}</div>; }
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) { return <div className="state-box error-state"><AlertCircle size={19} /><span>{message}</span><button className="button small secondary" onClick={onRetry}>Retry</button></div>; }
export function EmptyState({ title, detail }: { title: string; detail: string }) { return <div className="empty-state"><Search size={21} /><strong>{title}</strong><span>{detail}</span></div>; }

export function TextField({ label, value, onChange, required, type = 'text', placeholder, min, step, error, disabled }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string; placeholder?: string; min?: string | number; step?: string; error?: string; disabled?: boolean }) {
  const id = useId();
  return <label className="field" htmlFor={id}><span>{label}{required && <i> *</i>}</span><input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} placeholder={placeholder} min={min} step={step} disabled={disabled} aria-invalid={Boolean(error)} />{error && <small className="field-error">{error}</small>}</label>;
}

export function SelectField({ label, value, onChange, options, required, disabled }: { label: string; value: string; onChange: (value: string) => void; options: string[]; required?: boolean; disabled?: boolean }) {
  const id = useId();
  return <label className="field" htmlFor={id}><span>{label}{required && <i> *</i>}</span><select id={id} value={value} onChange={(event) => onChange(event.target.value)} required={required} disabled={disabled}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}

export function Button({ children, variant = 'primary', type = 'button', disabled, onClick, className = '' }: { children: ReactNode; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean; onClick?: () => void; className?: string }) {
  return <button type={type} className={`button ${variant} ${className}`} disabled={disabled} onClick={onClick}>{children}</button>;
}

export function Modal({ title, children, onClose, onSubmit, submitLabel = 'Add record', busy, preview = true }: { title: string; children: ReactNode; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; submitLabel?: string; busy?: boolean; preview?: boolean }) {
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [busy, onClose]);
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (!busy && event.target === event.currentTarget) onClose(); }}>
    <form className="modal" role="dialog" aria-modal="true" aria-label={title} aria-busy={Boolean(busy)} onSubmit={event => { if (busy) event.preventDefault(); else onSubmit(event); }}>
      <header><div><h2>{title}</h2>{preview && <p>Preview data is held in memory and resets on reload.</p>}</div><button className="icon-button" type="button" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={18} /></button></header>
      <div className="modal-body">{children}</div>
      <footer><Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Working…' : submitLabel}</Button></footer>
    </form>
  </div>;
}

export function Toast({ tone, text, onClose }: { tone: 'success' | 'error' | 'info'; text: string; onClose: () => void }) {
  return <div className={`toast ${tone}`} role="status"><CheckCircle2 size={18} /><span>{text}</span><button type="button" aria-label="Dismiss message" onClick={onClose}><X size={16} /></button></div>;
}

export function PreviewNote({ children = 'Preview only · Changes are kept in memory and reset when this app reloads.' }: { children?: ReactNode }) { return <div className="preview-note"><AlertCircle size={16} />{children}</div>; }

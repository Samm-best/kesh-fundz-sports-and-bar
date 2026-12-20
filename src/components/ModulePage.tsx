import { AppShell } from "@/components/AppShell";

type Row = { name:string; code:string; stock:string; status:string; value:string };
export function ModulePage({ title, subtitle, action, rows }: { title:string; subtitle:string; action:string; rows:Row[] }) {
  return (
    <AppShell title={title}>
      <div className="toolbar"><div><div style={{color:"var(--muted)",fontSize:"13px",marginBottom:"4px"}}>{subtitle}</div></div><div style={{display:"flex",gap:"8px"}}><input className="search" placeholder={`Search ${title.toLowerCase()}`} /><button className="primary-button" type="button">{action}</button></div></div>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Code / Details</th><th>Stock / Value</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.code}><td><strong>{row.name}</strong></td><td>{row.code}</td><td>{row.stock}</td><td><span className={`status ${row.status.toLowerCase()}`}>{row.status}</span></td><td style={{textAlign:"right"}}><button className="panel-action" type="button">•••</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <p style={{color:"var(--muted)",fontSize:"12px",marginTop:"12px"}}>{rows.length} records · Demo workspace data</p>
    </AppShell>
  );
}

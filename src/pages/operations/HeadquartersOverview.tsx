import { useEffect, useState } from 'react';
import { Building2, Boxes, Package, Archive } from 'lucide-react';
import { Button, DataTable, Panel, StatCard, LoadingState } from '../../components/ui';
import type { CatalogSession } from '../../services/suiteSetupBridge';

type Summary = {id:string; name:string; products:number; materials:number; movements:number; alerts:number; failed:boolean};
export function HeadquartersOverview({session,onBranch}:{session:CatalogSession;onBranch:(id:string)=>void}) {
  const [rows,setRows]=useState<Summary[]>();
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;setRows(undefined);
    Promise.all(session.branches.map(async branch=>{
      const base={id:branch.id,name:branch.name,products:0,materials:0,movements:0,alerts:0,failed:false};
      try {
        const service=session.service(branch.id);
        const [products,materials,movements]=await Promise.all([service.getProducts(),service.getRawMaterials(),service.getInventoryMovements()]);
        return {...base,products:products.length,materials:materials.length,movements:movements.length,alerts:products.filter(p=>p.stock<=0||p.status==='Low Stock'||p.status==='Out of Stock').length+materials.filter(m=>m.stock<=m.reorderLevel||m.status==='Low Stock'||m.status==='Out of Stock').length};
      } catch {return {...base,failed:true};}
    })).then(result=>{if(active)setRows(result);});
    return ()=>{active=false;};
  },[session,attempt]);
  const total=(key:'products'|'materials'|'alerts')=>rows && !rows.some(r=>r.failed)?String(rows.reduce((n,r)=>n+r[key],0)):'—';
  return <Panel title="Headquarters Owner Dashboard" description="Consolidated authorized branches. Catalog counts are branch records, not unique company-wide products." action={<Button variant="secondary" onClick={()=>setAttempt(n=>n+1)}>Refresh overview</Button>}>
    <div className="stats-grid compact-stats">
      <StatCard label="Authorized branches" value={String(session.branches.length)} icon={<Building2 size={20}/>}/>
      <StatCard label="Product records" value={total('products')} icon={<Package size={20}/>}/>
      <StatCard label="Raw material records" value={total('materials')} icon={<Archive size={20}/>}/>
      <StatCard label="Stock alerts" value={total('alerts')} icon={<Boxes size={20}/>}/>
    </div>
    {!rows?<LoadingState label="Loading authorized branches…"/>:<>
      {rows.some(r=>r.failed)&&<p role="alert">Some branch records could not be loaded. Consolidated totals are unavailable.</p>}
      <DataTable headers={['Branch','Products','Materials','Movements','Stock alerts','Action']} emptyText="No authorized branches.">{rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.failed?'—':r.products}</td><td>{r.failed?'—':r.materials}</td><td>{r.failed?'—':r.movements}</td><td>{r.failed?'—':r.alerts}</td><td><Button variant="quiet" onClick={()=>onBranch(r.id)}>View branch</Button></td></tr>)}</DataTable>
    </>}
    <p>Consolidated sales, production, expenses and profit are unavailable until their services are connected.</p>
  </Panel>;
}

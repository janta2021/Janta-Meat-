
import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './supabase';
import {Beef,ClipboardList,Users,PackageCheck,Truck,FileText,Plus,Search,LogOut,RefreshCw,MessageSquare,Share2,Download,CheckCircle2,AlertCircle} from 'lucide-react';

const AREAS=[
 'Pretoria / Johannesburg',
 'Midstream',
 'Alberton',
 'Vereeniging / Vanderbijlpark',
 'Ballito',
 'Frankfort',
 'Other'
];

const money=n=>'R'+Number(n||0).toLocaleString('en-ZA',{minimumFractionDigits:2,maximumFractionDigits:2});

const blank={customer:'',phone:'',area:AREAS[0],delivery_date:'',notes:'',items:[{product:'',quantity:'',unit_price:''}]};

export default function App(){
 const [session,setSession]=useState(null),[email,setEmail]=useState(''),[password,setPassword]=useState('');
 const [orders,setOrders]=useState([]),[customers,setCustomers]=useState([]),[tab,setTab]=useState('orders');
 const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [search,setSearch]=useState(''),[showForm,setShowForm]=useState(false),[form,setForm]=useState(blank),[whatsapp,setWhatsapp]=useState('');
 const [filter,setFilter]=useState('All');

 useEffect(()=>{
 if(!supabase)return;
 supabase.auth.getSession().then(({data})=>setSession(data.session));
 const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
 return()=>subscription.unsubscribe();
 },[]);

 useEffect(()=>{if(session)loadOrders();},[session]);

 async function signIn(e){
 e.preventDefault();
 setError('');
 const {error}=await supabase.auth.signInWithPassword({email,password});
 if(error)setError(error.message);
 }

 async function loadOrders(){
 if(!supabase)return;
 setLoading(true);
 setError('');
 const {data,error}=await supabase.from('orders').select('*,order_items(*)').order('created_at',{ascending:false});
 if(error)setError(error.message);
 else{
 setOrders(data||[]);
 setCustomers([...new Set((data||[]).map(x=>x.customer_name).filter(Boolean))]);
 }
 setLoading(false);
 }

 const visible=useMemo(()=>orders.filter(o=>(filter==='All'||(filter==='Not packed'?!o.packed:filter==='Not delivered'?!o.delivered:filter==='No invoice'?!o.invoiced:true))&&(`${o.customer_name||''} ${o.phone||''} ${o.area||''}`).toLowerCase().includes(search.toLowerCase())),[orders,filter,search]);

 const total=orders.reduce((s,o)=>s+Number(o.total||0),0);

 async function saveOrder(e){
 e.preventDefault();
 setError('');
 if(!supabase)return;
 const items=form.items.filter(i=>i.product.trim()&&Number(i.quantity)>0);
 if(!form.customer.trim()||!items.length){
 setError('Add a customer and at least one product with a quantity.');
 return;
 }
 setLoading(true);
 const total=items.reduce((s,i)=>s+Number(i.quantity)*Number(i.unit_price||0),0);

 const {data,error}=await supabase.from('orders').insert({
 customer_name:form.customer,
 phone:form.phone,
 area:form.area,
 delivery_date:form.delivery_date||null,
 notes:form.notes,
 total,
 packed:false,
 delivered:false,
 invoiced:false,
 created_by:session.user.id
 }).select().single();

 if(error){
 setError(error.message);
 setLoading(false);
 return;
 }

 const rows=items.map(i=>({
 order_id:data.id,
 product_name:i.product,
 quantity:Number(i.quantity),
 unit_price:Number(i.unit_price||0),
 line_total:Number(i.quantity)*Number(i.unit_price||0)
 }));

 const result=await supabase.from('order_items').insert(rows);
 if(result.error)setError(result.error.message);
 else{
 setNotice('Order saved and shared with your team.');
 setShowForm(false);
 setForm(blank);
 await loadOrders();
 }
 setLoading(false);
 }

 async function toggle(id,field,value){
 const {error}=await supabase.from('orders').update({[field]:value}).eq('id',id);
 if(error)setError(error.message);
 else loadOrders();
 }

 function addItem(){
 setForm({...form,items:[...form.items,{product:'',quantity:'',unit_price:''}]});
 }

 function updateItem(idx,k,v){
 setForm({...form,items:form.items.map((x,i)=>i===idx?{...x,[k]:v}:x)});
 }

 function shareOrder(o){
 const lines=(o.order_items||[]).map(i=>`• ${i.product_name}: ${i.quantity} x ${money(i.unit_price)}`).join('\n');
 const msg=`JANTA MEAT ORDER\nCustomer: ${o.customer_name}\nPhone: ${o.phone||'-'}\nArea: ${o.area}\n${lines}\nTOTAL: ${money(o.total)}\nPacked: ${o.packed?'Yes':'No'} | Delivered: ${o.delivered?'Yes':'No'} | Invoice: ${o.invoiced?'Yes':'No'}`;
 if(navigator.share)navigator.share({title:'Janta Meat Order',text:msg}).catch(()=>{});
 else navigator.clipboard?.writeText(msg).then(()=>setNotice('Order copied. Paste it into WhatsApp.'));
 }

 if(!supabase)return <Setup/>;

 if(!session)return (
 <main className="login">
 <div className="brand">
 <Beef size={42}/>
 <div>
 <h1>JANTA MEAT</h1>
 <span>WHOLESALE ORDER MANAGEMENT</span>
 </div>
 </div>
 <form className="panel loginform" onSubmit={signIn}>
 <h2>Staff sign in</h2>
 <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
 <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>
 <button className="primary">Sign in</button>
 {error&&<p className="error">{error}</p>}
 <p className="muted">Use the staff account created in Supabase Authentication.</p>
 </form>
 </main>
 );

 return (
 <div className="app">
 <header>
 <div className="brand">
 <Beef/>
 <div>
 <h1>JANTA MEAT</h1>
 <span>WHOLESALE MANAGEMENT</span>
 </div>
 </div>
 <button className="iconbtn" onClick={()=>supabase.auth.signOut()} title="Sign out"><LogOut/></button>
 </header>

 <section className="stats">
 <div><span>Total orders</span><b>{orders.length}</b></div>
 <div><span>Order value</span><b>{money(total)}</b></div>
 <div><span>Awaiting delivery</span><b>{orders.filter(o=>!o.delivered).length}</b></div>
 </section>

 <nav>
 {[['orders',ClipboardList,'Orders'],['customers',Users,'Customers'],['whatsapp',MessageSquare,'WhatsApp']].map(([id,Icon,label])=>
 <button className={tab===id?'active':''} onClick={()=>setTab(id)} key={id}><Icon size={17}/>{label}</button>
 )}
 </nav>

 {notice&&<div className="notice" onClick={()=>setNotice('')}>{notice} ×</div>}
 {error&&<div className="errorbar">{error}<button onClick={()=>setError('')}>×</button></div>}

 {tab==='orders'&&<>
 <div className="toolbar">
 <div className="search">
 <Search size={17}/>
 <input placeholder="Search customer, phone or area" value={search} onChange={e=>setSearch(e.target.value)}/>
 </div>
 <button className="primary" onClick={()=>setShowForm(true)}><Plus size={18}/> New order</button>
 </div>

 <div className="filters">
 {['All','Not packed','Not delivered','No invoice'].map(x=>
 <button key={x} className={filter===x?'selected':''} onClick={()=>setFilter(x)}>{x}</button>
 )}
 <button onClick={loadOrders}><RefreshCw size={15}/></button>
 </div>

 {showForm&&
 <form className="panel orderform" onSubmit={saveOrder}>
 <div className="panelhead">
 <h2>New order</h2>
 <button type="button" className="textbtn" onClick={()=>setShowForm(false)}>Close</button>
 </div>

 <label>Customer name
 <input value={form.customer} onChange={e=>setForm({...form,customer:e.target.value})} required/>
 </label>

 <label>Phone number
 <input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/>
 </label>

 <label>Delivery area
 <select value={form.area} onChange={e=>setForm({...form,area:e.target.value})}>
 {AREAS.map(a=><option key={a} value={a}>{a}</option>)}
 </select>
 </label>

 <label>Delivery date
 <input type="date" value={form.delivery_date} onChange={e=>setForm({...form,delivery_date:e.target.value})}/>
 </label>

 <h3>Products</h3>

 {form.items.map((it,i)=>
 <div className="itemrow" key={i}>
 <input placeholder="Product / cut" value={it.product} onChange={e=>updateItem(i,'product',e.target.value)}/>
 <input placeholder="Qty" type="number" min="0" step="0.01" value={it.quantity} onChange={e=>updateItem(i,'quantity',e.target.value)}/>
 <input placeholder="Price (R)" type="number" min="0" step="0.01" value={it.unit_price} onChange={e=>updateItem(i,'unit_price',e.target.value)}/>
 </div>
 )}

 <button type="button" className="textbtn" onClick={addItem}>+ Add another product</button>

 <label>Notes
 <textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/>
 </label>

 <button className="primary" disabled={loading}>{loading?'Saving...':'Save order'}</button>
 </form>
 }

 {loading&&!orders.length?
 <p className="muted">Loading orders…</p>:
 visible.map(o=>
 <article className="order panel" key={o.id}>
 <div className="orderhead">
 <div>
 <b>{o.customer_name}</b>
 <small>{o.phone||'No phone'} · {o.area}</small>
 <small>{o.delivery_date||'No delivery date'}</small>
 </div>
 <strong>{money(o.total)}</strong>
 </div>

 <div className="products">
 {(o.order_items||[]).map((i,index)=>
 <div key={i.id||index}>{i.product_name} <span>{i.quantity} × {money(i.unit_price)}</span></div>
 )}
 </div>

 {o.notes&&<p className="muted">{o.notes}</p>}

 <div className="statusgrid">
 <label><input type="checkbox" checked={!!o.packed} onChange={e=>toggle(o.id,'packed',e.target.checked)}/> Packed</label>
 <label><input type="checkbox" checked={!!o.delivered} onChange={e=>toggle(o.id,'delivered',e.target.checked)}/> Delivered</label>
 <label><input type="checkbox" checked={!!o.invoiced} onChange={e=>toggle(o.id,'invoiced',e.target.checked)}/> Invoice done</label>
 </div>

 <button className="sharebtn" onClick={()=>shareOrder(o)}><Share2 size={16}/> Share order</button>
 </article>
 )}

 {!visible.length&&!loading&&<div className="empty">No orders found. Tap “New order” to add your first one.</div>}
 </>}

 {tab==='customers'&&
 <section className="panel">
 <h2>Customers</h2>
 {customers.length?
 customers.map(c=><p className="customer" key={c}>{c}<span>{orders.filter(o=>o.customer_name===c).length} orders</span></p>):
 <p className="muted">Customers will appear here when orders are added.</p>}
 </section>
 }

 {tab==='whatsapp'&&
 <section className="panel">
 <h2>Import WhatsApp order</h2>
 <p className="muted">Paste a customer's WhatsApp order below. You can then copy the details into a new order. Check quantities and prices before saving.</p>

 <textarea className="waarea" placeholder={'Example:\nCustomer: John\nArea: Ballito\n2 whole lambs\n5kg wors'} value={whatsapp} onChange={e=>setWhatsapp(e.target.value)}/>

 <button className="primary" onClick={()=>{
 setForm({...blank,notes:whatsapp});
 setTab('orders');
 setShowForm(true);
 setNotice('WhatsApp text added to order notes. Complete the customer and product fields.');
 }}>Use in new order</button>
 </section>
 }

 <footer>Janta Meat · Shared live with signed-in staff <span>{session.user.email}</span></footer>
 </div>
 );
}

function Setup(){
 return (
 <main className="login">
 <div className="brand">
 <Beef size={42}/>
 <div>
 <h1>JANTA MEAT</h1>
 <span>WHOLESALE ORDER MANAGEMENT</span>
 </div>
 </div>
 <div className="panel loginform">
 <h2>Connect your Supabase database</h2>
 <p>Project files are installed. Add your Supabase Project URL and anon/publishable key as the two environment variables shown in the README, then redeploy.</p>
 <p className="muted">Your private service-role key must never be used in this app.</p>
 </div>
 </main>
 );
}

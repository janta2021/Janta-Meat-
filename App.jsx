import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './supabase';
import {Beef,ClipboardList,Users,Plus,Search,LogOut,RefreshCw,MessageSquare,Share2,Pencil,Trash2} from 'lucide-react';

const AREAS=[
 'Pretoria / Johannesburg',
 'Midstream',
 'Alberton',
 'Vereeniging / Vanderbijlpark',
 'Ballito',
 'Frankfort',
 'Other'
];

const money=n=>'R'+Number(n||0).toLocaleString('en-ZA',{
 minimumFractionDigits:2,
 maximumFractionDigits:2
});

const blankItem=()=>({product:'',quantity:'',unit_price:''});

const blank=()=>({
 customer:'',
 phone:'',
 area:AREAS[0],
 delivery_date:'',
 notes:'',
 items:[blankItem()]
});

export default function App(){
 const [session,setSession]=useState(null);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [role,setRole]=useState('');
 const [orders,setOrders]=useState([]);
 const [tab,setTab]=useState('orders');
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [search,setSearch]=useState('');
 const [showForm,setShowForm]=useState(false);
 const [form,setForm]=useState(blank);
 const [whatsapp,setWhatsapp]=useState('');
 const [filter,setFilter]=useState('All');
 const [editingId,setEditingId]=useState(null);

 const isAdmin=role==='admin';

 useEffect(()=>{
  if(!supabase)return;
  supabase.auth.getSession().then(({data})=>setSession(data.session));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
  return()=>subscription.unsubscribe();
 },[]);

 useEffect(()=>{
  setRole('');
  setOrders([]);
  setShowForm(false);
  setEditingId(null);
  setForm(blank());
  if(session){
   loadOrders();
   loadRole();
  }
 },[session?.user?.id]);

 async function loadRole(){
  const {data,error}=await supabase
   .from('profiles')
   .select('role')
   .eq('id',session.user.id)
   .single();
  if(error)setError(error.message);
  else setRole(data.role);
 }

 async function signIn(e){
  e.preventDefault();
  setError('');
  const {error}=await supabase.auth.signInWithPassword({email,password});
  if(error)setError(error.message);
 }

 async function loadOrders(){
  setLoading(true);
  const {data,error}=await supabase
   .from('orders')
   .select('*,order_items(*)')
   .order('created_at',{ascending:false});
  if(error)setError(error.message);
  else setOrders(data||[]);
  setLoading(false);
 }

 const customers=useMemo(()=>[
  ...new Set(orders.map(o=>o.customer_name).filter(Boolean))
 ],[orders]);

 const visible=useMemo(()=>orders.filter(o=>
  (filter==='All'||
   (filter==='Not packed'?!o.packed:
    filter==='Not delivered'?!o.delivered:
    filter==='No invoice'?!o.invoiced:true))
  &&(`${o.customer_name||''} ${o.phone||''} ${o.area||''}`)
  .toLowerCase().includes(search.toLowerCase())
 ),[orders,filter,search]);

 const total=orders.reduce((s,o)=>s+Number(o.total||0),0);

 const formTotal=form.items.reduce((s,i)=>
  s+Number(i.quantity||0)*Number(i.unit_price||0),0);

 function newOrder(){
  setEditingId(null);
  setForm(blank());
  setError('');
  setShowForm(true);
 }

 function closeForm(){
  setEditingId(null);
  setShowForm(false);
  setForm(blank());
 }

 function editOrder(o){
  if(!isAdmin)return;
  setError('');
  setEditingId(o.id);
  setForm({
   customer:o.customer_name||'',
   phone:o.phone||'',
   area:o.area||AREAS[0],
   delivery_date:o.delivery_date||'',
   notes:o.notes||'',
   items:o.order_items?.length?
    o.order_items.map(i=>({
     product:i.product_name||'',
     quantity:i.quantity,
     unit_price:i.unit_price
    })):[blankItem()]
  });
  setTab('orders');
  setShowForm(true);
  window.scrollTo({top:0,behavior:'smooth'});
 }

 async function deleteOrder(o){
  if(!isAdmin||loading)return;
  if(!window.confirm(
   'Permanently delete the order for '+o.customer_name+'?'
  ))return;

  setLoading(true);
  setError('');

  try{
   const {data,error}=await supabase
    .from('orders')
    .delete()
    .eq('id',o.id)
    .select('id');

   if(error)throw error;
   if(!data?.length)throw new Error('Order was not deleted. Check administrator permissions.');

   if(editingId===o.id)closeForm();
   setNotice('Order deleted successfully.');
   await loadOrders();
  }catch(err){
   setError(err.message);
  }finally{
   setLoading(false);
  }
 }

 async function saveOrder(e){
  e.preventDefault();
  if(loading)return;
  setError('');

  const items=form.items.filter(i=>i.product.trim());

  if(!form.customer.trim()||!items.length){
   setError('Add a customer and at least one product.');
   return;
  }

  if(items.some(i=>
   !Number.isFinite(Number(i.quantity))||
   Number(i.quantity)<=0||
   !Number.isFinite(Number(i.unit_price))||
   Number(i.unit_price)<0||
   i.unit_price===''
  )){
   setError('Check all quantities and prices.');
   return;
  }

  const rows=items.map(i=>({
   product_name:i.product.trim(),
   quantity:Number(i.quantity),
   unit_price:Number(i.unit_price),
   line_total:Number(i.quantity)*Number(i.unit_price)
  }));

  const orderData={
   customer_name:form.customer.trim(),
   phone:form.phone,
   area:form.area,
   delivery_date:form.delivery_date||null,
   notes:form.notes,
   total:rows.reduce((s,i)=>s+i.line_total,0)
  };

  setLoading(true);

  try{
   if(editingId){
    if(!isAdmin)throw new Error('Admin access required.');

    const {error}=await supabase.rpc('edit_janta_order',{
     p_order_id:editingId,
     p_order:orderData,
     p_items:rows
    });

    if(error)throw error;
    setNotice('Order updated successfully.');
   }else{
    const {data,error}=await supabase
     .from('orders')
     .insert({
      ...orderData,
      packed:false,
      delivered:false,
      invoiced:false,
      created_by:session.user.id
     })
     .select()
     .single();

    if(error)throw error;

    const result=await supabase
     .from('order_items')
     .insert(rows.map(i=>({...i,order_id:data.id})));

    if(result.error){
     closeForm();
     await loadOrders();
     throw new Error(
      'Order header saved, but products failed. Ask the administrator to edit this order. '+result.error.message
     );
    }

    setNotice('Order saved and shared with your team.');
   }

   closeForm();
   await loadOrders();
  }catch(err){
   setError(err.message);
   window.scrollTo({top:0,behavior:'smooth'});
  }finally{
   setLoading(false);
  }
 }

 async function toggle(id,field,value){
  setError('');
  const {data,error}=await supabase
   .from('orders')
   .update({[field]:value})
   .eq('id',id)
   .select('id');

  if(error)setError(error.message);
  else if(!data?.length)setError('Update not permitted.');
  else await loadOrders();
 }

 function addItem(){
  setForm(f=>({...f,items:[...f.items,blankItem()]}));
 }

 function removeItem(idx){
  setForm(f=>({
   ...f,
   items:f.items.length>1?
    f.items.filter((_,i)=>i!==idx):[blankItem()]
  }));
 }

 function updateItem(idx,k,v){
  setForm(f=>({
   ...f,
   items:f.items.map((x,i)=>i===idx?{...x,[k]:v}:x)
  }));
 }

 async function shareOrder(o){
  const lines=(o.order_items||[]).map(i=>
   `• ${i.product_name}: ${i.quantity} x ${money(i.unit_price)}`
  ).join('\n');

  const msg=`JANTA MEAT ORDER
Customer: ${o.customer_name}
Phone: ${o.phone||'-'}
Area: ${o.area||'-'}
Delivery: ${o.delivery_date||'-'}

${lines}

Notes: ${o.notes||'-'}
TOTAL: ${money(o.total)}
Packed: ${o.packed?'Yes':'No'}
Delivered: ${o.delivered?'Yes':'No'}
Invoice: ${o.invoiced?'Yes':'No'}`;

  try{
   if(navigator.share){
    await navigator.share({title:'Janta Meat Order',text:msg});
   }else{
    await navigator.clipboard.writeText(msg);
    setNotice('Order copied. Paste into WhatsApp.');
   }
  }catch(err){
   if(err.name!=='AbortError')setError(err.message);
  }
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
    <label>Email
     <input type="email" value={email}
      onChange={e=>setEmail(e.target.value)} required/>
    </label>
    <label>Password
     <input type="password" value={password}
      onChange={e=>setPassword(e.target.value)} required/>
    </label>
    <button className="primary">Sign in</button>
    {error&&<p className="error">{error}</p>}
    <p className="muted">Use your Supabase staff account.</p>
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
    <button className="iconbtn"
     onClick={()=>supabase.auth.signOut()}
     title="Sign out"><LogOut/></button>
   </header>

   <section className="stats">
    <div><span>Total orders</span><b>{orders.length}</b></div>
    <div><span>Order value</span><b>{money(total)}</b></div>
    <div><span>Awaiting delivery</span>
     <b>{orders.filter(o=>!o.delivered).length}</b>
    </div>
   </section>

   <nav>
    {[
     ['orders',ClipboardList,'Orders'],
     ['customers',Users,'Customers'],
     ['whatsapp',MessageSquare,'WhatsApp']
    ].map(([id,Icon,label])=>
     <button className={tab===id?'active':''}
      onClick={()=>setTab(id)} key={id}>
      <Icon size={17}/>{label}
     </button>
    )}
   </nav>

   {notice&&<div className="notice"
    onClick={()=>setNotice('')}>{notice} ×</div>}

   {error&&<div className="errorbar">
    {error}<button onClick={()=>setError('')}>×</button>
   </div>}

   {tab==='orders'&&<>
    <div className="toolbar">
     <div className="search">
      <Search size={17}/>
      <input placeholder="Search customer, phone or area"
       value={search}
       onChange={e=>setSearch(e.target.value)}/>
     </div>
     <button className="primary" disabled={loading}
      onClick={newOrder}>
      <Plus size={18}/> New order
     </button>
    </div>

    <div className="filters">
     {['All','Not packed','Not delivered','No invoice'].map(x=>
      <button key={x}
       className={filter===x?'selected':''}
       onClick={()=>setFilter(x)}>{x}</button>
     )}
     <button disabled={loading} onClick={loadOrders}>
      <RefreshCw size={15}/>
     </button>
    </div>

    {showForm&&
     <form className="panel orderform" onSubmit={saveOrder}>
      <div className="panelhead">
       <h2>{editingId?'Edit order':'New order'}</h2>
       <button type="button" className="textbtn"
        disabled={loading} onClick={closeForm}>Close</button>
      </div>

      <label>Customer name
       <input value={form.customer}
        onChange={e=>setForm({...form,customer:e.target.value})}
        required/>
      </label>

      <label>Phone number
       <input value={form.phone}
        onChange={e=>setForm({...form,phone:e.target.value})}/>
      </label>

      <label>Delivery area
       <select value={form.area}
        onChange={e=>setForm({...form,area:e.target.value})}>
        {[...new Set([...AREAS,form.area])].map(a=>
         <option key={a} value={a}>{a}</option>
        )}
       </select>
      </label>

      <label>Delivery date
       <input type="date" value={form.delivery_date}
        onChange={e=>setForm({...form,delivery_date:e.target.value})}/>
      </label>

      <h3>Products</h3>

      {form.items.map((it,i)=>
       <div key={i} style={{marginBottom:12}}>
        <div className="itemrow">
         <input placeholder="Product / cut"
          value={it.product}
          onChange={e=>updateItem(i,'product',e.target.value)}/>
         <input placeholder="Qty" type="number"
          min="0" step="0.01" value={it.quantity}
          onChange={e=>updateItem(i,'quantity',e.target.value)}/>
         <input placeholder="Price (R)" type="number"
          min="0" step="0.01" value={it.unit_price}
          onChange={e=>updateItem(i,'unit_price',e.target.value)}/>
        </div>

        <div style={{
         display:'flex',
         justifyContent:'space-between',
         alignItems:'center'
        }}>
         <small>{money(Number(it.quantity||0)*Number(it.unit_price||0))}</small>
         <button type="button" className="textbtn"
          style={{color:'#e58b8b'}}
          onClick={()=>removeItem(i)}>
          <Trash2 size={14}/> Remove
         </button>
        </div>
       </div>
      )}

      <button type="button" className="textbtn" onClick={addItem}>
       + Add another product
      </button>

      <label>Notes
       <textarea value={form.notes}
        onChange={e=>setForm({...form,notes:e.target.value})}/>
      </label>

      <h3>Total: {money(formTotal)}</h3>

      <button className="primary" disabled={loading}>
       {loading?'Saving...':editingId?'Save changes':'Save order'}
      </button>
     </form>
    }

    {loading&&!orders.length?
     <p className="muted">Loading orders...</p>:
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
         <div key={i.id||index}>
          {i.product_name}
          <span>{i.quantity} × {money(i.unit_price)}</span>
         </div>
        )}
       </div>

       {o.notes&&<p className="muted"
        style={{whiteSpace:'pre-wrap'}}>{o.notes}</p>}

       <div className="statusgrid">
        <label>
         <input type="checkbox" checked={!!o.packed}
          onChange={e=>toggle(o.id,'packed',e.target.checked)}/>
         Packed
        </label>
        <label>
         <input type="checkbox" checked={!!o.delivered}
          onChange={e=>toggle(o.id,'delivered',e.target.checked)}/>
         Delivered
        </label>
        <label>
         <input type="checkbox" checked={!!o.invoiced}
          onChange={e=>toggle(o.id,'invoiced',e.target.checked)}/>
         Invoice done
        </label>
       </div>

       <button className="sharebtn" onClick={()=>shareOrder(o)}>
        <Share2 size={16}/> Share order
       </button>

       {isAdmin&&
        <div style={{
         display:'flex',
         gap:10,
         marginTop:12
        }}>
         <button className="textbtn"
          style={{flex:1}}
          disabled={loading}
          onClick={()=>editOrder(o)}>
          <Pencil size={16}/> Edit order
         </button>

         <button className="textbtn"
          style={{flex:1,color:'#e58b8b'}}
          disabled={loading}
          onClick={()=>deleteOrder(o)}>
          <Trash2 size={16}/> Delete
         </button>
        </div>
       }
      </article>
     )
    }

    {!visible.length&&!loading&&
     <div className="empty">
      No orders found. Tap New order to add an order.
     </div>
    }
   </>}

   {tab==='customers'&&
    <section className="panel">
     <h2>Customers</h2>
     {customers.length?
      customers.map(c=>
       <p className="customer" key={c}>
        {c}
        <span>{orders.filter(o=>o.customer_name===c).length} orders</span>
       </p>
      ):
      <p className="muted">Customers will appear when orders are added.</p>
     }
    </section>
   }

   {tab==='whatsapp'&&
    <section className="panel">
     <h2>Import WhatsApp order</h2>
     <p className="muted">
      Paste a customer's WhatsApp order below.
      Check quantities and prices before saving.
     </p>

     <textarea className="waarea"
      placeholder={'Example:\nCustomer: John\nArea: Ballito\n2 whole lambs\n5kg wors'}
      value={whatsapp}
      onChange={e=>setWhatsapp(e.target.value)}/>

     <button className="primary" onClick={()=>{
      setEditingId(null);
      setForm({...blank(),notes:whatsapp});
      setTab('orders');
      setShowForm(true);
      setNotice('WhatsApp text added. Complete customer and product fields.');
     }}>Use in new order</button>
    </section>
   }

   <footer>
    Janta Meat · Shared live with signed-in staff
    <span>{session.user.email} · {role||'Checking role'}</span>
   </footer>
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
    <p>Add your Supabase Project URL and anon/publishable key in Netlify environment variables, then redeploy.</p>
    <p className="muted">Never use your private service-role key in this app.</p>
   </div>
  </main>
 );
}

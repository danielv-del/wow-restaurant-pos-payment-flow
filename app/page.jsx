'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, Utensils, Table2, Users, ChefHat, Package, BarChart3, Settings, Printer, WalletCards, RotateCcw, Save, Send, DollarSign, FileText, Edit3, HandCoins, CheckCircle2, Smartphone , ShoppingBag, UserPlus, Calculator, ClipboardList, BadgeDollarSign, Store} from 'lucide-react'

const STORAGE_KEY = 'wow-pos-tip-adjust-v5'
const defaultState = {
  menu: [
    { id: 1, name: 'Classic Burger', category: 'Food', price: 12.99, stock: 80, cost: 4.35, modifiers: 'No onion, Extra cheese, Well done', prepMinutes: 12 },
    { id: 2, name: 'Chicken Alfredo', category: 'Food', price: 16.99, stock: 65, cost: 5.90, modifiers: 'Add broccoli, Extra sauce, Gluten-free pasta', prepMinutes: 18 },
    { id: 3, name: 'Caesar Salad', category: 'Food', price: 10.50, stock: 50, cost: 3.10, modifiers: 'Chicken, No croutons, Dressing side', prepMinutes: 8 },
    { id: 4, name: 'Margherita Pizza', category: 'Food', price: 14.25, stock: 45, cost: 4.80, modifiers: 'Extra basil, Thin crust, Add pepperoni', prepMinutes: 15 },
    { id: 5, name: 'Coffee', category: 'Drinks', price: 3.25, stock: 180, cost: 0.55, modifiers: 'Decaf, Oat milk, Extra shot', prepMinutes: 4 },
  ],
  tables: ['T1','T2','T3','T4','T5','BAR'].map(id => ({ id, status: 'Available', guests: 0, server: '', orderId: null })),
  employees: [
    { id: 1, name: 'Mia', pin: '1111', role: 'Server', clockedIn: true, sales: 0, tips: 0 },
    { id: 2, name: 'Alex', pin: '2222', role: 'Manager', clockedIn: true, sales: 0, tips: 0 },
    { id: 3, name: 'Sam', pin: '3333', role: 'Server', clockedIn: false, sales: 0, tips: 0 },
  ],
  orders: [], payments: [], refunds: [], kitchenTickets: [], customers: [], cashLog: [], manualTransactions: [], completedKitchenTickets: [],
  settings: {
    restaurantName: 'WOW Brand Restaurant POS',
    tagline: 'Zero Fees. Full Control.',
    taxRate: 0.06625,
    cardProgramFee: 0.04,
    receiptFooter: 'Customer may write tip and total. Staff can adjust final tip later.', redAlertGraceMinutes: 5
  }
}

const money = n => Number(n || 0).toLocaleString('en-US', { style:'currency', currency:'USD' })
const id = p => `${p}-${Date.now().toString().slice(-6)}-${Math.floor(Math.random()*999)}`
const mods = item => String(item.modifiers || '').split(',').map(x => x.trim()).filter(Boolean)
function totals(items, discount, paymentMode, settings, tip=0) {
  const subtotal = items.reduce((s,i)=>s+Number(i.price)*Number(i.qty),0)
  const discountAmount = subtotal * (Number(discount||0)/100)
  const cashPrice = subtotal - discountAmount
  const programFee = paymentMode === 'Card' ? cashPrice * Number(settings.cardProgramFee||0) : 0
  const tax = (cashPrice + programFee) * Number(settings.taxRate||0)
  const preTipTotal = cashPrice + programFee + tax
  return { subtotal, discountAmount, cashPrice, programFee, tax, preTipTotal, tip:Number(tip||0), total: preTipTotal + Number(tip||0) }
}

export default function Home() {
  const [state, setState] = useState(defaultState)
  const [loaded, setLoaded] = useState(false)
  const [view, setView] = useState('Register')
  const [cart, setCart] = useState([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [activeTable, setActiveTable] = useState('T1')
  const [serviceMode, setServiceMode] = useState('Dine In')
  const [paymentMode, setPaymentMode] = useState('Card')
  const [discount, setDiscount] = useState(0)
  const [guests, setGuests] = useState(2)
  const [employeeId, setEmployeeId] = useState(1)
  const [toast, setToast] = useState('')
  const [receipt, setReceipt] = useState(null)
  const [showPaymentScreen, setShowPaymentScreen] = useState(false)

  useEffect(()=>{try{const saved=localStorage.getItem(STORAGE_KEY); if(saved) setState(JSON.parse(saved))}catch{} setLoaded(true)},[])
  useEffect(()=>{if(loaded)localStorage.setItem(STORAGE_KEY,JSON.stringify(state))},[state,loaded])

  const { menu, tables, employees, orders, payments, refunds, kitchenTickets, completedKitchenTickets = [], customers = [], cashLog = [], manualTransactions = [], settings } = state
  const employee = employees.find(e=>e.id===Number(employeeId)) || employees[0]
  const filtered = useMemo(()=>menu.filter(i=>(category==='All'||i.category===category)&&i.name.toLowerCase().includes(query.toLowerCase())),[menu,category,query])
  const currentTotals = totals(cart,discount,paymentMode,settings,0)
  const sales = payments.reduce((s,p)=>s+p.total,0) - refunds.reduce((s,r)=>s+r.amount,0)
  const tipsTotal = payments.reduce((s,p)=>s+Number(p.tip||0),0)
  const pendingTips = payments.filter(p=>p.tipStatus==='Pending').length

  const patch = obj => setState(prev=>({...prev,...obj}))
  const notify = m => { setToast(m); setTimeout(()=>setToast(''),2400) }

  function addItem(item){
    if(Number(item.stock)<=0) return notify(`${item.name} is out of stock`)
    setCart(prev=>{
      const existing=prev.find(x=>x.id===item.id)
      if(existing) return prev.map(x=>x.id===item.id?{...x,qty:x.qty+1}:x)
      return [...prev,{...item,qty:1,selectedModifier:mods(item)[0]||'',lineId:id('L')}]
    })
  }
  function updateQty(lineId, amt){ setCart(prev=>prev.map(x=>x.lineId===lineId?{...x,qty:Math.max(0,x.qty+amt)}:x).filter(x=>x.qty>0)) }
  function sendKitchen(){
    if(!cart.length)return notify('Add items first')
    patch({kitchenTickets:[{id:id('K'),table:activeTable,server:employee.name,status:'New',items:cart,createdAt:new Date().toISOString(),targetMinutes: Math.max(...cart.map(i=>Number(i.prepMinutes||10)),10)},...kitchenTickets]})
    notify('Sent to kitchen')
  }
  function saveOrder(){
    if(!cart.length)return notify('Add items first')
    const orderId=id('ORD')
    patch({orders:[{id:orderId,items:cart,table:activeTable,serviceMode,guests,server:employee.name,status:'Open',discount,paymentMode,total:currentTotals.total,createdAt:new Date().toISOString()},...orders],
      tables:tables.map(t=>t.id===activeTable?{...t,status:'Open',guests,server:employee.name,orderId}:t)})
    notify('Order saved')
  }
  function authorizePayment(){
    if(!cart.length)return notify('Add items first')
    const p={id:id('PAY'),items:cart,table:activeTable,server:employee.name,employeeId:employee.id,paymentMode,discount,tip:0,tipStatus:'Pending',createdAt:new Date().toISOString(),...currentTotals}
    patch({
      payments:[p,...payments],
      employees:employees.map(e=>e.id===employee.id?{...e,sales:Number(e.sales||0)+p.preTipTotal}:e),
      menu:menu.map(m=>{const sold=cart.filter(i=>i.id===m.id).reduce((s,i)=>s+i.qty,0); return sold?{...m,stock:Math.max(0,Number(m.stock)-sold)}:m}),
      tables:tables.map(t=>t.id===activeTable?{...t,status:'Available',guests:0,server:'',orderId:null}:t)
    })
    setReceipt(p); setCart([]); setDiscount(0); setShowPaymentScreen(false); notify('Payment authorized. Print receipt for customer tip.')
  }
  function adjustTip(paymentId, tipAmount){
    const payment=payments.find(p=>p.id===paymentId); if(!payment)return
    const oldTip=Number(payment.tip||0), newTip=Number(tipAmount||0), diff=newTip-oldTip
    patch({
      payments:payments.map(p=>p.id===paymentId?{...p,tip:newTip,total:p.preTipTotal+newTip,tipStatus:'Adjusted',adjustedAt:new Date().toISOString()}:p),
      employees:employees.map(e=>e.id===payment.employeeId?{...e,sales:Number(e.sales||0)+diff,tips:Number(e.tips||0)+diff}:e)
    })
    notify(`Tip adjusted to ${money(newTip)}`)
  }
  function reset(){localStorage.removeItem(STORAGE_KEY); setState(defaultState); setCart([]); notify('Demo reset')}

  const nav=[['Register',Utensils],['Tables',Table2],['Orders',FileText],['Kitchen',ChefHat],['Customers',UserPlus],['Transactions',ClipboardList],['Cash Log',BadgeDollarSign],['Manual Sale',Calculator],['Inventory',Package],['Employees',Users],['Reports',BarChart3],['Hardware',Smartphone],['Settings',Settings]]

  return <div className="min-h-screen bg-slate-100">
    {toast && <div className="fixed right-4 top-4 z-50 rounded-2xl bg-slate-950 px-4 py-3 text-sm text-white shadow-xl">{toast}</div>}
    <header className="no-print bg-gradient-to-r from-slate-950 via-slate-900 to-black px-6 py-5 text-white">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div><div className="text-2xl font-bold">{settings.restaurantName}</div><div className="font-semibold text-emerald-300">{settings.tagline}</div><div className="text-sm text-slate-300">Clover-style restaurant workflows: register, orders, tables, customers, cash log, inventory, employees, reports, and kitchen display.</div></div>
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4"><Metric label="Net Sales" value={money(sales)} /><Metric label="Tips" value={money(tipsTotal)} /><Metric label="Pending Tips" value={pendingTips} /><Metric label="Employee" value={employee?.name} /></div>
      </div>
    </header>

    <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr]">
      <aside className="no-print border-r bg-white p-4 lg:min-h-[calc(100vh-112px)]">
        <div className="mb-2 text-xs font-bold uppercase text-slate-500">Signed in as</div>
        <select className="mb-4 w-full rounded-2xl border px-3 py-2" value={employeeId} onChange={e=>setEmployeeId(e.target.value)}>{employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">{nav.map(([name,Icon])=><button key={name} onClick={()=>setView(name)} className={`flex items-center rounded-2xl px-3 py-2 text-left text-sm font-semibold ${view===name?'bg-slate-950 text-white':'hover:bg-slate-100'}`}><Icon className="mr-2 h-4 w-4"/>{name}</button>)}</div>
        <div className="mt-4 rounded-2xl border p-4 text-sm"><b>Tip workflow</b><p className="mt-2 text-slate-500">Authorize payment, print receipt, customer writes tip, then adjust tip under Orders.</p><button onClick={reset} className="mt-3 w-full rounded-2xl border px-3 py-2 font-bold"><RotateCcw className="mr-2 inline h-4 w-4"/>Reset</button></div>
      </aside>

      <main className="p-4 lg:p-6">
        {view==='Register' && <Register {...{filtered,cart,setCart,query,setQuery,category,setCategory,serviceMode,setServiceMode,activeTable,setActiveTable,tables,guests,setGuests,paymentMode,setPaymentMode,discount,setDiscount,currentTotals,addItem,updateQty,sendKitchen,saveOrder,authorizePayment}} />}
        {view==='Orders' && <Orders payments={payments} orders={orders} adjustTip={adjustTip} refunds={refunds} patch={patch} setCart={setCart} setView={setView} />}
        {view==='Customers' && <CustomersPanel customers={customers} setCustomers={customers=>patch({customers})}/>}
        {view==='Transactions' && <TransactionsPanel payments={payments} refunds={refunds} patch={patch}/>}
        {view==='Cash Log' && <CashLogPanel cashLog={cashLog} setCashLog={cashLog=>patch({cashLog})}/>}
        {view==='Manual Sale' && <ManualSalePanel manualTransactions={manualTransactions} setManualTransactions={manualTransactions=>patch({manualTransactions})} payments={payments} patch={patch} settings={settings}/>}
        {view==='Inventory' && <Inventory menu={menu} setMenu={menu=>patch({menu})}/>}
        {view==='Employees' && <Employees employees={employees} setEmployees={employees=>patch({employees})}/>}
        {view==='Tables' && <Tables tables={tables} setTables={tables=>patch({tables})}/>}
        {view==='Kitchen' && <Kitchen tickets={kitchenTickets} completedTickets={completedKitchenTickets} settings={settings} setTickets={kitchenTickets=>patch({kitchenTickets})} setCompletedTickets={completedKitchenTickets=>patch({completedKitchenTickets})}/>}
        {view==='Reports' && <Reports payments={payments} refunds={refunds} employees={employees}/>}
        {view==='Hardware' && <Panel title="Hardware"><FeatureGrid items={['Sunmi P3H','Sunmi T3 Pro Max','Kitchen printer','Receipt printer','Cash drawer','Customer display']}/></Panel>}
        {view==='Settings' && <SettingsPanel settings={settings} menu={menu} setMenu={menu=>patch({menu})} setSettings={settings=>patch({settings})}/>}
      </main>
    </div>
    {showPaymentScreen && <PaymentScreen cart={cart} totals={currentTotals} paymentMode={paymentMode} setPaymentMode={setPaymentMode} close={()=>setShowPaymentScreen(false)} completePayment={()=>{ if (typeof authorizePayment === 'function') authorizePayment(); else if (typeof payOrder === 'function') payOrder(); }} />}
    {receipt && <ReceiptModal payment={receipt} settings={settings} close={()=>setReceipt(null)}/>}
  </div>
}

function Register(p){
  const {filtered,cart,setCart,query,setQuery,category,setCategory,serviceMode,setServiceMode,activeTable,setActiveTable,tables,guests,setGuests,paymentMode,setPaymentMode,discount,setDiscount,currentTotals,addItem,updateQty,sendKitchen,saveOrder,authorizePayment}=p
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_440px]">
    <section><div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input className="w-full rounded-2xl border bg-white py-2 pl-10 pr-3" placeholder="Search menu items" value={query} onChange={e=>setQuery(e.target.value)}/></div><select className="rounded-2xl border bg-white px-4" value={category} onChange={e=>setCategory(e.target.value)}>{['All','Food','Drinks','Dessert','Kids','Custom'].map(c=><option key={c}>{c}</option>)}</select><select className="rounded-2xl border bg-white px-4" value={serviceMode} onChange={e=>setServiceMode(e.target.value)}>{['Dine In','Takeout','Delivery','Bar Tab'].map(c=><option key={c}>{c}</option>)}</select></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{filtered.map(item=><button key={item.id} onClick={()=>addItem(item)} className="rounded-3xl border bg-white p-4 text-left shadow-sm hover:shadow-md"><div className="mb-4 flex items-center justify-between"><div className="rounded-2xl bg-slate-100 p-3"><Utensils className="h-7 w-7 text-slate-500"/></div><span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">{item.stock} left</span></div><b>{item.name}</b><div className="text-sm text-slate-500">{item.category}</div><div className="mt-2 text-lg font-black">{money(item.price)}</div></button>)}</div></section>
    <aside className="rounded-3xl border bg-white p-4 shadow-sm"><div className="flex items-center justify-between border-b pb-3"><div><div className="text-xl font-black">Current Check</div><div className="text-sm text-slate-500">{serviceMode} · Table {activeTable} · {guests} guests</div></div><div className="flex gap-2"><select className="rounded-xl border px-2 py-1" value={activeTable} onChange={e=>setActiveTable(e.target.value)}>{tables.map(t=><option key={t.id}>{t.id}</option>)}</select><input className="w-16 rounded-xl border px-2 py-1" type="number" min="1" value={guests} onChange={e=>setGuests(Number(e.target.value))}/></div></div>
    <div className="my-4 max-h-[330px] space-y-3 overflow-auto">{cart.length===0&&<Empty text="Tap menu items to start an order."/>}{cart.map(item=><div key={item.lineId} className="rounded-2xl border p-3"><div className="flex justify-between"><b>{item.name}</b><button onClick={()=>updateQty(item.lineId,-item.qty)}><Trash2 className="h-4 w-4 text-slate-400"/></button></div><div className="text-xs text-slate-500">{item.selectedModifier}</div><div className="mt-2 flex items-center justify-between"><div className="flex items-center gap-2"><button className="rounded-xl border px-2 py-1" onClick={()=>updateQty(item.lineId,-1)}><Minus className="h-3 w-3"/></button><b>{item.qty}</b><button className="rounded-xl border px-2 py-1" onClick={()=>updateQty(item.lineId,1)}><Plus className="h-3 w-3"/></button></div><b>{money(item.price*item.qty)}</b></div></div>)}</div>
    <div className="grid grid-cols-3 gap-2 border-y py-3">{[0,5,10].map(d=><button key={d} onClick={()=>setDiscount(d)} className={`rounded-2xl px-3 py-2 text-sm font-bold ${discount===d?'bg-slate-950 text-white':'border'}`}>{d}% Off</button>)}</div>
    <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={()=>setPaymentMode('Cash')} className={`rounded-2xl px-3 py-2 font-bold ${paymentMode==='Cash'?'bg-slate-950 text-white':'border'}`}><Banknote className="mr-2 inline h-4 w-4"/>Cash</button><button onClick={()=>setPaymentMode('Card')} className={`rounded-2xl px-3 py-2 font-bold ${paymentMode==='Card'?'bg-slate-950 text-white':'border'}`}><CreditCard className="mr-2 inline h-4 w-4"/>Card</button></div>
    <div className="mt-3 rounded-2xl border bg-amber-50 p-3 text-sm"><div className="font-black"><HandCoins className="mr-2 inline h-4 w-4"/>Tip will be added later</div><p className="text-slate-600">Print the receipt after payment. Customer writes tip and total. Adjust final tip in Orders.</p></div>
    <Totals t={currentTotals}/><div className="mt-4 grid grid-cols-2 gap-2"><button className="rounded-2xl border px-3 py-2 font-bold" onClick={saveOrder}><Save className="mr-2 inline h-4 w-4"/>Save</button><button className="rounded-2xl border px-3 py-2 font-bold" onClick={sendKitchen}><Send className="mr-2 inline h-4 w-4"/>Kitchen</button><button className="rounded-2xl border px-3 py-2 font-bold" onClick={()=>window.print()}><Printer className="mr-2 inline h-4 w-4"/>Print</button><button onClick={()=>setCart([])} className="rounded-2xl border px-3 py-2 font-bold">Clear</button><button onClick={()=>setShowPaymentScreen(true)} className="col-span-2 rounded-2xl bg-emerald-600 px-3 py-3 font-bold text-white"><WalletCards className="mr-2 inline h-4 w-4"/>Pay {money(currentTotals.preTipTotal)}</button></div></aside>
  </div>
}

function Orders({payments,orders,adjustTip,refunds,patch,setCart,setView}){
  const [tips,setTips]=useState({})
  return <Panel title="Orders, Payments & Tip Adjustment"><div className="grid gap-4 xl:grid-cols-2"><Card><h2 className="mb-3 text-xl font-black">Payments Needing Tip Adjustment</h2>{payments.length===0&&<Empty text="No payments yet."/>}{payments.map(p=><div key={p.id} className={`mb-3 rounded-2xl border p-3 ${p.tipStatus==='Pending'?'bg-amber-50':'bg-white'}`}><div className="flex justify-between"><b>{p.id}</b><span className={p.tipStatus==='Pending'?'text-amber-700':'text-emerald-700'}>{p.tipStatus}</span></div><div className="text-sm text-slate-500">Table {p.table} · {p.server} · Base {money(p.preTipTotal)}</div><div className="mt-2 grid grid-cols-[1fr_auto] gap-2"><input className="rounded-xl border px-3 py-2" type="number" step="0.01" min="0" placeholder="Enter written tip" value={tips[p.id] ?? p.tip ?? ''} onChange={e=>setTips({...tips,[p.id]:e.target.value})}/><button className="rounded-xl bg-slate-950 px-3 py-2 text-white" onClick={()=>adjustTip(p.id,tips[p.id] ?? p.tip)}>Adjust Tip</button></div><div className="mt-2 text-sm"><b>Tip:</b> {money(p.tip)} · <b>Final Total:</b> {money(p.total)}</div></div>)}</Card><Card><h2 className="mb-3 text-xl font-black">Saved Orders</h2>{orders.length===0&&<Empty text="No saved orders."/>}{orders.map(o=><div key={o.id} className="mb-2 rounded-2xl border p-3"><b>{o.id}</b><div className="text-sm text-slate-500">Table {o.table} · {money(o.total)}</div><button className="mt-2 rounded-xl border px-3 py-1" onClick={()=>{setCart(o.items);setView('Register')}}>Load</button></div>)}</Card></div></Panel>
}



function PaymentScreen({cart, totals, paymentMode, setPaymentMode, close, completePayment}){
  const [tab,setTab]=useState('PAY FULL AMOUNT')
  const [splitWays,setSplitWays]=useState(2)
  const amount = Number(totals.preTipTotal || totals.total || 0)
  const splitAmount = amount / Number(splitWays || 1)
  const cashButtons = [
    amount,
    Math.ceil(amount),
    Math.ceil(amount / 5) * 5,
    Math.ceil(amount / 10) * 10
  ]

  return (
    <div className="fixed inset-0 z-50 bg-white text-slate-950">
      <div className="flex h-full flex-col">
        <div className="flex h-14 items-center justify-between border-b bg-white px-4">
          <button onClick={close} className="text-lg">← Pay Full Amount ({money(amount)})</button>
          <div className="text-sm text-slate-500">↻ ⋮</div>
        </div>

        <div className="grid flex-1 grid-cols-[270px_1fr_260px] overflow-hidden">
          <aside className="border-r bg-white p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-black">Pay For This Order</h2>
              <span>⋮</span>
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex justify-between"><span>Order Subtotal</span><b>{money(totals.subtotal)}</b></div>
              <div className="flex justify-between"><span>Tax</span><b>{money(totals.tax)}</b></div>
              <div className="flex justify-between"><span>Gratuity (20.0%)</span><b>$0.00</b></div>
              <div className="flex justify-between"><span>Total</span><b>{money(amount)}</b></div>
              <div className="flex justify-between text-base font-black"><span>Amount Remaining</span><b>{money(amount)}</b></div>
            </div>

            <div className="mt-4 rounded bg-yellow-100 px-2 py-2 text-sm">
              <div className="flex justify-between">
                <span>Payment 1</span>
                <b>-{money(amount)}</b>
              </div>
            </div>
          </aside>

          <main className="overflow-auto bg-white">
            <div className="flex h-12 items-center justify-center gap-8 border-b text-sm font-bold">
              {['PAY FULL AMOUNT','SPLIT CUSTOM AMOUNT','SPLIT BY ITEMS'].map(t=>
                <button key={t} onClick={()=>setTab(t)} className={`h-full border-b-2 px-2 ${tab===t?'border-sky-400 text-sky-700':'border-transparent text-slate-500'}`}>{t}</button>
              )}
            </div>

            {tab==='PAY FULL AMOUNT' && (
              <div className="p-6">
                <div className="mb-3 flex items-center gap-2 font-black">
                  <span className="rounded bg-green-200 px-2 py-1 text-xs">Cash</span>
                </div>

                <div className="grid max-w-2xl grid-cols-4 gap-2">
                  {cashButtons.map((v,i)=>
                    <button key={i} onClick={()=>setPaymentMode('Cash')} className="rounded border bg-white px-6 py-5 text-xl font-bold hover:bg-slate-50">
                      {money(v)}
                    </button>
                  )}
                  <button className="rounded border bg-white px-6 py-5 text-lg font-bold">Custom</button>
                  <button onClick={()=>{setPaymentMode('Cash'); completePayment()}} className="col-span-3 rounded border bg-slate-100 px-6 py-5 text-lg font-bold text-slate-500 hover:bg-emerald-100 hover:text-emerald-700">
                    Pay Cash
                  </button>
                </div>

                <div className="mt-8 font-black">Other</div>
                <div className="mt-3 grid max-w-2xl grid-cols-4 gap-2">
                  {['Mail/Phone Order','External PIN Debit','Cash Discount','Upnexa'].map(x=>
                    <button key={x} className="rounded border bg-white px-4 py-4 text-base font-bold hover:bg-slate-50">{x}</button>
                  )}
                </div>
              </div>
            )}

            {tab==='SPLIT CUSTOM AMOUNT' && (
              <div className="flex flex-col items-center p-8">
                <div className="text-lg font-black">{splitWays} Way Split Amount</div>
                <div className="mb-6 text-5xl">{money(splitAmount)}</div>
                <div className="grid w-full max-w-xl grid-cols-3 gap-2">
                  <button onClick={()=>setSplitWays(1)} className="rounded border px-6 py-5 font-bold">Full Amount</button>
                  {[2,3,4,5,6].map(n=>
                    <button key={n} onClick={()=>setSplitWays(n)} className={`rounded border px-6 py-5 font-bold ${splitWays===n?'bg-slate-600 text-white':'bg-white'}`}>{n} Ways</button>
                  )}
                  <button className="col-span-3 rounded border px-6 py-5 font-bold">Custom</button>
                </div>
                <button onClick={completePayment} className="mt-auto w-full max-w-xl rounded bg-emerald-500 py-4 text-xl font-bold text-white">Pay</button>
              </div>
            )}

            {tab==='SPLIT BY ITEMS' && (
              <div className="p-6">
                <h2 className="mb-4 text-xl font-black">Split By Items</h2>
                <div className="grid max-w-3xl gap-2">
                  {cart.map(item=>
                    <div key={item.lineId} className="flex items-center justify-between rounded border bg-slate-50 p-4">
                      <div><b>{item.qty}x {item.name}</b><div className="text-sm text-slate-500">{item.selectedModifier}</div></div>
                      <div className="font-black">{money(item.qty*item.price)}</div>
                    </div>
                  )}
                </div>
                <button onClick={completePayment} className="mt-6 w-full max-w-3xl rounded bg-emerald-500 py-4 text-xl font-bold text-white">Pay Selected Items</button>
              </div>
            )}
          </main>

          <aside className="border-l bg-white p-5">
            <div className="mb-5 flex items-center gap-2 font-black">
              <span className="rounded bg-cyan-100 px-2 py-1 text-xs">Credit/Debit</span>
            </div>
            <div className="flex h-[420px] flex-col items-center justify-center rounded border bg-slate-50 text-center">
              <div className="mb-8 text-xl text-slate-500">INSERT</div>
              <div className="h-36 w-24 rounded bg-gradient-to-b from-cyan-100 to-emerald-100 shadow-inner"></div>
              <div className="mt-8 text-xl text-slate-500">SWIPE</div>
              <button onClick={()=>{setPaymentMode('Card'); completePayment()}} className="mt-8 text-sm font-bold text-sky-600">MANUAL CARD ENTRY</button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}


function CustomersPanel({customers,setCustomers}){
  const blank={name:'',phone:'',email:'',notes:''}
  const[form,setForm]=useState(blank)
  const[search,setSearch]=useState('')
  function add(e){e.preventDefault(); if(!form.name)return; setCustomers([{...form,id:Date.now(),visits:0,totalSpend:0,createdAt:new Date().toISOString()},...customers]); setForm(blank)}
  const filtered=customers.filter(c=>`${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(search.toLowerCase()))
  return <Panel title="Customers">
    <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
      <Card><h2 className="mb-3 text-xl font-black">Add Customer</h2><form onSubmit={add} className="grid gap-3"><Input label="Name" value={form.name} onChange={v=>setForm({...form,name:v})}/><Input label="Phone" value={form.phone} onChange={v=>setForm({...form,phone:v})}/><Input label="Email" value={form.email} onChange={v=>setForm({...form,email:v})}/><Input label="Notes / Preferences" value={form.notes} onChange={v=>setForm({...form,notes:v})}/><button className="rounded-2xl bg-slate-950 px-4 py-2 font-bold text-white">Add Customer</button></form></Card>
      <Card><h2 className="mb-3 text-xl font-black">Customer List</h2><input className="mb-3 w-full rounded-2xl border px-3 py-2" placeholder="Search customers" value={search} onChange={e=>setSearch(e.target.value)}/>{filtered.length===0&&<Empty text="No customers yet."/>}{filtered.map(c=><div key={c.id} className="mb-2 rounded-2xl border p-3"><div className="flex justify-between"><b>{c.name}</b><span>{c.visits||0} visits</span></div><div className="text-sm text-slate-500">{c.phone} · {c.email}</div><div className="text-sm text-slate-500">{c.notes}</div></div>)}</Card>
    </div>
  </Panel>
}

function TransactionsPanel({payments,refunds,patch}){
  function refundPayment(p){patch({refunds:[{id:id('REF'),paymentId:p.id,amount:p.total,createdAt:new Date().toISOString()},...refunds]})}
  return <Panel title="Transactions & Refunds">
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><h2 className="mb-3 text-xl font-black">Transactions</h2>{payments.length===0&&<Empty text="No transactions yet."/>}{payments.map(p=><div key={p.id} className="mb-2 rounded-2xl border p-3"><div className="flex justify-between"><b>{p.id}</b><span>{money(p.total)}</span></div><div className="text-sm text-slate-500">{p.paymentMode} · Table {p.table} · {p.server}</div><button className="mt-2 rounded-xl border px-3 py-1 text-red-600" onClick={()=>refundPayment(p)}>Refund</button></div>)}</Card>
      <Card><h2 className="mb-3 text-xl font-black">Refund Log</h2>{refunds.length===0&&<Empty text="No refunds yet."/>}{refunds.map(r=><div key={r.id} className="mb-2 rounded-2xl border bg-red-50 p-3"><div className="flex justify-between"><b>{r.id}</b><span>{money(r.amount)}</span></div><div className="text-sm text-slate-500">Payment: {r.paymentId}</div></div>)}</Card>
    </div>
  </Panel>
}

function CashLogPanel({cashLog,setCashLog}){
  const[form,setForm]=useState({type:'Cash In',amount:'',reason:'',employee:'Manager'})
  function add(e){e.preventDefault(); if(!form.amount)return; setCashLog([{...form,id:id('CASH'),amount:Number(form.amount),createdAt:new Date().toISOString()},...cashLog]); setForm({...form,amount:'',reason:''})}
  const total=cashLog.reduce((s,x)=>s+(x.type==='Cash In'?Number(x.amount):-Number(x.amount)),0)
  return <Panel title="Cash Log">
    <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
      <Card><h2 className="mb-3 text-xl font-black">Cash Movement</h2><form onSubmit={add} className="grid gap-3"><Select label="Type" value={form.type} onChange={v=>setForm({...form,type:v})} options={['Cash In','Cash Out','Cash Drop','Paid Out','Tip Payout']}/><Input label="Amount" type="number" value={form.amount} onChange={v=>setForm({...form,amount:v})}/><Input label="Reason" value={form.reason} onChange={v=>setForm({...form,reason:v})}/><button className="rounded-2xl bg-slate-950 px-4 py-2 font-bold text-white">Record Cash</button></form></Card>
      <Card><div className="mb-3 flex justify-between"><h2 className="text-xl font-black">Cash Log</h2><b>Net: {money(total)}</b></div>{cashLog.length===0&&<Empty text="No cash movements yet."/>}{cashLog.map(x=><div key={x.id} className="mb-2 rounded-2xl border p-3"><div className="flex justify-between"><b>{x.type}</b><span>{money(x.amount)}</span></div><div className="text-sm text-slate-500">{x.reason}</div><div className="text-xs text-slate-400">{new Date(x.createdAt).toLocaleString()}</div></div>)}</Card>
    </div>
  </Panel>
}

function ManualSalePanel({manualTransactions,setManualTransactions,payments,patch,settings}){
  const[form,setForm]=useState({description:'Manual Sale',amount:'',paymentMode:'Cash'})
  function submit(e){e.preventDefault(); if(!form.amount)return; const amount=Number(form.amount); const tax=amount*Number(settings.taxRate||0); const p={id:id('MAN'),manual:true,items:[{lineId:id('L'),name:form.description,qty:1,price:amount}],table:'Manual',server:'Manual',paymentMode:form.paymentMode,subtotal:amount,discountAmount:0,programFee:0,tax,preTipTotal:amount+tax,tip:0,total:amount+tax,createdAt:new Date().toISOString()}; patch({payments:[p,...payments], manualTransactions:[p,...manualTransactions]}); setForm({description:'Manual Sale',amount:'',paymentMode:'Cash'})}
  return <Panel title="Manual Transactions">
    <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
      <Card><h2 className="mb-3 text-xl font-black">Record Manual Sale</h2><form onSubmit={submit} className="grid gap-3"><Input label="Description" value={form.description} onChange={v=>setForm({...form,description:v})}/><Input label="Amount" type="number" value={form.amount} onChange={v=>setForm({...form,amount:v})}/><Select label="Payment Type" value={form.paymentMode} onChange={v=>setForm({...form,paymentMode:v})} options={['Cash','Card','Check','Other']}/><button className="rounded-2xl bg-emerald-600 px-4 py-2 font-bold text-white">Save Manual Transaction</button></form></Card>
      <Card><h2 className="mb-3 text-xl font-black">Manual Transaction History</h2>{manualTransactions.length===0&&<Empty text="No manual transactions yet."/>}{manualTransactions.map(t=><div key={t.id} className="mb-2 rounded-2xl border p-3"><div className="flex justify-between"><b>{t.items?.[0]?.name || 'Manual Sale'}</b><span>{money(t.total)}</span></div><div className="text-sm text-slate-500">{t.paymentMode}</div></div>)}</Card>
    </div>
  </Panel>
}


function Inventory({menu,setMenu}){const blank={name:'',category:'Food',price:'',stock:'',cost:'',modifiers:''};const[form,setForm]=useState(blank);const[edit,setEdit]=useState(null);function submit(e){e.preventDefault();if(!form.name)return;const item={...form,id:edit||Date.now(),price:Number(form.price),stock:Number(form.stock),cost:Number(form.cost)};setMenu(edit?menu.map(m=>m.id===edit?item:m):[item,...menu]);setForm(blank);setEdit(null)}return <Panel title="Inventory & Menu Builder"><Card><form onSubmit={submit} className="grid gap-3 md:grid-cols-6"><Input label="Name" value={form.name} onChange={v=>setForm({...form,name:v})}/><Select label="Category" value={form.category} onChange={v=>setForm({...form,category:v})} options={['Food','Drinks','Dessert','Kids','Custom']}/><Input label="Price" type="number" value={form.price} onChange={v=>setForm({...form,price:v})}/><Input label="Stock" type="number" value={form.stock} onChange={v=>setForm({...form,stock:v})}/><Input label="Cost" type="number" value={form.cost} onChange={v=>setForm({...form,cost:v})}/><button className="rounded-2xl bg-slate-950 px-4 py-2 font-bold text-white self-end">{edit?'Save':'Add'}</button><Input className="md:col-span-6" label="Modifiers" value={form.modifiers} onChange={v=>setForm({...form,modifiers:v})}/></form></Card><div className="mt-4 grid gap-3 md:grid-cols-3">{menu.map(m=><Card key={m.id}><b>{m.name}</b><div className="text-sm text-slate-500">{m.category} · {money(m.price)} · Stock {m.stock}</div><div className="mt-3 flex gap-2"><button className="rounded-xl border px-3 py-1" onClick={()=>{setForm(m);setEdit(m.id)}}><Edit3 className="mr-1 inline h-3 w-3"/>Edit</button><button className="rounded-xl border px-3 py-1 text-red-600" onClick={()=>setMenu(menu.filter(x=>x.id!==m.id))}>Delete</button></div></Card>)}</div></Panel>}
function Employees({employees,setEmployees}){const blank={name:'',role:'Server',pin:'',clockedIn:false,sales:0,tips:0};const[form,setForm]=useState(blank);function add(e){e.preventDefault();if(!form.name)return;setEmployees([{...form,id:Date.now()},...employees]);setForm(blank)}return <Panel title="Employees"><Card><form onSubmit={add} className="grid gap-3 md:grid-cols-4"><Input label="Name" value={form.name} onChange={v=>setForm({...form,name:v})}/><Select label="Role" value={form.role} onChange={v=>setForm({...form,role:v})} options={['Server','Manager','Cashier','Kitchen','Admin']}/><Input label="PIN" value={form.pin} onChange={v=>setForm({...form,pin:v})}/><button className="rounded-2xl bg-slate-950 px-4 py-2 font-bold text-white self-end">Add</button></form></Card><div className="mt-4 grid gap-3 md:grid-cols-3">{employees.map(e=><Card key={e.id}><b>{e.name}</b><div className="text-sm text-slate-500">{e.role} · Tips {money(e.tips)}</div><button className="mt-3 rounded-xl border px-3 py-1 text-red-600" onClick={()=>setEmployees(employees.filter(x=>x.id!==e.id))}>Delete</button></Card>)}</div></Panel>}
function Tables({tables,setTables}){const[name,setName]=useState('');return <Panel title="Tables"><Card><form onSubmit={e=>{e.preventDefault();if(name){setTables([...tables,{id:name.toUpperCase(),status:'Available',guests:0,server:'',orderId:null}]);setName('')}}} className="flex gap-2"><input className="flex-1 rounded-2xl border px-3 py-2" value={name} onChange={e=>setName(e.target.value)} placeholder="Add table"/><button className="rounded-2xl bg-slate-950 px-4 py-2 text-white">Add</button></form></Card><div className="mt-4 grid gap-3 md:grid-cols-6">{tables.map(t=><Card key={t.id}><b>{t.id}</b><div className="text-sm text-slate-500">{t.status}</div></Card>)}</div></Panel>}
function Kitchen({tickets, completedTickets = [], settings = {}, setTickets, setCompletedTickets}){
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const elapsedSeconds = (ticket) => {
    const started = ticket.createdAt ? new Date(ticket.createdAt).getTime() : now
    return Math.max(0, Math.floor((now - started) / 1000))
  }

  const elapsedMinutesExact = (ticket) => elapsedSeconds(ticket) / 60

  const formatElapsed = (ticket) => {
    const sec = elapsedSeconds(ticket)
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }

  const targetMinutes = (ticket) => Number(ticket.targetMinutes || Math.max(...(ticket.items || []).map(i => Number(i.prepMinutes || 10)), 10))
  const redMinutes = (ticket) => targetMinutes(ticket) + Number(settings.redAlertGraceMinutes || 5)

  const alertStatus = (ticket) => {
    const elapsed = elapsedMinutesExact(ticket)
    if (elapsed >= redMinutes(ticket)) return 'Too Long'
    if (elapsed >= targetMinutes(ticket)) return 'Over Target'
    return ticket.status || 'New'
  }

  const statusClass = (ticket) => {
    const alert = alertStatus(ticket)
    if (alert === 'Too Long') return 'border-red-400 bg-red-100'
    if (alert === 'Over Target') return 'border-orange-400 bg-orange-100'
    if (ticket.status === 'Ready') return 'border-emerald-300 bg-emerald-100'
    if (ticket.status === 'In Progress') return 'border-yellow-300 bg-yellow-100'
    return 'border-white bg-white'
  }

  const badgeClass = (ticket) => {
    const alert = alertStatus(ticket)
    if (alert === 'Too Long') return 'bg-red-700 text-white'
    if (alert === 'Over Target') return 'bg-orange-500 text-white'
    if (ticket.status === 'Ready') return 'bg-emerald-700 text-white'
    if (ticket.status === 'In Progress') return 'bg-yellow-500 text-black'
    return 'bg-slate-200 text-slate-700'
  }

  const updateStatus = (ticketId, status) => {
    setTickets(tickets.map(x => x.id === ticketId ? { ...x, status } : x))
  }

  const completeOrder = (ticket) => {
    const completedTicket = {
      ...ticket,
      status: 'Completed',
      completedAt: new Date().toISOString(),
      finalElapsedMinutes: Math.floor(elapsedSeconds(ticket) / 60)
    }

    setCompletedTickets([completedTicket, ...completedTickets])
    setTickets(tickets.filter(x => x.id !== ticket.id))
  }

  return (
    <Panel title="Kitchen Display">
      <div className="mb-4 rounded-3xl border bg-white p-4">
        <div className="text-xl font-black">Active Kitchen Orders</div>
        <div className="text-sm text-slate-500">
          Timers start when orders are sent to the kitchen. Cards turn orange after the item target time, then red after the red alert grace time.
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {tickets.length===0&&<Empty text="No active kitchen tickets."/>}
        {tickets.map(k=>
          <div key={k.id} className={`rounded-3xl border p-4 shadow-sm ${statusClass(k)}`}>
            <div className="flex items-center justify-between">
              <b>{k.id}</b>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${badgeClass(k)}`}>{alertStatus(k)}</span>
            </div>

            <div className="mt-2 rounded-2xl bg-white/70 p-3 text-center">
              <div className="text-xs text-slate-500">Elapsed Time</div>
              <div className="text-3xl font-black">{formatElapsed(k)}</div>
            </div>

            <div className="mt-2 text-sm text-slate-600">Table {k.table} · {k.server}</div>

            {k.items.map(i=>
              <div key={i.lineId} className="mt-2 rounded-xl bg-white/70 p-2">
                <div className="font-bold">{i.qty}x {i.name}</div>
              </div>
            )}

            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                className="rounded-xl bg-yellow-400 px-3 py-2 text-sm font-bold text-black hover:bg-yellow-500"
                onClick={()=>updateStatus(k.id,'In Progress')}
              >
                In Progress
              </button>
              <button
                className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                onClick={()=>updateStatus(k.id,'Ready')}
              >
                Ready
              </button>
              <button
                className="rounded-xl bg-slate-950 px-3 py-2 text-sm font-bold text-white hover:bg-slate-800"
                onClick={()=>completeOrder(k)}
              >
                Completed
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black">Completed Kitchen Orders</h2>
            <p className="text-sm text-slate-500">Orders cleared from the kitchen display are stored here.</p>
          </div>
          <span className="rounded-full bg-slate-200 px-3 py-1 text-sm font-bold">{completedTickets.length} completed</span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {completedTickets.length===0&&<Empty text="No completed kitchen orders yet."/>}
          {completedTickets.map(k=>
            <div key={k.id} className="rounded-3xl border bg-slate-50 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <b>{k.id}</b>
                <span className="rounded-full bg-slate-700 px-3 py-1 text-xs font-bold text-white">Completed</span>
              </div>
              <div className="text-sm text-slate-500">Table {k.table} · {k.server}</div>
              <div className="text-xs text-slate-400">
                {k.completedAt ? new Date(k.completedAt).toLocaleString() : ''}
              </div>
              <div className="mt-2 text-sm font-bold">Completed in: {Number(k.finalElapsedMinutes || 0)} min</div>
              <div className="mt-3 space-y-1">
                {k.items.map(i=>
                  <div key={i.lineId} className="rounded-xl bg-white p-2 text-sm">
                    {i.qty}x {i.name}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Panel>
  )
}

function Reports({payments,refunds,employees}){const sales=payments.reduce((s,p)=>s+p.total,0);const tips=payments.reduce((s,p)=>s+Number(p.tip||0),0);return <Panel title="Reports"><div className="grid gap-3 md:grid-cols-4"><Report label="Gross Sales" value={money(sales)}/><Report label="Tips" value={money(tips)}/><Report label="Pending Tips" value={payments.filter(p=>p.tipStatus==='Pending').length}/><Report label="Payments" value={payments.length}/></div><div className="mt-4 grid gap-3 md:grid-cols-3">{employees.map(e=><Card key={e.id}><b>{e.name}</b><div>Sales: {money(e.sales)}</div><div>Tips: {money(e.tips)}</div></Card>)}</div></Panel>}
function SettingsPanel({settings, menu = [], setMenu, setSettings}){
  const[d,setD]=useState(settings)
  const[itemTimes,setItemTimes]=useState(menu.map(item => ({
    id: item.id,
    name: item.name,
    prepMinutes: Number(item.prepMinutes || 10)
  })))

  function saveGeneralSettings(){
    setSettings({
      ...settings,
      restaurantName: d.restaurantName,
      tagline: d.tagline,
      taxRate: Number(d.taxRate || 0),
      cardProgramFee: Number(d.cardProgramFee || 0),
      receiptFooter: d.receiptFooter,
      redAlertGraceMinutes: Number(d.redAlertGraceMinutes || 5)
    })
  }

  function saveKitchenTimes(){
    setMenu(menu.map(item => {
      const found = itemTimes.find(x => x.id === item.id)
      return found ? { ...item, prepMinutes: Number(found.prepMinutes || 10) } : item
    }))
  }

  function updateItemTime(id, prepMinutes){
    setItemTimes(itemTimes.map(item => item.id === id ? { ...item, prepMinutes } : item))
  }

  return (
    <Panel title="Settings">
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-xl font-black">General POS Settings</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Input label="Restaurant Name" value={d.restaurantName} onChange={v=>setD({...d,restaurantName:v})}/>
            <Input label="Tagline" value={d.tagline} onChange={v=>setD({...d,tagline:v})}/>
            <Input label="Tax Rate" type="number" value={d.taxRate} onChange={v=>setD({...d,taxRate:v})}/>
            <Input label="Card Fee" type="number" value={d.cardProgramFee} onChange={v=>setD({...d,cardProgramFee:v})}/>
            <label className="md:col-span-2 text-sm font-bold">
              Receipt Footer
              <textarea
                className="mt-1 w-full rounded-2xl border px-3 py-2 font-normal"
                value={d.receiptFooter}
                onChange={e=>setD({...d,receiptFooter:e.target.value})}
              />
            </label>
          </div>

          <button
            className="mt-4 rounded-2xl bg-slate-950 px-6 py-3 font-bold text-white"
            onClick={saveGeneralSettings}
          >
            <Save className="mr-2 inline h-4 w-4" />
            Save POS Settings
          </button>
        </Card>

        <Card>
          <h2 className="mb-3 text-xl font-black">Kitchen Time Settings</h2>
          <p className="mb-4 text-sm text-slate-500">
            Set each item’s orange alert time. Red alert happens after the extra grace time below.
          </p>

          <Input
            label="Red Alert Grace Minutes"
            type="number"
            value={d.redAlertGraceMinutes || 5}
            onChange={v=>setD({...d,redAlertGraceMinutes:v})}
          />

          <div className="mt-4 max-h-[420px] space-y-2 overflow-auto">
            {itemTimes.map(item =>
              <div key={item.id} className="grid grid-cols-[1fr_120px] items-center gap-3 rounded-2xl border bg-slate-50 p-3">
                <div>
                  <div className="font-bold">{item.name}</div>
                  <div className="text-xs text-slate-500">Orange alert after</div>
                </div>
                <div>
                  <input
                    className="w-full rounded-xl border bg-white px-3 py-2 text-right font-bold"
                    type="number"
                    min="1"
                    value={item.prepMinutes}
                    onChange={e=>updateItemTime(item.id, e.target.value)}
                  />
                  <div className="text-right text-xs text-slate-500">minutes</div>
                </div>
              </div>
            )}
          </div>

          <button
            className="mt-4 rounded-2xl bg-emerald-600 px-6 py-3 font-bold text-white hover:bg-emerald-700"
            onClick={() => {
              saveKitchenTimes()
              saveGeneralSettings()
            }}
          >
            <Save className="mr-2 inline h-4 w-4" />
            Save Kitchen Times
          </button>
        </Card>
      </div>
    </Panel>
  )
}

function ReceiptModal({payment,settings,close}){return <div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4"><div className="w-full max-w-md rounded-3xl bg-white p-5"><div className="no-print mb-4 flex justify-between"><h2 className="text-xl font-black">Customer Receipt</h2><button onClick={close}>Close</button></div><div className="rounded-2xl border p-4 font-mono text-sm"><h3 className="text-center font-bold">{settings.restaurantName}</h3><div>{payment.id}</div><div>Table {payment.table} · {payment.server}</div><hr className="my-3"/>{payment.items.map(i=><div key={i.lineId} className="flex justify-between"><span>{i.qty}x {i.name}</span><span>{money(i.qty*i.price)}</span></div>)}<hr className="my-3"/><Line l="Subtotal" v={money(payment.subtotal)}/><Line l="Program fee" v={money(payment.programFee)}/><Line l="Tax" v={money(payment.tax)}/><Line l="Amount Due Before Tip" v={money(payment.preTipTotal)} bold/><div className="mt-5 space-y-4 text-base"><div>Tip: ____________________</div><div>Total: __________________</div><div>Signature: ______________</div></div><p className="mt-4 text-xs">{settings.receiptFooter}</p></div><button className="no-print mt-4 w-full rounded-2xl bg-slate-950 px-3 py-2 text-white" onClick={()=>window.print()}><Printer className="mr-2 inline h-4 w-4"/>Print Receipt</button></div></div>}
function Line({l,v,bold}){return <div className={`flex justify-between ${bold?'font-black text-base':''}`}><span>{l}</span><span>{v}</span></div>}
function Metric({label,value}){return <div className="rounded-2xl bg-white/10 p-3"><div className="font-bold">{value}</div><div className="text-slate-300">{label}</div></div>}
function Card({children}){return <div className="rounded-3xl border bg-white p-4 shadow-sm">{children}</div>}
function Panel({title,children}){return <div><h1 className="mb-4 text-3xl font-black">{title}</h1>{children}</div>}
function Empty({text}){return <div className="rounded-2xl bg-slate-50 p-6 text-center text-slate-500">{text}</div>}
function Totals({t}){return <div className="mt-4 space-y-1 text-sm"><Line l="Subtotal" v={money(t.subtotal)}/><Line l="Discount" v={`-${money(t.discountAmount)}`}/><Line l="Program fee" v={money(t.programFee)}/><Line l="Tax" v={money(t.tax)}/><Line l="Before Tip" v={money(t.preTipTotal)} bold/></div>}
function FeatureGrid({items}){return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map(x=><Card key={x}><CheckCircle2 className="mb-3 h-5 w-5 text-emerald-600"/><b>{x}</b><div className="text-sm text-slate-500">Ready for integration.</div></Card>)}</div>}
function Input({label,value,onChange,type='text',className=''}){return <label className={`text-sm font-bold ${className}`}>{label}<input className="mt-1 w-full rounded-2xl border px-3 py-2 font-normal" type={type} step="0.01" value={value} onChange={e=>onChange(e.target.value)}/></label>}
function Select({label,value,onChange,options}){return <label className="text-sm font-bold">{label}<select className="mt-1 w-full rounded-2xl border px-3 py-2 font-normal" value={value} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select></label>}
function Report({label,value}){return <Card><DollarSign className="mb-3 h-6 w-6 text-slate-500"/><div className="text-2xl font-black">{value}</div><div className="text-sm text-slate-500">{label}</div></Card>}

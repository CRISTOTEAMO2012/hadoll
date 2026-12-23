"use client"

import { useEffect, useState, useRef } from "react"
import { supabase } from "../../../supabase"
export default function Cuentas(){

const [deudas,setDeudas]=useState<any[]>([])
const [clienteActivo,setClienteActivo]=useState<any>(null)
const [verHistorial,setVerHistorial]=useState(false)

const [mostrarMetodo,setMostrarMetodo]=useState(false)
const [accionPendiente,setAccionPendiente]=useState<any>(null)
// COMPROBANTE DE TRANSFERENCIA
const [comprobanteTransferencia,setComprobanteTransferencia] = useState<File | null>(null)
const [mostrarComprobante,setMostrarComprobante] = useState(false)

const camaraRef = useRef<HTMLInputElement>(null)
const archivoRef = useRef<HTMLInputElement>(null)
const [mensaje,setMensaje]=useState("")
const [fechaDesde,setFechaDesde]=useState("")
const [fechaHasta,setFechaHasta]=useState("")
const [pagosFiltrados,setPagosFiltrados]=useState<any[]>([])
const [comprobantesUrl,setComprobantesUrl]=useState<any>({})
const [comprobanteAbierto,setComprobanteAbierto]=useState<any>({})
const [buscandoPagos,setBuscandoPagos]=useState(false)
const [fechaDeudaDesde,setFechaDeudaDesde]=useState("")
const [fechaDeudaHasta,setFechaDeudaHasta]=useState("")
const [resultadoFecha,setResultadoFecha]=useState<any[]>([])

useEffect(()=>{
cargar()
},[])

async function cargar(){

let data:any[] = []
let desdeDeudas = 0
const bloqueDeudas = 1000

while(true){

const { data: loteDeudas, error } = await supabase
.from("deudas")
.select("*")
.order("id",{ascending:false})
.range(desdeDeudas, desdeDeudas + bloqueDeudas - 1)

if(error){

console.log(error)

alert("Error cargando deudas")

return

}

if(!loteDeudas || loteDeudas.length === 0) break

data = [...data, ...loteDeudas]

if(loteDeudas.length < bloqueDeudas) break

desdeDeudas += bloqueDeudas

}

const deudasFormateadas = (data || []).map((d:any)=>({
...d,
producto: d.producto || "Producto",
cantidad: d.cantidad || 1
}))

setDeudas(deudasFormateadas)

}

// 🔎 CONSULTAR COBROS POR FECHA
function consultarDeudasFecha(){

if(!fechaDeudaDesde || !fechaDeudaHasta){

alert("Seleccione fecha Desde y Hasta")
return

}


const resultado = deudas.filter((d:any)=>{

return (

d.fecha >= fechaDeudaDesde &&

d.fecha <= fechaDeudaHasta &&

d.estado==="pendiente"

)

})


setResultadoFecha(resultado)

}
async function consultarPagos(){

if(!fechaDesde || !fechaHasta){

alert("Seleccione fecha Desde y Hasta")

return

}

if(fechaDesde > fechaHasta){

alert("La fecha Desde no puede ser mayor que Hasta")

return

}

setBuscandoPagos(true)

let movimientos:any[] = []
let desdeRegistro = 0
const bloque = 1000

while(true){

const { data: lote, error } = await supabase
.from("caja")
.select("*")
.gte("fecha",fechaDesde)
.lte("fecha",fechaHasta)
.order("id",{ascending:false})
.range(desdeRegistro, desdeRegistro + bloque - 1)

if(error){

console.log(error)

alert("Error consultando cobros")

setBuscandoPagos(false)

return

}

if(!lote || lote.length === 0) break

movimientos = [...movimientos,...lote]

if(lote.length < bloque) break

desdeRegistro += bloque

}

const pagos = movimientos.filter((m:any)=>{

const detalle = (m.detalle || "").toLowerCase()

return (
m.tipo === "ingreso" &&
(
detalle.includes("cobro deuda") ||
detalle.includes("cobro total deuda") ||
detalle.includes("abono deuda")
)
)

})

setPagosFiltrados(pagos)
// 📷 RECUPERAR FOTOGRAFÍAS DE LOS COBROS
const urls:any = {}

for(const pago of pagos){

  if(pago.comprobante_transferencia_path){

    const { data, error } = await supabase
      .storage
      .from("comprobantes-transferencias")
      .createSignedUrl(
        pago.comprobante_transferencia_path,
        3600
      )

    if(!error && data?.signedUrl){
      urls[pago.id] = data.signedUrl
    }

  }

}

setComprobantesUrl(urls)
setBuscandoPagos(false)

}

function obtenerClientePago(detalle:string){

if(!detalle) return "-"

return detalle
.replace(/Cobro total deuda /i,"")
.replace(/Cobro deuda /i,"")
.replace(/Abono deuda /i,"")
.trim()

}
// 📷 SELECCIONAR FOTOGRAFÍA DEL COMPROBANTE
function manejarArchivoComprobante(e:any){

  const archivo = e.target.files?.[0]

  if(!archivo) return

  const tiposPermitidos = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ]

  if(!tiposPermitidos.includes(archivo.type)){
    alert("Solo se permiten imágenes JPG, PNG o WEBP")
    e.target.value = ""
    return
  }

  if(archivo.size > 5 * 1024 * 1024){
    alert("La fotografía no puede superar los 5 MB")
    e.target.value = ""
    return
  }

  setComprobanteTransferencia(archivo)
}
function limpiarConsultaPagos(){

setFechaDesde("")
setFechaHasta("")
setPagosFiltrados([])

}

// AGRUPAR
function agrupar(tipo:any){

let grupo:any={}

deudas.forEach((d:any,i:number)=>{

if(d.estado===tipo){

if(!grupo[d.cliente]){
grupo[d.cliente]={total:0,items:[]}
}

grupo[d.cliente].total += Number(d.monto)

grupo[d.cliente].items.push({
...d,
index:i
})

}

})

return grupo

}

// ABRIR MODAL MÉTODO
function abrirMetodo(callback:any){

setAccionPendiente(()=>callback)
setMostrarMetodo(true)

}

// REGISTRAR EN CAJA
// REGISTRAR EN CAJA Y GUARDAR COMPROBANTE
async function registrarEnCaja(
  descripcion:any,
  monto:any,
  metodo:any,
  archivo:any=null
){

  let hoy = new Date().toLocaleDateString(
    "en-CA",
    {timeZone:"America/Guayaquil"}
  )

  const { data, error } = await supabase
    .from("caja")
    .insert([
      {
        tipo:"ingreso",
        detalle: descripcion,
        monto: Number(monto),
        fecha: hoy,
        metodo: metodo
      }
    ])
    .select()

  if(error){
    console.log(error)
    alert("Error guardando en caja")
    return
  }

  if(metodo === "transferencia" && archivo && data?.[0]?.id){

    const extension = archivo.name.split(".").pop() || "jpg"
    const nombreArchivo = `${Date.now()}.${extension}`
    const rutaComprobante = `cobros/${data[0].id}/${nombreArchivo}`

    const { error: errorSubida } = await supabase
      .storage
      .from("comprobantes-transferencias")
      .upload(rutaComprobante,archivo,{
        contentType:archivo.type,
        upsert:false
      })

    if(errorSubida){
      console.log("Error subiendo comprobante:",errorSubida)
    }else{

      const { error: errorActualizar } = await supabase
        .from("caja")
        .update({
          comprobante_transferencia_path:rutaComprobante
        })
        .eq("id",data[0].id)

      if(errorActualizar){
        console.log("Error guardando ruta:",errorActualizar)
      }

    }

  }

  console.log("CAJA OK",data)
}

// COBRAR TODO
async function cobrarTodo(cliente:any,metodo:any,archivo:any=null){

let hoy = new Date().toLocaleDateString("en-CA",{timeZone:"America/Guayaquil"})

const pendientesCliente = deudas.filter(
(d:any)=>
d.cliente===cliente &&
d.estado==="pendiente"
)
let totalCobro = 0

pendientesCliente.forEach((d:any)=>{
totalCobro += Number(d.monto)
})
for(const deuda of pendientesCliente){

await supabase
.from("deudas")
.update({
estado:"pagado"
})
.eq("id",deuda.id)

}
await registrarEnCaja(
  `Cobro total deuda ${cliente}`,
  totalCobro,
  metodo,
  archivo
)

await cargar()

setClienteActivo(null)

setMensaje("✅ Cobro registrado correctamente")

setTimeout(()=>{
setMensaje("")
},2000)

}

// COBRAR ITEM
async function cobrarItem(index:any,metodo:any,archivo:any=null){

let deuda:any = deudas[index]

let hoy = new Date().toLocaleDateString("en-CA",{timeZone:"America/Guayaquil"})

const { error } = await supabase
.from("deudas")
.update({
estado:"pagado"
})
.eq("id",deuda.id)

if(error){

alert("Error actualizando deuda")

console.log(error)

return

}
await registrarEnCaja(
  `Cobro deuda ${deuda.cliente}`,
  deuda.monto,
  metodo,
  archivo
)

await cargar()

setMensaje("✅ Cobro registrado correctamente")

setTimeout(()=>{
setMensaje("")
},2000)

}

// ABONAR
async function abonarDeuda(index:any,metodo:any,archivo:any=null){

let monto:any = prompt("Ingrese valor a abonar")

if(!monto) return

let montoNumero = Number(monto)

if(isNaN(montoNumero) || montoNumero <= 0){

alert("Valor inválido")

return

}

let deuda:any = deudas[index]

if(montoNumero > Number(deuda.monto)){

alert("No puede abonar más de la deuda")

return

}

let nuevoSaldo =
Number(deuda.monto) - montoNumero

const datosActualizar:any = {
monto: nuevoSaldo
}

if(nuevoSaldo === 0){

datosActualizar.estado = "pagado"

}

const { error } = await supabase
.from("deudas")
.update(datosActualizar)
.eq("id",deuda.id)

if(error){

console.log(error)

alert(error.message)

return

}

await registrarEnCaja(
  `Abono deuda ${deuda.cliente}`,
  montoNumero,
  metodo,
  archivo
)

await cargar()

setMensaje("✅ Cobro registrado correctamente")

setTimeout(()=>{
setMensaje("")
},2000)

}

// DATA
let pendientes:any = agrupar("pendiente")
let pagados:any = agrupar("pagado")

return(

<div style={contenedor}>

{mensaje && (

<div style={overlayMensaje}>

<div style={mensajeExito}>
{mensaje}
</div>

</div>

)}

{/* MODAL MÉTODO */}

{mostrarMetodo && (

<div style={overlayMensaje}>

<div style={modalMetodo}>

<h2 style={{marginBottom:"20px"}}>
Seleccione método de pago
</h2>

<button
style={botonMetodo}
onClick={()=>{
accionPendiente("efectivo")
setMostrarMetodo(false)
}}
>
💵 Efectivo
</button>

<button
style={{
...botonMetodo,
background:"#2563eb"
}}
onClick={()=>{
  setMostrarMetodo(false)
  setComprobanteTransferencia(null)

  if(camaraRef.current) camaraRef.current.value=""
  if(archivoRef.current) archivoRef.current.value=""

  setMostrarComprobante(true)
}}
>
🏦 Transferencia
</button>

<button
style={botonCancelar}
onClick={()=>setMostrarMetodo(false)}
>
Cancelar
</button>

</div>

</div>

)}

{/* MODAL COMPROBANTE */}
{mostrarComprobante && (

  <div style={overlayMensaje}>

    <div style={modalMetodo}>

      <h3>📷 Comprobante de transferencia</h3>

      <input
        ref={camaraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        style={{display:"none"}}
        onChange={manejarArchivoComprobante}
      />

      <input
        ref={archivoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{display:"none"}}
        onChange={manejarArchivoComprobante}
      />

      <button
        style={botonMetodo}
        onClick={()=>camaraRef.current?.click()}
      >
        📸 Tomar fotografía
      </button>

      <button
        style={{...botonMetodo,background:"#2563eb"}}
        onClick={()=>archivoRef.current?.click()}
      >
        🖼️ Subir desde mi dispositivo
      </button>

      {comprobanteTransferencia && (
        <p style={{color:"#166534",fontWeight:"bold"}}>
          ✅ {comprobanteTransferencia.name}
        </p>
      )}

      <p style={{fontSize:"13px"}}>
        Puedes continuar sin fotografía.
      </p>

      <button
        style={botonMetodo}
        onClick={()=>{
          setMostrarComprobante(false)
          if(accionPendiente){
            accionPendiente("transferencia",comprobanteTransferencia)
          }
        }}
      >
        Continuar con el cobro
      </button>

      <button
        style={botonCancelar}
        onClick={()=>{
          setMostrarComprobante(false)
          setComprobanteTransferencia(null)
          setAccionPendiente(null)
        }}
      >
        Cancelar
      </button>

    </div>

  </div>

)}


<div style={{
display:"flex",
alignItems:"center",
gap:"15px"
}}>

<h1 style={titulo}>
💳 CUENTAS POR COBRAR
</h1>

<button
style={{
...botonHistorial,
marginTop:0
}}
onClick={()=>setVerHistorial(true)}
>
📄 Ver historial
</button>

</div>

{!clienteActivo && !verHistorial && (

<>

<h2>Pendientes</h2>
<div style={filtrosHistorial}>

<div>

<label style={labelFiltro}>
📅 Desde
</label>

<input
type="date"
value={fechaDeudaDesde}
onChange={(e)=>setFechaDeudaDesde(e.target.value)}
style={inputFiltro}
/>

</div>


<div>

<label style={labelFiltro}>
📅 Hasta
</label>

<input
type="date"
value={fechaDeudaHasta}
onChange={(e)=>setFechaDeudaHasta(e.target.value)}
style={inputFiltro}
/>

</div>


<button
style={botonBuscar}
onClick={consultarDeudasFecha}
>
🔎 Consultar fiados
</button>

<button
style={botonLimpiar}
onClick={()=>setResultadoFecha([])}
>
❌ Dejar de consultar
</button>


</div>

{
resultadoFecha.length > 0 && (

<div>

<h3>
Resultado por fecha
</h3>

{
resultadoFecha.map((d:any,i:number)=>(

<div key={i} style={card}>

<b>
{d.cliente}
</b>

<br/>

📅 {d.fecha}

<br/>

📦 {d.producto}

<br/>

💲 {d.monto}

</div>

))

}

</div>

)
}

{
resultadoFecha.length === 0 &&

Object.entries(pendientes).map(([cliente,data]:any)=>(

<div key={cliente} style={card}>

<div
onClick={()=>setClienteActivo(cliente)}
style={{cursor:"pointer"}}
>

👤 <b>{cliente}</b><br/>

💲 {data.total}

</div>

<button
style={boton}
onClick={()=>
abrirMetodo(
(metodo:any,archivo:any)=>
cobrarTodo(cliente,metodo,archivo)
)
}
>
Cobrar todo
</button>

</div>

))}

</>

)}

{clienteActivo && !verHistorial && (

<div>

<button
style={botonVolver}
onClick={()=>setClienteActivo(null)}
>
⬅ Volver
</button>

<h2>{clienteActivo}</h2>

{pendientes[clienteActivo]?.items.map((d:any,i:number)=>(

<div key={i} style={card}>

<div>

📦 {d.cantidad} x {d.producto}<br/>

📅 {d.fecha}<br/>

💲 {d.monto}

</div>

<div style={{display:"flex",gap:"5px"}}>

<button
style={boton}
onClick={()=>
abrirMetodo(
(metodo:any,archivo:any)=>
cobrarItem(d.index,metodo,archivo)
)
}
>
Cobrar
</button>

<button
style={{...boton,background:"#f59e0b"}}
onClick={()=>
abrirMetodo(
(metodo:any,archivo:any)=>
abonarDeuda(d.index,metodo,archivo)
)
}
>
Abonar
</button>

</div>

</div>

))}

</div>

)}

{verHistorial && !clienteActivo && (

<div>

<button
style={botonVolver}
onClick={()=>{

setVerHistorial(false)
setFechaDesde("")
setFechaHasta("")
setPagosFiltrados([])

}}
>
⬅ Volver
</button>

<h2>📄 Historial de cobros</h2>


<div style={filtrosHistorial}>

<div>

<label style={labelFiltro}>
📅 Desde
</label>

<input
type="date"
value={fechaDesde}
onChange={(e)=>setFechaDesde(e.target.value)}
style={inputFiltro}
/>

</div>


<div>

<label style={labelFiltro}>
📅 Hasta
</label>

<input
type="date"
value={fechaHasta}
onChange={(e)=>setFechaHasta(e.target.value)}
style={inputFiltro}
/>

</div>


<button
style={botonBuscar}
onClick={consultarPagos}
disabled={buscandoPagos}
>

{buscandoPagos
? "⏳ Consultando..."
: "🔍 Consultar"}

</button>


<button
style={botonLimpiar}
onClick={limpiarConsultaPagos}
>

🧹 Limpiar

</button>

</div>


{pagosFiltrados.length > 0 && (

<div style={tablaContainer}>

<table style={tabla}>

<thead style={thead}>

<tr>

<th style={th}>Fecha</th>
<th style={th}>Cliente</th>
<th style={th}>Tipo</th>
<th style={th}>Método</th>
<th style={th}>Monto</th>

</tr>

</thead>

<tbody>

{pagosFiltrados.map((p:any,i:number)=>(

<tr key={i}>

<td style={td}>
{p.fecha}
</td>

<td style={td}>
{obtenerClientePago(p.detalle)}
</td>

<td style={td}>

{(p.detalle || "").toLowerCase().includes("abono")
? "Abono"
: "Cobro"}

</td>

<td style={td}>
  <div>{p.metodo || "-"}</div>

  {p.metodo === "transferencia" &&
   p.comprobante_transferencia_path && (

    <div style={{marginTop:"8px"}}>

      <button
        type="button"
        onClick={()=>{
          setComprobanteAbierto((anterior:any)=>({
            ...anterior,
            [p.id]: !anterior[p.id]
          }))
        }}
        style={{
          background: comprobanteAbierto[p.id] ? "#64748b" : "#2563eb",
          color:"#fff",
          border:"none",
          padding:"7px 10px",
          borderRadius:"7px",
          cursor:"pointer",
          fontWeight:"bold"
        }}
      >
        {comprobanteAbierto[p.id]
          ? "🔼 Ocultar comprobante"
          : "📷 Ver comprobante"}
      </button>

      {comprobanteAbierto[p.id] && (

        <div style={{
          marginTop:"8px",
          padding:"10px",
          background:"#eff6ff",
          borderRadius:"8px",
          border:"1px solid #93c5fd"
        }}>

          {comprobantesUrl[p.id] ? (

            <img
              src={comprobantesUrl[p.id]}
              alt="Comprobante de transferencia"
              style={{
                width:"100%",
                maxWidth:"300px",
                maxHeight:"300px",
                objectFit:"contain",
                borderRadius:"8px"
              }}
            />

          ) : (

            <p>Fotografía no disponible.</p>

          )}

        </div>

      )}

    </div>

  )}
</td>

<td style={td}>
$ {Number(p.monto || 0)}
</td>

</tr>

))}

</tbody>

</table>

</div>

)}


{fechaDesde &&
fechaHasta &&
!buscandoPagos &&
pagosFiltrados.length === 0 && (

<div style={sinResultados}>
No existen cobros registrados en este período.
</div>

)}

</div>

)}

{verHistorial && clienteActivo && (

<div>

<button
style={botonVolver}
onClick={()=>setClienteActivo(null)}
>
⬅ Volver
</button>

<h2>{clienteActivo}</h2>

{pagados[clienteActivo]?.items.map((d:any,i:number)=>(

<div key={i} style={cardPagado}>

📦 {d.cantidad} x {d.producto}

{" | "}📅 {d.fecha}

{" | "}💰 {d.fechaCobro}

{" | "}💲 {d.monto}

</div>

))}

</div>

)}

</div>

)

}

// ESTILOS

const contenedor={
background:"#ffffff",
minHeight:"100vh",
padding:"30px",
color:"#000"
}

const titulo={
fontSize:"28px",
marginBottom:"20px"
}

const card:any = {
background:"#f9fafb",
padding:"15px",
border:"1px solid #ccc",
borderRadius:"8px",
marginBottom:"10px",
display:"flex",
justifyContent:"space-between",
alignItems:"center"
}

const cardPagado={
background:"#d1fae5",
padding:"10px",
borderRadius:"6px",
marginBottom:"5px"
}

const boton={
background:"#16a34a",
color:"#fff",
border:"none",
padding:"10px",
borderRadius:"6px",
cursor:"pointer"
}

const botonHistorial={
marginTop:"20px",
background:"#2563eb",
color:"#fff",
padding:"10px",
borderRadius:"6px",
border:"none",
cursor:"pointer"
}

const botonVolver={
marginBottom:"20px",
background:"#6b7280",
color:"#fff",
padding:"10px",
borderRadius:"6px",
border:"none",
cursor:"pointer"
}

const overlayMensaje={
position:"fixed" as const,
top:0,
left:0,
width:"100%",
height:"100%",
background:"rgba(0,0,0,0.45)",
display:"flex",
justifyContent:"center",
alignItems:"center",
zIndex:9999
}

const mensajeExito={
background:"#16a34a",
color:"#fff",
padding:"30px 45px",
borderRadius:"14px",
fontSize:"26px",
fontWeight:"bold",
boxShadow:"0 0 25px rgba(0,0,0,0.4)"
}

const modalMetodo={
background:"#fff",
padding:"25px",
borderRadius:"12px",
display:"flex",
flexDirection:"column" as const,
gap:"12px",
minWidth:"300px"
}

const botonMetodo={
background:"#16a34a",
color:"#fff",
border:"none",
padding:"14px",
borderRadius:"10px",
fontWeight:"bold",
cursor:"pointer"
}

const botonCancelar={
background:"#dc2626",
color:"#fff",
border:"none",
padding:"12px",
borderRadius:"10px",
cursor:"pointer"
}

const filtrosHistorial={
background:"#f9fafb",
padding:"15px",
border:"1px solid #ddd",
borderRadius:"10px",
display:"flex",
gap:"15px",
alignItems:"end",
flexWrap:"wrap" as const,
marginBottom:"20px"
}

const labelFiltro={
display:"block",
fontWeight:"bold",
marginBottom:"5px"
}

const inputFiltro={
padding:"10px",
border:"2px solid #2563eb",
borderRadius:"7px",
background:"#eff6ff",
color:"#000",
fontWeight:"bold"
}

const botonBuscar={
background:"#16a34a",
color:"#fff",
border:"none",
padding:"11px 16px",
borderRadius:"7px",
cursor:"pointer",
fontWeight:"bold"
}

const botonLimpiar={
background:"#64748b",
color:"#fff",
border:"none",
padding:"11px 16px",
borderRadius:"7px",
cursor:"pointer",
fontWeight:"bold"
}

const tablaContainer={
background:"#fff",
borderRadius:"10px",
overflow:"hidden",
boxShadow:"0 4px 10px rgba(0,0,0,0.1)"
}

const tabla={
width:"100%",
borderCollapse:"collapse" as const
}

const thead={
background:"#1e293b",
color:"#fff"
}

const th={
padding:"10px"
}

const td={
padding:"10px",
textAlign:"center" as const,
borderBottom:"1px solid #ddd"
}

const sinResultados={
background:"#fef3c7",
padding:"15px",
borderRadius:"8px",
fontWeight:"bold"
}
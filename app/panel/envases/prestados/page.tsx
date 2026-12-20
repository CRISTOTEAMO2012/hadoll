"use client"

import {useEffect,useState} from "react"
import * as XLSX from "xlsx"
import { supabase } from "../../../../supabase"

export default function Page(){

const [data,setData]=useState<any[]>([])
const [resumen,setResumen]=useState<any[]>([])
const [clienteSeleccionado,setClienteSeleccionado]=useState("")
const [detalle,setDetalle]=useState<any[]>([])
const [saldo,setSaldo]=useState<any>({})
const [busquedaCliente,setBusquedaCliente]=useState("")
const [fechaDesde,setFechaDesde]=useState("")
const [fechaHasta,setFechaHasta]=useState("")
const [tipoEnvaseFiltro,setTipoEnvaseFiltro]=useState("todos")
useEffect(()=>{
cargar()
},[])

useEffect(()=>{

setClienteSeleccionado("")
setDetalle([])
setSaldo({})

},[fechaDesde,fechaHasta,tipoEnvaseFiltro])

async function cargar(){

let prestados:any[] = []
let desdePrestados = 0
const bloquePrestados = 1000

while(true){

const { data: lotePrestados, error } = await supabase
.from("envases_prestados")
.select("*")
.order("id",{ascending:false})
.range(desdePrestados, desdePrestados + bloquePrestados - 1)

if(error){

console.log(error)

alert("Error cargando envases prestados")

return

}

if(!lotePrestados || lotePrestados.length === 0) break

prestados = [...prestados, ...lotePrestados]

if(lotePrestados.length < bloquePrestados) break

desdePrestados += bloquePrestados

}

let filtrados = (prestados || []).filter((p:any)=>
p.tipo==="inicial" ||
p.tipo==="prestado" ||
p.tipo==="devuelto"
)

setData(filtrados)

let agrupado:any = {}

filtrados.forEach((p:any)=>{

console.log(p.cliente, p.tipo, p.cantidad)

let cliente = (p.cliente || "").trim()

if(agrupado[cliente] === undefined){
agrupado[cliente] = 0
}

if(
p.tipo==="prestado" ||
p.tipo==="inicial"
){
agrupado[cliente] += Number(p.cantidad)
}

if(p.tipo==="devuelto"){
agrupado[cliente] -= Number(p.cantidad)
}

})

let resumenArray = Object.entries(agrupado).map(([cliente,total])=>({
cliente: cliente.trim(),
total
}))
console.log("AGRUPADO:", agrupado)
console.log("RESUMEN:", resumenArray)
console.log(resumenArray)

setResumen(resumenArray)

}

// 🔎 FILTROS FECHA Y TIPO DE ENVASE

const datosFiltrados = data.filter((p:any)=>{

const fechaCorrecta =
(!fechaDesde || p.fecha >= fechaDesde) &&
(!fechaHasta || p.fecha <= fechaHasta)

const nombreEnvase = (p.envase || p.producto || "").toLowerCase()

let tipoCorrecto = true

if(tipoEnvaseFiltro === "con_llave"){
tipoCorrecto =
nombreEnvase.includes("con llave") ||
nombreEnvase.includes("20llave")
}

if(tipoEnvaseFiltro === "sin_llave"){
tipoCorrecto =
nombreEnvase.includes("sin llave") ||
nombreEnvase.includes("20sin")
}

return fechaCorrecta && tipoCorrecto

})


// 🔥 AGRUPAR RESULTADOS FILTRADOS POR CLIENTE

let agrupadoFiltrado:any = {}

datosFiltrados.forEach((p:any)=>{

if(p.tipo !== "prestado") return

let cliente = (p.cliente || "").trim()

if(agrupadoFiltrado[cliente] === undefined){
agrupadoFiltrado[cliente] = 0
}

agrupadoFiltrado[cliente] += Number(p.cantidad)

})

const resumenFiltrado = Object.entries(agrupadoFiltrado).map(
([cliente,total])=>({
cliente,
total
})
)


// 🔥 TOTALES GENERALES: SOLO ENVASES PRESTADOS

let totalConLlave = 0
let totalSinLlave = 0

datosFiltrados.forEach((p:any)=>{

if(p.tipo !== "prestado") return

const envase = (p.envase || p.producto || "").toLowerCase()

let cantidadMovimiento = Number(p.cantidad || 0)

if(
envase.includes("con llave") ||
envase.includes("20llave")
){
totalConLlave += cantidadMovimiento
}

if(
envase.includes("sin llave") ||
envase.includes("20sin")
){
totalSinLlave += cantidadMovimiento
}

})

const totalGeneral = totalConLlave + totalSinLlave

const hayConsulta =
fechaDesde !== "" || fechaHasta !== "" || tipoEnvaseFiltro !== "todos"

const resumenBase = hayConsulta ? resumenFiltrado : resumen

const resumenMostrar = resumenBase.filter((r:any)=>
  (r.cliente || "")
    .toLowerCase()
    .includes(busquedaCliente.trim().toLowerCase())
)

// 🔥 NOMBRE BONITO
function nombreBonito(envase:string){

if(!envase) return ""

if(envase==="botellon20llave_vacios"){
return "Botellón 20L con llave"
}

if(envase==="botellon20sin_llave_vacios"){
return "Botellón 20L sin llave"
}

return envase

}

// 🔥 ABRIR / CERRAR DETALLE
function verDetalle(cliente:string){

if(clienteSeleccionado === cliente){
setClienteSeleccionado("")
setDetalle([])
setSaldo({})
return
}

setClienteSeleccionado(cliente)

let filtrado = datosFiltrados.filter(
d=>(d.cliente || "").trim()===cliente
)

setDetalle(filtrado)

// 🔥 CALCULAR SALDOS
let saldoConLlave = 0
let saldoSinLlave = 0

filtrado.forEach((d:any)=>{

let envase = (d.envase || d.producto || "").toLowerCase()

// 🔵 SUMAR
if(d.tipo==="inicial" || d.tipo==="prestado"){

if(
envase.includes("con llave") ||
envase.includes("20llave")
){
saldoConLlave += Number(d.cantidad)
}

if(
envase.includes("sin llave") ||
envase.includes("20sin")
){
saldoSinLlave += Number(d.cantidad)
}

}

// 🔻 RESTAR
if(d.tipo==="devuelto"){

if(
envase.includes("con llave") ||
envase.includes("20llave")
){
saldoConLlave -= Number(d.cantidad)
}

if(
envase.includes("sin llave") ||
envase.includes("20sin")
){
saldoSinLlave -= Number(d.cantidad)
}

}

})

setSaldo({
conLlave: saldoConLlave,
sinLlave: saldoSinLlave
})

}

// 🔥 EXPORTAR GENERAL
function exportarGeneral(){

let ws = XLSX.utils.json_to_sheet(resumenFiltrado)
let wb = XLSX.utils.book_new()

XLSX.utils.book_append_sheet(wb, ws, "Resumen")

XLSX.writeFile(wb, "envases_prestados_resumen.xlsx")

}

// 🔥 EXPORTAR CLIENTE
function exportarCliente(){

if(!clienteSeleccionado){
alert("Seleccione un cliente")
return
}

let ws = XLSX.utils.json_to_sheet(detalle)
let wb = XLSX.utils.book_new()

XLSX.utils.book_append_sheet(wb, ws, clienteSeleccionado)

XLSX.writeFile(wb, `envases_${clienteSeleccionado}.xlsx`)

}

// 🔥 CERRAR
function cerrarDetalle(){
setClienteSeleccionado("")
setDetalle([])
setSaldo({})
}

return(

<div style={contenedor}>

<h1 style={titulo}>🫙 ENVASES PRESTADOS</h1>

<div
style={{
background:"#fff",
padding:"15px",
borderRadius:"10px",
marginBottom:"20px",
display:"flex",
gap:"15px",
flexWrap:"wrap",
alignItems:"end"
}}
>

<div>

<label style={{display:"block",fontWeight:"bold",marginBottom:"5px"}}>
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

<label style={{display:"block",fontWeight:"bold",marginBottom:"5px"}}>
📅 Hasta
</label>

<input
type="date"
value={fechaHasta}
onChange={(e)=>setFechaHasta(e.target.value)}
style={inputFiltro}
/>

</div>

<div>

<label style={{display:"block",fontWeight:"bold",marginBottom:"5px"}}>
🫙 Tipo de envase
</label>

<select
value={tipoEnvaseFiltro}
onChange={(e)=>setTipoEnvaseFiltro(e.target.value)}
style={inputFiltro}
>

<option value="todos">
Todos
</option>

<option value="con_llave">
20L con llave
</option>

<option value="sin_llave">
20L sin llave
</option>

</select>

</div>

<button
style={{
...boton,
background:"#64748b"
}}
onClick={()=>{

setFechaDesde("")
setFechaHasta("")
setTipoEnvaseFiltro("todos")
setClienteSeleccionado("")
setDetalle([])
setSaldo({})

}}
>

🔄 Limpiar filtros

</button>

</div>

{hayConsulta && (

<div style={resumenGeneral}>

<div style={tarjetaResumen}>

<h3>🔵 Con llave</h3>

<p style={numeroResumen}>
{totalConLlave}
</p>

</div>

<div style={tarjetaResumen}>

<h3>⚪ Sin llave</h3>

<p style={numeroResumen}>
{totalSinLlave}
</p>

</div>

<div style={tarjetaResumen}>

<h3>📦 Total general</h3>

<p style={numeroResumen}>
{totalGeneral}
</p>

</div>

</div>

)}

{hayConsulta && (

<div style={{marginBottom:"20px"}}>

<button style={boton} onClick={exportarGeneral}>
📥 Exportar resumen
</button>

{clienteSeleccionado && (

<button
style={{...boton,background:"#2563eb",marginLeft:"10px"}}
onClick={exportarCliente}
>
📄 Exportar cliente
</button>

)}

</div>

)}


<h2>📊 Total por cliente</h2>

<div style={{
  background:"#fff",
  padding:"15px",
  borderRadius:"10px",
  marginBottom:"15px"
}}>

  <label style={{
    display:"block",
    fontWeight:"bold",
    marginBottom:"8px"
  }}>
    🔎 BUSCAR CLIENTE
  </label>

  <input
    type="text"
    value={busquedaCliente}
    onChange={(e)=>setBusquedaCliente(e.target.value)}
    placeholder="Escriba el nombre del cliente..."
    style={{
      width:"100%",
      padding:"13px",
      border:"2px solid #2563eb",
      borderRadius:"8px",
      fontSize:"16px",
      boxSizing:"border-box"
    }}
  />

  {busquedaCliente.trim() !== "" && resumenMostrar.length === 0 && (
    <p style={{
      color:"#dc2626",
      fontWeight:"bold",
      marginBottom:0
    }}>
      ❌ NO EXISTE ESE CLIENTE
    </p>
  )}

  {busquedaCliente.trim() !== "" && resumenMostrar.length > 0 && (
    <p style={{
      color:"#16a34a",
      fontWeight:"bold",
      marginBottom:0
    }}>
      ✅ Cliente encontrado
    </p>
  )}

</div>

<div style={tablaContainer}>

<table style={tabla}>

<thead style={thead}>

<tr>
<th style={th}>Cliente</th>
<th style={th}>Total envases</th>
</tr>

</thead>

<tbody>

{resumenMostrar.length === 0 ? (

<tr>
  <td colSpan={2} style={{
    padding:"25px",
    textAlign:"center",
    color:"#dc2626",
    fontWeight:"bold"
  }}>
    {busquedaCliente.trim() !== ""
      ? "❌ NO EXISTE ESE CLIENTE"
      : "No hay clientes registrados"}
  </td>
</tr>

) : resumenMostrar.map((r:any,i:number)=>(

<tr
  key={i}
  style={{
    ...fila,
    background: clienteSeleccionado===r.cliente ? "#dbeafe" : "#fff"
  }}
  onClick={()=>verDetalle(r.cliente)}
>

  <td style={td}>{r.cliente}</td>
  <td style={td}>{r.total}</td>

</tr>

))}

</tbody>

</table>

</div>

{/* 🔽 DETALLE */}
{clienteSeleccionado && (

<>
<div style={{
display:"flex",
justifyContent:"space-between",
alignItems:"center",
marginTop:"30px"
}}>

<div>

<h2>📄 Detalle de: {clienteSeleccionado}</h2>

{/* 🔥 SALDOS */}
<div style={{
marginTop:"10px",
background:"#ecfdf5",
padding:"12px",
borderRadius:"10px",
fontWeight:"bold"
}}>

<div>
🫙 Con llave: {saldo.conLlave || 0}
</div>

<div style={{marginTop:"5px"}}>
🫙 Sin llave: {saldo.sinLlave || 0}
</div>

</div>

</div>

<button
onClick={cerrarDetalle}
style={{...boton,background:"#ef4444"}}
>
❌ Cerrar
</button>

</div>

<div style={tablaContainer}>

<table style={tabla}>

<thead style={thead}>
<tr>
<th style={th}>Fecha</th>
<th style={th}>Envase</th>
<th style={th}>Cantidad</th>
<th style={th}>Tipo</th>
</tr>
</thead>

<tbody>

{detalle.map((d,i)=>(

<tr key={i} style={fila}>

<td style={td}>{d.fecha}</td>

<td style={td}>
{nombreBonito(d.envase || d.producto)}
</td>

<td style={td}>{d.cantidad}</td>

<td style={td}>
{d.tipo==="devuelto"
? "♻️ Devuelto"
: d.tipo}
</td>

</tr>

))}

</tbody>

</table>

</div>
</>

)}

</div>

)

}

// 🎨 ESTILOS

const contenedor={
background:"#f1f5f9",
minHeight:"100vh",
padding:"40px",
color:"#000"
}

const titulo={
textAlign:"center",
fontSize:"30px",
marginBottom:"30px"
}

const boton={
background:"#16a34a",
color:"#fff",
padding:"10px 15px",
border:"none",
borderRadius:"6px",
cursor:"pointer"
}

const tablaContainer={
background:"#fff",
borderRadius:"10px",
overflow:"hidden",
boxShadow:"0 4px 10px rgba(0,0,0,0.1)"
}

const tabla={
width:"100%",
borderCollapse:"collapse"
}

const thead={
background:"#1e293b",
color:"#fff"
}

const th={padding:"10px"}

const td={padding:"10px"}

const fila={
textAlign:"center",
borderBottom:"1px solid #ddd",
cursor:"pointer"
}

const inputFiltro={
padding:"10px",
border:"2px solid #2563eb",
borderRadius:"7px",
background:"#eff6ff",
color:"#000",
fontWeight:"bold"
}

const resumenGeneral={
display:"grid",
gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",
gap:"15px",
marginBottom:"20px"
}

const tarjetaResumen={
background:"#fff",
padding:"18px",
borderRadius:"10px",
textAlign:"center" as const,
boxShadow:"0 4px 10px rgba(0,0,0,0.1)"
}

const numeroResumen={
fontSize:"28px",
fontWeight:"bold",
margin:"8px 0 0 0"
}
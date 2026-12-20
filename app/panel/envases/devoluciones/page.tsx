"use client"

import { useEffect, useState } from "react"
import { supabase } from "../../../../supabase"
export default function DevolucionesEnvases(){

const [clientes, setClientes] = useState<any[]>([])
const [cliente,setCliente]=useState("")
const [busqueda,setBusqueda]=useState("")
const [producto,setProducto]=useState("")
const [cantidad,setCantidad]=useState("")
const [destino,setDestino]=useState("vehiculo1")
const [historial,setHistorial]=useState<any[]>([])
const [mensaje,setMensaje]=useState("")
const [verHistorial,setVerHistorial]=useState(false)
const [fechaDesde,setFechaDesde]=useState("")
const [fechaHasta,setFechaHasta]=useState("")
useEffect(()=>{
cargarClientes()
cargarHistorial()
},[])

async function cargarClientes(){

let movimientos:any[] = []
let desde = 0
const bloque = 1000


while(true){

const { data:lote, error } = await supabase
.from("envases_prestados")
.select("*")
.order("id",{ascending:false})
.range(desde, desde + bloque - 1)


if(error){

console.log(error)

alert("Error cargando clientes con envases")

return

}


if(!lote || lote.length===0) break


movimientos=[
...movimientos,
...lote
]


if(lote.length < bloque) break


desde += bloque

}


// CALCULAR ENVASES PENDIENTES POR CLIENTE

let saldo:any={}

movimientos.forEach((m:any)=>{

const nombre=(m.cliente || "").trim()
const envase=(m.envase || m.producto || "").toLowerCase()
const cantidad=Number(m.cantidad || 0)

if(!saldo[nombre]){
saldo[nombre]={
conLlave:0,
sinLlave:0
}
}

let esConLlave =
envase.includes("con llave") ||
envase.includes("20llave")

let esSinLlave =
envase.includes("sin llave") ||
envase.includes("20sin")

if(m.tipo==="prestado" || m.tipo==="inicial"){

if(esConLlave){
saldo[nombre].conLlave+=cantidad
}

if(esSinLlave){
saldo[nombre].sinLlave+=cantidad
}

}

if(m.tipo==="devuelto"){

if(esConLlave){
saldo[nombre].conLlave-=cantidad
}

if(esSinLlave){
saldo[nombre].sinLlave-=cantidad
}

}

})

let clientesConEnvases = Object.keys(saldo)
.filter(nombre=>
saldo[nombre].conLlave + saldo[nombre].sinLlave > 0
)
.map(nombre=>({
nombre,
conLlave:saldo[nombre].conLlave,
sinLlave:saldo[nombre].sinLlave
}))
.sort((a,b)=>a.nombre.localeCompare(b.nombre))

setClientes(clientesConEnvases)

}

let clientesFiltrados = clientes.filter((c:any)=>
(c.nombre || "")
.toLowerCase()
.includes(busqueda.toLowerCase())
)

const historialFiltrado = historial.filter((d:any)=>{

return (
(!fechaDesde || d.fecha >= fechaDesde) &&
(!fechaHasta || d.fecha <= fechaHasta)
)

})

async function cargarHistorial(){
    
// 🔥 AHORA SE LEE DESDE envasesprestados
let data:any[] = []
let desdeHistorial = 0
const bloqueHistorial = 1000

while(true){

const { data: loteHistorial, error } = await supabase
.from("envases_prestados")
.select("*")
.eq("tipo","devuelto")
.order("id",{ascending:false})
.range(desdeHistorial, desdeHistorial + bloqueHistorial - 1)

if(error){

console.log(error)

return

}

if(!loteHistorial || loteHistorial.length === 0) break

data = [...data, ...loteHistorial]

if(loteHistorial.length < bloqueHistorial) break

desdeHistorial += bloqueHistorial

}

setHistorial(data)

}

async function guardarDevolucion(){

if(!cliente) return alert("Seleccione cliente")
if(!producto) return alert("Seleccione producto")
if(!cantidad) return alert("Ingrese cantidad")

let movimientos:any[] = []
let desdeMovimientos = 0
const bloqueMovimientos = 1000

while(true){

const { data: loteMovimientos, error: errorMovimientos } = await supabase
.from("envases_prestados")
.select("*")
.order("id",{ascending:true})
.range(desdeMovimientos, desdeMovimientos + bloqueMovimientos - 1)

if(errorMovimientos){

console.log(errorMovimientos)

alert("Error verificando saldo")

return

}

if(!loteMovimientos || loteMovimientos.length === 0) break

movimientos = [...movimientos, ...loteMovimientos]

if(loteMovimientos.length < bloqueMovimientos) break

desdeMovimientos += bloqueMovimientos

}

let saldoCliente = 0
console.log(movimientos)
movimientos?.forEach((m:any)=>{

if(m.tipo==="prestado" || m.tipo==="inicial"){
saldoCliente += Number(m.cantidad)
}

if(m.tipo==="devuelto"){
saldoCliente -= Number(m.cantidad)
}

})

if(Number(cantidad) > saldoCliente){

alert(`El cliente solo tiene ${saldoCliente} envases pendientes`)

return

}

let hoy = new Date().toLocaleDateString(
"en-CA",
{timeZone:"America/Guayaquil"}
)

// GUARDAR DEVOLUCION

const { error: errorPrestado } = await supabase
.from("envases_prestados")
.insert([
{
cliente,
envase:producto,
cantidad:Number(cantidad),
fecha:hoy,
tipo:"devuelto"
}
])

if(errorPrestado){

console.log(errorPrestado)

alert("Error guardando devolución")

return

}

// CARGAR INVENTARIO

const { data: inventarioData, error: inventarioError } = await supabase
.from("inventario")
.select("*")
.eq("id",1)
.single()

if(inventarioError){

console.log(inventarioError)

alert("Error cargando inventario")

return

}

let inventario:any = inventarioData

let clave = producto

inventario[destino][clave] += Number(cantidad)

const { error: errorInventario } = await supabase
.from("inventario")
.update({
[destino]: inventario[destino]
})
.eq("id",1)

if(errorInventario){

console.log(errorInventario)

alert("Error actualizando inventario")

return

}

setBusqueda("")
setCliente("")
setProducto("")
setCantidad("")

await cargarHistorial()

setMensaje("✅ Envase devuelto correctamente")

setTimeout(()=>{
setMensaje("")
},2000)

}

return(

<div style={contenedor}>
{mensaje && (

<div style={overlayMensaje}>

<div style={mensajeExito}>
{mensaje}
</div>

</div>

)}
<h1 style={titulo}>♻️ Devolución de Envases</h1>

<div style={card}>

<input
type="text"
placeholder="Buscar cliente"
value={busqueda}
onChange={(e)=>setBusqueda(e.target.value)}
style={input}
/>

<select
value={cliente}
onChange={(e)=>setCliente(e.target.value)}
style={input}
>

<option value="">
Seleccionar cliente
</option>

{clientesFiltrados.map((c:any,i:number)=>(
<option key={i} value={c.nombre}>
{c.nombre}
</option>
))}

</select>

{cliente && (

<div style={{
background:"#ecfdf5",
padding:"12px",
borderRadius:"10px",
border:"1px solid #bbf7d0"
}}>

<strong style={{display:"block",marginBottom:"8px"}}>
📦 ENVASES PENDIENTES DE {cliente}
</strong>

<div style={{color:"#166534",fontWeight:"bold"}}>
🔑 Con llave: {
clientes.find((c:any)=>c.nombre===cliente)?.conLlave || 0
}
</div>

<div style={{color:"#2563eb",fontWeight:"bold",marginTop:"5px"}}>
🫙 Sin llave: {
clientes.find((c:any)=>c.nombre===cliente)?.sinLlave || 0
}
</div>

</div>

)}

{/* 🔥 SELECT IGUAL QUE REGISTRO INICIAL */}
<select
value={producto}
onChange={(e)=>setProducto(e.target.value)}
style={input}
>

<option value="">
Seleccione envase
</option>

<option value="botellon20llave_vacios">
Botellón 20L con llave
</option>

<option value="botellon20sin_llave_vacios">
Botellón 20L sin llave
</option>

</select>

<input
type="number"
placeholder="Cantidad devuelta"
value={cantidad}
onChange={(e)=>setCantidad(Number(e.target.value))}
style={input}
/>

<select
value={destino}
onChange={(e)=>setDestino(e.target.value)}
style={input}
>

<option value="empresa">
EMPRESA
</option>

<option value="dorita">
DORITA
</option>

<option value="vehiculo1">
VEHICULO 1
</option>

<option value="vehiculo2">
VEHICULO 2
</option>

</select>

<button
style={boton}
onClick={guardarDevolucion}
>
Guardar devolución
</button>

<button
style={{
...boton,
background:"#2563eb",
marginTop:"10px"
}}
onClick={()=>setVerHistorial(!verHistorial)}
>
{verHistorial ? "Ocultar historial" : "Ver historial"}
</button>

</div>

{verHistorial && (

<div style={historialBox}>

<h2 style={{marginBottom:"20px"}}>
📋 Historial devoluciones
</h2>

<div style={{
display:"flex",
gap:"12px",
flexWrap:"wrap",
marginBottom:"20px",
alignItems:"end"
}}>

<div>
<label style={{display:"block",marginBottom:"5px",fontWeight:"bold"}}>
📅 Desde
</label>

<input
type="date"
value={fechaDesde}
onChange={(e)=>setFechaDesde(e.target.value)}
style={input}
/>
</div>

<div>
<label style={{display:"block",marginBottom:"5px",fontWeight:"bold"}}>
📅 Hasta
</label>

<input
type="date"
value={fechaHasta}
onChange={(e)=>setFechaHasta(e.target.value)}
style={input}
/>
</div>

<button
style={{...boton,background:"#64748b"}}
onClick={()=>{
setFechaDesde("")
setFechaHasta("")
}}
>
🧹 Limpiar fechas
</button>

</div>

{historialFiltrado.length === 0 ? (

<p style={{
textAlign:"center",
padding:"30px",
fontSize:"17px",
color:"#64748b"
}}>
📭 No hay devoluciones registradas en este período.
</p>

) : (

<div style={{overflowX:"auto"}}>

<table style={{
width:"100%",
borderCollapse:"collapse",
fontSize:"15px",
background:"#fff"
}}>

<thead>

<tr style={{
background:"#1e293b",
color:"#fff"
}}>

<th style={{padding:"16px",textAlign:"left"}}>
CLIENTE
</th>

<th style={{padding:"16px",textAlign:"left"}}>
ENVASE
</th>

<th style={{padding:"16px",textAlign:"center"}}>
FECHA
</th>

<th style={{padding:"16px",textAlign:"center"}}>
CANTIDAD DEVUELTA
</th>

</tr>

</thead>

<tbody>

{historialFiltrado.map((d:any,i:number)=>(

<tr key={i} style={{
background:i%2===0 ? "#ffffff" : "#f1f5f9",
borderBottom:"1px solid #e2e8f0"
}}>

<td style={{
padding:"17px",
fontWeight:"bold",
color:"#1e293b"
}}>
{d.cliente}
</td>

<td style={{
padding:"17px",
color:"#475569"
}}>
🫙 {d.envase}
</td>

<td style={{
padding:"17px",
textAlign:"center",
color:"#475569"
}}>
{d.fecha}
</td>

<td style={{
padding:"17px",
textAlign:"center"
}}>

<span style={{
background:"#dcfce7",
color:"#166534",
padding:"9px 20px",
borderRadius:"8px",
fontWeight:"bold",
fontSize:"16px",
display:"inline-block"
}}>
-{d.cantidad}
</span>

</td>

</tr>

))}

</tbody>

</table>

</div>

)}

</div>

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
fontSize:"32px",
marginBottom:"30px"
}

const card: any = {
background:"#fff",
padding:"25px",
borderRadius:"14px",
maxWidth:"500px",
display:"flex",
flexDirection:"column",
gap:"15px",
boxShadow:"0 4px 10px rgba(0,0,0,0.08)"
}

const input={
padding:"12px",
border:"1px solid #ccc",
borderRadius:"8px",
fontSize:"15px"
}

const boton={
background:"#7c3aed",
color:"#fff",
border:"none",
padding:"14px",
borderRadius:"10px",
fontWeight:"bold",
cursor:"pointer",
fontSize:"15px"
}

const historialBox={
marginTop:"30px",
background:"#fff",
padding:"25px",
borderRadius:"14px",
boxShadow:"0 4px 10px rgba(0,0,0,0.08)"
}

const item={
display:"flex",
justifyContent:"space-between",
alignItems:"center",
padding:"15px 0",
borderBottom:"1px solid #e5e7eb"
}

const cantidadBox={
background:"#dcfce7",
padding:"10px 16px",
borderRadius:"10px",
fontWeight:"bold",
color:"#166534"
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
"use client"

import {useEffect,useRef,useState} from "react"
import * as XLSX from "xlsx"
import { supabase } from "../../../supabase"
import { PieChart, Pie, Cell, Tooltip, Legend } from "recharts"

export default function ReporteVentas(){

const canvasRef = useRef(null)

const hoy = new Date().toLocaleDateString("en-CA",{timeZone:"America/Guayaquil"})

const[fechaInicio,setFechaInicio]=useState(hoy)
const[fechaFin,setFechaFin]=useState(hoy)

const[totalCaja,setTotalCaja]=useState(0)
const[totalVentas,setTotalVentas]=useState(0)
const[totalCxc,setTotalCxc]=useState(0)

const[productoTop,setProductoTop]=useState("")
const[clienteTop,setClienteTop]=useState("")

const[dataPastel,setDataPastel]=useState([])

const[topClientes,setTopClientes]=useState([])

const[rankingProductos,setRankingProductos]=useState([])
const[ciudadFiltro,setCiudadFiltro]=useState("")
const[ciudades,setCiudades]=useState<any[]>([])
const [ventasDia,setVentasDia]=useState<any[]>([])
const [mostrarVentas,setMostrarVentas]=useState(false)
const [mostrarConfirmacion,setMostrarConfirmacion]=useState(false)
const [ventaSeleccionada,setVentaSeleccionada]=useState<any>(null)
const[resumenCiudad,setResumenCiudad]=useState<any[]>([])
const [mensaje,setMensaje]=useState("")
const [mostrarFiltrosVentas,setMostrarFiltrosVentas]=useState(false)

const [filtroEnvase,setFiltroEnvase]=useState("")
const [filtroPago,setFiltroPago]=useState("")
const [filtroOrigen,setFiltroOrigen]=useState("")
const [filtroProducto,setFiltroProducto]=useState("")
const [comprobantesUrl,setComprobantesUrl]=useState<any>({})
const [comprobanteAbierto,setComprobanteAbierto]=useState<any>({})
useEffect(()=>{
generarReporte()
},[fechaInicio,fechaFin,ciudadFiltro])

useEffect(()=>{
console.log(ventasDia)
},[ventasDia])

async function generarReporte(){

let ventas:any[] = []
let desde = 0
const bloque = 1000

while(true){

const { data, error } = await supabase
.from("ventas")
.select("*")
.order("id",{ascending:true})
.range(desde,desde + bloque - 1)

if(error){
console.error("ERROR CARGANDO VENTAS:",error)
break
}

if(!data || data.length===0) break

ventas = [...ventas,...data]

if(data.length < bloque) break

desde += bloque

}

let clientesSistema:any[] = []
let desdeClientes = 0
const bloqueClientes = 1000

while(true){

const { data: loteClientes, error } = await supabase
.from("clientes")
.select("*")
.order("id",{ascending:true})
.range(desdeClientes, desdeClientes + bloqueClientes - 1)

if(error){
console.log(error)
break
}

if(!loteClientes || loteClientes.length === 0) break

clientesSistema = [...clientesSistema, ...loteClientes]

if(loteClientes.length < bloqueClientes) break

desdeClientes += bloqueClientes

}

setCiudades([
...new Set(
clientesSistema
.map((c:any)=>c.ciudad)
.filter(Boolean)
)
])

let caja:any[] = []
let desdeCaja = 0
const bloqueCaja = 1000

while(true){

const { data: loteCaja, error } = await supabase
.from("caja")
.select("*")
.order("id",{ascending:true})
.range(desdeCaja, desdeCaja + bloqueCaja - 1)

if(error){
console.log(error)
break
}

if(!loteCaja || loteCaja.length === 0) break

caja = [...caja, ...loteCaja]

if(loteCaja.length < bloqueCaja) break

desdeCaja += bloqueCaja

}

let deudas:any[] = []
let desdeDeudas = 0
const bloqueDeudas = 1000

while(true){

const { data: loteDeudas, error } = await supabase
.from("deudas")
.select("*")
.order("id",{ascending:true})
.range(desdeDeudas, desdeDeudas + bloqueDeudas - 1)

if(error){
console.log(error)
break
}

if(!loteDeudas || loteDeudas.length === 0) break

deudas = [...deudas, ...loteDeudas]

if(loteDeudas.length < bloqueDeudas) break

desdeDeudas += bloqueDeudas

}

let productosConteo={}
let clientesConteo={}

let totalV=0
let totalReal=0
let totalPendiente=0

// FILTRO
let filtradas = ventas.filter(v=>{
if(!fechaInicio || !fechaFin) return false
return v.fecha >= fechaInicio && v.fecha <= fechaFin
})

// 📷 RECUPERAR FOTOGRAFÍAS DE TRANSFERENCIAS
const nuevasUrl:any = {}

const ventasConComprobante = filtradas.filter(
  v =>
    (v.pago === "transferencia" || v.pago === "mixto") &&
    v.comprobante_transferencia_path
)

for (const v of ventasConComprobante) {

  try {

    const { data, error } = await supabase
      .storage
      .from("comprobantes-transferencias")
      .createSignedUrl(
        v.comprobante_transferencia_path,
        3600
      )

    if (!error && data?.signedUrl) {
      nuevasUrl[v.id] = data.signedUrl
    }

  } catch (error) {
    console.error("Error recuperando fotografía:", error)
  }

}

setComprobantesUrl(nuevasUrl)

setVentasDia(filtradas)
console.log("VENTAS DEL DIA:", filtradas)
// 🔹 RECORRER VENTAS
filtradas.forEach(v=>{

let monto = Number(v.precio)*Number(v.cantidad)

// totales
totalV += monto

// SOLO PRODUCTOS / RANKING
if(!productosConteo[v.producto]) productosConteo[v.producto]=0
productosConteo[v.producto]+=Number(v.cantidad)

if(!clientesConteo[v.cliente]) clientesConteo[v.cliente]=0
clientesConteo[v.cliente]+=monto

})

// 🔹 DINERO REAL DESDE CAJA
let cajaFiltrada = caja.filter(c=>{
if(!fechaInicio || !fechaFin) return false
return c.fecha >= fechaInicio && c.fecha <= fechaFin && c.tipo==="ingreso"
})

cajaFiltrada.forEach(c=>{
totalReal += Number(c.monto)
})

// 🔹 CUENTAS POR COBRAR (PENDIENTES)
if(fechaInicio && fechaFin){

deudas.forEach((d:any)=>{

if(
d.estado==="pendiente" &&
d.fecha >= fechaInicio &&
d.fecha <= fechaFin
){
totalPendiente += Number(d.monto)
}

})

}

// SETS
setTotalVentas(totalV)
setTotalCaja(totalReal)
setTotalCxc(totalPendiente)

// TOP CLIENTES
let ranking = Object.entries(clientesConteo).sort((a,b)=>b[1]-a[1])
setTopClientes(ranking.slice(0,10))

// PRODUCTOS
let rankingProd = Object.entries(productosConteo).sort((a,b)=>b[1]-a[1])
if(ciudadFiltro){

let clientesCiudad = clientesSistema
.filter((c:any)=>
(c.ciudad || "").trim().toLowerCase()
===
(ciudadFiltro || "").trim().toLowerCase()
)
.map((c:any)=> c.nombre)

let resumen:any = {}

filtradas.forEach((v:any)=>{

if(clientesCiudad.includes(v.cliente)){

if(!resumen[v.producto]){
resumen[v.producto]=0
}

resumen[v.producto]+=Number(v.cantidad)

}

})

setResumenCiudad(
Object.entries(resumen)
.sort((a:any,b:any)=>b[1]-a[1])
)

}else{

setResumenCiudad([])

}
setRankingProductos(rankingProd)

setProductoTop(rankingProd[0]?.[0] || "-")
setClienteTop(ranking[0]?.[0] || "-")

let dataP = rankingProd.map(([nombre,valor])=>({
name:nombre,
value:valor
}))

setDataPastel(dataP)
}
// 🗑️ ELIMINAR COMPROBANTE DE UNA VENTA REVERTIDA
async function eliminarComprobanteVenta(venta:any){

  const ruta = venta?.comprobante_transferencia_path

  if(!ruta) return true

  const { error } = await supabase
    .storage
    .from("comprobantes-transferencias")
    .remove([ruta])

  if(error){
    console.error("Error eliminando comprobante:",error)
    return false
  }

  return true
}
async function revertirVenta(){

console.log("REVERTIR INICIADO")
console.log(ventaSeleccionada)

if(!ventaSeleccionada) return


// TRATAMIENTO EXCLUSIVO PARA VENTAS SOLO ENVASADO
const esSoloEnvasado =
!String(ventaSeleccionada.origen || "").trim() &&
!String(ventaSeleccionada.tipo_envase || "").trim()

if(esSoloEnvasado){

  // ELIMINAR INGRESO DE CAJA
  if(
    ventaSeleccionada.pago==="efectivo" ||
    ventaSeleccionada.pago==="transferencia" ||
    ventaSeleccionada.pago==="mixto"
  ){

    const {error:errorCaja}=await supabase
    .from("caja")
    .delete()
    .eq("venta_id",ventaSeleccionada.id)

    if(errorCaja){
      alert("Error eliminando el ingreso de caja: "+errorCaja.message)
      return
    }
  }

  // ELIMINAR DEUDA SI FUE FIADA O MIXTA
  if(
    ventaSeleccionada.pago==="fiado" ||
    ventaSeleccionada.pago==="mixto"
  ){

    const {error:errorDeuda}=await supabase
    .from("deudas")
    .delete()
    .eq("venta_id",ventaSeleccionada.id)

    if(errorDeuda){
      alert("Error eliminando la deuda: "+errorDeuda.message)
      return
    }
  }

  // ELIMINAR LA VENTA
  const {error:errorVenta}=await supabase
  .from("ventas")
  .delete()
  .eq("id",ventaSeleccionada.id)

  if(errorVenta){
    alert("Error eliminando la venta: "+errorVenta.message)
    return
  }
// 🗑️ ELIMINAR FOTO DEL COMPROBANTE
const comprobanteEliminado =
  await eliminarComprobanteVenta(ventaSeleccionada)

if(!comprobanteEliminado){
  console.log("La venta se revirtió, pero no se pudo eliminar su fotografía.")
}
  setMensaje("✅ Venta solo envasado revertida correctamente")

  setTimeout(()=>{
    setMensaje("")
    setMostrarConfirmacion(false)
    setVentaSeleccionada(null)
    generarReporte()
  },2000)

  return
}

const { data: inventarioData, error } = await supabase
.from("inventario")
.select("*")
.eq("id",1)
.single()

if(error){

alert("Error cargando inventario")

return

}

let inventario = inventarioData

let origen = ventaSeleccionada.origen

let clave = obtenerClaveInventario(
ventaSeleccionada.producto
)

let cantidad = Number(ventaSeleccionada.cantidad)

if(
!inventario[origen] ||
inventario[origen][clave] === undefined
){

alert("No se encontró el producto en el inventario.")

return

}

// DEVOLVER PRODUCTO AL INVENTARIO

inventario[origen][clave] += cantidad

// GUARDAR EL INVENTARIO ACTUALIZADO SIEMPRE

const { error: errorInventario } = await supabase
.from("inventario")
.update({
  [origen]: inventario[origen]
})
.eq("id",1)

if(errorInventario){

  alert("Error actualizando inventario")

  return

}

// DEVOLVER ENVASES VACÍOS SI ERA CAMBIO

if(
ventaSeleccionada.producto.toLowerCase().includes("20l") &&
ventaSeleccionada.tipo_envase==="cambio"
){

if(ventaSeleccionada.devolucion_manual){

inventario[origen]["botellon20llave_vacios"] -= Number(ventaSeleccionada.vacios_con_llave)

inventario[origen]["botellon20sin_llave_vacios"] -= Number(ventaSeleccionada.vacios_sin_llave)

}else{

if(
ventaSeleccionada.producto
.toLowerCase()
.includes("con llave")
){

inventario[origen]["botellon20llave_vacios"] -= cantidad

}else{

inventario[origen]["botellon20sin_llave_vacios"] -= cantidad

}

}

const { error:errorInventario2 } = await supabase
.from("inventario")
.update({
[origen]: inventario[origen]
})
.eq("id",1)

if(errorInventario2){

alert("Error devolviendo envases")

return

}

}

// SI ERA CAMBIO, ELIMINAR EL MOVIMIENTO DE DEVOLUCIÓN

if(ventaSeleccionada.tipo_envase==="cambio"){

await supabase
.from("envases_prestados")
.delete()
.eq("venta_id",ventaSeleccionada.id)

}

// ELIMINAR ENVASE PRESTADO

if(ventaSeleccionada.tipo_envase==="prestado"){

const { error } = await supabase
.from("envases_prestados")
.delete()
.eq("venta_id",ventaSeleccionada.id)

if(error){

alert("Error eliminando envase prestado")

return

}

}

// ELIMINAR ENVASE VENDIDO

if(ventaSeleccionada.tipo_envase==="vendido"){

const { error } = await supabase
.from("envases_vendidos")
.delete()
.eq("venta_id",ventaSeleccionada.id)

if(error){

alert("Error eliminando envase vendido")

return

}

}

if(
ventaSeleccionada.pago==="efectivo" ||
ventaSeleccionada.pago==="transferencia" ||
ventaSeleccionada.pago==="mixto"
){

await supabase
.from("caja")
.delete()
.eq("venta_id",ventaSeleccionada.id)

}

if(
ventaSeleccionada.pago==="fiado" ||
ventaSeleccionada.pago==="mixto"
){

await supabase
.from("deudas")
.delete()
.eq("venta_id",ventaSeleccionada.id)

}
// 🗑️ ELIMINAR FOTO DEL COMPROBANTE
const comprobanteEliminado =
  await eliminarComprobanteVenta(ventaSeleccionada)

if(!comprobanteEliminado){
  console.log("La venta se revirtió, pero no se pudo eliminar su fotografía.")
}
// ELIMINAR LA VENTA

const { error:errorVenta } = await supabase
.from("ventas")
.delete()
.eq("id",ventaSeleccionada.id)

if(errorVenta){

alert("Error eliminando la venta")

console.log(errorVenta)

return

}

setMensaje("✅ Venta revertida correctamente")

setTimeout(()=>{

setMensaje("")
setMostrarConfirmacion(false)
setVentaSeleccionada(null)
generarReporte()

},2000)

}

function obtenerClaveVacio(nombre:string){

nombre = nombre.toLowerCase()

if(nombre.includes("con llave"))
return "botellon20llave_vacios"

if(nombre.includes("sin llave"))
return "botellon20sin_llave_vacios"

return null

}

function obtenerClaveInventario(nombre:string){

nombre = nombre.toLowerCase()

if(nombre.includes("6000")) return "botella6000_llenos"

if(nombre.includes("1l")) return "botella1L_llenos"

if(nombre.includes("paca 15")) return "paca15"

if(nombre.includes("paca 24")) return "paca24"

if(nombre.includes("con llave")) return "botellon20llave_llenos"

if(nombre.includes("sin llave")) return "botellon20sin_llave_llenos"

if(nombre.includes("llave")) return "llave_botellon"

return null

}

// EXPORTAR
function exportarExcel(){

let datos = topClientes.map((c:any,index:number)=>({
Posicion:index+1,
Cliente:c[0],
Monto:c[1]
}))

let ws = XLSX.utils.json_to_sheet(datos)

let wb = XLSX.utils.book_new()

XLSX.utils.book_append_sheet(
wb,
ws,
"Top Clientes"
)

XLSX.writeFile(
wb,
"reporte_ventas.xlsx"
)

}

// UI
function medalla(i){
if(i===0) return "🥇"
if(i===1) return "🥈"
if(i===2) return "🥉"
return "•"
}

function barra(valor,max){
let ancho = (valor/max)*100
return {
width: ancho+"%",
background:"#22c55e",
height:"6px",
borderRadius:"6px"
}
}

let maxCliente = topClientes[0]?.[1] || 1
let maxProducto = rankingProductos[0]?.[1] || 1

const COLORS = ["#22c55e","#3b82f6","#f97316","#ef4444","#a855f7"]

const ventasFiltradas = ventasDia.filter((v:any)=>{

const cumpleEnvase =
!filtroEnvase ||

(
filtroEnvase === "cambio_personalizado"
?
v.tipo_envase === "cambio" &&
v.devolucion_manual === true
:
v.tipo_envase === filtroEnvase &&
(
filtroEnvase !== "cambio" ||
v.devolucion_manual !== true
)
)

const cumplePago =
!filtroPago ||
(v.pago || "").toLowerCase() === filtroPago

const cumpleOrigen =
!filtroOrigen ||
(v.origen || "").toLowerCase() === filtroOrigen

const cumpleProducto =

!filtroProducto ||

(v.producto || "").toLowerCase() === filtroProducto



return cumpleEnvase && cumplePago && cumpleOrigen && cumpleProducto

})

return(

<div style={contenedor}>

{mensaje && (

<div style={overlayMensaje}>

<div style={mensajeExito}>

{mensaje}

</div>

</div>

)}

<h1 style={titulo}>📊 REPORTE GENERAL DE VENTAS </h1>

<div style={filtros}>
<input type="date" value={fechaInicio} onChange={e=>setFechaInicio(e.target.value)} style={input}/>
<input type="date" value={fechaFin} onChange={e=>setFechaFin(e.target.value)} style={input}/>
<select
style={input}
value={ciudadFiltro}
onChange={(e)=>setCiudadFiltro(e.target.value)}
>

<option value="">
Todas las ciudades
</option>

{ciudades.map((c:any,i:number)=>(

<option key={i} value={c}>
{c}
</option>

))}

</select>
<button style={boton} onClick={exportarExcel}>⬇ Excel</button>
<button
style={boton}
onClick={()=>{
console.log("BOTON FUNCIONA")
setMostrarVentas(!mostrarVentas)
}}
>
🧾 Ver Ventas
</button>
</div>

{/* KPI */}
<div style={kpiGrid}>

<div style={kpi}>
<p style={label}>💰 Ventas Caja</p>
<h2 style={valor}>$ {totalCaja}</h2>
</div>

<div style={kpi}>
<p style={label}>📊 Ventas Totales</p>
<h2 style={valor}>$ {totalVentas}</h2>
</div>

<div style={kpi}>
<p style={label}>🧾 CxC Pendiente</p>
<h2 style={valor}>$ {totalCxc}</h2>
</div>

<div style={kpi}>
<p style={label}>🏆 Producto TOP</p>
<h3 style={valor}>{productoTop}</h3>
</div>

<div style={kpi}>
<p style={label}>👑 Cliente TOP</p>
<h3 style={valor}>{clienteTop}</h3>
</div>

</div>

{/* TOP CLIENTES */}
<div style={card}>
<h3 style={subtitulo}>🏆 Top Clientes</h3>

{topClientes.map((c,i)=>(
<div key={i} style={item}>
<div style={{flex:1}}>
<span>{medalla(i)} {c[0]}</span>
<div style={barra(c[1],maxCliente)}></div>
</div>
<b>$ {c[1]}</b>
</div>
))}

</div>

{/* PRODUCTOS */}
<div style={card}>
<h3 style={subtitulo}>📦 Ranking Productos</h3>

{rankingProductos.map((p,i)=>(
<div key={i} style={item}>
<div style={{flex:1}}>
<span>{p[0]}</span>
<div style={barra(p[1],maxProducto)}></div>
</div>
<b>{p[1]}</b>
</div>
))}

</div>
{ciudadFiltro && (

<div style={card}>

<h2>
🌎 Ventas por Ciudad: {ciudadFiltro}
</h2>

{resumenCiudad.length===0 ? (

<p>No existen ventas</p>

) : (

resumenCiudad.map((p:any,i:number)=>(

<div key={i} style={item}>

<b>{p[0]}</b>

<span>
{p[1]} unidades
</span>

</div>

))

)}

</div>

)}

{/* PIE */}
<div style={{background:"#fff",padding:"20px",borderRadius:"12px",marginTop:"20px"}}>
<PieChart width={400} height={400}>
<Pie data={dataPastel} cx="50%" cy="50%" outerRadius={120} dataKey="value">
{dataPastel.map((entry, index) => (
<Cell key={index} fill={COLORS[index % COLORS.length]} />
))}
</Pie>
<Tooltip />
<Legend />
</PieChart>
</div>
{mostrarVentas && (

<div style={card}>

<h2>🧾 Ventas encontradas</h2>

<button
style={{
...boton,
background:"#2563eb",
marginBottom:"15px"
}}
onClick={()=>setMostrarFiltrosVentas(!mostrarFiltrosVentas)}
>
🔎 Filtrar
</button>

{mostrarFiltrosVentas && (

<div style={filtrosVentas}>

<select
style={input}
value={filtroEnvase}
onChange={(e)=>setFiltroEnvase(e.target.value)}
>

<option value="">Todos los tipos de envase</option>
<option value="cambio">Cambio</option>
<option value="cambio_personalizado">Cambio Personalizado</option>
<option value="prestado">Prestado</option>
<option value="vendido">Vendido</option>

</select>


<select
style={input}
value={filtroPago}
onChange={(e)=>setFiltroPago(e.target.value)}
>

<option value="">Todos los pagos</option>
<option value="efectivo">Efectivo</option>
<option value="transferencia">Transferencia</option>
<option value="fiado">Fiado</option>
<option value="mixto">Mixto</option>

</select>


<select
style={input}
value={filtroOrigen}
onChange={(e)=>setFiltroOrigen(e.target.value)}
>

<option value="">Todos los orígenes</option>
<option value="vehiculo1">Vehículo 1</option>
<option value="vehiculo2">Vehículo 2</option>
<option value="empresa">Empresa</option>
<option value="dorita">Dorita</option>

</select>

<select

style={input}

value={filtroProducto}

onChange={(e)=>setFiltroProducto(e.target.value)}

>

<option value="">Todos los productos</option>

<option value="botellón 20l con llave">
Botellón 20L con llave
</option>

<option value="botellón 20l sin llave">
Botellón 20L sin llave
</option>

<option value="paca 15 botellas 600 ml">
Paca 15 botellas 600 ml
</option>


<option value="paca 24 botellas 600 ml">
Paca 24 botellas 600 ml
</option>

<option value="botella 1l">
Botella 1L
</option>

<option value="botella 6000 ml">
Botella 6000 ml
</option>

</select>


<button
style={{
...boton,
background:"#64748b"
}}
onClick={()=>{

setFiltroEnvase("")
setFiltroPago("")
setFiltroOrigen("")
setFiltroProducto("")

}}
>
🧹 Limpiar filtros
</button>

</div>

)}

{ventasFiltradas.length===0 ? (

<p>No existen ventas con los filtros seleccionados.</p>

) : (

ventasFiltradas.map((v:any,i:number)=>(

<div key={i} style={detalleVenta}>

<div>
  <b>{v.cliente}</b>
</div>

<div>
  📦 {v.producto}
</div>

{v.devolucion_manual === true && (

  <div style={{color:"#16a34a",fontWeight:"bold"}}>

    🫙 Envases recibidos:

    {Number(v.vacios_con_llave) > 0 && (
      <div>
        🔵 {v.vacios_con_llave} botellón(es) con llave
      </div>
    )}

    {Number(v.vacios_sin_llave) > 0 && (
      <div>
        ⚪ {v.vacios_sin_llave} botellón(es) sin llave
      </div>
    )}

  </div>

)}

<div>
Cantidad: {v.cantidad}
</div>

<div>
💲 ${v.total}
</div>

<div>
📅 {v.fecha}
</div>

<div>
📍 Origen: {v.origen || "-"}
</div>

<div>
🫙 Tipo envase: {v.tipo_envase || "-"}
</div>

<div>
💳 Pago: {v.pago || "-"}
</div>

{(v.pago === "transferencia" || v.pago === "mixto") &&
  v.comprobante_transferencia_path && (

  <div style={{
    width:"100%",
    marginTop:"8px"
  }}>

    <button
      type="button"
      onClick={()=>{
        setComprobanteAbierto((anterior:any)=>({
          ...anterior,
          [v.id]: !anterior[v.id]
        }))
      }}
      style={{
        background: comprobanteAbierto[v.id] ? "#64748b" : "#2563eb",
        color:"#fff",
        border:"none",
        padding:"9px 14px",
        borderRadius:"8px",
        cursor:"pointer",
        fontWeight:"bold"
      }}
    >
      {comprobanteAbierto[v.id]
        ? "🔼 Ocultar comprobante"
        : "📷 Ver comprobante"}
    </button>

    {comprobanteAbierto[v.id] && (

      <div style={{
        width:"100%",
        marginTop:"10px",
        padding:"12px",
        background:"#eff6ff",
        borderRadius:"10px",
        border:"1px solid #93c5fd"
      }}>

        {comprobantesUrl[v.id] ? (

          <img
            src={comprobantesUrl[v.id]}
            alt="Comprobante de transferencia"
            style={{
              width:"100%",
              maxWidth:"350px",
              maxHeight:"350px",
              objectFit:"contain",
              display:"block",
              borderRadius:"8px",
              background:"#fff"
            }}
          />

        ) : (

          <p>Fotografía no disponible.</p>

        )}

      </div>

    )}

  </div>

)}

<button
style={botonEliminar}
onClick={()=>{
setVentaSeleccionada(v)
setMostrarConfirmacion(true)
}}
>
🔄 Revertir venta
</button>

</div>

))

)}

</div>

)}
{mostrarConfirmacion && (

<div style={overlay}>

<div style={ventana}>

<h2>⚠️ Confirmar reversión</h2>

<p><b>Cliente:</b> {ventaSeleccionada?.cliente}</p>

<p><b>Producto:</b> {ventaSeleccionada?.producto}</p>

<p><b>Cantidad:</b> {ventaSeleccionada?.cantidad}</p>

<p><b>Total:</b> ${ventaSeleccionada?.total}</p>

<p><b>Origen:</b> {ventaSeleccionada?.origen}</p>

<p><b>Forma de pago:</b> {ventaSeleccionada?.pago}</p>

<p><b>Tipo envase:</b> {ventaSeleccionada?.tipo_envase}</p>

<p style={{color:"red",fontWeight:"bold"}}>

Esta operación revertirá completamente esta venta.

</p>

<div style={{display:"flex",gap:"15px",marginTop:"20px"}}>

<button
style={boton}
onClick={()=>setMostrarConfirmacion(false)}
>
Cancelar
</button>

<button
style={botonEliminar}
onClick={revertirVenta}
>
🔄 Revertir venta
</button>

</div>

</div>

</div>

)}
</div>
)
}

// ESTILOS

const contenedor={background:"#f8fafc",padding:"40px",color:"#111"}
const titulo={fontSize:"32px",marginBottom:"20px"}
const subtitulo={marginBottom:"10px"}

const filtros={display:"flex",gap:"10px",marginBottom:"20px"}

const input={padding:"10px",border:"1px solid #ccc",borderRadius:"6px"}

const boton={background:"#16a34a",color:"#fff",padding:"10px",border:"none",borderRadius:"6px"}

const kpiGrid={display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"15px",marginBottom:"20px"}

const kpi={background:"#fff",padding:"20px",borderRadius:"12px",boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}

const label={fontSize:"13px",color:"#6b7280"}
const valor={color:"#111"}

const card: any = {background:"#fff",padding:"20px",borderRadius:"12px",marginTop:"20px"}

const item={display:"flex",justifyContent:"space-between",marginBottom:"10px",gap:"10px"}

const detalleVenta={
display:"flex",
justifyContent:"space-between",
alignItems:"center",
padding:"12px",
borderBottom:"1px solid #e5e7eb",
gap:"15px",
flexWrap:"wrap" as const
}

const botonEliminar={
background:"#dc2626",
color:"#fff",
border:"none",
padding:"8px 14px",
borderRadius:"8px",
cursor:"pointer",
fontWeight:"bold"
}

const overlay={
position:"fixed" as const,
top:0,
left:0,
width:"100%",
height:"100%",
background:"rgba(0,0,0,0.55)",
display:"flex",
justifyContent:"center",
alignItems:"center",
zIndex:9999
}

const ventana={
background:"#fff",
padding:"30px",
borderRadius:"14px",
width:"520px",
boxShadow:"0 0 25px rgba(0,0,0,.35)"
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
zIndex:99999
}

const mensajeExito={
background:"#16a34a",
color:"#fff",
padding:"30px 45px",
borderRadius:"14px",
fontSize:"26px",
fontWeight:"bold",
boxShadow:"0 0 25px rgba(0,0,0,.4)"
}

const filtrosVentas={
display:"flex",
gap:"10px",
flexWrap:"wrap" as const,
marginBottom:"20px",
padding:"15px",
background:"#f1f5f9",
borderRadius:"10px"
}
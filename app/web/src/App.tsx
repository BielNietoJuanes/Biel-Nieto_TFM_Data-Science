import { useEffect, useMemo, useRef, useState } from "react";

type Municipio = { codigo: string; nombre: string; lat: number | null; lon: number | null };
type Serie = { periodo: string; renta: number | null; publicada: boolean };
type Estimacion = { periodo: string; renta: number };
type Detalle = {
  codigo: string; nombre: string; lat: number | null; lon: number | null; periodo: string;
  renta: number | null; ultimo_dato_publicado: number | null; variacion_interanual: number | null;
  percentil: number | null; serie: Serie[]; estimacion: Estimacion[] | null;
  fiabilidad: { nivel: string; trimestres_publicados: number }; mae: number; mape: number;
};
type MapaDato = { codigo: string; nombre: string; renta: number | null };

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const es = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const demo = new URLSearchParams(window.location.search).get("demo") === "1";

const stops = [[217, 240, 236], [143, 208, 201], [74, 155, 184], [63, 91, 169], [122, 46, 134], [178, 36, 95]];
function color(v: number | null) {
  if (v == null) return "#2B3D5E";
  const t = Math.max(0, Math.min(.9999, (v - 400) / 1000)) * 5;
  const i = Math.floor(t), f = t - i, a = stops[i], b = stops[i + 1];
  return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * f)).join(",")})`;
}
function P(lon: number, lat: number) { return [170 + (lon - .1) * 200, (42.95 - lat) * 200 * 1.34]; }
function inside(lon: number, lat: number) {
  const poly = [[3.32,42.32],[3.17,42.43],[2.95,42.47],[2.65,42.34],[2.35,42.40],[2.05,42.35],[1.95,42.43],[1.72,42.50],[1.45,42.43],[1.43,42.60],[1.30,42.72],[0.95,42.80],[0.72,42.86],[0.66,42.70],[0.70,42.50],[0.72,42.30],[0.55,42.05],[0.45,41.85],[0.35,41.65],[0.18,41.55],[0.16,41.30],[0.25,41.05],[0.30,40.80],[0.40,40.55],[0.55,40.52],[0.80,40.64],[0.90,40.72],[0.85,40.80],[1.05,41.05],[1.25,41.12],[1.55,41.20],[1.85,41.25],[2.17,41.38],[2.45,41.55],[2.78,41.67],[3.13,41.85],[3.20,42.10],[3.20,42.20]];
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [c, d] = poly[j];
    if ((b > lat) !== (d > lat) && lon < (c - a) * (lat - b) / (d - b) + a) r = !r;
  }
  return r;
}
function accent(s: string) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
const DEMO_MUNICIPIOS: Municipio[] = [
  { codigo:"17079", nombre:"Girona", lat:41.98319092, lon:2.824666339 },
  { codigo:"08019", nombre:"Barcelona", lat:41.3850639, lon:2.1734035 },
  { codigo:"43148", nombre:"Tarragona", lat:41.1188827, lon:1.2444909 },
  { codigo:"25040", nombre:"Lleida", lat:41.6175374, lon:0.6200146 },
  { codigo:"08188", nombre:"Vilassar de Mar", lat:41.505537, lon:2.392179 },
  { codigo:"08285", nombre:"Vilassar de Dalt", lat:41.520, lon:2.358 },
  { codigo:"08015", nombre:"Badalona", lat:41.450, lon:2.247 },
  { codigo:"08121", nombre:"Mataró", lat:41.538, lon:2.444 },
  { codigo:"17114", nombre:"Palafrugell", lat:41.917, lon:3.163 },
  { codigo:"17160", nombre:"Salt", lat:41.974, lon:2.792 },
  { codigo:"43014", nombre:"Amposta", lat:40.709, lon:0.578 },
  { codigo:"08217", nombre:"Vilanova i la Geltrú", lat:41.224, lon:1.726 },
  { codigo:"08101", nombre:"Manresa", lat:41.728, lon:1.823 },
  { codigo:"17033", nombre:"Figueres", lat:42.266, lon:2.961 },
  { codigo:"25201", nombre:"Balaguer", lat:41.791, lon:0.805 },
];
const DEMO_BASE_RENTAS: Record<string, number> = {
  "17079":842,"08019":1014,"43148":688,"25040":612,"08188":936,
  "08285":0,"08015":824,"08121":812,"17114":760,"17160":714,
  "43014":590,"08217":738,"08101":660,"17033":710,"25201":620,
};
function demoRenta(codigo: string, periodo: string) {
  const base = DEMO_BASE_RENTAS[codigo] ?? (560 + Number(codigo.slice(-3)) % 420);
  if (codigo === "08285") return null;
  const coincidencia = periodo.match(/^(\d{4})-Q([1-4])$/);
  if (!coincidencia) return base;
  const anio = Number(coincidencia[1]);
  const trimestre = Number(coincidencia[2]);
  const indice = (anio - 2019) * 4 + trimestre - 1;
  const tendencia = indice * (codigo === "08019" ? 5.2 : codigo === "17079" ? 4.1 : 3.1);
  const estacional = [3,-2,5,-1][trimestre-1];
  return Math.round((base + tendencia - (2025-2019)* (codigo === "08019" ? 5.2 : codigo === "17079" ? 4.1 : 3.1) + estacional)*10)/10;
}
function indiceTrimestre(periodo: string) {
  const coincidencia = periodo.match(/^(\d{4})-Q([1-4])$/);
  return coincidencia ? Number(coincidencia[1]) * 4 + Number(coincidencia[2]) - 1 : NaN;
}
function textoTrimestre(indice: number) {
  const anio = Math.floor(indice / 4);
  const trimestre = indice % 4 + 1;
  return `${anio}-Q${trimestre}`;
}
function distanciaAprox(a: string, b: string) {
  const aa = accent(a), bb = accent(b);
  const fila = Array.from({ length: bb.length + 1 }, (_, i) => i);
  for (let i = 1; i <= aa.length; i++) {
    let diagonal = fila[0];
    fila[0] = i;
    for (let j = 1; j <= bb.length; j++) {
      const anterior = fila[j];
      fila[j] = Math.min(
        fila[j] + 1,
        fila[j - 1] + 1,
        diagonal + (aa[i - 1] === bb[j - 1] ? 0 : 1),
      );
      diagonal = anterior;
    }
  }
  return fila[bb.length];
}

export function App() {
  const parametros = new URLSearchParams(window.location.search);
  const periodoUrl = parametros.get("periodo");
  const municipioUrl = parametros.get("municipio");
  useEffect(() => {
    const ajustarLienzo = () => {
      const lienzo = document.querySelector<HTMLElement>(".canvas");
      if (!lienzo) return;
      const escala = Math.min(window.innerWidth / 1600, window.innerHeight / 1130);
      lienzo.style.transform = `scale(${escala})`;
    };
    ajustarLienzo();
    window.addEventListener("resize", ajustarLienzo);
    return () => window.removeEventListener("resize", ajustarLienzo);
  }, []);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [periodos, setPeriodos] = useState<string[]>([]);
  const [periodo, setPeriodo] = useState(periodoUrl ?? "2025-Q2");
  const [codigo, setCodigo] = useState(municipioUrl ?? "17079");
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [mapa, setMapa] = useState<MapaDato[]>([]);
  const [query, setQuery] = useState("");
  const [sugerencias, setSugerencias] = useState<Municipio[]>([]);
  const [sinResultados, setSinResultados] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [apiCaida, setApiCaida] = useState(false);
  const [favoritos, setFavoritos] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("favoritos-municipios") ?? "[]"); }
    catch { return []; }
  });
  const [copiado, setCopiado] = useState(false);
  const [panelFavoritos, setPanelFavoritos] = useState(false);
  const buscadorRef = useRef<HTMLInputElement>(null);
  const [mapScale, setMapScale] = useState(1);
  const [hoverMapPoint, setHoverMapPoint] = useState<{
    x: number;
    y: number;
    nombre: string;
    renta: number | null;
  } | null>(null);
  const [soloConDato, setSoloConDato] = useState(false);
  const [chartHover, setChartHover] = useState<{x:number;y:number;texto:string}|null>(null);
  const [stateActiva, setStateActiva] = useState<"unpublished"|"low"|"empty"|null>(null);
  const [demoSeleccionado, setDemoSeleccionado] = useState<Municipio>({
    codigo: "17079",
    nombre: "Girona",
    lat: 41.9832,
    lon: 2.8247,
  });
  const catalogoMunicipios = demo
    ? (municipios.length ? municipios : DEMO_MUNICIPIOS)
    : municipios;

  useEffect(() => {
    if (demo) {
      setPeriodos([
        "2019-Q1","2019-Q2","2019-Q3","2019-Q4",
        "2020-Q1","2020-Q2","2020-Q3","2020-Q4",
        "2021-Q1","2021-Q2","2021-Q3","2021-Q4",
        "2022-Q1","2022-Q2","2022-Q3","2022-Q4",
        "2023-Q1","2023-Q2","2023-Q3","2023-Q4",
        "2024-Q1","2024-Q2","2024-Q3","2024-Q4",
        "2025-Q1","2025-Q2","2025-Q3","2025-Q4",
        "2026-Q1","2026-Q2",
      ]);
      if (periodoUrl && ["2019-Q1","2019-Q2","2019-Q3","2019-Q4","2020-Q1","2020-Q2","2020-Q3","2020-Q4","2021-Q1","2021-Q2","2021-Q3","2021-Q4","2022-Q1","2022-Q2","2022-Q3","2022-Q4","2023-Q1","2023-Q2","2023-Q3","2023-Q4","2024-Q1","2024-Q2","2024-Q3","2024-Q4","2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2"].includes(periodoUrl)) setPeriodo(periodoUrl);
      if (municipioUrl) {
        const municipio=DEMO_MUNICIPIOS.find(m=>m.codigo===municipioUrl);
        if (municipio) setDemoSeleccionado(municipio);
      }
      fetch(`${API}/api/municipios`)
        .then(respuesta => {
          if (!respuesta.ok) throw new Error("No se pudo cargar el catálogo de municipios");
          return respuesta.json() as Promise<Municipio[]>;
        })
        .then(lista => {
          setMunicipios(lista);
          const inicial = lista.find(m => m.codigo === (municipioUrl ?? "17079"));
          if (inicial) setDemoSeleccionado(inicial);
        })
        .catch(() => setMunicipios(DEMO_MUNICIPIOS))
        .finally(() => setCargando(false));
      return;
    }
    (async () => {
      try {
        setCargando(true);
        const [mr, pr, mp] = await Promise.all([
          fetch(`${API}/api/municipios`), fetch(`${API}/api/meta`), fetch(`${API}/api/mapa?periodo=2025-Q2`)
        ]);
        if (!mr.ok || !pr.ok || !mp.ok) throw new Error("API no disponible");
        setMunicipios(await mr.json());
        const meta = await pr.json();
        setPeriodos(meta.periodos);
        if (!periodoUrl || !meta.periodos.includes(periodoUrl)) setPeriodo(meta.ultimo_periodo);
        setMapa(await mp.json());
        setApiCaida(false);
      } catch {
        setApiCaida(true);
      } finally { setCargando(false); }
    })();
  }, []);

  useEffect(() => {
    if (demo) return;
    if (!periodo) return;
    (async () => {
      try {
        setCargando(true);
        const [md, mm] = await Promise.all([
          fetch(`${API}/api/municipios/${codigo}?periodo=${periodo}`),
          fetch(`${API}/api/mapa?periodo=${periodo}`)
        ]);
        if (md.status === 404) {
          setDetalle(null);
          setApiCaida(false);
          setSinResultados(true);
          setCargando(false);
          return;
        }
        if (!md.ok) throw new Error("API no disponible");
        setDetalle(await md.json());
        setMapa(mm.ok ? await mm.json() : []);
        setApiCaida(false);
      } catch { setDetalle(null); setApiCaida(true); }
      finally { setCargando(false); }
    })();
  }, [codigo, periodo, demo]);

  function buscar(valor: string) {
    setQuery(valor);
    if (!valor.trim()) { setSugerencias([]); setSinResultados(false); return; }
    const n = accent(valor);
    const base = catalogoMunicipios;
    const exactas = base.filter(m => accent(m.nombre).startsWith(n));
    const incluidas = base.filter(m => accent(m.nombre).includes(n));
    const candidatas = (exactas.length ? exactas : incluidas).length
      ? (exactas.length ? exactas : incluidas)
      : base
          .map(m => ({ m, distancia: distanciaAprox(n, accent(m.nombre)) }))
          .sort((a, b) => a.distancia - b.distancia)
          .filter(({ distancia }) => distancia <= Math.max(3, Math.round(n.length * 0.45)))
          .map(({ m }) => m);
    setSugerencias(candidatas.slice(0, 6));
    setSinResultados(candidatas.length === 0);
  }
  function seleccionar(m: Municipio) {
    if (demo) setDemoSeleccionado(m);
    setCodigo(m.codigo); setQuery(""); setSugerencias([]);
    setSinResultados(false);
  }

  function limpiarBusqueda() {
    setQuery("");
    setSugerencias([]);
    setSinResultados(false);
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("municipio", codigo);
    url.searchParams.set("periodo", periodo);
    window.history.replaceState({}, "", url);
  }, [codigo, periodo]);

  useEffect(() => {
    const atajo = (evento: KeyboardEvent) => {
      if (evento.key === "/" && document.activeElement?.tagName !== "INPUT") {
        evento.preventDefault();
        buscadorRef.current?.focus();
      }
    };
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);

  function alternarFavorito() {
    setFavoritos(actuales => {
      const existe = actuales.includes(codigo);
      const siguiente = existe ? actuales.filter(item => item !== codigo) : [...actuales, codigo];
      localStorage.setItem("favoritos-municipios", JSON.stringify(siguiente));
      return siguiente;
    });
  }

  async function compartirVista() {
    const datos = { title: "Observatorio del alquiler", text: `${nombre} · ${periodoLabel}`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(datos);
      else {
        await navigator.clipboard.writeText(window.location.href);
        setCopiado(true);
        window.setTimeout(() => setCopiado(false), 1800);
      }
    } catch {
      // El usuario puede cancelar el diálogo sin cambiar el estado de la vista.
    }
  }

  function descargarSerie() {
    if (!detalle) return;
    const filas = [
      ["periodo", "renta_publicada", "tipo"],
      ...detalle.serie.map(punto => [
        punto.periodo,
        punto.renta == null ? "" : String(punto.renta),
        punto.publicada ? "publicada" : "no publicada",
      ]),
      ...(detalle.estimacion ?? []).map(punto => [punto.periodo, String(punto.renta), "estimacion"]),
    ];
    const csv = filas.map(fila => fila.map(valor => `"${String(valor).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff"+csv], { type:"text/csv;charset=utf-8" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `renta_${detalle.codigo}_${detalle.periodo}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  const mapaPorCodigo = useMemo(() => new Map(mapa.map(m => [m.codigo, m.renta])), [mapa]);

  const puntos = useMemo(() => {
    const out: {x:number;y:number;codigo:string|null;renta:number|null}[] = [];
    let row = 0;
    for (let lat = 42.88; lat > 40.5; lat -= .0335) {
      row++;
      for (let lon = .14 + (row % 2) * .0225; lon < 3.35; lon += .045) {
        if (!inside(lon, lat)) continue;
        const [x, y] = P(lon, lat);
        if (demo) {
          let mejor: Municipio | null = null, dist = Infinity;
          for (const municipio of catalogoMunicipios) {
            if (municipio.lon == null || municipio.lat == null) continue;
            const distancia = Math.hypot((lon-municipio.lon)*.747,lat-municipio.lat);
            if (distancia < dist) { dist = distancia; mejor = municipio; }
          }
          out.push({
            x,y,
            codigo:mejor?.codigo??null,
            renta:mejor ? demoRenta(mejor.codigo,periodo) : null,
          });
        } else {
          let mejor: Municipio | null = null, dist = Infinity;
          for (const m of municipios) {
            if (m.lon == null || m.lat == null) continue;
            const d = Math.hypot((lon-m.lon)*.747, lat-m.lat);
            if (d < dist) { dist = d; mejor = m; }
          }
          out.push({x,y,codigo:mejor?.codigo ?? null,renta:mejor ? mapaPorCodigo.get(mejor.codigo) ?? null : null});
        }
      }
    }
    return out;
  }, [catalogoMunicipios, mapaPorCodigo, demo, periodo]);

  const nombre = demo ? demoSeleccionado.nombre : detalle?.nombre ?? "Cargando municipio";
  const renta = demo
    ? demoRenta(demoSeleccionado.codigo, periodo)
    : detalle?.renta ?? null;
  const variacion = demo
    ? (()=> {
        if (renta == null) return null;
        const año = Number(periodo.slice(0,4));
        const anterior = demoRenta(demoSeleccionado.codigo, `${año-1}-${periodo.slice(5)}`);
        return anterior == null ? null : Math.round((renta-anterior)/anterior*1000)/10;
      })()
    : detalle?.variacion_interanual ?? null;
  const percentil = demo
    ? (()=> {
        if (renta == null) return null;
        const valores = catalogoMunicipios
          .map(m=>demoRenta(m.codigo, periodo))
          .filter((v): v is number=>v!=null);
        return Math.round(valores.filter(v=>v<renta).length/valores.length*100);
      })()
    : detalle?.percentil ?? null;
  const mae = demo ? 75 : detalle?.mae ?? null;
  const mape = demo ? 10 : detalle?.mape ?? null;

  function Chart() {
    const observaciones = demo
      ? periodos
          .filter(p=>indiceTrimestre(p)<=indiceTrimestre(periodo))
          .map(p=>({periodo:p,renta:demoRenta(demoSeleccionado.codigo,p),publicada:demoRenta(demoSeleccionado.codigo,p)!=null}))
      : (detalle?.serie ?? []);
    const estimaciones = demo
      ? (renta==null ? [] : [1,2].map(paso=>{
          const fecha=textoTrimestre(indiceTrimestre(periodo)+paso);
          const valor=demoRenta(demoSeleccionado.codigo,fecha);
          return {periodo:fecha,renta:valor??renta};
        }))
      : (detalle?.estimacion ?? []);
    if (!observaciones.length) return <div className="chart-empty">Sin serie publicada disponible.</div>;

    const todos = [
      ...observaciones.map(p=>({periodo:p.periodo,renta:p.renta,tipo:"publicada" as const})),
      ...estimaciones.map(p=>({periodo:p.periodo,renta:p.renta,tipo:"estimada" as const})),
    ].sort((a,b)=>indiceTrimestre(a.periodo)-indiceTrimestre(b.periodo));
    const primero=indiceTrimestre(todos[0].periodo);
    const ultimo=indiceTrimestre(todos[todos.length-1].periodo);
    const cantidad=ultimo-primero+1;
    const L=48,R=12,T=16,B=44,W=620-L-R,H=360-T-B;
    const x=(indice:number)=>L+(indice-primero)*W/Math.max(1,cantidad-1);
    const valores=todos.map(p=>p.renta).filter((v):v is number=>v!=null);
    if (!valores.length) return <div className="chart-empty">No hay rentas publicadas para este municipio.</div>;
    const margen=Math.max(40,(Math.max(...valores)-Math.min(...valores))*.12);
    const minimo=Math.floor((Math.min(...valores)-margen)/100)*100;
    const maximo=Math.ceil((Math.max(...valores)+margen)/100)*100;
    const y=(valor:number)=>T+(maximo-valor)/(maximo-minimo||1)*H;
    const observadas=new Map(observaciones.map(p=>[indiceTrimestre(p.periodo),p]));
    const ultimaObservacion=indiceTrimestre(observaciones[observaciones.length-1].periodo);
    const ticks=Array.from({length:5},(_,i)=>minimo+(maximo-minimo)*i/4);

    return <svg width="620" height="360" viewBox="0 0 620 360" aria-label="Evolución trimestral de la renta">
      {ticks.map(v=><g key={v}>
        <line x1={L} x2={610} y1={y(v)} y2={y(v)} stroke="#D3DCE4"/>
        <text x={L-8} y={y(v)+4} textAnchor="end" fill="#5B6B82" fontSize="12">{es.format(v)}</text>
      </g>)}
      {mae!=null && estimaciones.length>0 && <polygon
        points={[
          ...estimaciones.map(p=>`${x(indiceTrimestre(p.periodo))},${y(p.renta+mae)}`),
          ...[...estimaciones].reverse().map(p=>`${x(indiceTrimestre(p.periodo))},${y(p.renta-mae)}`),
        ].join(" ")}
        fill="#B2245F"
        fillOpacity=".15"
      />}
      {Array.from({length:cantidad-1},(_,i)=> {
        const idx=primero+i;
        const inicio=observadas.get(idx), fin=observadas.get(idx+1);
        if (inicio?.renta==null || fin?.renta==null) return null;
        return <line key={`obs-${idx}`} x1={x(idx)} y1={y(inicio.renta)} x2={x(idx+1)} y2={y(fin.renta)} stroke="#12203A" strokeWidth="2.4"/>;
      })}
      {estimaciones.map((p,i)=>{
        const inicio=i===0 ? observadas.get(ultimaObservacion) : estimaciones[i-1];
        if (!inicio || inicio.renta==null) return null;
        return <line key={`pred-${p.periodo}`} x1={x(indiceTrimestre(inicio.periodo))} y1={y(inicio.renta)} x2={x(indiceTrimestre(p.periodo))} y2={y(p.renta)} stroke="#B2245F" strokeWidth="2" strokeDasharray="5 4"/>;
      })}
      {observaciones.map(p=>{
        const idx=indiceTrimestre(p.periodo);
        if (p.renta==null) return null;
        return <circle key={p.periodo} cx={x(idx)} cy={y(p.renta)} r="3.7" fill="#12203A"
          onMouseEnter={()=>setChartHover({x:x(idx),y:y(p.renta!),texto:`${p.periodo} · ${es.format(p.renta!)} € publicados`})}
          onMouseLeave={()=>setChartHover(null)}
        />;
      })}
      {estimaciones.map(p=>{
        const idx=indiceTrimestre(p.periodo);
        return <circle key={p.periodo} cx={x(idx)} cy={y(p.renta)} r="4" fill="#EEF2F5" stroke="#B2245F" strokeWidth="2"
          onMouseEnter={()=>setChartHover({x:x(idx),y:y(p.renta),texto:`${p.periodo} · ${es.format(p.renta)} € estimados`})}
          onMouseLeave={()=>setChartHover(null)}
        />;
      })}
      {Array.from({length:cantidad},(_,i)=>{
        const idx=primero+i;
        const etiqueta=textoTrimestre(idx);
        const trimestre=Number(etiqueta.slice(-1));
        return <g key={etiqueta}>
          <line x1={x(idx)} x2={x(idx)} y1={T+H} y2={T+H+3} stroke="#5B6B82"/>
          {cantidad<=40 && <text x={x(idx)} y={T+H+14} textAnchor="middle" fill="#5B6B82" fontSize="8">{`T${trimestre}`}</text>}
          {trimestre===1 && <text x={x(idx)} y={T+H+32} textAnchor={idx===primero?"start":"middle"} fill="#5B6B82" fontSize="10">{etiqueta.slice(0,4)}</text>}
        </g>;
      })}
      {periodo && indiceTrimestre(periodo)>=primero && indiceTrimestre(periodo)<=ultimo && observadas.has(indiceTrimestre(periodo)) && observadas.get(indiceTrimestre(periodo))?.renta!=null && <line
        x1={x(indiceTrimestre(periodo))} x2={x(indiceTrimestre(periodo))}
        y1={T} y2={T+H} stroke="#F4B942" strokeDasharray="3 4"
      />}
      {chartHover && <g pointerEvents="none">
        <rect x={Math.max(L,Math.min(458,chartHover.x-70))} y={Math.max(2,chartHover.y-32)} width="150" height="24" rx="5" fill="#12203A"/>
        <text x={Math.max(L+75,Math.min(533,chartHover.x+5))} y={Math.max(18,chartHover.y-16)} textAnchor="middle" fill="#fff" fontSize="11">{chartHover.texto}</text>
      </g>}
    </svg>;
  }

  const periodoLabel = periodo ? `${periodo.slice(-1)}º trimestre ${periodo.slice(0,4)}` : "";

  return <div className="viewport"><main className="canvas">
    <div className="app">
      <section className="map">
        <h1>Observatorio del alquiler</h1>
        <div className="sub">Renta media mensual por municipio en Cataluña</div>
        <div className="search-wrap">
          <input
            ref={buscadorRef}
            value={query}
            onChange={e=>buscar(e.target.value)}
            onFocus={()=>{
              if (query || favoritos.length === 0) return;
              const base = catalogoMunicipios;
              setSugerencias(base.filter(m => favoritos.includes(m.codigo)).slice(0,6));
            }}
            onKeyDown={e=>{
              if (e.key==="Enter" && sugerencias[0]) seleccionar(sugerencias[0]);
              if (e.key==="Escape") limpiarBusqueda();
              if (e.key==="ArrowDown" && sugerencias[0]) seleccionar(sugerencias[0]);
            }}
            placeholder={nombre+"  Buscar municipio"}
            aria-label="Buscar municipio"
          />
          {query && <button className="clear-search" type="button" onClick={limpiarBusqueda} aria-label="Limpiar búsqueda">×</button>}
          {(sugerencias.length>0 || sinResultados) && <div className="suggestions">
            {sugerencias.map(m=><button key={m.codigo} onClick={()=>seleccionar(m)}>{m.nombre}</button>)}
            {sinResultados && <div className="no-results">Sin resultados · prueba «Vilassar de Mar»</div>}
          </div>}
        </div>
        <div className="map-controls" aria-label="Controles del mapa">
          <button type="button" title="Acercar" onClick={()=>setMapScale(v=>Math.min(1.35,v+.15))}>+</button>
          <button type="button" title="Alejar" onClick={()=>setMapScale(v=>Math.max(.85,v-.15))}>−</button>
          <button type="button" title="Restablecer vista" onClick={()=>{setMapScale(1);setSoloConDato(false);}}>⌂</button>
          <button type="button" title={soloConDato?"Mostrar municipios sin dato":"Ocultar municipios sin dato"} className={soloConDato?"active":""} onClick={()=>setSoloConDato(v=>!v)}>◆</button>
        </div>
        <svg id="dots" width="880" height="660" viewBox="0 0 880 660">
          <g style={{transform:`scale(${mapScale})`,transformOrigin:"440px 330px",transition:"transform 180ms ease"}}>
          {puntos.filter(p=>!soloConDato || p.renta!=null).map((p,i)=><circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="3.3"
            fill={color(p.renta)}
            opacity=".95"
            role="button"
            tabIndex={-1}
            aria-label="Seleccionar municipio cercano"
            onMouseEnter={()=> {
              if (demo) {
                const municipio=catalogoMunicipios.find(m=>m.codigo===p.codigo);
                setHoverMapPoint({
                  x:p.x,y:p.y,nombre:municipio?.nombre??"Municipio cercano",
                  renta:p.renta
                });
              } else {
                const municipio=municipios.find(m=>m.codigo===p.codigo);
                setHoverMapPoint({
                  x:p.x,y:p.y,nombre:municipio?.nombre??"Municipio",
                  renta:p.renta
                });
              }
            }}
            onMouseLeave={()=>setHoverMapPoint(null)}
            onClick={()=>p.codigo&&seleccionar(
              demo
                ? catalogoMunicipios.find(m=>m.codigo===p.codigo)!
                : {codigo:p.codigo,nombre:"",lat:null,lon:null}
            )}
          />)}
          {(demo || detalle?.lat != null) && (()=> {
            const lon=demo ? (demoSeleccionado.lon??2.8247) : detalle!.lon!;
            const lat=demo ? (demoSeleccionado.lat??41.9832) : detalle!.lat!;
            const [x,y]=P(lon,lat);
            return <circle cx={x} cy={y} r="13" fill="none" stroke="#F4B942" strokeWidth="2.5" pointerEvents="none"/>;
          })()}
          {[["Girona","17079",2.82,41.98,18,-12],["Barcelona","08019",2.17,41.39,-84,-2],["Tarragona","43148",1.25,41.12,-86,8],["Lleida","25040",.62,41.62,-48,-12]].map(([t,codigoCiudad,lon,lat,dx,dy])=>{
            const [x,y]=P(lon as number,lat as number);
            return <text
              key={t as string}
              x={x+(dx as number)}
              y={y+(dy as number)}
              fill="#fff"
              fontSize="13"
              fontWeight="600"
              stroke="#0C1830"
              strokeWidth="4"
              paintOrder="stroke"
              className="city-label"
              onClick={()=>seleccionar({
                codigo:String(codigoCiudad),
                nombre:String(t),
                lat:lat as number,
                lon:lon as number,
              })}
            >{t as string}</text>
          })}
          </g>
        </svg>
        {hoverMapPoint && <div className="map-tooltip" style={{left:Math.min(720,hoverMapPoint.x+6),top:90+hoverMapPoint.y-36}}>
          <b>{hoverMapPoint.nombre}</b>
          <span>{hoverMapPoint.renta==null?"Sin dato":`${es.format(hoverMapPoint.renta)} €/mes`}</span>
        </div>}
        <div className="legend"><p>Renta media del alquiler</p><div className="bar"></div><div className="t"><span>400 €</span><span>900 €</span><span>1.400 €/mes</span></div></div>
        <div className="time"><b>{periodoLabel}</b><input className="quarter" type="range" min="0" max={Math.max(0,periodos.length-1)} value={Math.max(0,periodos.indexOf(periodo))} onChange={e=>setPeriodo(periodos[Number(e.target.value)])} onKeyDown={e=>{
          const indice=periodos.indexOf(periodo);
          if (e.key==="ArrowLeft" && indice>0) setPeriodo(periodos[indice-1]);
          if (e.key==="ArrowRight" && indice<periodos.length-1) setPeriodo(periodos[indice+1]);
        }}/><small><span>{periodos[0]?.slice(0,4)??"2014"}</span><span>{periodos.at(-1)?.slice(0,4)??"2026"}</span></small></div>
      </section>
      <section className="side">
        {demo && <button type="button" className="tag" title="Volver al modo real" onClick={()=>window.location.assign(window.location.pathname)}>Datos ilustrativos</button>}
        <div className="side-actions">
          <button type="button" className={favoritos.includes(codigo)?"favorite active":"favorite"} onClick={alternarFavorito} aria-label={favoritos.includes(codigo)? "Eliminar de favoritos":"Añadir a favoritos"} title={favoritos.includes(codigo)? "Eliminar de favoritos":"Añadir a favoritos"}>★</button>
          <button type="button" className="share" onClick={compartirVista} title="Compartir vista">↗</button>
          {favoritos.length>0 && <button type="button" className="favorites" onClick={()=>setPanelFavoritos(!panelFavoritos)} title="Ver favoritos">Favoritos {favoritos.length}</button>}
        </div>
        {copiado && <div className="copied">Enlace copiado</div>}
        {panelFavoritos && <div className="favorites-panel">
          {favoritos.map(item => {
            const municipio = demo
              ? catalogoMunicipios.find(m=>m.codigo===item)
              : municipios.find(m=>m.codigo===item);
            return municipio ? <button type="button" key={item} onClick={()=>{seleccionar(municipio);setPanelFavoritos(false);}}>{municipio.nombre}</button> : null;
          })}
        </div>}
        {apiCaida ? <div className="api-error"><h2>API caída</h2><p>Faltan datos o no responde la API. Ejecuta el backend con:</p><code>python -m uvicorn api.main:app --reload --port 8000</code></div> :
        cargando ? <div className="loading"><h2>Cargando…</h2></div> :
        !detalle && !demo ? <div className="loading"><h2>Sin resultados</h2><p>No encontramos el municipio seleccionado.</p></div> :
        <>
          <h2>{nombre}</h2>
          <div className="lab">Renta media del alquiler, {periodoLabel}</div>
          <div className="big">{renta==null?<b>Sin dato</b>:<><b>{es.format(renta)}</b><u>€ al mes</u></>} {variacion!=null&&<span className="d">{variacion>=0?"+":""}{es.format(variacion).replace(",",".")} % en un año</span>}</div>
          {renta!=null&&percentil!=null&&<div className="rank">Más cara que el {es.format(percentil)} % de los municipios con dato publicado</div>}
          {renta==null&&<div className="unpublished">Renta no publicada. Se conserva el último dato disponible si existe.</div>}
          <div className="chart"><h3>Cómo ha evolucionado</h3><p>Renta publicada y estimación del modelo para los próximos trimestres</p><Chart/></div>
          {(detalle?.fiabilidad.nivel==="baja" || (demo && demoSeleccionado.codigo==="08285"))&&<div className="low">Fiabilidad baja: menos de 8 trimestres publicados. La estimación se oculta.</div>}
          {!demo && detalle && <button className="download" type="button" onClick={descargarSerie}>Descargar serie CSV</button>}
          {mae!=null&&mape!=null&&<div className="note">Estimación orientativa: en el periodo de prueba el modelo se equivoca de media {es.format(mae)} € (error del {es.format(mape)} %). No es el precio de una vivienda concreta.</div>}
        </>}
      </section>
    </div>
    <div className="states">
      <button type="button" className={stateActiva==="unpublished"?"active":""} onClick={()=>setStateActiva(stateActiva==="unpublished"?null:"unpublished")}><div className="h"><svg width="24" height="24"><circle cx="12" cy="12" r="6" fill="#EEF2F5" stroke="#B2245F" strokeWidth="2" strokeDasharray="3 2"/></svg><h4>Renta no publicada</h4></div><p>El municipio no publica este trimestre por confidencialidad. Mostramos el último dato y la estimación del modelo, marcada con un círculo hueco.</p></button>
      <button type="button" className={stateActiva==="low"?"active":""} onClick={()=>{setStateActiva(stateActiva==="low"?null:"low");if(demo)seleccionar({codigo:"08285",nombre:"Vilassar de Dalt",lat:41.519,lon:2.358});}}><div className="h"><span className="chip">Fiabilidad baja</span></div><p>Menos de 8 trimestres con dato publicado. La estimación se oculta y se explica por qué; el histórico sigue visible.</p></button>
      <button type="button" className={stateActiva==="empty"?"active":""} onClick={()=>{setStateActiva(stateActiva==="empty"?null:"empty");setQuery("Vilass");buscar("Vilass");buscadorRef.current?.focus();}}><div className="h"><h4>Sin resultados</h4></div><p>No encontramos «Vilass». ¿Quizá Vilassar de Mar? Sugerimos municipios parecidos en lugar de una pantalla vacía.</p></button>
    </div>
    <div className="ft">Fuente: <a href="https://analisi.transparenciacatalunya.cat/Habitatge/Preu-mitj-del-lloguer-d-habitatges-per-municipi/qww9-bvhh" target="_blank" rel="noreferrer">Precio medio del alquiler de viviendas por municipio (INCASÒL, datos abiertos Generalitat)</a>. Error del modelo: MAE {demo?"75,32":detalle?detalle.mae.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2}):"—"} € y MAPE {demo?"10,13":detalle?detalle.mape.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2}):"—"} % en el conjunto de prueba.</div>
  </main></div>;
}

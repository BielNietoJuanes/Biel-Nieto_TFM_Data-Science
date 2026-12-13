# Entrega 04 — Diseño del frontal y experiencia de usuario

**Proyecto:** Observatorio de la asequibilidad del alquiler en Cataluña  
**Fase:** 3 — Diseño del frontal  
**Estado:** diseño definido e implementado. El mockup sigue disponible como referencia visual estática y la aplicación funcional se encuentra en la Entrega 05.

## Mockup de la pantalla principal

[![Mockup de la pantalla principal](../img/04_mockup_pantalla_principal.png)](../mockup/index.html)

El archivo fuente está en [`docs/mockup/index.html`](../mockup/index.html) y se puede abrir directamente en un navegador.

> **Datos ilustrativos:** todos los valores y el periodo de la ficha de Girona, su evolución y los puntos y colores del mapa son ejemplos visuales, no observaciones verificadas del conjunto Gold. Las métricas del modelo sí corresponden a la evaluación temporal de la Entrega 03. El margen visual de ±61,54 € redondea la MAE de 61,54 €; no es un intervalo de confianza ni una garantía de error para un municipio concreto.

## 1. Utilidad y valor del producto

**Usuarios principales:** personal técnico de ayuntamientos, entidades sociales y periodistas de datos que necesitan comparar municipios catalanes y explorar la evolución de las rentas. También puede servir a personas que buscan vivienda y quieren contextualizar un municipio respecto a otros.

**Problema:** la fuente está publicada como una tabla histórica de miles de filas. Además, parte de las rentas no se publica por confidencialidad. Sin una vista territorial y temporal resulta difícil comparar municipios, identificar tendencias y distinguir un dato ausente de un valor bajo.

**Funcionalidades esenciales previstas para el MVP:**

- Buscar y seleccionar un municipio.
- Seleccionar un periodo y explorar el último periodo disponible.
- Comparar la renta mensual observada entre municipios.
- Consultar la renta, la variación anual y la posición relativa del municipio seleccionado.
- Explorar la serie histórica y, cuando corresponda, una estimación del modelo.
- Comunicar los datos ausentes, las limitaciones de la estimación y los errores de búsqueda.

**Decisiones que puede apoyar:** priorizar municipios para un análisis posterior, detectar cambios relativos y explorar tendencias. No está pensado para fijar el precio de una vivienda individual ni decidir ayudas para una persona.

**Alcance honesto:** el conjunto disponible contiene rentas de alquiler, pero no ingresos de los hogares. Por tanto, el producto no calcula la asequibilidad económica de un hogar; presenta niveles y evolución de las rentas. Incorporar ingresos sería una mejora futura que requeriría otra fuente de datos.

## 2. Flujo de usuario

```text
Abrir el observatorio
  → explorar el último periodo disponible
  → buscar o seleccionar un municipio
  → consultar su ficha y comparar su posición
  → revisar la evolución y la estimación orientativa
  → cambiar de periodo o municipio para continuar la comparación
```

| Paso | Entrada | Resultado | Siguiente acción |
|---|---|---|---|
| Exploración | Ninguna | Vista territorial del periodo más reciente | Buscar o explorar |
| Selección | Nombre del municipio o selección en la vista territorial | Ficha con renta y variación | Consultar la evolución |
| Evolución | Ninguna | Serie observada y, si está disponible, estimación | Cambiar el periodo |
| Comparación | Otro periodo o municipio | Vista actualizada | Repetir el recorrido |

El flujo se concentra en una pantalla y dos controles principales —municipio y periodo—, sin registro ni configuración previa. La selección directa en el mapa es una interacción prevista para el MVP; no forma parte del mockup estático.

## 3. Diseño del frontal

La composición separa la exploración territorial, sobre fondo oscuro, de la lectura de detalle, sobre fondo claro. Los números de la imagen señalan estas zonas:

| N.º | Zona | Contenido previsto |
|---:|---|---|
| 1 | Búsqueda | Municipio activo y campo de búsqueda. |
| 2 | Vista territorial | Puntos que representan municipios, escala de renta y municipio seleccionado. La distribución es ilustrativa; para geolocalizar municipios se necesitarán coordenadas o límites abiertos. |
| 3 | Ficha | Nombre, renta del periodo, variación anual y posición frente a municipios con dato publicado. |
| 4 | Evolución | Serie histórica observada, estimación orientativa y marcadores huecos para periodos sin renta publicada. |
| 5 | Nota metodológica | Error medio observado y advertencia de que la estimación no es el precio de una vivienda concreta. |
| 6 | Periodo | Control visual para seleccionar un periodo dentro del rango disponible. |
| 7 | Estados | Ejemplos de renta no publicada, fiabilidad baja y búsqueda sin resultados. |

**Identidad visual:** una paleta oscura azul marino para la exploración y una superficie clara para el detalle. El color de acento frambuesa identifica estimaciones y avisos, mientras que los tonos turquesa y ciruela forman una escala continua para la renta. Así se evita una codificación rojo/verde que pueda sugerir juicios de valor. Una tipografía serif da jerarquía a la cifra principal y una sans serif mantiene legibles los controles y las etiquetas.

El mockup está construido con HTML y SVG autocontenidos. No necesita instalar dependencias ni conectarse a un servicio externo para visualizarse.

## 4. Experiencia de usuario y tratamiento de incertidumbre

| Decisión | Motivo |
|---|---|
| Mostrar primero la renta del municipio | Responde rápidamente a la pregunta principal y orienta la lectura del resto de la pantalla. |
| Separar observaciones de estimaciones | Evita presentar resultados calculados como si fueran datos publicados. |
| Mostrar huecos para rentas no publicadas | Conserva el significado de los valores ausentes; no los convierte en cero. |
| Usar una escala secuencial | La renta es una magnitud continua; la visualización no implica que un municipio sea “bueno” o “malo”. |
| Añadir contexto metodológico junto a la estimación | Ayuda a interpretar el resultado sin confundir una tendencia municipal con el precio de una vivienda. |

**Estados previstos para el MVP:**

- **Renta no publicada:** indicar que el valor no está disponible, por ejemplo por confidencialidad. No mostrar cero. Si se presenta una estimación, identificarla claramente como tal.
- **Fiabilidad baja o estimación no disponible:** conservar los datos observados y explicar la causa. El umbral de ocho trimestres del ejemplo visual es provisional y no debe tratarse como una regla validada: habrá que revisar la cobertura real por municipio antes de fijarlo.
- **Búsqueda sin resultados:** informar de que no se encontró el municipio y ofrecer coincidencias aproximadas cuando sea posible.
- **Fallo de carga:** explicar qué recurso falta y cómo regenerarlo usando los procesos documentados del proyecto; evitar una pantalla vacía o resultados de ejemplo que parezcan reales.

El modelo Ridge utiliza municipio, año y trimestre. Tras conservar únicamente los trimestres oficiales, la MAE actual es 61,54 € y el MAPE 8,69 % en la partición temporal de prueba. La MAE resume el error medio de esa evaluación: no es un margen estadístico, no garantiza el error por municipio y no debe presentarse como intervalo de confianza. La aplicación describe el resultado como una **estimación de tendencia** y comunica estas limitaciones.

## 5. Continuidad hacia el MVP final

| Elemento de la pantalla | Origen o dependencia |
|---|---|
| Renta observada, serie temporal y agregados municipales | `data/gold/alquiler_municipios_dataset.csv`, en particular `renta_euros_mes`, `fecha_periodo` y `codigo_territorial`. |
| Estimación del modelo | `models/modelo_alquiler.joblib`, `models/metadatos_modelo.json` y métricas de `reports/metricas_modelos.csv`. |
| Fuente y reglas de datos ausentes | Entregas 01 y 02 y documentación de la fuente oficial. |
| Interpretación de métricas y límites del modelo | Entrega 03 y sus resultados de evaluación. |
| Mapa municipal | Requiere incorporar coordenadas o límites municipales abiertos, que no forman parte actualmente del conjunto Gold. |

**Alcance recomendado para el MVP:** buscador, selección de periodo, exploración/comparación municipal, ficha, serie temporal, estimación cuando proceda y estados informativos. La estructura existente permite implementarlo en Python con Streamlit y Plotly dentro de `app/`, leyendo los artefactos generados por las fases anteriores.

Si no se integran a tiempo datos geográficos municipales, se debe sustituir el mapa por un ranking o gráfico comparativo; el resto del flujo y la ficha pueden mantenerse.

**Mejoras futuras:** indicador de asequibilidad con datos de ingresos, comparación simultánea de municipios, ranking descargable, alertas de cambios y modelos que incorporen información histórica adicional.

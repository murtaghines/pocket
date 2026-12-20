# Handoff: Pocket — dashboard en mobile

## Overview
Rediseño del **dashboard en mobile** (< `md`, 768px). Desktop **no cambia**.
Hoy en mobile el dashboard es la versión de escritorio apilada: KPIs en grilla 2×N,
selector de período chico, Sankey y treemap apretados. Este cambio le da a mobile su
propia cabecera, KPIs en pestañas y el mismo set de visualizaciones de producción,
ordenadas y legibles.

**Regla de oro: no se inventan visualizaciones.** Mobile muestra exactamente los mismos
componentes que `MonthTab` / `WeekTab` / `YearTab` (más abajo, por período). Lo único
nuevo es la cabecera mobile y los KPIs en pestañas.

## About the design files
`Pocket Mobile.dc.html` es una **referencia en HTML** (ruta `dashboard`, ancho máx.
430px), no código para copiar. Recrealo en el código real (React + TS + Tailwind +
shadcn/ui + recharts) reutilizando lo que ya existe: `BalanceBand`, `TrendKpiCard`,
`NetBalanceKpiCard`, `TransfersKpiCard`, `SavingsRateRing`, los charts del dashboard,
`TransactionCardList`, tokens de `src/index.css`, `useLocalization().formatCurrency`,
i18n con `react-i18next` (es/en, nada hardcodeado) y `cn()`.

## Fidelity
Alta fidelidad en layout, orden, tamaños y tipografía. Los datos del prototipo son de
ejemplo: todo sale de los hooks reales.

---

## 1. Tipografía (igual que producción, no inventar)
- **Quicksand** solo en: logo, títulos de tarjeta (`font-heading font-bold text-[14px]`,
  como `CardTitle`), saldo total (600 26px), etiqueta del período en el navegador
  (600 13px), título "Transacciones" (600 15px) y títulos de modales.
- **Inter** para todo lo demás, **números incluidos**:
  valor KPI `font-medium tracking-[-0.025em] tabular-nums` 24px en mobile ·
  comparación y conteo 12,5px · subtítulos de tarjeta 12,5px muted · leyendas 12px ·
  nombres en listas 13,5px/12,5px medium · importes en listas 13–14px · stats 14px
  semibold · días del heatmap 11px, encabezados 10,5px.
- Menú hamburguesa: ya está bien (Inter light 20px lowercase), no tocar.

## 2. Cabecera mobile (`BalanceBand` en < md)
Fondo `bg-primary`. De arriba a abajo:

1. **Barra superior** (ya existe): logo "pocket" + hamburguesa. **Sacar de acá el
   selector mes/semana/año.**
2. **Fila de período** (`margin-bottom 18px`), dos piezas en una fila:
   - **Navegador** (flex 1): contenedor `bg-white/16` radio 12, padding 3px:
     botón ‹ (34×32) · etiqueta centrada (Quicksand 600 13px, truncada) · botón ›.
     Etiqueta según período: `agosto 2026` · `24 – 30 ago 2026` · `2026`
     (usar `formatPeriodLabel`). › deshabilitado (`text-white/40`) en el período actual.
     Reutilizar `periodNav` de `BalanceBand`.
   - **Selector de granularidad** (a la derecha, donde iría un filtro): botón
     `bg-white/16` radio 12, alto 38px, "Mes ▾" (Inter 600 13px, chevron que rota 180°
     al abrir). Abre un menú (`DropdownMenu` de shadcn) anclado a la derecha, fondo
     blanco, radio 14, opciones Mes / Semana / Año (alto 40px, Inter 14px; activa con
     fondo `#EFF4FF`, texto primary y ✓). Elegir una vuelve al período actual de esa
     granularidad. Usa el mismo `handlePeriodChange` / search params que hoy.
   - **No hay botón de filtros** (hoy no filtramos nada en el dashboard).
3. **Saldo**: rótulo "Saldo total" (Inter 500 12px `white/78`) + ojo para ocultar
   importes; debajo, en una fila `justify-between items-end`:
   - Saldo total: Quicksand 600 26px blanco, tabular.
   - A la derecha: "Saldo inicial" (Inter 500 12px `white/78`) y debajo el importe
     (Inter 600 15px blanco).
   - **Ya no va "N movimientos" acá** (pasa a cada KPI).
   - Esto reemplaza el `<p className="md:hidden">Saldo inicial…</p>` de `MonthTab`.

## 3. KPIs en pestañas (solo < md)
En desktop sigue la grilla actual (`KPI_LEFT_GRID` / `KPI_RIGHT_GRID`). En mobile se
reemplaza por **pestañas + una tarjeta**:

- Pestañas, en este orden: **Ingresos · Gastos · Balance · Transferencias · Invertido**
  (en mobile "Balance" en vez de "Balance neto", y "Invertido" corto; agregar claves i18n
  cortas). Fila con scroll horizontal sin scrollbar si no entran.
  - Botón `role="tab"`, padding `11px 11px 10px`, **Inter 500 12px siempre, sin negrita
    en la activa**. Inactiva: transparente, `white/82`. Activa: fondo blanco, texto
    foreground, radio `16px 16px 0 0`.
  - La activa **se une a la tarjeta**: mismo blanco, sin borde entre ambas. Esquinas
    invertidas de 14px a cada lado de la pestaña activa (pseudo-elementos con
    `radial-gradient(circle at 0 0, transparent 13.5px, white 14px)` y el espejo).
    Si la activa es la primera, la tarjeta no tiene radio arriba-izquierda
    (`0 18px 18px 18px`); si no, `18px`.
- **Fondo azul curvo**: detrás de pestañas y del primer tramo de la tarjeta, un bloque
  `bg-primary` de ~96px de alto con borde inferior curvo
  (`border-radius: 0 0 50% 50% / 0 0 34px 34px`), para que el azul no se corte en seco.
- **Tarjeta** (`role="tabpanel"`): blanca, radio 18, padding `26px 18px 20px`, sombra
  `0 14px 30px -18px rgba(16,24,40,.30)`. Contenido:
  - Valor del KPI (Inter 500 24px, `tracking-[-0.025em]`).
  - Comparación: "−18% vs julio" (12,5px; % en 500 con color semántico). El texto
    cambia por período: `vs julio` · `vs semana anterior` · `vs 2025`.
  - **Movimientos de ese KPI**: "9 movimientos" (12,5px muted). Ingresos = nº de
    ingresos, Gastos = nº de gastos, Transferencias = nº de transferencias, Invertido =
    nº de movimientos a inversión/ahorro, Balance = ingresos + gastos
    ("97 movimientos de ingreso y gasto"). Calcularlo en los agregados del período.
  - **Balance**: a la derecha el anillo de `SavingsRateRing` (60px, % en el centro).
  - **Transferencias**: debajo del neto, ↑ salida y ↓ entrada con flechas grises y
    sin signo (como `TransfersKpiCard`); sin comparación.
- Estado de la pestaña: local, por defecto Ingresos.

## 4. Tarjetas debajo de los KPIs (mobile)
Todas: `bg-card rounded-2xl shadow-section`, margen lateral 14px, separación 12px,
padding `16px 18px`. Título `CardTitle` (Quicksand 14px bold) + subtítulo 12,5px muted
si el componente ya lo tiene. **Mismo contenido que producción**; solo cambia el orden
(Cuentas primero) y el layout interno donde no entra.

### Orden por período
| # | Mes (`MonthTab`) | Semana (`WeekTab`) | Año (`YearTab`) |
|---|---|---|---|
| 1 | Cuentas · "Saldo a fin de mes" | Cuentas · "Saldo a fin de semana" | Cuentas · "Saldo a fin de año" |
| 2 | `WeeklyIncomeExpensesChart` | `PeriodBreakdownChart` (por día) | `PeriodBreakdownChart` (por mes) |
| 3 | `DailyFlowChart` (Balance diario) | `DailyFlowChart` | `MonthlyFlowChart` (Balance mensual) |
| 4 | `DailyHeatmapCard` | `DailyHeatmapCard` | `MonthlySpendingCard` |
| 5 | Ingresos por Categoría | Ingresos por Categoría | Ingresos por Categoría |
| 6 | Gastos por Categoría | Gastos por Categoría | Gastos por Categoría |
| 7 | `MonthlyFlowSankey` | — | `MonthlyFlowSankey` |
| 8 | — | `FixedVsDiscretionaryCard` | `FixedVsDiscretionaryCard` |
| 9 | `TopExpensesCard` | `TopExpensesCard` | `TopExpensesCard` |
| 10 | Transacciones (`TransactionCardList`) | ídem | ídem |

En desktop **no cambia el orden** (Cuentas sigue al lado de la evolución). En mobile,
como el grid es de una columna, mové `AccountsStackCard` arriba con `order-*` o
renderizándolo antes solo en < md, sin duplicar queries.

### Ajustes de layout en mobile
- **Cuentas**: filas con icono 34px radio 10, nombre Inter 500 13,5px, "N movimientos"
  12px muted, saldo Inter 600 14px. Sin separador en la última.
- **Evolución**: leyenda Ingresos/Gastos a la derecha del título; alto de barras ~120px.
- **Balance diario / mensual**: subtítulo del i18n (`dailyBalanceSubtitle` /
  `monthlyFlowSubtitle`) y cierre del período a la derecha en verde 13px.
- **Heatmap**: el selector de vista (Gastos / Ingresos / Actividad) va a la derecha del
  título como control segmentado chico (fondo `muted`, radio 9, alto 26px, 11,5px).
  Las stats (Máximo / Mínimo / Promedio diario + "Día X") van **en una fila de 3
  columnas debajo** del calendario (no en columna lateral). Celdas `aspect-square`,
  gap 6px.
- **Ingresos por Categoría** (`IncomeCategoryReferenceCard`): dona 160px centrada con
  total en el centro (Inter 600 18px) y leyenda centrada debajo (dot + nombre + %).
- **Gastos por Categoría**: mantener el treemap y el toggle `peso` / `vs. mes anterior`
  (a la derecha del título). En mobile, `min-h` ~280px; los bloques chicos van a la
  tira inferior que ya existe.
- **Sankey**: usa el modo `isMobile` que ya tiene; verificar que las etiquetas (9px) no
  se pisen y que entre a ~340px de ancho sin scroll horizontal.
- **Esencial vs opcional**: tal cual el componente.
- **Mayores gastos**: top 5, como hoy.
- **Transacciones**: la lista mobile que ya existe (`TransactionCardList`), con el
  header actual (título + "editar en datos" + buscador 120px).

## 5. Fuera de alcance
Desktop (no cambia nada), otras páginas (Calendario, Inversiones, Planificación,
Presupuestos, Datos), lógica de negocio y modelo de datos, salvo el conteo de
movimientos por KPI.

## 6. i18n
Claves nuevas (es/en), por ejemplo:
- `stats.balanceShort` — "Balance" / "Balance"
- `stats.investedShort` — "Invertido" / "Invested"
- `stats.movementsCount` — "{{count}} movimientos" / "{{count}} transactions"
- `stats.netMovementsCount` — "{{count}} movimientos de ingreso y gasto" / "{{count}} income and expense transactions"
- `band.vsPrevWeek` — "vs semana anterior" / "vs previous week"
- `band.periodPicker` — "Cambiar período" / "Change period"
- `charts.topExpensesWeek` — "Top 5 de la semana" / "Top 5 this week"

## 7. Checklist de aceptación (probar a 375px y 430px)
- [ ] Desktop se ve exactamente igual que antes.
- [ ] Sin scroll horizontal en ninguna tarjeta.
- [ ] El azul no se corta: pestaña activa y tarjeta se ven como una sola pieza blanca.
- [ ] Las 5 pestañas entran (o scrollean sin barra); la activa no va en negrita.
- [ ] Navegador ‹ › funciona en mes, semana y año; › deshabilitado en el actual.
- [ ] El selector Mes/Semana/Año abre un menú, marca la opción activa y resetea al período actual.
- [ ] Cada KPI muestra su comparación y su nº de movimientos; arriba ya no dice "N movimientos".
- [ ] Las tarjetas por período coinciden con la tabla de la sección 4.
- [ ] Tipografía según la sección 1: Quicksand solo en títulos, saldo total y período.
- [ ] Todo el texto sale de i18n.

## Files
- `Pocket Mobile.dc.html` — prototipo mobile (ruta `dashboard`; cambiá período y pestañas).
- `prompt.md` — el mensaje para pegarle a Claude Code.
